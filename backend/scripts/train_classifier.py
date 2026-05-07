from __future__ import annotations

import argparse
import json
import random
import re
import sys
from collections import Counter, defaultdict
from dataclasses import dataclass
from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.inference.classifier_model import (  # noqa: E402
    SUPPORTED_CLASSIFIER_ARCHITECTURES,
    build_classifier_model,
    build_eval_transform,
    build_train_transform,
    get_classifier_head,
    normalize_dataset_class_name,
    resolve_torch_device,
)


VALID_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".tif", ".tiff"}
IMAGE_NAME_PATTERN = re.compile(r"^(?P<sample>\d+)\((?P<polar>[+-])\)(?P<scale>withscale)?$")


@dataclass(frozen=True, slots=True)
class ImageRecord:
    path: Path
    class_name: str
    group_id: str
    has_scale_bar: bool


class ThinSectionDataset:
    def __init__(self, records: list[ImageRecord], class_to_idx: dict[str, int], transform):
        self.records = records
        self.class_to_idx = class_to_idx
        self.transform = transform

    def __len__(self) -> int:
        return len(self.records)

    def __getitem__(self, index: int):
        record = self.records[index]
        with Image.open(record.path) as opened:
            image = opened.convert("RGB")
            tensor = self.transform(image)
        return tensor, self.class_to_idx[record.class_name]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="训练岩石薄片矿物分类模型")
    parser.add_argument("--dataset-dir", type=Path, default=ROOT.parent / "dataset")
    parser.add_argument("--output-dir", type=Path, default=ROOT / "artifacts" / "classifier")
    parser.add_argument(
        "--architecture",
        choices=SUPPORTED_CLASSIFIER_ARCHITECTURES,
        default="convnext_tiny",
    )
    parser.add_argument("--image-size", type=int, default=224)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--head-epochs", type=int, default=3)
    parser.add_argument("--finetune-epochs", type=int, default=8)
    parser.add_argument("--head-lr", type=float, default=1e-3)
    parser.add_argument("--finetune-lr", type=float, default=2e-4)
    parser.add_argument("--weight-decay", type=float, default=1e-4)
    parser.add_argument("--val-ratio", type=float, default=0.15)
    parser.add_argument("--test-ratio", type=float, default=0.1)
    parser.add_argument("--num-workers", type=int, default=0)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument("--device", type=str, default="auto")
    parser.add_argument("--include-withscale", action="store_true")
    return parser.parse_args()


def set_seed(seed: int):
    import torch

    random.seed(seed)
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def scan_dataset(dataset_dir: Path, include_withscale: bool) -> tuple[list[ImageRecord], list[str]]:
    if not dataset_dir.exists():
        raise FileNotFoundError(f"数据集目录不存在: {dataset_dir}")

    records: list[ImageRecord] = []
    class_names: list[str] = []
    for class_dir in sorted(path for path in dataset_dir.iterdir() if path.is_dir()):
        class_name = normalize_dataset_class_name(class_dir.name)
        class_names.append(class_name)
        for file_path in sorted(class_dir.iterdir()):
            if not file_path.is_file() or file_path.suffix.lower() not in VALID_IMAGE_EXTENSIONS:
                continue

            matched = IMAGE_NAME_PATTERN.match(file_path.stem)
            has_scale_bar = bool(matched and matched.group("scale")) or "withscale" in file_path.stem.lower()
            if has_scale_bar and not include_withscale:
                continue

            sample_name = matched.group("sample") if matched else file_path.stem
            group_id = f"{class_name}:{sample_name}"
            records.append(
                ImageRecord(
                    path=file_path,
                    class_name=class_name,
                    group_id=group_id,
                    has_scale_bar=has_scale_bar,
                )
            )

    if not records:
        raise RuntimeError("没有扫描到任何可训练图片。请检查数据集目录或后缀名。")

    return records, class_names


def split_group_ids(group_ids: list[str], val_ratio: float, test_ratio: float) -> tuple[set[str], set[str], set[str]]:
    total = len(group_ids)
    if total == 1:
        return set(group_ids), set(), set()

    test_count = int(round(total * test_ratio))
    val_count = int(round(total * val_ratio))

    if total >= 3 and test_ratio > 0 and test_count == 0:
        test_count = 1
    if total - test_count >= 2 and val_ratio > 0 and val_count == 0:
        val_count = 1

    while total - test_count - val_count < 1:
        if val_count > 0:
            val_count -= 1
        elif test_count > 0:
            test_count -= 1
        else:
            break

    train_ids = set(group_ids[: total - val_count - test_count])
    val_ids = set(group_ids[total - val_count - test_count : total - test_count])
    test_ids = set(group_ids[total - test_count :])
    return train_ids, val_ids, test_ids


def split_records(
    records: list[ImageRecord],
    val_ratio: float,
    test_ratio: float,
    seed: int,
) -> tuple[list[ImageRecord], list[ImageRecord], list[ImageRecord]]:
    grouped_by_class: dict[str, list[str]] = defaultdict(list)
    group_to_records: dict[str, list[ImageRecord]] = defaultdict(list)
    for record in records:
        group_to_records[record.group_id].append(record)

    seen_groups = set()
    for record in records:
        if record.group_id in seen_groups:
            continue
        grouped_by_class[record.class_name].append(record.group_id)
        seen_groups.add(record.group_id)

    rng = random.Random(seed)
    train_ids: set[str] = set()
    val_ids: set[str] = set()
    test_ids: set[str] = set()
    for class_name, group_ids in grouped_by_class.items():
        shuffled = group_ids[:]
        rng.shuffle(shuffled)
        class_train, class_val, class_test = split_group_ids(shuffled, val_ratio, test_ratio)
        train_ids.update(class_train)
        val_ids.update(class_val)
        test_ids.update(class_test)

    def collect(group_ids: set[str]) -> list[ImageRecord]:
        collected: list[ImageRecord] = []
        for group_id in sorted(group_ids):
            collected.extend(group_to_records[group_id])
        return collected

    return collect(train_ids), collect(val_ids), collect(test_ids)


def build_weighted_sampler(records: list[ImageRecord], class_to_idx: dict[str, int]):
    import torch

    class_counter = Counter(record.class_name for record in records)
    weights = [1.0 / class_counter[record.class_name] for record in records]
    samples_weight = torch.as_tensor(weights, dtype=torch.double)
    return torch.utils.data.WeightedRandomSampler(
        weights=samples_weight,
        num_samples=len(samples_weight),
        replacement=True,
    )


def compute_macro_f1(confusion_matrix) -> float:
    class_count = confusion_matrix.shape[0]
    scores: list[float] = []
    for index in range(class_count):
        tp = float(confusion_matrix[index, index])
        fp = float(confusion_matrix[:, index].sum() - confusion_matrix[index, index])
        fn = float(confusion_matrix[index, :].sum() - confusion_matrix[index, index])
        precision = tp / (tp + fp) if tp + fp > 0 else 0.0
        recall = tp / (tp + fn) if tp + fn > 0 else 0.0
        if precision + recall == 0:
            scores.append(0.0)
        else:
            scores.append(2 * precision * recall / (precision + recall))
    return sum(scores) / len(scores)


def train_one_epoch(model, loader, criterion, optimizer, device):
    running_loss = 0.0
    sample_count = 0
    model.train()
    for images, targets in loader:
        images = images.to(device)
        targets = targets.to(device)

        optimizer.zero_grad(set_to_none=True)
        outputs = model(images)
        loss = criterion(outputs, targets)
        loss.backward()
        optimizer.step()

        batch_size = targets.size(0)
        running_loss += float(loss.item()) * batch_size
        sample_count += batch_size

    return running_loss / max(sample_count, 1)


def evaluate(model, loader, criterion, device, class_count):
    import torch

    running_loss = 0.0
    sample_count = 0
    correct = 0
    confusion_matrix = torch.zeros((class_count, class_count), dtype=torch.int64)
    model.eval()
    with torch.no_grad():
        for images, targets in loader:
            images = images.to(device)
            targets = targets.to(device)
            outputs = model(images)
            loss = criterion(outputs, targets)

            predictions = outputs.argmax(dim=1)
            batch_size = targets.size(0)
            running_loss += float(loss.item()) * batch_size
            sample_count += batch_size
            correct += int((predictions == targets).sum().item())

            for truth, predicted in zip(targets.cpu(), predictions.cpu(), strict=False):
                confusion_matrix[int(truth), int(predicted)] += 1

    return {
        "loss": running_loss / max(sample_count, 1),
        "accuracy": correct / max(sample_count, 1),
        "macro_f1": compute_macro_f1(confusion_matrix),
        "confusion_matrix": confusion_matrix.tolist(),
    }


def set_trainable_state(model, architecture: str, phase: str):
    for parameter in model.parameters():
        parameter.requires_grad = phase != "head"

    if phase == "head":
        for parameter in get_classifier_head(model, architecture).parameters():
            parameter.requires_grad = True


def save_json(path: Path, payload):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def relative_paths(records: list[ImageRecord], dataset_dir: Path) -> list[str]:
    return [record.path.relative_to(dataset_dir).as_posix() for record in records]


def main():
    import torch

    args = parse_args()
    set_seed(args.seed)

    records, class_names = scan_dataset(args.dataset_dir, args.include_withscale)
    train_records, val_records, test_records = split_records(records, args.val_ratio, args.test_ratio, args.seed)
    class_to_idx = {name: index for index, name in enumerate(class_names)}

    if not train_records:
        raise RuntimeError("训练集为空，请调整切分比例。")

    output_dir = args.output_dir
    output_dir.mkdir(parents=True, exist_ok=True)
    save_json(output_dir / "class_names.json", class_names)
    save_json(
        output_dir / "split_manifest.json",
        {
            "train": relative_paths(train_records, args.dataset_dir),
            "val": relative_paths(val_records, args.dataset_dir),
            "test": relative_paths(test_records, args.dataset_dir),
        },
    )

    device = resolve_torch_device(args.device)
    train_dataset = ThinSectionDataset(train_records, class_to_idx, build_train_transform(args.image_size))
    eval_transform = build_eval_transform(args.image_size)
    val_dataset = ThinSectionDataset(val_records, class_to_idx, eval_transform)
    test_dataset = ThinSectionDataset(test_records, class_to_idx, eval_transform)

    sampler = build_weighted_sampler(train_records, class_to_idx)
    train_loader = torch.utils.data.DataLoader(
        train_dataset,
        batch_size=args.batch_size,
        sampler=sampler,
        num_workers=args.num_workers,
        pin_memory=device.type == "cuda",
    )
    val_loader = torch.utils.data.DataLoader(
        val_dataset,
        batch_size=args.batch_size,
        shuffle=False,
        num_workers=args.num_workers,
        pin_memory=device.type == "cuda",
    )
    test_loader = torch.utils.data.DataLoader(
        test_dataset,
        batch_size=args.batch_size,
        shuffle=False,
        num_workers=args.num_workers,
        pin_memory=device.type == "cuda",
    )

    model = build_classifier_model(args.architecture, len(class_names), pretrained=True).to(device)
    criterion = torch.nn.CrossEntropyLoss()
    best_macro_f1 = -1.0
    best_metrics = None
    best_checkpoint = None

    phases = [
        ("head", args.head_epochs, args.head_lr),
        ("finetune", args.finetune_epochs, args.finetune_lr),
    ]
    for phase_name, epochs, learning_rate in phases:
        if epochs <= 0:
            continue

        set_trainable_state(model, args.architecture, phase_name)
        optimizer = torch.optim.AdamW(
            [parameter for parameter in model.parameters() if parameter.requires_grad],
            lr=learning_rate,
            weight_decay=args.weight_decay,
        )
        scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=max(epochs, 1))

        for epoch in range(1, epochs + 1):
            train_loss = train_one_epoch(model, train_loader, criterion, optimizer, device)
            val_metrics = evaluate(model, val_loader, criterion, device, len(class_names))
            scheduler.step()

            print(
                f"[{phase_name}] epoch {epoch}/{epochs} "
                f"train_loss={train_loss:.4f} "
                f"val_loss={val_metrics['loss']:.4f} "
                f"val_acc={val_metrics['accuracy']:.4f} "
                f"val_macro_f1={val_metrics['macro_f1']:.4f}"
            )

            if val_metrics["macro_f1"] > best_macro_f1:
                best_macro_f1 = val_metrics["macro_f1"]
                best_metrics = {
                    "phase": phase_name,
                    "epoch": epoch,
                    **val_metrics,
                }
                best_checkpoint = {
                    "model_state": {key: value.cpu() for key, value in model.state_dict().items()},
                    "class_names": class_names,
                    "architecture": args.architecture,
                    "image_size": args.image_size,
                    "model_version": f"{args.architecture}-finetuned-v1",
                }
                torch.save(best_checkpoint, output_dir / "best_model.pt")

    if best_checkpoint is None or best_metrics is None:
        raise RuntimeError("训练未产生有效 checkpoint。")

    model.load_state_dict(best_checkpoint["model_state"])
    model.to(device)
    test_metrics = evaluate(model, test_loader, criterion, device, len(class_names))
    train_meta = {
        "architecture": args.architecture,
        "image_size": args.image_size,
        "device": str(device),
        "seed": args.seed,
        "class_names": class_names,
        "dataset_dir": str(args.dataset_dir.resolve()),
        "include_withscale": args.include_withscale,
        "counts": {
            "all_images": len(records),
            "train_images": len(train_records),
            "val_images": len(val_records),
            "test_images": len(test_records),
            "class_distribution": dict(Counter(record.class_name for record in records)),
        },
        "best_val_metrics": best_metrics,
        "test_metrics": test_metrics,
    }
    save_json(output_dir / "train_meta.json", train_meta)

    print("")
    print("Training complete.")
    print(f"Best checkpoint: {output_dir / 'best_model.pt'}")
    print(f"Validation macro F1: {best_metrics['macro_f1']:.4f}")
    print(f"Test macro F1: {test_metrics['macro_f1']:.4f}")


if __name__ == "__main__":
    main()

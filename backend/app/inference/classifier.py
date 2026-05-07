from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from PIL import Image

from app.core.config import get_settings
from app.inference.classifier_model import (
    DEFAULT_CLASS_NAMES,
    build_classifier_model,
    build_eval_transform,
    resolve_torch_device,
)
from app.inference.errors import InferenceConfigError, InferenceExecutionError


def _predict_placeholder(image_path: Path) -> dict[str, object]:
    digest = hashlib.sha256(image_path.name.encode("utf-8")).hexdigest()
    class_index = int(digest[:8], 16) % len(DEFAULT_CLASS_NAMES)
    confidence_seed = int(digest[8:12], 16) / 0xFFFF
    confidence = round(0.55 + confidence_seed * 0.4, 4)
    return {
        "predicted_class": DEFAULT_CLASS_NAMES[class_index],
        "confidence": confidence,
        "model_version": "placeholder-classifier-v1",
    }


def _import_torch():
    try:
        import torch
    except ImportError as exc:
        raise InferenceConfigError("缺少 torch 依赖，无法执行分类模型推理。") from exc
    return torch


@dataclass(frozen=True, slots=True)
class ClassifierRuntime:
    model: object
    transform: object
    class_names: list[str]
    device_name: str
    model_version: str


def _load_class_names(checkpoint: object, class_names_path: Path) -> list[str]:
    if isinstance(checkpoint, dict) and isinstance(checkpoint.get("class_names"), list):
        return [str(item) for item in checkpoint["class_names"]]

    if class_names_path.exists():
        loaded = json.loads(class_names_path.read_text(encoding="utf-8"))
        if not isinstance(loaded, list) or not all(isinstance(item, str) for item in loaded):
            raise InferenceConfigError(f"类别文件格式无效: {class_names_path}")
        return loaded

    raise InferenceConfigError(
        f"未找到分类标签文件: {class_names_path}。请先训练模型并导出 class_names.json。"
    )


@lru_cache(maxsize=2)
def _load_classifier_runtime(
    model_path_str: str,
    class_names_path_str: str,
    architecture: str,
    image_size: int,
    device_name: str,
) -> ClassifierRuntime:
    torch = _import_torch()
    model_path = Path(model_path_str)
    class_names_path = Path(class_names_path_str)

    if not model_path.exists():
        raise InferenceConfigError(
            f"分类模型文件不存在: {model_path}。请先运行训练脚本并配置 CLASSIFIER_MODEL_PATH。"
        )

    device = resolve_torch_device(device_name)
    checkpoint = torch.load(model_path, map_location=device)
    class_names = _load_class_names(checkpoint, class_names_path)
    resolved_architecture = architecture
    if isinstance(checkpoint, dict) and isinstance(checkpoint.get("architecture"), str):
        resolved_architecture = str(checkpoint["architecture"])

    state_dict = checkpoint.get("model_state") if isinstance(checkpoint, dict) else checkpoint
    if not isinstance(state_dict, dict):
        raise InferenceConfigError(f"分类模型权重格式无效: {model_path}")

    resolved_image_size = image_size
    if isinstance(checkpoint, dict) and isinstance(checkpoint.get("image_size"), int):
        resolved_image_size = int(checkpoint["image_size"])

    model = build_classifier_model(resolved_architecture, len(class_names), pretrained=False)
    model.load_state_dict(state_dict)
    model.to(device)
    model.eval()

    model_version = model_path.stem
    if isinstance(checkpoint, dict) and checkpoint.get("model_version"):
        model_version = str(checkpoint["model_version"])

    return ClassifierRuntime(
        model=model,
        transform=build_eval_transform(resolved_image_size),
        class_names=class_names,
        device_name=str(device),
        model_version=model_version,
    )


def predict_mineral(image_path: Path) -> dict[str, object]:
    settings = get_settings()
    backend = settings.classification_backend.lower()
    if backend == "placeholder":
        return _predict_placeholder(image_path)
    if backend != "model":
        raise InferenceConfigError(f"不支持的分类后端: {settings.classification_backend}")

    runtime = _load_classifier_runtime(
        str(settings.classifier_model_path),
        str(settings.classifier_classes_path),
        settings.classifier_architecture,
        settings.classifier_image_size,
        settings.classifier_device,
    )
    torch = _import_torch()

    try:
        with Image.open(image_path) as image:
            tensor = runtime.transform(image.convert("RGB")).unsqueeze(0).to(runtime.device_name)
        with torch.no_grad():
            logits = runtime.model(tensor)
            probabilities = torch.softmax(logits, dim=1)[0]
            confidence, predicted_index = torch.max(probabilities, dim=0)
    except Exception as exc:
        raise InferenceExecutionError(f"分类推理失败: {exc}") from exc

    class_index = int(predicted_index.item())
    return {
        "predicted_class": runtime.class_names[class_index],
        "confidence": round(float(confidence.item()), 4),
        "model_version": runtime.model_version,
    }

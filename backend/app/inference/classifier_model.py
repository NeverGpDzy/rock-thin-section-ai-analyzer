from __future__ import annotations

from collections import OrderedDict


DATASET_CLASS_NAME_MAP = OrderedDict(
    {
        "显微图像数据01橄榄石": "橄榄石",
        "显微图像数据02普通辉石": "辉石",
        "显微图像数据03角闪石": "角闪石",
        "显微图像数据04黑云母": "黑云母",
        "显微图像数据05斜长石": "斜长石",
        "显微图像数据06红柱石": "红柱石",
        "显微图像数据07十字石": "十字石",
        "显微图像数据08石榴子石": "石榴石",
        "显微图像数据09阳起石": "阳起石",
        "显微图像数据10鲕粒": "鲕石",
    }
)

DEFAULT_CLASS_NAMES = list(DATASET_CLASS_NAME_MAP.values())
IMAGENET_MEAN = (0.485, 0.456, 0.406)
IMAGENET_STD = (0.229, 0.224, 0.225)
SUPPORTED_CLASSIFIER_ARCHITECTURES = ("convnext_tiny", "efficientnet_b0")


def _import_classifier_stack():
    try:
        import torch
        from torch import nn
        from torchvision import transforms
        from torchvision.models import (
            ConvNeXt_Tiny_Weights,
            EfficientNet_B0_Weights,
            convnext_tiny,
            efficientnet_b0,
        )
    except ImportError as exc:
        raise RuntimeError(
            "缺少分类模型依赖。请安装 torch、torchvision 和 numpy 后重试。"
        ) from exc

    return {
        "torch": torch,
        "nn": nn,
        "transforms": transforms,
        "convnext_tiny": convnext_tiny,
        "efficientnet_b0": efficientnet_b0,
        "convnext_weights": ConvNeXt_Tiny_Weights,
        "efficientnet_weights": EfficientNet_B0_Weights,
    }


def build_classifier_model(architecture: str, num_classes: int, *, pretrained: bool):
    stack = _import_classifier_stack()
    nn = stack["nn"]

    if architecture == "convnext_tiny":
        weights = stack["convnext_weights"].IMAGENET1K_V1 if pretrained else None
        model = stack["convnext_tiny"](weights=weights)
        in_features = model.classifier[2].in_features
        model.classifier[2] = nn.Linear(in_features, num_classes)
        return model

    if architecture == "efficientnet_b0":
        weights = stack["efficientnet_weights"].IMAGENET1K_V1 if pretrained else None
        model = stack["efficientnet_b0"](weights=weights)
        in_features = model.classifier[1].in_features
        model.classifier[1] = nn.Linear(in_features, num_classes)
        return model

    raise ValueError(
        f"不支持的分类模型架构: {architecture}。支持值: {', '.join(SUPPORTED_CLASSIFIER_ARCHITECTURES)}"
    )


def get_classifier_head(model, architecture: str):
    if architecture == "convnext_tiny":
        return model.classifier
    if architecture == "efficientnet_b0":
        return model.classifier
    raise ValueError(f"不支持的分类模型架构: {architecture}")


def build_train_transform(image_size: int):
    transforms = _import_classifier_stack()["transforms"]
    return transforms.Compose(
        [
            transforms.RandomResizedCrop(image_size, scale=(0.7, 1.0)),
            transforms.RandomHorizontalFlip(),
            transforms.RandomVerticalFlip(),
            transforms.RandomRotation(20),
            transforms.ColorJitter(brightness=0.15, contrast=0.15, saturation=0.1, hue=0.02),
            transforms.ToTensor(),
            transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
        ]
    )


def build_eval_transform(image_size: int):
    transforms = _import_classifier_stack()["transforms"]
    resize_size = max(image_size + 32, int(image_size * 1.15))
    return transforms.Compose(
        [
            transforms.Resize(resize_size),
            transforms.CenterCrop(image_size),
            transforms.ToTensor(),
            transforms.Normalize(IMAGENET_MEAN, IMAGENET_STD),
        ]
    )


def resolve_torch_device(device_name: str):
    torch = _import_classifier_stack()["torch"]
    if device_name == "auto":
        return torch.device("cuda" if torch.cuda.is_available() else "cpu")
    return torch.device(device_name)


def normalize_dataset_class_name(raw_name: str) -> str:
    return DATASET_CLASS_NAME_MAP.get(raw_name, raw_name)

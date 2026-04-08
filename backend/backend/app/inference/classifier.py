import hashlib
from pathlib import Path


MINERAL_CLASSES = [
    "橄榄石",
    "辉石",
    "角闪石",
    "黑云母",
    "斜长石",
    "红柱石",
    "十字石",
    "石榴石",
    "阳起石",
    "鲕石",
]


def predict_mineral(image_path: Path) -> dict[str, object]:
    digest = hashlib.sha256(image_path.name.encode("utf-8")).hexdigest()
    class_index = int(digest[:8], 16) % len(MINERAL_CLASSES)
    confidence_seed = int(digest[8:12], 16) / 0xFFFF
    confidence = round(0.55 + confidence_seed * 0.4, 4)
    return {
        "predicted_class": MINERAL_CLASSES[class_index],
        "confidence": confidence,
        "model_version": "placeholder-classifier-v1",
    }

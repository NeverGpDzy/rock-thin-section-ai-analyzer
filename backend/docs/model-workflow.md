# 模型训练与部署说明

## 1. 分类模型

项目当前支持两类分类骨干：

- `convnext_tiny`
- `efficientnet_b0`

分类训练产物默认放在 `backend/artifacts/classifier/`。该目录属于本地运行资产，已被 `.gitignore` 忽略，不建议直接提交到 GitHub。

如果你本地已有训练产物，通常应包含：

- `best_model.pt`
- `class_names.json`
- `train_meta.json`
- `split_manifest.json`

### 1.1 安装依赖

```powershell
.venv\Scripts\python.exe -m pip install -r .\backend\requirements-ml.txt
```

### 1.2 训练分类模型

```powershell
.venv\Scripts\python.exe .\backend\scripts\train_classifier.py `
  --dataset-dir .\dataset `
  --output-dir .\backend\artifacts\classifier `
  --architecture efficientnet_b0
```

训练完成后会生成：

- `backend/artifacts/classifier/best_model.pt`
- `backend/artifacts/classifier/class_names.json`
- `backend/artifacts/classifier/train_meta.json`
- `backend/artifacts/classifier/split_manifest.json`

## 2. 分割模型

分割默认使用 `SAM` 自动 mask 生成，再做面积、圆度、边界等规则筛选，输出鲕粒轮廓叠加图和二值掩膜图。

### 2.1 下载 SAM 权重

请从官方仓库下载对应 checkpoint，并放到：

```text
backend/artifacts/sam/sam_vit_b_01ec64.pth
```

官方仓库：

- https://github.com/facebookresearch/segment-anything

如果需要其他权重文件，可通过 `SAM_MODEL_TYPE` 和 `SAM_CHECKPOINT_PATH` 调整。

## 3. 环境变量

常用配置项在 `backend/.env.example` 中已经给出，重点是：

- `CLASSIFICATION_BACKEND=model`
- `CLASSIFIER_ARCHITECTURE=convnext_tiny`
- `CLASSIFIER_MODEL_PATH=./artifacts/classifier/best_model.pt`
- `CLASSIFIER_CLASSES_PATH=./artifacts/classifier/class_names.json`
- `SEGMENTATION_BACKEND=sam`
- `SAM_CHECKPOINT_PATH=./artifacts/sam/sam_vit_b_01ec64.pth`

说明：

- `CLASSIFIER_ARCHITECTURE` 是默认配置值
- 如果 checkpoint 内部带有架构元数据，推理时会优先使用 checkpoint 记录的架构
- 如果 checkpoint 不带架构元数据，需要保证 `CLASSIFIER_ARCHITECTURE` 与训练时的模型结构一致

## 4. 测试环境说明

后端测试默认使用占位推理后端：

- `CLASSIFICATION_BACKEND=placeholder`
- `SEGMENTATION_BACKEND=placeholder`

这样即使本地还没有安装 `torch` 和 `SAM` 依赖，基础接口测试仍然可以执行。

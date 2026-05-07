# 岩石薄片智能分析系统

这是一个已经可联调、可演示、可继续扩展的完整项目，面向“岩石薄片图像管理 + 智能分析”场景，当前包含：

- 前端：React + Vite + TypeScript
- 后端：FastAPI + SQLAlchemy
- 默认数据库：SQLite
- 可选数据库：MySQL
- 分类算法：预训练模型微调后的矿物分类模型
- 分割算法：`SAM ViT-B` 自动分割 + 规则筛选
- Agent：支持绑定图片后的图像分析；普通聊天依赖额外 LLM 配置

当前仓库默认已经不是“只跑占位接口”的状态。前端默认走真实后端，后端默认启用真实分类与分割推理链路。

## 1. 当前默认行为

- 前端默认使用真实后端：
  - `frontend/.env.example` 中 `VITE_USE_MOCK=false`
- 后端默认配置：
  - `CLASSIFICATION_BACKEND=model`
  - `SEGMENTATION_BACKEND=sam`
- 如果没有 `backend/.env`，后端会直接使用 SQLite：
  - 数据库文件：`backend/rock_slice.db`
  - 存储目录：`backend/storage`
- 普通聊天依赖 `VITE_LLM_*` 配置；未配置时不影响图片上传、分类、分割和图片分析链路

## 2. 模型与本地文件

### 2.1 分类模型

- 分类权重目录：`backend/artifacts/classifier/`
- 该目录已被 `.gitignore` 忽略，不建议把大模型权重提交到 GitHub
- 启用真实分类前，请在本地准备：
  - `best_model.pt`
  - `class_names.json`
  - `train_meta.json`（可选，但建议保留训练元数据）
- 代码层支持 `convnext_tiny` 和 `efficientnet_b0`
- 推理加载时会优先读取 checkpoint 内的架构元数据；如果权重没有元数据，需要让 `CLASSIFIER_ARCHITECTURE` 与模型结构一致

### 2.2 分割模型

- SAM 权重目录：`backend/artifacts/sam/`
- 该目录同样不提交到 GitHub
- 启用真实分割前，请在本地放置：
  - `sam_vit_b_01ec64.pth`
- 分割输出目录：
  - `backend/storage/masks/`
  - `backend/storage/overlays/`

### 2.3 GPU 说明

- 项目已支持 GPU 版 PyTorch
- `CLASSIFIER_DEVICE=auto`、`SEGMENTATION_DEVICE=auto` 时会自动优先使用 CUDA
- 如果环境没有可用 GPU，会自动回退到 CPU

## 3. 一次性准备环境

在仓库根目录执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\setup-dev.ps1
```

该脚本会：

1. 创建根目录 `.venv`
2. 安装后端基础依赖
3. 安装前端依赖

如果要启用真实模型，还需要安装算法依赖，并按第 2 节放置模型权重：

```powershell
.\.venv\Scripts\python.exe -m pip install -r .\backend\requirements-ml.txt
```

## 4. 启动方式

### 4.1 推荐方式

```powershell
powershell -ExecutionPolicy Bypass -File .\start-dev.ps1 -NoReload
```

说明：

- `-NoReload` 更适合当前模型版本，避免开发热重载导致模型重复加载
- 启动后默认地址：
  - 前端：`http://127.0.0.1:5173`
  - 后端：`http://127.0.0.1:8000`

### 4.2 分别启动

后端：

```powershell
powershell -ExecutionPolicy Bypass -File .\start-backend.ps1 -NoReload
```

前端：

```powershell
powershell -ExecutionPolicy Bypass -File .\start-frontend.ps1
```

### 4.3 原生命令

后端：

```powershell
.venv\Scripts\python.exe -m pip install -r .\backend\requirements-dev.txt
Set-Location .\backend
..\.venv\Scripts\python.exe scripts\init_db.py
..\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

前端：

```powershell
Set-Location .\frontend
npm install
npm run dev
```

## 5. 已打通的主链路

- 注册、登录、JWT 鉴权
- 当前用户信息查询与修改
- 管理员用户管理
- 图片上传、列表、详情、删除
- 矿物分类结果查询与触发
- 鲕粒分割结果查询与触发
- 掩膜图、叠加图静态访问
- Agent 绑定图片后的图像分析链路

## 6. 分割超时与轮询说明

系统当前已经处理了“前端第一次点击分割超时，第二次立刻出结果”的问题：

- Axios 默认超时仍是 20 秒
- 分类接口单独提升为 60 秒
- 分割接口单独提升为 120 秒
- 如果触发接口超时，前端会自动轮询 `GET` 结果接口
- 后端在执行模型前会先把任务状态提交为 `running`

因此当前推荐的使用方式是：点击一次后等待页面自动更新，不需要重复点击。

## 7. MySQL 切换方式

如果后续要切换到 MySQL：

1. 复制 `backend/.env.example` 为 `backend/.env`
2. 修改 `DATABASE_URL`
3. 如有需要同步补充模型相关配置
4. 重启后端

只要 `backend/.env` 存在，后端就会优先使用其中的配置。

## 8. 分类模型训练与更新

在仓库根目录执行：

```powershell
.\.venv\Scripts\python.exe .\backend\scripts\train_classifier.py `
  --dataset-dir .\dataset `
  --output-dir .\backend\artifacts\classifier `
  --architecture efficientnet_b0
```

训练完成后会生成：

- `backend/artifacts/classifier/best_model.pt`
- `backend/artifacts/classifier/class_names.json`
- `backend/artifacts/classifier/train_meta.json`
- `backend/artifacts/classifier/split_manifest.json`

更多训练与部署细节见：

- `backend/docs/model-workflow.md`

## 9. 验证命令

前端：

```powershell
npm --prefix frontend run build
npm --prefix frontend run test
```

后端：

```powershell
.\.venv\Scripts\python.exe -m pytest -q .\backend
```

说明：

- 后端测试默认仍可切换到占位推理后端，便于在未安装 ML 依赖时验证基础业务接口

## 10. 文档索引

- 使用手册：`使用说明手册.md`
- 后端交接文档：`backend/后端项目交接文档.md`
- 前端交接文档：`frontend/前端项目交接文档.md`
- 前后端接口说明：`backend/docs/frontend-api.md`
- 模型训练与部署说明：`backend/docs/model-workflow.md`
- GitHub 发布说明：`GITHUB发布说明.md`

# 岩石薄片智能分析后端

这是项目的后端部分，基于 FastAPI 实现，当前已经提供：

- 用户认证与 JWT 鉴权
- 用户信息维护与管理员用户管理
- 图片上传、列表、详情、删除
- 真实矿物分类接口
- 真实鲕粒分割接口
- 原图、缩略图、掩膜图、叠加图静态访问

当前默认配置不是占位接口模式：

- `CLASSIFICATION_BACKEND=model`
- `SEGMENTATION_BACKEND=sam`

## 快速启动

在仓库根目录先准备环境：

```powershell
powershell -ExecutionPolicy Bypass -File .\setup-dev.ps1
.\.venv\Scripts\python.exe -m pip install -r .\backend\requirements-ml.txt
```

然后启动后端：

```powershell
powershell -ExecutionPolicy Bypass -File .\start-backend.ps1 -NoReload
```

默认访问地址：

- API 根地址：`http://127.0.0.1:8000`
- 文档地址：`http://127.0.0.1:8000/docs`

## 目录

```text
backend/
  app/
  artifacts/
  docs/
  scripts/
  storage/
  tests/
```

## 配置说明

- 默认不放置 `.env` 时，后端直接使用 SQLite
- 如需改用 MySQL，复制 `.env.example` 为 `.env` 后修改 `DATABASE_URL`
- 分类模型文件默认位于 `artifacts/classifier/`
- SAM 权重默认位于 `artifacts/sam/`

## 参考文档

- 后端交接文档：`backend/后端项目交接文档.md`
- 模型训练与部署说明：`backend/docs/model-workflow.md`
- 前后端接口说明：`backend/docs/frontend-api.md`

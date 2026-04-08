# 岩石薄片智能分析后端

基于 `FastAPI + SQLAlchemy` 的后端骨架，覆盖用户鉴权、图片上传、占位分类、占位分割。

## 目录

```text
backend/
  app/
  scripts/
  storage/
  tests/
```

## 快速开始

1. 创建虚拟环境并安装依赖。

```bash
python -m pip install -r requirements-dev.txt
```
2. 复制 `.env.example` 为 `.env`，按需修改数据库连接。
3. 初始化数据库：

```bash
python scripts/init_db.py
```

4. 启动服务：

```bash
uvicorn app.main:app --reload
```

## 已实现接口

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/users/me`
- `PUT /api/users/me`
- `POST /api/images/upload`
- `GET /api/images`
- `GET /api/images/{image_id}`
- `DELETE /api/images/{image_id}`
- `POST /api/images/{image_id}/classification`
- `GET /api/images/{image_id}/classification`
- `POST /api/images/{image_id}/segmentation`
- `GET /api/images/{image_id}/segmentation`

## 当前阶段说明

- 分类和分割为占位实现，接口结构已固定，后续可直接替换为真实模型推理。
- 默认支持 SQLite 快速启动，`.env.example` 提供了 MySQL 连接示例。

# 岩石薄片智能分析后端

这是项目的后端部分，基于 FastAPI 实现，提供用户认证、图片上传、图片详情、占位矿物分类、占位鲕粒分割等接口。

## 快速启动

在仓库根目录先准备环境：

```powershell
powershell -ExecutionPolicy Bypass -File .\setup-dev.ps1
```

然后启动后端：

```powershell
powershell -ExecutionPolicy Bypass -File .\start-backend.ps1
```

默认访问地址：

- API 根地址：`http://127.0.0.1:8000`
- 文档地址：`http://127.0.0.1:8000/docs`

## 目录

```text
backend/
  app/
  docs/
  scripts/
  storage/
  tests/
```

## 配置说明

- 默认不放置 `.env` 时，后端直接使用 SQLite。
- 如需改用 MySQL，复制 `.env.example` 为 `.env` 后修改 `DATABASE_URL`。

## 交接文档

完整的后端交接说明见：

- [后端项目交接文档](D:/A西南石油/智慧油气田开发/backend/后端项目交接文档.md)

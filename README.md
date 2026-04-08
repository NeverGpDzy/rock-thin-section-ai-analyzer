# 岩石薄片智能分析系统

这个仓库现在已经整理成可联调的完整项目：

- 前端：React + Vite
- 后端：FastAPI + SQLAlchemy
- 默认本地数据库：SQLite
- 可选数据库：MySQL
- Agent：
  - 绑定图片后的图像分析链路已接到真实后端接口
  - 普通聊天依赖 `VITE_LLM_*` 配置；未配置时不影响图片分析链路

## 1. 当前默认行为

- 前端默认走真实后端，不再默认走 Mock。
- 后端如果没有 `backend/backend/.env`，会直接使用 SQLite：
  - 数据库文件：`backend/backend/rock_slice.db`
  - 存储目录：`backend/backend/storage`
- 如果保留了自己的 `frontend/.env.local`，其中的 LLM 配置仍然有效。
- 未配置 LLM 时：
  - 普通聊天不可用
  - 上传/选择图片后的分类、分割、Agent 图像分析仍可使用

## 2. 一次性准备环境

在仓库根目录执行：

```powershell
powershell -ExecutionPolicy Bypass -File .\setup-dev.ps1
```

这个脚本会做两件事：

1. 在仓库根目录创建 `.venv` 并安装后端依赖
2. 检查前端依赖；如果 `frontend/node_modules` 不存在则自动安装

如果你想强制重装前端依赖：

```powershell
powershell -ExecutionPolicy Bypass -File .\setup-dev.ps1 -ForceFrontendInstall
```

## 3. 一键启动联调

```powershell
powershell -ExecutionPolicy Bypass -File .\start-dev.ps1
```

这个脚本会打开两个 PowerShell 窗口，分别启动：

- 后端：`http://127.0.0.1:8000`
- 前端：`http://127.0.0.1:5173`

如果第一次启动前还没准备环境，可以直接：

```powershell
powershell -ExecutionPolicy Bypass -File .\start-dev.ps1 -EnsureSetup
```

## 4. 分别启动

### 启动后端

```powershell
powershell -ExecutionPolicy Bypass -File .\start-backend.ps1
```

说明：

- 启动前会自动初始化数据库和存储目录
- 默认开启 `--reload`
- 如需关闭热重载：

```powershell
powershell -ExecutionPolicy Bypass -File .\start-backend.ps1 -NoReload
```

### 启动前端

```powershell
powershell -ExecutionPolicy Bypass -File .\start-frontend.ps1
```

## 5. 不用脚本时的原生命令

### 后端

```powershell
.venv\Scripts\python.exe -m pip install -r .\backend\backend\requirements-dev.txt
Set-Location .\backend\backend
..\..\.venv\Scripts\python.exe scripts\init_db.py
..\..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

更稳妥的写法是直接用脚本；如果手动执行，注意当前目录必须是 `backend/backend`。

### 前端

```powershell
Set-Location .\frontend
npm install
npm run dev
```

## 6. MySQL 切换方式

如果你后面要把本地联调切到 MySQL：

1. 复制 `backend/backend/.env.example` 为 `backend/backend/.env`
2. 修改其中的 `DATABASE_URL`
3. 重新启动后端

只要 `backend/backend/.env` 存在，后端就会优先使用其中的配置。

## 7. 已打通的链路

- 注册、登录
- 获取/修改当前用户信息
- 图片上传、列表、详情、删除
- 占位矿物分类
- 占位鲕粒分割
- 绑定图片后的 Agent 分析链路

## 8. 验证命令

### 前端

```powershell
npm --prefix frontend run build
npm --prefix frontend run test
```

### 后端

```powershell
.venv\Scripts\python.exe -m pytest -q .\backend\backend
```

## 9. 后续接模型时怎么接

后端保留了现有占位推理位置，后续直接替换下面两个模块即可，不需要改前端接口：

- `backend/backend/app/inference/classifier.py`
- `backend/backend/app/inference/segmenter.py`

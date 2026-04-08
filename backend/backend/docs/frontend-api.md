# 前端对接接口说明

Base URL 默认使用：

```text
http://localhost:8000
```

统一前缀：

```text
/api
```

## 认证规则

- 登录成功后，从返回体 `data.access_token` 取 token。
- 需要登录的接口统一在请求头中带：

```http
Authorization: Bearer {access_token}
```

## 统一返回格式

成功返回：

```json
{
  "success": true,
  "message": "ok",
  "data": {}
}
```

失败返回：

```json
{
  "success": false,
  "code": 400,
  "message": "错误信息"
}
```

## 1. 用户模块

### 1.1 注册

- 方法：`POST`
- 路径：`/api/auth/register`
- 请求体：

```json
{
  "username": "demo_user",
  "password": "demo_pass_123",
  "nickname": "演示用户",
  "email": "demo@example.com"
}
```

- 返回 `data`：

```json
{
  "id": 1,
  "username": "demo_user",
  "nickname": "演示用户",
  "role": "user",
  "email": "demo@example.com",
  "is_active": true
}
```

### 1.2 登录

- 方法：`POST`
- 路径：`/api/auth/login`
- 请求体：

```json
{
  "username": "demo_user",
  "password": "demo_pass_123"
}
```

- 返回 `data`：

```json
{
  "access_token": "jwt-token",
  "token_type": "bearer"
}
```

### 1.3 获取当前用户

- 方法：`GET`
- 路径：`/api/users/me`
- 请求头：需要 `Authorization`

### 1.4 修改当前用户

- 方法：`PUT`
- 路径：`/api/users/me`
- 请求头：需要 `Authorization`
- 请求体：

```json
{
  "nickname": "新昵称",
  "email": "new@example.com",
  "password": "new_password_123"
}
```

说明：
- 字段都可选。
- 只传需要修改的字段即可。

## 2. 图片模块

### 2.1 上传图片

- 方法：`POST`
- 路径：`/api/images/upload`
- 请求头：需要 `Authorization`
- Content-Type：`multipart/form-data`
- 字段：
  - `file`: 图片文件

- 返回 `data`：

```json
{
  "image": {
    "id": 1,
    "file_name": "sample.jpg",
    "origin_url": "/storage/originals/1/xxx.jpg",
    "thumb_url": "/storage/thumbnails/1/xxx_thumb.jpg",
    "width": 256,
    "height": 256,
    "file_size": 1650,
    "upload_time": "2026-04-07T12:00:00",
    "uploader": {
      "id": 1,
      "username": "demo_user",
      "nickname": "演示用户",
      "role": "user"
    }
  },
  "classification": null,
  "segmentation": null
}
```

### 2.2 图片列表

- 方法：`GET`
- 路径：`/api/images`
- 请求头：需要 `Authorization`
- 查询参数：
  - `page`: 页码，默认 `1`
  - `page_size`: 每页数量，默认 `10`

- 返回 `data`：

```json
{
  "items": [
    {
      "id": 1,
      "file_name": "sample.jpg",
      "origin_url": "/storage/originals/1/xxx.jpg",
      "thumb_url": "/storage/thumbnails/1/xxx_thumb.jpg",
      "width": 256,
      "height": 256,
      "file_size": 1650,
      "upload_time": "2026-04-07T12:00:00",
      "uploader": {
        "id": 1,
        "username": "demo_user",
        "nickname": "演示用户",
        "role": "user"
      },
      "classification_status": "success",
      "segmentation_status": "pending"
    }
  ],
  "total": 1,
  "page": 1,
  "page_size": 10
}
```

状态值说明：
- `pending`
- `running`
- `success`
- `failed`

### 2.3 图片详情

- 方法：`GET`
- 路径：`/api/images/{image_id}`
- 请求头：需要 `Authorization`

- 返回 `data`：

```json
{
  "image": {
    "id": 1,
    "file_name": "sample.jpg",
    "origin_url": "/storage/originals/1/xxx.jpg",
    "thumb_url": "/storage/thumbnails/1/xxx_thumb.jpg",
    "width": 256,
    "height": 256,
    "file_size": 1650,
    "upload_time": "2026-04-07T12:00:00",
    "uploader": {
      "id": 1,
      "username": "demo_user",
      "nickname": "演示用户",
      "role": "user"
    }
  },
  "classification": {
    "id": 1,
    "status": "success",
    "predicted_class": "橄榄石",
    "confidence": 0.82,
    "model_version": "placeholder-classifier-v1",
    "error_message": null
  },
  "segmentation": {
    "id": 1,
    "status": "success",
    "mask_url": "/storage/masks/1/xxx_mask.png",
    "overlay_url": "/storage/overlays/1/xxx_overlay.png",
    "grain_count": 4,
    "area_ratio": 0.31,
    "model_version": "placeholder-segmenter-v1",
    "error_message": null
  }
}
```

### 2.4 删除图片

- 方法：`DELETE`
- 路径：`/api/images/{image_id}`
- 请求头：需要 `Authorization`

说明：
- 当前为逻辑删除。
- 删除后该图片不会再出现在列表中。

## 3. 分类模块

### 3.1 触发分类

- 方法：`POST`
- 路径：`/api/images/{image_id}/classification`
- 请求头：需要 `Authorization`

- 返回 `data`：

```json
{
  "id": 1,
  "status": "success",
  "predicted_class": "橄榄石",
  "confidence": 0.82,
  "model_version": "placeholder-classifier-v1",
  "error_message": null
}
```

### 3.2 查询分类结果

- 方法：`GET`
- 路径：`/api/images/{image_id}/classification`
- 请求头：需要 `Authorization`

说明：
- 如果该图片还没执行过分类，`data` 为 `null`。

## 4. 分割模块

### 4.1 触发分割

- 方法：`POST`
- 路径：`/api/images/{image_id}/segmentation`
- 请求头：需要 `Authorization`

- 返回 `data`：

```json
{
  "id": 1,
  "status": "success",
  "mask_url": "/storage/masks/1/xxx_mask.png",
  "overlay_url": "/storage/overlays/1/xxx_overlay.png",
  "grain_count": 4,
  "area_ratio": 0.31,
  "model_version": "placeholder-segmenter-v1",
  "error_message": null
}
```

### 4.2 查询分割结果

- 方法：`GET`
- 路径：`/api/images/{image_id}/segmentation`
- 请求头：需要 `Authorization`

说明：
- 如果该图片还没执行过分割，`data` 为 `null`。

## 5. 前端联调约定

- 图片展示时优先使用 `thumb_url` 做列表缩略图。
- 点击图片详情时使用 `origin_url` 查看原图。
- 分割结果展示使用 `overlay_url`，如需要二值掩膜再使用 `mask_url`。
- 列表页推荐直接显示 `classification_status` 和 `segmentation_status`。
- 详情页如果 `classification` 或 `segmentation` 为 `null`，前端显示“未分析”即可。

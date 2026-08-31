# 相机标定参数接口文档

本文档约定前端与后端之间的相机标定参数接口。前端录入一组标定参数后提交给后端保存；前端也可拉取后端已存储的多组标定参数，用于列表与详情展示。

- 协议：HTTP / HTTPS
- 数据格式：`application/json; charset=utf-8`
- 字符编码：UTF-8
- 时间格式：ISO 8601，UTC，例如 `2026-08-31T03:35:00Z`
- 矩阵约定：与 OpenCV 一致，行优先。相机内参为 `3×3`，畸变系数为长度为 4 / 5 / 8 / 12 / 14 的一维数组

Base URL 由部署环境决定，下文路径均相对于 Base URL。建议：

```
{BASE_URL}/api/v1
```

---

## 1. 统一响应结构

所有接口均返回如下 JSON 结构：

```json
{
  "code": 0,
  "message": "ok",
  "data": {}
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `code` | `int` | 业务状态码。`0` 表示成功，非 `0` 表示失败 |
| `message` | `string` | 提示信息。失败时为可读错误原因 |
| `data` | `object` / `array` / `null` | 业务数据。失败时可为 `null` |

### 1.1 错误码

| code | HTTP 状态码 | 说明 |
| --- | --- | --- |
| `0` | 200 | 成功 |
| `40001` | 400 | 请求体缺失或 JSON 无法解析 |
| `40002` | 400 | 字段校验失败（缺必填、类型错误、矩阵尺寸不合法等） |
| `40003` | 409 | 同名标定组已存在（`name` 在系统内唯一） |
| `40401` | 404 | 标定组不存在 |
| `50000` | 500 | 服务端内部错误 |

校验失败时，`data` 可带上字段级错误，便于前端高亮表单：

```json
{
  "code": 40002,
  "message": "字段校验失败",
  "data": {
    "errors": [
      {
        "field": "cameras[0].cameraMatrix",
        "reason": "必须为 3x3 数值矩阵"
      }
    ]
  }
}
```

---

## 2. 数据模型

### 2.1 标定组 `CalibrationGroup`

一组标定参数对应一次录入结果。单目为 1 个相机；双目为 2 个相机，并可附带立体外参。

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | 返回必填 | 后端生成的唯一 ID，建议 UUID |
| `name` | `string` | 录入必填 | 标定组名称，前端展示用，系统内唯一。长度 1–64 |
| `cameraModel` | `string` | 录入必填 | 相机模型。见下方枚举 |
| `imageWidth` | `int` | 录入必填 | 标定图像宽度，像素。`> 0` |
| `imageHeight` | `int` | 录入必填 | 标定图像高度，像素。`> 0` |
| `cameras` | `CameraIntrinsics[]` | 录入必填 | 相机列表。单目长度 = 1；双目长度 = 2 |
| `stereo` | `StereoExtrinsics` / `null` | 条件必填 | 双目时必填；单目时为 `null` 或不传 |
| `rms` | `number` / `null` | 否 | 整体重投影误差 RMS，越小越好 |
| `isActive` | `boolean` | 否 | 是否为当前启用组。默认 `false`。同一时刻最多一组为 `true` |
| `remark` | `string` | 否 | 备注，最长 256 |
| `createdAt` | `string` | 返回必填 | 创建时间 |
| `updatedAt` | `string` | 返回必填 | 最近更新时间 |

`cameraModel` 枚举：

| 值 | 含义 | `cameras` 数量 | `stereo` |
| --- | --- | --- | --- |
| `mono` | 单目 | 1 | 不传 / `null` |
| `stereo` | 双目 | 2 | 必填 |

### 2.2 单相机内参 `CameraIntrinsics`

与 OpenCV `calibrateCamera` 输出对齐，便于前端直接填表或粘贴标定结果。

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `cameraId` | `string` | 是 | 相机标识，组内唯一。单目建议 `cam0`；双目建议 `left` / `right` |
| `label` | `string` | 否 | 展示名称，如「左相机」。最长 32 |
| `cameraMatrix` | `number[3][3]` | 是 | 内参矩阵 K |
| `distCoeffs` | `number[]` | 是 | 畸变系数 |
| `rms` | `number` / `null` | 否 | 该相机重投影误差 |

**内参矩阵 K：**

```
[ fx,  0, cx ]
[  0, fy, cy ]
[  0,  0,  1 ]
```

| 元素 | 含义 | 约束 |
| --- | --- | --- |
| `fx`, `fy` | 焦距（像素） | `> 0` |
| `cx`, `cy` | 主点（像素） | 通常在图像范围内，不强制 |
| `K[2][0]`, `K[2][1]`, `K[2][2]` | 齐次行 | 必须为 `0, 0, 1` |
| `K[0][1]` | 倾斜因子 | 允许非 0，默认 0 |

**畸变系数 `distCoeffs`：**

按 OpenCV 顺序，只传实际使用的前若干项：

| 长度 | 系数 | 模型 |
| --- | --- | --- |
| 4 | `k1, k2, p1, p2` | 径向 2 项 + 切向 |
| 5 | `k1, k2, p1, p2, k3` | 常用 |
| 8 | `k1, k2, p1, p2, k3, k4, k5, k6` | 有理模型 |
| 12 | 上述 8 项 + `s1, s2, s3, s4` | 薄棱镜 |
| 14 | 上述 12 项 + `τx, τy` | 倾斜传感器 |

前端展示时，可按长度把数组拆成带标签的表单项；未使用的高阶项不必传。

### 2.3 双目外参 `StereoExtrinsics`

描述右相机相对左相机的位姿，与 OpenCV `stereoCalibrate` 对齐。旋转可用 `3×3` 矩阵或 Rodrigues 向量，二者至少传一种；都传时以后端校验一致为准，不一致则返回 `40002`。

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `R` | `number[3][3]` / `null` | 与 `rvec` 二选一 | 旋转矩阵 |
| `rvec` | `number[3]` / `null` | 与 `R` 二选一 | Rodrigues 旋转向量 |
| `T` | `number[3]` | 是 | 平移向量，单位毫米（mm） |
| `rms` | `number` / `null` | 否 | 立体标定 RMS |

平移单位固定为毫米，避免前后端混用米 / 毫米。

---

## 3. 接口一：录入标定参数

前端在表单中录入（或从标定程序粘贴）一组参数后，调用本接口写入后端。

```
POST /api/v1/calibrations
```

### 3.1 请求

Header：

```
Content-Type: application/json
```

Body 为不含 `id` / `createdAt` / `updatedAt` 的标定组。`isActive` 为 `true` 时，后端将把其它组的 `isActive` 置为 `false`。

**单目示例：**

```json
{
  "name": "工位A-相机1-20260831",
  "cameraModel": "mono",
  "imageWidth": 1920,
  "imageHeight": 1080,
  "cameras": [
    {
      "cameraId": "cam0",
      "label": "主相机",
      "cameraMatrix": [
        [1200.12, 0, 960.05],
        [0, 1198.88, 540.31],
        [0, 0, 1]
      ],
      "distCoeffs": [-0.21, 0.08, 0.001, -0.0005, -0.012],
      "rms": 0.18
    }
  ],
  "stereo": null,
  "rms": 0.18,
  "isActive": true,
  "remark": "更换镜头后重标"
}
```

**双目示例：**

```json
{
  "name": "工位B-双目-20260831",
  "cameraModel": "stereo",
  "imageWidth": 1280,
  "imageHeight": 720,
  "cameras": [
    {
      "cameraId": "left",
      "label": "左相机",
      "cameraMatrix": [
        [805.2, 0, 640.1],
        [0, 804.7, 360.4],
        [0, 0, 1]
      ],
      "distCoeffs": [-0.12, 0.04, 0, 0, 0]
    },
    {
      "cameraId": "right",
      "label": "右相机",
      "cameraMatrix": [
        [806.0, 0, 639.8],
        [0, 805.1, 359.9],
        [0, 0, 1]
      ],
      "distCoeffs": [-0.11, 0.03, 0, 0, 0]
    }
  ],
  "stereo": {
    "R": [
      [0.9999, -0.008, 0.012],
      [0.0081, 0.9999, -0.003],
      [-0.0119, 0.0031, 0.9999]
    ],
    "T": [-120.05, 0.32, 1.18],
    "rms": 0.22
  },
  "rms": 0.22,
  "isActive": false,
  "remark": ""
}
```

### 3.2 服务端校验

1. `name` 非空、长度 ≤ 64，且不与已有组重名。
2. `cameraModel` 只能是 `mono` / `stereo`。
3. `imageWidth`、`imageHeight` 为正整数。
4. `cameras` 数量必须与 `cameraModel` 匹配；`cameraId` 组内不重复。
5. 每个 `cameraMatrix` 为 `3×3` 数值，最后一行为 `[0, 0, 1]`，`fx > 0` 且 `fy > 0`。
6. 每个 `distCoeffs` 长度为 4 / 5 / 8 / 12 / 14，元素均为数值。
7. `stereo`：`cameraModel = stereo` 时必填，且 `T` 长度为 3；`R` 与 `rvec` 至少提供一个。
8. 双目时 `cameras[].cameraId` 必须恰好为 `left` 与 `right`。

### 3.3 成功响应

HTTP `200`：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "id": "7c2f1a8e-4b3d-4e9a-9c11-0a1b2c3d4e5f",
    "name": "工位A-相机1-20260831",
    "cameraModel": "mono",
    "imageWidth": 1920,
    "imageHeight": 1080,
    "cameras": [
      {
        "cameraId": "cam0",
        "label": "主相机",
        "cameraMatrix": [
          [1200.12, 0, 960.05],
          [0, 1198.88, 540.31],
          [0, 0, 1]
        ],
        "distCoeffs": [-0.21, 0.08, 0.001, -0.0005, -0.012],
        "rms": 0.18
      }
    ],
    "stereo": null,
    "rms": 0.18,
    "isActive": true,
    "remark": "更换镜头后重标",
    "createdAt": "2026-08-31T03:35:00Z",
    "updatedAt": "2026-08-31T03:35:00Z"
  }
}
```

前端可用返回的完整对象直接刷新本地列表，无需再请求一次列表接口。

---

## 4. 接口二：获取已存标定参数

前端进入标定管理页时调用，后端返回已保存的若干组参数 JSON，供列表与详情展示。

```
GET /api/v1/calibrations
```

### 4.1 查询参数

| 参数 | 类型 | 必填 | 默认 | 说明 |
| --- | --- | --- | --- | --- |
| `cameraModel` | `string` | 否 | 全部 | 按 `mono` / `stereo` 过滤 |
| `isActive` | `boolean` | 否 | 全部 | `true` 只返回当前启用组 |
| `keyword` | `string` | 否 | 无 | 按 `name`、`remark` 模糊搜索 |

列表规模通常较小（几组到几十组），本接口一次返回全部匹配结果，不做分页。若后续数据量增大，再扩展 `page` / `pageSize`。

### 4.2 成功响应

`data.list` 按 `updatedAt` 降序。每项字段与录入接口返回的标定组一致，前端可直接渲染表格，点击某一行即可展开完整矩阵。

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "total": 2,
    "list": [
      {
        "id": "7c2f1a8e-4b3d-4e9a-9c11-0a1b2c3d4e5f",
        "name": "工位A-相机1-20260831",
        "cameraModel": "mono",
        "imageWidth": 1920,
        "imageHeight": 1080,
        "cameras": [
          {
            "cameraId": "cam0",
            "label": "主相机",
            "cameraMatrix": [
              [1200.12, 0, 960.05],
              [0, 1198.88, 540.31],
              [0, 0, 1]
            ],
            "distCoeffs": [-0.21, 0.08, 0.001, -0.0005, -0.012],
            "rms": 0.18
          }
        ],
        "stereo": null,
        "rms": 0.18,
        "isActive": true,
        "remark": "更换镜头后重标",
        "createdAt": "2026-08-31T03:35:00Z",
        "updatedAt": "2026-08-31T03:35:00Z"
      },
      {
        "id": "a91b0c2d-1111-2222-3333-444455556666",
        "name": "工位B-双目-20260831",
        "cameraModel": "stereo",
        "imageWidth": 1280,
        "imageHeight": 720,
        "cameras": [
          {
            "cameraId": "left",
            "label": "左相机",
            "cameraMatrix": [
              [805.2, 0, 640.1],
              [0, 804.7, 360.4],
              [0, 0, 1]
            ],
            "distCoeffs": [-0.12, 0.04, 0, 0, 0],
            "rms": null
          },
          {
            "cameraId": "right",
            "label": "右相机",
            "cameraMatrix": [
              [806.0, 0, 639.8],
              [0, 805.1, 359.9],
              [0, 0, 1]
            ],
            "distCoeffs": [-0.11, 0.03, 0, 0, 0],
            "rms": null
          }
        ],
        "stereo": {
          "R": [
            [0.9999, -0.008, 0.012],
            [0.0081, 0.9999, -0.003],
            [-0.0119, 0.0031, 0.9999]
          ],
          "rvec": null,
          "T": [-120.05, 0.32, 1.18],
          "rms": 0.22
        },
        "rms": 0.22,
        "isActive": false,
        "remark": "",
        "createdAt": "2026-08-30T10:00:00Z",
        "updatedAt": "2026-08-30T10:00:00Z"
      }
    ]
  }
}
```

无数据时仍返回成功：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "total": 0,
    "list": []
  }
}
```

### 4.3 前端展示建议

列表列建议：

| 列 | 取值 |
| --- | --- |
| 名称 | `name` |
| 类型 | `cameraModel`：`mono` → 单目，`stereo` → 双目 |
| 分辨率 | `{imageWidth} × {imageHeight}` |
| RMS | `rms`，保留 3 位小数；`null` 显示 `-` |
| 启用 | `isActive` |
| 更新时间 | `updatedAt` 转为本地时区 |
| 备注 | `remark` |

详情弹窗 / 侧栏直接展示 `cameras[].cameraMatrix`、`distCoeffs`，双目再展示 `stereo.R` 与 `stereo.T`。

---

## 5. 前后端职责

| 环节 | 前端 | 后端 |
| --- | --- | --- |
| 录入 | 表单收集并做基础校验（必填、数字、3×3） | 完整校验、落库、生成 `id` 与时间戳 |
| 启用组 | 提交 `isActive: true` | 保证全局最多一组启用 |
| 列表 | 调用 GET，按 `list` 渲染 | 按更新时间倒序返回完整 JSON |
| 错误 | 用 `code` + `message` + `errors` 提示 | 不返回 200 且 `code != 0` 的混用（失败时 HTTP 用上表状态码） |

---

## 6. 调用时序

```
前端录入页                         后端
    |                               |
    |  POST /api/v1/calibrations    |
    |  { name, cameras, ... }       |
    |------------------------------>|
    |                               | 校验并保存
    |  { code:0, data:{ id, ... }}  |
    |<------------------------------|
    |                               |
前端列表页                         后端
    |                               |
    |  GET /api/v1/calibrations     |
    |------------------------------>|
    |  { code:0, data:{ total, list }}
    |<------------------------------|
    |  渲染表格 / 展开矩阵详情        |
```

---

## 7. 后续可扩展（本期不实现）

以下接口不在本次对接范围，仅作预留，避免前端提前依赖：

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| `GET` | `/api/v1/calibrations/{id}` | 按 ID 取单组详情 |
| `PUT` | `/api/v1/calibrations/{id}` | 修改已有组 |
| `DELETE` | `/api/v1/calibrations/{id}` | 删除一组 |
| `PATCH` | `/api/v1/calibrations/{id}/active` | 单独切换启用组 |

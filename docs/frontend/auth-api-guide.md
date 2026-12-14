# 注册登录接口对接说明（给前端组员）

> 用途：并行开发注册/登录页面时的接口参考。**当前接口尚未实现**，字段以本说明为准；后端实现联调时会逐条给出真实响应。
> 通用约定：请求与响应都是 JSON；Content-Type 为 `application/json`；写接口需带同源 Origin（浏览器 fetch 自动携带）。
> 完整方案见 `moowork-kit/docs/development/07-认证与账号体系.md`。

## 0. 接口总览

| 接口 | 方法 | 用途 | 登录态 |
| --- | --- | --- | --- |
| `/api/auth/register` | POST | 注册（成功后自动登录） | 否 |
| `/api/auth/login` | POST | 登录 | 否 |
| `/api/auth/logout` | POST | 注销（只退出当前会话，不删数据） | 是 |
| `/api/auth/session` | GET | 页面加载时查询登录状态 | 均可 |
| `/api/auth/import-device` | POST | 把本机未登录时的数据导入账号 | 是 |
| `/api/auth/profile` | POST | 修改个人资料（用户名/邮箱/生日/性别/城市/学校） | 是 |
| `/api/auth/avatar` | GET / POST / DELETE | 读取 / 上传（JSON dataUrl，≤2MB，JPG/PNG/WebP）/ 移除头像 | 是 |

## 1. 注册

**请求**
```json
POST /api/auth/register
{ "username": "wangpr", "password": "mypassword123", "email": "wangpr@example.com" }
```

字段规则：username 3-32 字符（字母数字、下划线、连字符，不区分大小写）；password **6-128 字符**；email 可选。

**成功响应（201）**
```json
{
  "user": { "id": "a1b2c3d4-...", "username": "wangpr", "email": "wangpr@example.com", "createdAt": "2026-12-11T12:00:00.000Z" },
  "authenticated": true
}
```
成功同时服务器下发 `Set-Cookie: cr_session=...`（HttpOnly，前端 JS 读不到，也不用读——之后所有请求浏览器自动携带）。

**失败响应**
```json
{ "error": "这个用户名已被使用，请换一个。", "code": "USERNAME_TAKEN" }
{ "error": "请检查用户名或密码格式。", "code": "VALIDATION" }
```

## 2. 登录

**请求**
```json
POST /api/auth/login
{ "username": "wangpr", "password": "mypassword123" }
```

**成功响应（200）**（结构同注册）+ `Set-Cookie: cr_session`

**失败响应**
```json
{ "error": "用户名或密码不正确。", "code": "INVALID_CREDENTIALS" }
{ "error": "尝试次数过多，请 15 分钟后再试。", "code": "RATE_LIMITED" }
```
注意：用户名不存在和密码错误返回**完全一样**的提示（防止别人试探哪些用户名已注册）。

## 3. 注销

```json
POST /api/auth/logout
{}
```
成功：`200 { "ok": true }`，服务器清掉 `cr_session` Cookie。

## 4. 会话查询（页面加载时先调这个）

```json
GET /api/auth/session
```
成功（已登录）：
```json
{ "authenticated": true, "user": { "id": "a1b2c3d4-...", "username": "wangpr", "email": "wangpr@example.com" } }
```
成功（未登录）：
```json
{ "authenticated": false }
```
**注意**：未登录也返回 200 而不是 401——不要用状态码判断，用 `authenticated` 字段。

## 5. 设备数据导入（待团队确认后开放）

**当前状态**：接口尚未实现，调用返回 `501 { "error": "该功能待团队确认后开放。", "code": "NOT_IMPLEMENTED" }`。安全方案（验证设备真实归属）评审通过后再联调，前端可先隐藏入口。

```json
POST /api/auth/import-device
{ "deviceId": "<服务端在未登录响应头 X-Device-Id 中给出的值>" }
```
开放后行为：成功 `200 { "imported": true }`；账号已有数据 `409 { "error": "账号已有数据，如需导入请先初始化账号数据。", "code": "DEVICE_IMPORT_CONFLICT" }`。

## 6. 异常状态速查表

| HTTP | 含义 | 页面处理建议 |
| --- | --- | --- |
| 400 VALIDATION | 字段格式不对 | 表单内联提示具体字段 |
| 401 INVALID_CREDENTIALS | 账号或密码错 | 表单顶部统一提示，不清空密码框 |
| 409 USERNAME_TAKEN | 用户名被占用 | 用户名输入框下方提示 |
| 429 RATE_LIMITED | 尝试太频繁 | 禁用登录按钮 15 分钟并倒计时 |
| 403 | Origin 不符（理论上浏览器不会遇到） | 提示刷新页面 |
| 500/503 | 服务端故障 | 提示稍后重试，保留用户输入 |
| 501 NOT_IMPLEMENTED | 功能待团队确认后开放（修改密码/设备导入） | 隐藏入口或提示"即将开放" |

## 7. 登录跳转逻辑（建议）

1. 打开需要登录才能用的功能时：先 `GET /api/auth/session`。
2. `authenticated: false` → 显示登录/注册弹窗（或跳登录页），**记录当前想去的页面地址**。
3. 登录/注册成功 → 回到刚才想去的页面；未登录状态下用户产生的设备数据提示可导入（见 §5，等产品确认交互）。
4. 各页顶部用户区：未登录显示"登录 / 注册"；已登录显示用户名，点击提供"注销"。
5. 注销成功后回到首页并刷新数据。
6. **账号切换必须重载页面数据**：收藏/简历版本/申请记录目前存本机浏览器（localStorage），需按账号作用域隔离，方案见 [localstorage-account-scoping.md](localstorage-account-scoping.md)（前端协调任务）。

## 8. 联调时请验证的异常场景

- 重复提交注册（连点两次按钮）→ 只成功一次，第二次 409。
- 登录失败后输入框内容不丢失；5 次失败后 429。
- 未登录状态浏览岗位/经历数据（游客模式，见产品决策）行为正常。
- 登录后刷新页面 → session 保持；注销后刷新 → 回到未登录。

## 9. 个人资料与头像（我的账号页）

`GET /api/auth/session`、注册、登录返回的 `user` 字段：

```json
{
  "id": "uuid",
  "username": "gracie",
  "email": "name@example.com",
  "createdAt": "2026-12-14T10:00:00.000Z",
  "birthday": "2004-05-20",
  "gender": "female",
  "city": "广州",
  "school": "中山大学",
  "avatarUpdatedAt": "2026-12-14T10:05:00.000Z"
}
```

- `birthday` 为 `YYYY-MM-DD` 或 `null`（年龄由前端按生日自动计算，不单独存储）；`gender` 取值 `female / male / other / null`；`city`、`school` 为空字符串表示未填。
- `avatarUpdatedAt` 为 `null` 表示未上传头像（前端显示用户名首字母圆形头像）；有值时用 `/api/auth/avatar?v=<avatarUpdatedAt>` 作为图片地址。

### 修改资料 `POST /api/auth/profile`

请求：`{ "username": "新用户名", "email": "", "birthday": "2004-05-20", "gender": "female", "city": "广州", "school": "中山大学" }`（需登录）。

- 成功 `200 { "ok": true, "user": {...} }`。
- 用户名规则不变（3–32 位字母、数字、下划线或连字符），**改名后旧用户名立即失效**，会话保持有效；改成别人占用的用户名返回 `409 USERNAME_TAKEN`。
- 生日晚于今天或早于 1940 年返回 `400 VALIDATION`。

### 头像 `GET / POST / DELETE /api/auth/avatar`

- `POST`：`{ "dataUrl": "data:image/png;base64,..." }`，仅接受 `image/png`、`image/jpeg`、`image/webp`，解码后不超过 2 MB（请求体上限 3 MB），并校验文件魔数；成功返回 `{ "ok": true, "user": {...} }`（`avatarUpdatedAt` 更新）。
- `GET`：返回图片字节，`Content-Type` 为对应图片类型；未登录 401，无头像 404。
- `DELETE`：删除头像并把 `avatarUpdatedAt` 置为 `null`，返回 `{ "ok": true, "user": {...} }`。

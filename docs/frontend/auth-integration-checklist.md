# 注册登录前后端联调测试清单

> 用途：前端组员（A）联调注册登录页面时逐项打勾；后端由 B 提供真实接口（分支 `feat/auth-account-backend`）。
> 环境：本地预览 `node scripts/preview-career-profile.mjs 18800 <数据目录>`，接口基址 `http://127.0.0.1:18800`。
> 约定：所有写接口需带 `origin: http://127.0.0.1:18800`（浏览器 fetch 自动携带）；密码最少 12 位。

## A. 接口逐项联调

| # | 用例 | 预期 | 实测 |
| --- | --- | --- | --- |
| 1 | 注册：合法用户名+12 位密码 | 201，返回 user，浏览器收到 `cr_session` Cookie | ☐ |
| 2 | 注册：密码 11 位 | 400，错误信息"密码长度需为 12 至 128 位" | ☐ |
| 3 | 注册：用户名含中文/空格 | 400，提示用户名规则 | ☐ |
| 4 | 注册：已存在用户名（换个大小写） | 409 USERNAME_TAKEN | ☐ |
| 5 | 注册：连点两次注册按钮 | 第一次 201、第二次 409，无重复账号 | ☐ |
| 6 | 登录：正确账号密码 | 200，返回 user，收到新 Cookie | ☐ |
| 7 | 登录：错误密码 | 401，提示"用户名或密码不正确"（不区分哪个错） | ☐ |
| 8 | 登录：连续错 5 次 | 第 6 次 429 RATE_LIMITED，页面禁用按钮并提示 | ☐ |
| 9 | 会话查询：已登录 | 200 `authenticated:true` + user 信息 | ☐ |
| 10 | 会话查询：未登录 | 200 `authenticated:false`（**不是 401**，页面按字段判断） | ☐ |
| 11 | 注销 | 200，之后会话查询为 false | ☐ |
| 12 | 修改密码/设备导入接口（若页面有入口） | 501 NOT_IMPLEMENTED，页面隐藏入口或提示"即将开放" | ☐ |

## B. 页面行为联调

| # | 用例 | 预期 |
| --- | --- | --- |
| 13 | 未登录打开岗位/经历页 | 游客政策允许的范围正常显示；需登录的操作给出登录引导 |
| 14 | 登录成功后跳转 | 回到登录前想去的页面，数据为该账号数据 |
| 15 | 刷新页面 | 登录态保持，数据不丢 |
| 16 | 注销后刷新 | 回到未登录视图，**看不到账号数据**（可看到设备/游客数据） |
| 17 | 同浏览器切换账号 A→B | B 看不到 A 的简历/收藏/版本/申请（localStorage 隔离方案见 [localstorage-account-scoping.md](localstorage-account-scoping.md)） |
| 18 | 两账号互切 3 次 | 每次数据与账号一致，无串数据、无丢失 |
| 19 | 登录接口报错时 | 输入内容不丢失；429 时按钮倒计时禁用 |

## C. 数据隔离联调（与 B 配合）

| # | 用例 | 预期 |
| --- | --- | --- |
| 20 | 甲上传简历/建经历 → 乙登录 | 乙看不到甲的任何内容 |
| 21 | 甲发起搜岗 → 乙岗位目录 | 乙目录不含甲的私人匹配结果 |
| 22 | 注销后旧页面残留数据 | 刷新后不显示账号数据（前端需重载） |

## D. 联调小抄（浏览器控制台可直接执行）

```js
// 注册
await fetch('/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ username: 'testuser1', password: 'password123456' }) }).then(r => r.json());
// 登录
await fetch('/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ username: 'testuser1', password: 'password123456' }) }).then(r => r.json());
// 会话状态
await fetch('/api/auth/session').then(r => r.json());
// 注销
await fetch('/api/auth/logout', { method: 'POST' }).then(r => r.json());
```

## E. 联调环境注意

- 本地预览"未登录"会回退到设备身份（能看到设备自己的数据，不是账号数据）；生产无身份请求由网关兜底——联调时不要误判为越权。
- 联调中发现的任何与本文档不符的响应，先记录实际响应原文，再与 B 对契约。
- 完成后把本清单打勾结果回传给 B 归档。

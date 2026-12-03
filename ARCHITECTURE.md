# 系统架构

## 前端

无前端框架。使用原生 HTML、CSS、JavaScript、Canvas 2D、Dialog 与 Fetch API。构建脚本将样式、脚本、种子数据和河岸 JPEG 内联到 HTML。封面动效由 `river-motion.js` 执行。浏览器通过 `localStorage` 分别保存收藏和动效偏好。

| 文件 | 职责 |
| --- | --- |
| `index.html`、`style.css` | 首屏、工作台、来源说明、我的简历、生成器与响应式样式 |
| `app.js` | 读取岗位、查询、筛选、排序、收藏、详情、结果和数据日期 |
| `resume-ui.js` | 简历上传、摘要、素材、分类及岗位素材组合 |
| `resume-builder-ui.js`、`resume-point.mjs` | 模板管理、岗位/素材选择、密钥设置、关键词预览、编辑及 DOCX 下载 |
| `river-motion.js` | Canvas 图像条采样位移和动效控制 |
| `build.mjs` | 组装内联页面、打包 XML 处理模块、生成 Worker 与可选离线页 |

## 后端和数据流

后端是 Cloudflare Worker ES Module。Sites 管理发布、域名与访问门禁，注入用户身份、R2 和运行时 secrets。应用路由位于 `worker.mjs`，持久化由 R2 JSON 对象和条件写实现，无 D1、SQL ORM 或外部数据库客户端。

```mermaid
flowchart LR
  B["浏览器工作台"] --> W["Sites Worker"]
  M["云端检索任务／MCP 客户端"] --> W
  W --> R["R2 岗位、资料、模板和密钥封装"]
  W --> D["DeepSeek 官方 API"]
  W --> O["原 Word 模板排版并下载"]
```

页面初次渲染使用内嵌种子，再获取 `/api/jobs`。无 R2 岗位对象时返回种子，版本迁移时按 ID 和核验日期合并。实际岗位新旧和当前录用状态由来源核验决定。

| 方法和路径 | 实现 |
| --- | --- |
| `GET /` | 返回内联页面 |
| `GET /api/jobs` | 返回岗位集合和 revision |
| `GET /api/resume` | 获取登录用户简历概要、附件元数据、素材和岗位组合 |
| `PUT /api/resume` | multipart 更新简历、素材、删除素材或保存组合，校验 Origin 和 revision |
| `GET /api/resume/file` | 登录后下载当前 PDF |
| `GET /api/resume-builder` | 当前账号的模板列表和 DeepSeek 设置状态 |
| `GET /api/resume-builder/sample` | 下载内置模板 |
| `POST /api/resume-builder/upload?name=…` | 保存 Word 模板二进制 |
| `POST /api/resume-builder/remove` | 移除账号选定的模板 |
| `POST /api/resume-builder/settings/deepseek` | 验证并加密保存密钥，传 `key:null` 移除 |
| `POST /api/resume-builder/draft` | 提炼 JD 重点、依据真实素材写经历、对未生成条目尝试补写 |
| `POST /api/resume-builder/export` | 生成并返回 Word 二进制，原模板保留在模板库 |
| `POST /mcp` | 工具发现、读取岗位、按 revision 增量写岗位 |

DeepSeek 调用使用站点 secret 或账号密钥。JSON 输出经素材 ID 和数字检查。应用以原始职责、要求、优先条件和公开摘要为依据，原有建议作为可选参考。未成功补写的素材明确显示，其余有效草稿可保留。Word 使用 DOCX/OOXML 结构，`fflate` 负责解压与压缩，`@xmldom/xmldom` 解析 XML，`esbuild` 构建模块。既有正文占位符模板也兼容。

## 已知边界

- 部分网页受登录、动态加载或来源撤稿影响，只能保留已核验摘要。通用爬虫、自动投递、独立队列和门户账号同步均未实现。
- 匹配分由入库数据定值提供。更新 PDF 不自动提取文字，更新资料也不会立即重算全部历史岗位。
- Word 对常见原生段落、列表与栏位已有支持。复杂文本框、嵌入对象、宏或跨页细节需要逐模板验证，扫描件和 OCR 不在本版。
- AI 输出需人工复核。素材不足时仍可能漏项或方向偏差。对外发送筛选后的文字素材，现有邮箱/手机号过滤无法覆盖所有身份信息。
- 关键文档以单对象条件写保存。浏览器收藏不随账号同步，岗位数据暂无独立审计事件表和可查询历史版本。
- 网站门禁由 Sites 执行。代码对部分读路由和 MCP 缺少额外应用层鉴权，绕过可信网关直接开放 Worker 将使资料和写入接口暴露。

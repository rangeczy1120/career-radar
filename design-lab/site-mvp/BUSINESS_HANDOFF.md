# 视觉交付 → 业务团队交接说明（2026-12-10）

> 本分支定位：**只完成视觉设计交付**。真实业务接入、AI 能力、申请/版本等新增功能由业务团队在独立分支完成。
> 视觉基准：`f96f508` / Tag `integrated-visual-20261210`；交付分支 `deliver/moowork-visual-delivery-20261210`。
> 业务实验分支：`experiment/moowork-business-integration`（未完成、未经业务验收，**不要直接合并进视觉交付**）。

## 1. 当前交付状态

| 页面 | 视觉状态 | 数据状态 | 可交给业务的入口 |
|---|---|---|---|
| 首页 `index.html` | 最终冻结 | 静态摄影与文案 | 六段场景、导航、画廊 |
| 经历库 `experience.html` | 最终冻结 | 示例 `EXPERIENCES` | 列表/详情/事实表/材料/编辑表单视觉 |
| 岗位探索 `jobs.html` | 最终冻结 | 示例 `JOBS` | 发现/搜索/详情/来源核验/收藏视觉 |
| AI 简历 `resume.html` | 最终冻结 | 内联示例简历 | 三栏工作台、AI 建议、素材/模板视觉 |
| 简历管理 `versions.html` | 最终冻结 | 示例 `VERSIONS` | 文档库/比较弹窗视觉 |
| 申请记录 `applications.html` | 最终冻结 | 示例 `CAL_EVENTS` | 日历/待办/档案视觉 |

**五页全部没有真实网络请求、没有 localStorage 业务写入、没有后端调用。** 所有“保存/导出/上传/记录申请”均为演示提示。

## 2. 每页目标接口（业务团队）

| 视觉能力 | 目标接口 | 参考实现 | 备注 |
|---|---|---|---|
| 经历读取/编辑/核验/材料 | `/api/career-profile*` | `src/profile/career-profile-ui.js`、`src/profile/career-profile-core.mjs`、`src/profile/project-sources.mjs` | 保留 revision 乐观并发、证据规则、pending 回退 |
| 岗位列表/详情/来源/收藏 | `GET /api/jobs`；`/api/jobs/discover`、`/rematch`、`/remove` | `src/legacy/app.js`、`src/jobs/job-discovery.mjs` | 发现/重匹配依赖 DeepSeek Key；移除会改全局目录 |
| 简历素材/基础资料/PDF | `GET/PUT /api/resume`、`GET /api/resume/file` | `src/resume/resume-ui.js`、`src/resume/resume.mjs` | PDF 解析在浏览器端 |
| AI 草稿/模板/Word 导出 | `/api/resume-builder/*` | `src/resume/resume-builder-ui.js`、`src/resume/resume-builder.mjs` | 真实 AI 需账号级或站点级 DeepSeek Key |
| 简历版本管理 | **原始不存在** | — | 需新契约：不可变快照、对比、投递绑定 |
| 申请记录 | **原始不存在** | — | 需新契约：申请事件 CRUD、状态机、日历 |

逐组件映射、数据结构、接入难度与冲突见 `docs/business/UI_BUSINESS_MAP.md`；现状审计见 `BUSINESS_BINDINGS.md`。

## 3. 业务实验分支说明（`experiment/moowork-business-integration`）

已尝试但**未完成**的内容：

- 新增 `GET /app/*` 只读路由与构建期资源打包（`build.mjs`、`src/server/worker.mjs` 增量）。
- 新增 `shared/business-adapter.js`，把事实库/岗位映射到 V2 视觉结构。
- 经历库、岗位探索的读取路径已在本地真实数据上跑通（2 段经历、3 条种子岗位）。
- 未完成：保存/核验写回、AI 简历、版本管理、申请记录、完整错误态与权限态。
- 该分支**没有**经过真实业务/AI 验收，**不要**把其中的 Mock 或半成品当作真实能力。

建议业务团队从该分支提取思路，但以正式业务契约为准重新评审；不要直接合并到视觉交付分支。

## 4. 接入顺序建议

1. **先接只读**：经历库、岗位数组读取；保持视觉结构不变，只替换数据。
2. **再接写入**：经历编辑/核验、素材/PDF；严格保留 revision 与证据规则。
3. **AI 简历**：草稿生成、编辑、Word 导出；用两组不同输入做真实模型验证。
4. **最后新增**：版本历史与申请记录先定 API/存储契约，再开发 UI 绑定。
5. 每步保留真实/Mock 测试记录；不得用 Mock 证明真实业务通过。

## 5. 业务验收前必须确认

- 真实 `DEEPSEEK_API_KEY`（或账号级个人 Key）可用；搜索 Key 可选。
- 岗位目录有真实数据（当前种子仅 3 条合成样例）。
- 申请记录/版本历史是否进入产品范围（原始业务不存在）。
- 真实 Safari.app 与移动真机验收（目前仅 Playwright Chromium/WebKit）。

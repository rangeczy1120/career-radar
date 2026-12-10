# MOOWORK（哞工）共享设计与协作包 V2.0

> **2026-12-09 方向调整：** 项目转为轻量二维艺术 + 专业功能 + 核心 AI 优先；暂停三维角色/三视图/材质调参/复杂动作/实时三维世界/大型 Design Lab。二维资产与最终冻结视觉见 [DESIGN_BASELINE](DESIGN_BASELINE.md)、[DECISIONS](docs/progress/DECISIONS.md)、[ROADMAP](docs/progress/ROADMAP.md)、[视觉交付首页](../design-lab/site-mvp/index.html) 与 [2026-12-10 设计规范](../design-lab/site-mvp/DESIGN_SPEC_20261210.md)；Design Kit 压缩包位于 `../design-lab/site-mvp/design-kit/`。
>
> **2026-12-10 视觉冻结（最终）：** 旧世界观中的复杂 3D、实时自然世界、植物岛（Career Island）、三维角色/三视图/材质调参及早期探索方案**已废弃，不再作为当前开发依据**。当前有效规范以 [DESIGN_SPEC_20261210.md](../design-lab/site-mvp/DESIGN_SPEC_20261210.md)、[视觉交付首页](../design-lab/site-mvp/index.html) 与 [Design Kit](../design-lab/site-mvp/design-kit/MOOWORK-Design-Kit-20261210.zip) 为准；旧概念图仅作历史参考。



**A LITTLE MOO. A BIG FUTURE. · 小牛马，大未来。**

供艺术负责人、A（UI/UX）、B（业务与AI）及各自独立AI共同阅读。依据用户恢复基线增量升级V1，包含四张实际原PNG与逐图说明。仅交文档和参考资产；不涉及正式业务代码、实际Lab、最终Logo或三维模型。此仓库版经公开风险清理，初始化验证见 [VALIDATION](VALIDATION.md)。

## 从这里开始

1. 共同先读 [AGENTS.md](AGENTS.md) → [DESIGN_BASELINE.md](DESIGN_BASELINE.md) → [状态与来源](docs/shared/00-状态与来源.md)。Claude入口是 [CLAUDE.md](CLAUDE.md)，不另存第二套规则。
2. 艺术负责人按品牌、材质、首页、城市、动效和[参考图](design-references/REFERENCES.md)准备独立资产；A按功能专项及[契约](docs/development/02-接口契约.md)做操作流程；B按契约、历史报告及验收做可信业务。
3. 开发前看[模块归属](docs/development/01-仓库结构与归属.md)、[冲突矩阵](docs/development/03-并行冲突矩阵.md)、[Git指南](docs/development/04-集成与Git同步.md)。先团队审定文档PR，再任务分支；远程提交与PR状态以实际仓库记录为准，不代表获准合并或部署。

## 工作索引

| 需要什么 | 唯一入口 |
| --- | --- |
| 完整确认设计和最高原则 | [DESIGN_BASELINE](DESIGN_BASELINE.md) |
| 色值、字体候选、语言与动效机器参数 | [design-tokens.json](design-tokens.json)、[变量规则](docs/design/11-设计变量.md) |
| 品牌IP、Logo、材质、首页 | [品牌](docs/design/01-品牌与角色.md)、[艺术](docs/design/02-艺术方向与材质.md)、[首页](docs/design/03-首页果园与地图.md) |
| 简历、经历、版本、岗位、申请 | [三阶段工作台](docs/design/04-简历生成工作台.md)、[事实证据](docs/design/05-经历事实与证据.md)、[版本](docs/design/06-简历版本.md)、[岗位城市](docs/design/07-岗位城市与详情.md)、[申请](docs/design/08-申请追踪.md) |
| 动画与中文状态 | [动效](docs/design/09-动效.md)、[导航文案](docs/design/10-导航与状态文案.md) |
| 公私隔离、核验和快照 | [主契约](docs/development/02-接口契约.md)、[视觉状态补充](docs/development/06-视觉与业务状态契约.md)、[合成样例](contracts/README.md) |
| 六模块设计实验室 | [Design Lab规范](docs/design-lab/README.md)，仅说明，未实现 |
| 任务、确认与变更 | [路线](docs/progress/ROADMAP.md)、[任务](docs/progress/TASKS.md)、[确认/建议/待定](docs/progress/DECISIONS.md)、[变更](docs/progress/CHANGELOG.md) |
| 四张实际图片和说明 | [REFERENCES](design-references/REFERENCES.md)、[资产清单](design-references/ASSET_MANIFEST.csv) |
| 公开范围、排除历史资料与图片授权 | [公开清单](PUBLICATION.md) |
| 树、版本对照与实际检查 | [目录树](DIRECTORY_TREE.md)、[V1-V2对照](V1-V2修改对照.md)、[VALIDATION](VALIDATION.md)、[哈希](FILES.sha256) |

## 当前状态和解释边界

用户已恢复十一主题的完整设计规则，V1的设计缺口提示不再作为现基线；原始十一轮聊天逐轮导出仍未取得，不能伪称已恢复历史原稿。四张PNG是本次用户提供的AI风格探索，不是最终稿；SUTÉRA与早期动态检索原图仍缺失。图中衣服、建筑、旧棕纸、错误部位/三栏和虚构数据不可照搬。

接口JSON/字段为提案，旧报告是固定版本历史观察；代码当前状态、真实AI、生产来源、权限、任务及Word模板本次未复测。模型/Logo最终稿、职业植物、果实具体形态、最终字体与资源预算仍待完成。

## 放入真实仓库时

建议整体放到 `moowork-kit/` 保持内部相对链接；先读取并合并仓库根AGENTS/CLAUDE/README入口，不覆盖已有文件。正式代码仍在原HTML/CSS/JS与Worker模块，不强制新框架。每人使用自己的已授权账号，独立核对权限。私人来源已从本仓库版排除，四张用户提供的AI原创探索图依此次上传任务纳入；不包含外站下载图。后续新增素材仍检查授权与隐私。

最高原则：**艺术性服务于内容，世界观服务于功能，动画服务于反馈，真实数据决定成长。**


本仓库版不含私人聊天、用户任务原文、历史DOCX/报告文字和本地来源树；设计规则和工程契约完整保留。排除项及原因见PUBLICATION。

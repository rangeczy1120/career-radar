# 拟议接口样例：全部合成、尚未接入


这里的 JSON 是契约讨论和 UI 模拟输入，不是现有 API 响应的原样导出。字段和值均为本次建议，不含真实个人经历或招聘信息。B 需定义最终 Schema、校验器及现有字段映射后再实现。

- `public-job.proposed.json`：资格和来源未知的公共岗位，不含私人分数。
- `private-match.proposed.json`：硬条件未知、无分数，并展示资料版本与计算时间。
- `evidence.proposed.json`：待核团队事实与原文定位缺失，不自动提升核验等级。
- `task-partial.proposed.json`：成功、空、失败三种渠道状态同时存在。
- `conflict.proposed.json`：建议的版本冲突响应，不能整对象覆盖重试。
- `resume-version.proposed.json`：不可变版本结构样例，仅合成正文和引用；不是实际生成结果。

应用给前端时建议通过单一适配器，保持旧契约可用；实现前补正常成功、空库、无权限、限流、超限、资料过期、已否决事实、他人对象读取拒绝等固定样例。null 不得转换成0或默认成功。


V2新增 `application-growth.proposed.json`：已投递后直接进入面试，允许跳级但不补造事件，不显示成熟Offer；英文内部键仍待B评审。资产、导航和成长交接见 [补充契约](../docs/development/06-视觉与业务状态契约.md)。

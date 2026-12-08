# 公开仓库版：实际验证与业务影响

检查日期：2026-12-08。基准main：0500c734813462dee02d366a06405dc3c750dcaf。独立克隆与docs/moowork-baseline分支，未接触成员工作区。

## 实际执行结果

| 检查 | 结果 |
| --- | --- |
| 原ZIP | 68文件，CRC及输入哈希清单通过；不把ZIP提交Git |
| 公开范围 | 排除整个sources（6文件）和3张私人历史连接线；清理聊天ID、本地路径及来源身份信息，详见PUBLICATION |
| 四张PNG | 全部1536×1024，CRC/解压通过，与输入字节一致；逐图notes保留偏差与非定稿说明；caBX为标准生成来源/签名元数据，未见私人聊天链接或本地路径 |
| 相对链接 | 128处本地链接目标全部存在，含根AI入口、图片和跨文档引用 |
| JSON / SVG | 8份JSON、5份SVG全部解析通过；十色在基线/tokens/SVG一致 |
| 隐私扫描 | 文本全量规则扫描及人工内容检查通过；无密钥模式、本地绝对目录、私人聊天URL/ID或私人履历；不代替全面安全审计 |
| Git差异格式 | CSV统一LF行尾，git diff --cached --check通过 |
| 既有文件 | 不改/不删任何既有业务、API、模型、自动化、依赖、构建文件；只新增moowork-kit和两个根AI入口 |
| 依赖准备 | Node24.18.0；npm11.16.0；npm ci --ignore-scripts成功，锁文件未改 |
| 基准与文档加入后构建 | node build.mjs dist/offline.html两次成功；22个dist文件逐字节哈希一致 |
| smoke-local | 退出码0；Worker、版本锁、隔离、模板、模拟DeepSeek与DOCX检查通过 |
| smoke-career-profile | 退出码0；资料/证据/旧兼容/隔离/恢复/MCP通过；number/reference拒绝日志是预期负例 |
| smoke-job-discovery | 退出码0；搜岗与匹配链路通过；测试替换fetch并注入合成AI/来源，日志live字样不代表真实联网质量 |
| 哈希 | 本目录FILES.sha256覆盖除自身外的全部实际文件；根AI入口哈希见下文 |

## 构建与部署影响

build.mjs按明确文件列表装配，无递归打包文档；moowork-kit、PNG及根AI入口均未进入22个dist产物。Worker无本目录通用静态读取路由，配置未新增网站入口。仓库无.github工作流目录；公开仓库元信息has_pages=false。没有调用Sites部署、写MCP、更新生产任务、创建调度或合并main。

以上不能证明仓库管理员未在GitHub之外配置其他私有集成；本次不修改或触发任何已知生产发布入口，文档分支/PR不等于生产发布。已有Sites任务和存储原样保留，未访问生产资料验证。

## 根阅读入口校验

AGENTS.md SHA-256：`df2ba6eed765ddc3b5813b687154dcfb713defbf88ff5b208ca929798943f021`

CLAUDE.md SHA-256：`9e1713b4b012e5bf1ccd9ffae719b2fa57135b198536e7ad4ade498be978eb2e`

两个文件在原main均不存在，本次只创建索引，唯一设计要求在共享包中维护。原仓库README未改。

## 未解决或不属于本次验证

SUTÉRA原截图、早期外部参考原图仍缺失；最终Logo、三维模型、果实形态、字体及资源预算待设计。接口样例仍是提案，Design Lab只有规范。没有验证真实AI、招聘渠道质量、生产身份/存储/自动化或全部Word模板。历史审阅的缺陷没有在本次修复。

用户已授权文档上传和PR，不授权合并或部署。推送/PR成功以远程记录为准；若需走Fork，它是权限路径，目标仍为原仓库main。

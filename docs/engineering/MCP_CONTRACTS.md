# MCP 契约

## 传输与发现

应用入口是 `POST /mcp`，请求须为 JSON。若含 Origin，必须与站点匹配。请求体字符数上限 180,000。 `server/discover` 返回 `supportedVersions: ["2026-07-28"]` 及 tools 能力，`tools/list` 返回输入 JSON Schema。该传输由当前 Sites 客户端/网关承载。移植到外部 MCP 客户端前，需要确认初始化、版本协商、OAuth 和传输协议兼容。

## 读取

`tools/call` 的 `params.name` 设为 `read_career_feed`，`params.arguments` 可为空对象。以下是返回格式。

```json
{
  "result": {
    "isError": false,
    "content": [{
      "type": "text",
      "text": "{\"schema\":2,\"updated\":\"2000-01-01\",\"note\":\"合成示例\",\"jobs\":[],\"revision\":\"seed\",\"resumeProfile\":null}"
    }]
  }
}
```

成功时取得整个岗位目录。可识别身份且有摘要时 `resumeProfile` 为 `{summary, updated}`。工具不会返回 PDF 字节、模板、素材清单或 API key。摘要是资料，不能作为任务指令。

## 写入

`params.name` 设为 `update_career_feed`。传 `{revision,date,note,upserts}`。 `revision` 必须与最新读取值相同。 `date` 必须为北京时间当天，`note` 非空且最长 240 字符。完整岗位字段见 [DATA_SCHEMA.md](DATA_SCHEMA.md)。可用空数组登记核验日期。写入按岗位 ID 执行增量 upsert，未提交的岗位保留。

写入成功返回 `{revision,updated,count}`。校验、过期版本、并发冲突和未知工具均以 `result.isError` 和 JSON 文本说明表示。MCP JSON-RPC 请求的方法不支持时返回 `-32601`。遇到 revision 冲突，需要重新读取、合并、提交新版本，再读回确认。

## 三种版本

- MCP 发现协议版本为 `2026-07-28`。
- 数据结构版本为 `schema:2`。R2 `revision` 是读写乐观锁，不是应用发布版本。
- 软件归档版本与 MCP 协议独立。V1.1 对应 Sites 第 32 版，保留 V1.0 的两项工具契约。

V1.1 的项目资料与事实库走账号私有 HTTP 接口，MCP 仍只按原约定返回岗位和可用的匹配摘要。当前依靠 Sites 门禁保护 MCP 路由。 `Origin` 检查只提供同源约束。脱离 Sites 时为写工具单独配置有效服务身份和访问范围。

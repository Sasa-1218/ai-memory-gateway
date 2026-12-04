# 客户端上下文来源与 Token 诊断

本诊断只观察最终发往上游的请求和上游返回的 usage，不改变消息拼接、分区缓存、记忆召回、世界书或客户端内容。

## System Prompt 的两层来源

- **网关 System Prompt**：优先读取数据库中的 Dashboard 配置，并在每次聊天请求中作为 Rora 的正式人格 Prompt 注入；`system_prompt.txt` 只在数据库没有配置时作为后备。
- **客户端 System Prompt**：由 Kelivo、Aru 等客户端在本次请求的 `role=system` 中发送，并按网关透传设置处理。

网关只在存在明确标记时识别 `World lore` 和 Aru 组件说明。若客户端已把主提示词、常驻世界书、关键词世界书、instruction、skill 或 metadata 合并成一段 `role=system`，诊断必须显示“来源不可再拆分”，不能把整段误称为单一人设。

## 发送前体积账本

Dashboard 的“最终上游请求诊断”分别显示：

- 网关本地 / Base Prompt
- 客户端 System（收到与实际透传）
- 连续摘要
- A/B 区或基础模式近期历史
- 最近 X 天连续摘要、主题与待办上下文
- 召回记忆、经历卡、IO 上下文
- 当前用户消息
- 客户端工具定义 / Schema
- 其他客户端顶层字段（只显示字段名和字符数）

字符数和“约 4 字符/Token”只用于寻找体积来源。不同分类可能在最终 messages 中重叠，不能相加当成最终 Token；精确值以上游响应的 usage 为准。

## OpenRouter 缓存统计口径

诊断原样保留 `prompt_tokens`、`prompt_tokens_details.cached_tokens`、其他 cache read/write 字段、`completion_tokens` 和 `total_tokens`。

OpenRouter 将 `cached_tokens` 报告为 `prompt_tokens` 中从缓存读取的子集，所以两者不能相加。缓存命中影响重复前缀的读取方式和费用，不表示逻辑输入从 `prompt_tokens` 中消失。参见 OpenRouter 官方说明：<https://openrouter.ai/blog/tutorials/prompt-caching-sticky-routing/>。

因此，两个客户端的 `client system` 字符数不能单独解释总 `prompt_tokens`。还要同时比较完整历史、摘要、召回内容、工具 Schema、其他请求字段、模型 tokenizer，以及 provider 返回的缓存字段。

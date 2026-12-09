# Dashboard 配置审计（2026-12-08）

本轮按“用户使用偏好 / 高级可调参数 / 内部安全与实现常量”分类。产品参数的正式路径仍是 `gateway_config` 持久化、`/api/settings` 读写、运行时热更新、重启恢复和 Dashboard 显式控件。

## 已经前台可调

- 主聊天、记忆、摘要和 embedding 的 API、模型与必要鉴权配置。
- 记忆总开关、最大召回数、提取间隔、固定记忆、去重、二次排序、语义搜索及权重。
- 经历卡自动生成开关、聊天召回开关和最少间隔轮次。
- 连续摘要读取开关、近期天数、字符预算、话题/待办带入以及日历索引与自动整理开关。
- IO 接收开关、聊天带入开关、带入间隔轮数与单次字符上限。
- Kelivo / Aru 客户端 System、世界书、Aru components、streaming、reasoning 和诊断捕获。

## 本轮新补齐

### 日常行为

- `PUSH_MAX_PER_DAY`：Rora 主动消息每日上限（1–20）。计数对象是 `metadata.is_push=true` 的主动消息，不是 Bark 成功通知数。
- `PUSH_HARD_MINIMUM_MINUTES`：两次主动消息最短间隔（15–1440 分钟）。
- `PUSH_NORMAL_MIN_MINUTES`：常规主动频率（30–2880 分钟），保存时不允许短于最短间隔。
- `SUMMARY_ALERTS_ENABLED`、`SUMMARY_ALERT_AFTER_FAILURES`、`SUMMARY_ALERT_COOLDOWN_HOURS`：摘要异常提醒开关、连续失败阈值和同类提醒冷却。
- `CONTINUITY_AUTO_POLL_MINUTES`、`CONTINUITY_AUTO_SILENCE_MINUTES`：话题/待办自动整理的检查周期和聊天静默时间。
- `EXPERIENCE_CARD_AUTO_POLL_MINUTES`、`EXPERIENCE_CARD_AUTO_SILENCE_MINUTES`：经历卡自动生成的检查周期和静默时间。
- `IO_CONTEXT_INGEST_INTERVAL_SECONDS`：改为语义化档位（设备决定、15 分钟、1/6/12/24 小时），并与 Rora 主动消息频率明确分开。

### 记忆与高级预算

- `MEMORY_EXTRACT_ENABLED`：独立停止自动记忆提取/注入，不停止聊天和数据库保存。
- `SHARED_RECALL_BUDGET_ENABLED`、`SHARED_RECALL_MAX_CHARS`、`SHARED_RECALL_CARD_MAX_CHARS`：放入“高级 / 调试”，保留经历卡单卡预算不超过 600 字且不超过共享总预算 20% 的系统保护。

上述字段均已接入 GET、PUT、数据库持久化、运行时热更新与重启恢复。合法的 `0` / `false` 不再被 fallback 默认值覆盖；部分保存只写本次提交字段，页面未加载完时禁止保存。

## 不在 Dashboard 开放调节，原因明确

- `PUSH_NORMAL_JITTER_MINUTES=90`：用于避免主动消息机械卡点，不是日常产品目标。
- `PUSH_DECISION_*_COOLDOWN_MINUTES`：决策层去抖和防重复实现，仍可由运行环境配置，但不与“主动消息频率”混在普通设置中。
- `EXPERIENCE_RECALL_MAX_CARDS=1`：经历卡内容较长，当前是上下文和多来源召回的安全上限；Dashboard 只解释状态，不伪装成可调输入框。
- `EXPERIENCE_CARD_AUTO_BATCH_LIMIT=100`：代码内固定的单批资源保护。
- `CONTINUITY_AUTO_BATCH_LIMIT`：保留现有环境/数据库兼容配置路径，但不在 Dashboard 暴露；它是运维级单批资源保护，不是用户偏好。
- IO 频率不接受任意秒数：Dashboard 仅提供明确档位，无效历史值安全归一为每天一次。

## 纯内部安全 / 实现常量

- Prompt 的 hash 算法、CAS 条件、确认词、快照和回滚协议不可由普通设置改写。
- 数据库事务内部上限、单批处理保护、Bark/HTTP 纯实现重试和协议不变量继续留在代码中。
- `BARK_MAX_DELIVERY_ATTEMPTS=3` 是交付可靠性保护，不影响 Rora 的主动消息产品频率，不在 Dashboard 暴露。
- 完整 Hash 链、provider usage 和最终 outbound layout 属于诊断证据，Dashboard 默认折叠，但不删除也不改为用户可写设置。

# Memory System Design

> 当前状态：本文件描述“语义记忆层”的长期原则。Dashboard、摘要、日记、持续主题、待办、IO 与历史迁移的当前产品规格见：
> `docs/rora-product-spec-2026-12-12.md`。
>
> 运行状态与当前部署限制见：
> `CURRENT_STATE.md`。

## 1. 语义记忆三层

当前语义记忆仍保留：

- Fragment memories
- Event memories
- Core memories

当前行为：

- Core memories 仍以人工管理为主。
- 不自动按“重要性”升级为 core。
- 不因为 layer=core 就默认走另一条强制注入路径。
- 普通记忆召回仍以现有相关性检索和预算机制为基础。

未来如启用模型建议 core memory，必须可解释、可核对，并要求人工确认。

## 2. 原始聊天是事实源

长期记忆系统中：

`conversations` 原始聊天是最终事实源。

以下内容都属于派生资料：

- 语义记忆
- 经历卡
- 8 轮摘要小块
- 每日正式摘要
- 日记
- 信息卡 / 持续主题
- 待办

派生资料不得反向覆盖或改写原始聊天。

## 3. 来源链统一要求

所有可以验证来源的派生对象，应保存并可查询：

- 稳定对象 ID
- `source_session_id`
- `source_message_ids`
- 来源消息时间范围
- 生成模型
- 生成时间
- 创建方式
- 版本 / 修改记录

规则：

- 来源 message ID 必须由程序从真实数据库验证。
- 不相信模型自行输出的 ID。
- 历史数据无法确认来源时标记为 `legacy` / `imported` / `source_unknown`。
- 不为了字段完整而伪造来源。
- Dashboard 普通视图优先显示“时间范围 + 来源消息数量”；技术 ID 放展开详情。

## 4. 召回模型

当前基础流仍为：

```text
active memories
-> relevance retrieval
-> shared budget / conservative dedup
-> context injection
```

下一版需要继续遵守：

- 不把同一事实通过摘要、记忆、信息卡、经历卡重复注入。
- 已验证同源内容优先基于 source IDs 去重。
- “语义相似”本身不能作为删除原记忆的依据。
- 去重默认只影响本轮召回结果，不删除数据库记录。
- Dashboard 应能展示实际注入、候选项、来源、预算和过滤原因。

## 5. 摘要 / 日记与语义记忆的边界

摘要和日记不是语义记忆层的替代品。

### 8 轮摘要小块

- 保留每 8 轮生成一份的机制。
- 下一版需要为每一块补齐真实来源 IDs、时间范围、模型和生成时间。
- 主要服务当天连续上下文。
- 默认不逐块展示在普通日历中。

### 每日正式摘要

- 每个北京时间自然日只有一份当前有效正式摘要。
- 一个标题 + 一篇整体正文。
- 永久保存数据库。
- 从 8 轮小摘要和必要原文收口生成。
- 主要用于近期连续上下文。

### 日记

- 不再按每 8 轮机械生成。
- 按自然连续对话段整理，一天可 0～N 篇。
- 不强制标题。
- 主要是详细的人类可读回顾与回到原文的索引。

完整行为见 `docs/rora-product-spec-2026-12-12.md`。

## 6. 持续主题信息卡

信息卡保存持续发展的主题状态：

- 背景
- 当前状态
- 关键事实
- 重要变化
- 待确认
- 下一步
- 来源
- 历史版本

与其他层区别：

- 日记保存每日过程。
- 经历卡保存重要、相对完整、有阶段性结局的事件。
- 信息卡保存持续变化的当前状态。

信息卡支持人工、历史聊天、日记和自动增量四种来源；自动增量 checkpoint 不限制人工回填历史。

## 7. 待办

待办独立存储并共享给日历/信息卡。

状态至少包括：

- pending
- completed
- cancelled
- changed
- needs_confirmation

待办必须保留来源和更新记录。

## 8. Export / Backup

简单记忆导出不能视为整个长期记忆系统的完整备份。

长期完整备份应覆盖：

- conversations
- memories
- experience cards
- summary chunks
- daily summaries
- diary
- topic/info cards
- todos
- calendar letters / daily quotes
- versions / lineage
- gateway configuration（secret 除外或单独安全处理）
- schema/version metadata

导出与恢复必须保留 source relationships。

## 9. 当前非目标

本文件不定义：

- 主动消息最终产品逻辑
- Shadow Mind / 心潮最终产品
- IO 具体传感器协议
- 第三方客户端内部检索算法

这些能力按当前产品规格和独立专项处理。

## 10. 文档优先级

若本文与当前产品需求冲突：

1. 实际运行/仓库状态
2. `CURRENT_STATE.md`
3. 最新 handoff
4. `docs/rora-product-spec-2026-12-12.md`
5. 本文件
6. 历史设计文档

旧版“当前阶段禁止改数据库结构”等限制已失效；下一版允许在安全迁移、测试、备份和明确授权前提下，为来源链和产品结构增加必要 schema。

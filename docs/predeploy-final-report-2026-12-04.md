# 部署前开发报告（2026-12-04）

## 1. 版本与提交

- 分支：`fix/stable-8d6-calendar-rora-2026-12-03`
- 开发起点：`8d6fee6f902af669007b1430a0b7399d848e437a`
- 本轮开始代码：`8df139d1ec467487aa6b18e2fc75da83ecb7d070`
- 本报告生成前代码：`91f4bdbca4b567b6f0b75ae12e92a25b42cda2bb`
- 本轮提交：
  - `f016357`：Prompt 来源说明和部署前只读核对
  - `372ed64`：Prompt 与摘要恢复改为显式、CAS 安全机制
  - `91f4bdb`：只读证据报告和自包含 Dashboard 预览

## 2. 未提交文件

本报告提交后工作区应为空；最终以 `git status --short` 为准。

## 3. Rora Prompt 完整合并预览

完整原文、人格主轴、合并全文、逐行 diff、重复与冲突建议见：

- [`rora-prompt-merge-preview-2026-12-04.md`](rora-prompt-merge-preview-2026-12-04.md)

关键数值：

- 当前：3597 字，SHA-256 `119d4b33d8d6b7fb5cd21e6e727d96a0657c8d8dcf6125769ad177a74eb11407`
- 合并后：4159 字，SHA-256 `a4028f708dc2684c45ef82caadb1c3f19938d76637446fdbe3c882301cdc36eb`
- 粗略 Token：约 900 → 1040，增加约 140

本轮没有把预览写入数据库。

## 4. Prompt migration 新机制

- 应用启动不再检测或自动改写 `gateway_config.systemPrompt`。
- `GET /api/system-prompt/personality-core/preview` 只读返回完整预览。
- `POST /api/system-prompt/personality-core/apply` 必须显式确认，并同时提交当前 hash 与合并后 hash。
- 数据库事务锁定当前 Prompt，再次核对 hash；预览后若内容变化，拒绝覆盖。
- 执行前保存完整旧 Prompt 快照，返回旧/新 hash 和字符数。
- `POST /api/system-prompt/personality-core/rollback` 按指定快照恢复，也要求当前 hash。
- 恢复前再保存一次当前版本，避免回滚覆盖无法追回。
- 唯一正式人格 Prompt 始终是 `gateway_config.systemPrompt`；不会创建第二份网关人格 Prompt。
- `system_prompt.txt` 继续只是数据库没有 Prompt 时的 fallback。

## 5. 摘要恢复只读证据

完整报告见：

- [`summary-recovery-readonly-evidence-2026-12-04.md`](summary-recovery-readonly-evidence-2026-12-04.md)

已确认状态：

- summary hash：`0f960bd0683ec6e00ecbf890a72e2d4e9e4670fcfdcb62ef8b18b6e22412d54a`
- 1 part，8452 字
- `a_start_round=2420`
- `summary_checkpoint_user_id=NULL`
- 5847 条 DB 消息，2763 个逻辑轮
- 无法证明最后一条已被摘要覆盖的真实 message ID
- `#7325` 仍然只是计算假设，未写入恢复状态

## 6. 候选边界计算

所有候选均按“第一条未摘要用户消息”作条件计算：

|候选|到当前轮数|完整 8 轮块|若确认后立即可生成|保留尾部|
|---|---:|---:|---:|---:|
|A `#7325`|335|41|40|7 轮|
|B `#7299`|343|42|41|7 轮|
|C `#7211`|358|44|43|6 轮|
|D `#7209`|359|44|43|7 轮|

每一块的 message ID、user ID、日期、user/assistant/tool 数量、工具历史和异常标记均在完整证据报告中列出。没有生成任何摘要正文。

## 7. 快照、dry-run 与回滚

- 边界确认接口新增 `dry_run`，dry-run 不创建快照、不更新状态。
- 正式确认前校验摘要、游标、checkpoint、更新时间和预览范围内原始消息。
- 快照保存 summary parts、summary hash、旧游标、旧 checkpoint、旧更新时间、候选边界、操作者、原因和保存时间。
- 回滚先生成 dry-run 预览和当前状态 token。
- 正式回滚锁定当前状态并再次校验 token；状态变化时拒绝执行。
- 回滚恢复 summary、游标和 checkpoint，并在回滚前再创建安全快照。
- 当前没有调用这些线上写接口。

## 8. Dashboard 预览

可双击打开的自包含预览：

- [`dashboard-product-preview.html`](../previews/dashboard-product-preview.html)

该文件内置 CSS、JavaScript 和示例数据，不依赖后端。已实际在 1440×1000 桌面视口与 390×844 手机视口检查并截图。

预览包括：

- 摘要 / 信 / 每天一句话切换；
- 日期选择、当日详情、跨日期摘要；
- 话题池的当前状态、持续进展、未决问题和下一步；
- pending / confirm / completed / cancelled 待办；
- 网关 DB System、客户端 System、摘要、A/B 历史、召回记忆、经历卡、Tools/Schema、当前 User；
- client → merged base → final outbound → provider usage 的 hash 链展示；
- cached token 是 prompt token 子集的说明。

尚未接真实数据的位置：信件正文、每天一句话、UI 中的示例话题/待办、示例 provider usage 和示例 hash。

## 9. 客户端上下文诊断

- 区分 gateway DB systemPrompt、接收的 client role=system、实际透传的 client System 和合并后的 base prompt。
- 最终 outbound messages 与布局各有独立 hash。
- Tools/Schema 有独立 hash、数量和字符统计。
- 记录 summary、A/B history、memory、experience、current user 和其他客户端字段。
- provider usage 保留原始值；OpenRouter `cached_tokens` 标明为 `prompt_tokens` 的子集。
- 捕获到客户端 System 不再被描述为“已经送达模型”；只有最终 outbound 诊断代表实际发送结构。

## 10. 测试结果

- 完整 pytest：`408 passed, 32 skipped, 13 subtests passed`
- 原基线：`399 passed, 31 skipped, 13 subtests passed`
- 新增通过：9 项；新增 1 个 PostgreSQL 条件测试在普通完整回归中按设计跳过。
- 一次性 PostgreSQL 测试容器专项：`4 passed`
- Prompt/摘要安全专项 unittest：`25 passed`
- Dashboard JavaScript syntax：通过
- HTML 基础解析：通过
- `git diff --check`：通过

完整回归包含客户端 System 透传、分区缓存、tool-call 历史、多模态消息和原有 8 轮摘要相关测试。测试时清空正式 `DATABASE_URL`；真实事务测试使用独立的一次性 PostgreSQL 容器，完成后已停止并自动删除。

## 11. 当前仍未完成

- 用户尚未确认 Prompt 合并全文，因此没有执行人格迁移。
- 线上最近一次客户端 System 的完整正文不在数据库中，当前无法诚实确认其与人格主轴的具体段落重复；运行新版本并捕获后才能比较。
- 用户尚未选择摘要边界或逐块核验方案。
- 生产 Dashboard 尚未根据预览进行最终视觉合并；当前交付的是可验收的自包含产品预览。
- 信件和每天一句话尚未导入真实数据。
- 尚未部署，也未做部署后验收。

## 12. 最终安全确认

- 未部署。
- 未写线上数据库。
- 未修改线上 `gateway_config.systemPrompt`。
- 未修改线上摘要。
- 未修改线上游标。
- 未修改线上 checkpoint。
- 所有线上核验 SQL 均在只读事务中执行。

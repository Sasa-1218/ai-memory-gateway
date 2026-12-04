# Terminal Codex Handoff — 2026-12-04

## 任务边界

继续在分支 `fix/stable-8d6-calendar-rora-2026-12-03` 工作。

- 开发起点：`8d6fee6f902af669007b1430a0b7399d848e437a`
- 本 handoff 创建前代码：`b411a0f761222ce87504796fa1df89ce98121b9b`
- 当前禁止部署。
- 当前禁止写入线上数据库。
- 当前禁止修改线上摘要、游标、checkpoint 和 `gateway_config.systemPrompt`。
- 不要把 `#7325` 当成已确认摘要边界。
- 不要恢复启动时自动执行人格 Prompt 迁移。

## 本轮已经完成

### 1. Rora Prompt 迁移安全化

- 删除应用启动时自动合并、替换 Prompt 的行为。
- 线上正式人格 Prompt 仍然只有 `gateway_config.systemPrompt`。
- `system_prompt.txt` 仍然只在数据库没有 Prompt 时作为 fallback。
- 新增完整只读预览：原 Prompt、人格主轴、合并全文、hash、字符数、粗略 Token、diff、重复和冲突提示。
- 新增显式手动执行接口。
- 执行要求当前 hash 和合并后 hash；使用事务锁和 CAS，预览后内容变化会拒绝覆盖。
- 执行前保存完整旧 Prompt 快照。
- 新增按快照恢复接口；恢复也要求当前 hash，并在恢复前再保存安全快照。
- 正常聊天仍然读取数据库 Prompt，客户端 System 仍按既有开关透传。

相关文件：

- `rora_prompt.py`
- `database.py`
- `main.py`
- `tests/test_rora_prompt_migration.py`
- `tests/test_rora_prompt_postgres.py`

### 2. 摘要边界 dry-run、快照与回滚

- 边界确认支持 `dry_run`；dry-run 不创建快照、不更新状态。
- 正式确认继续校验摘要、游标、checkpoint、更新时间和预览范围内原始消息。
- 快照包含 summary parts/hash、游标、checkpoint、更新时间、候选边界、操作者、原因和保存时间。
- 新增回滚 dry-run，返回当前状态 token 和目标状态。
- 正式回滚使用 CAS；状态改变后拒绝执行。
- 回滚恢复 summary、游标和 checkpoint，并在回滚前保存新的安全快照。
- `/api/partition/status` 明确显示旧摘要边界未确认时自动轮转暂停，但聊天与原始消息保存继续。

相关文件：

- `summary_boundary_realign.py`
- `main.py`
- `tests/test_summary_boundary_realign.py`
- `tests/test_summary_boundary_postgres.py`

### 3. 客户端上下文诊断

- 区分 gateway DB System、捕获的 client System、实际透传的 client System、merged base prompt。
- 增加 final outbound messages hash、layout hash 和 tools/schema hash。
- hash 链可追踪：captured client → transmitted client → merged base → final outbound → provider usage。
- 只把最终 outbound 结构视为实际送往上游；“捕获到”不再等同于“模型看到了”。
- OpenRouter `cached_tokens` 继续明确为 `prompt_tokens` 子集，不相加。

相关文件：

- `context_diagnostics.py`
- `main.py`
- `tests/test_context_diagnostics.py`

### 4. 只读证据与产品预览

- Rora Prompt 完整合并预览：`docs/rora-prompt-merge-preview-2026-12-04.md`
- 摘要恢复只读证据报告：`docs/summary-recovery-readonly-evidence-2026-12-04.md`
- 汇总报告：`docs/predeploy-final-report-2026-12-04.md`
- 自包含 Dashboard 预览：`previews/dashboard-product-preview.html`

Dashboard 预览已在 1440×1000 和 390×844 视口实际检查。它内置 CSS、JavaScript 和示例数据，可以直接双击打开，不依赖 `/static` 或后端。

## 线上只读核验结果

- active session：`有网关后的第一个窗口6.14`
- active summary SHA-256：`0f960bd0683ec6e00ecbf890a72e2d4e9e4670fcfdcb62ef8b18b6e22412d54a`
- summary：1 part，8452 字
- `a_start_round=2420`
- `summary_checkpoint_user_id=NULL`
- 当前核验时：5847 条 DB 消息，2763 个逻辑轮
- 旧游标按当前仍存在的用户消息映射到 `#7299`，但不能证明摘要覆盖边界。
- 摘要正文最后可精确追溯事件为 `#7209`，但不能证明其后的完整覆盖情况。
- `#7325` 只保留为候选 A；从未写入 checkpoint 或恢复状态。

候选计算：

|候选|到当前轮数|完整 8 轮块|若以后确认后立即可生成|尾部|
|---|---:|---:|---:|---:|
|`#7325`|335|41|40|7|
|`#7299`|343|42|41|7|
|`#7211`|358|44|43|6|
|`#7209`|359|44|43|7|

这些全部是条件计算，不是正确边界结论。

## Prompt 只读预览关键值

- 当前线上 DB Prompt：3597 字
- 当前 hash：`119d4b33d8d6b7fb5cd21e6e727d96a0657c8d8dcf6125769ad177a74eb11407`
- 合并后：4159 字
- 合并后 hash：`a4028f708dc2684c45ef82caadb1c3f19938d76637446fdbe3c882301cdc36eb`
- 粗略 Token：约 900 → 1040
- 预览没有写入数据库。
- 线上数据库没有保存最近一次客户端 System 全文，因此尚不能确认与客户端世界书的具体段落重复；不要把“未知”写成“无重复”。

## 测试检查点

- 完整 pytest：`408 passed, 32 skipped, 13 subtests passed`
- 原基线：`399 passed, 31 skipped, 13 subtests passed`
- 一次性 PostgreSQL 容器专项：`4 passed`
- Prompt/摘要安全专项 unittest：`25 passed`
- Dashboard JavaScript syntax：通过
- HTML 基础解析：通过
- `git diff --check`：通过

完整 pytest 在容器临时目录运行，并清空 `DATABASE_URL`、`TEST_DATABASE_URL` 和关闭 `MEMORY_ENABLED`，没有连接线上数据库。4 项真实事务测试使用独立的一次性 PostgreSQL 容器；测试后已停止并自动删除。

## 本轮提交

- `f016357` — Document prompt sources and readonly recovery audit
- `372ed64` — Make prompt and summary recovery explicit and CAS-safe
- `91f4bdb` — Add readonly audits and self-contained dashboard preview
- `b411a0f` — Add consolidated predeploy development report
- 本 handoff 将单独形成 checkpoint commit。

## 当前仍未完成 / 下一位 Codex 不应自行决定

1. 用户尚未批准 Prompt 合并全文；不要调用 apply 接口。
2. 用户尚未确认摘要边界；不要调用 boundary confirm 或任何摘要恢复写接口。
3. 生产 Dashboard 尚未按自包含预览完成最终视觉合并；除非用户明确要求，不要继续扩展 CRUD。
4. 信件和每天一句话尚未导入真实数据。
5. 尚未部署，也没有做部署后验收。

下一步应先让用户审阅：

- `docs/rora-prompt-merge-preview-2026-12-04.md`
- `docs/summary-recovery-readonly-evidence-2026-12-04.md`
- `previews/dashboard-product-preview.html`

等用户明确选择 Prompt、摘要边界核验方式和 UI 方向后，再制定后续开发或部署指令。

## 安全确认

- 未部署。
- 未写线上数据库。
- 未修改线上 `systemPrompt`。
- 未修改线上摘要。
- 未修改线上游标。
- 未修改线上 checkpoint。
- 所有线上 SQL 核验均在只读事务中执行。

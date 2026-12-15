# Rora Gateway 当前状态

最后更新：2026-12-15（Asia/Shanghai）

> 本页是长期项目当前真实状态首页。事实优先级：实际生产/仓库/数据库状态 > 本页 > 与当前专项对应的最新 handoff > 当前产品规格 > 历史 handoff / audit / 旧聊天。旧文档中与本页或当前产品规格冲突的设计，不得继续当成当前要求。

## 2026-12-15 最新生产事实（优先于下方旧运行状态）

- 客户端上下文诊断 hotfix 已线上覆盖并重启成功，基础镜像仍为 8d6fee6，实际代码含 summary-backfill 83090408 与独立诊断分支 `hotfix/client-context-diagnostic-2026-12-15` 的 `2dc7700fb0a2cb98c5eca5ae2692a33a568c7906`。新版产品功能分支未部署。
- 现有设置 → 客户端 System → 完整请求诊断 / 对比，已提供 raw/filter/constructed/final 四阶段及左右对照；沿用现有已开启捕获开关，仅内存最多 10 条/3 天/64 MiB。尚待真实 Kelivo 请求与登录 UI 验收，未修改去重。
- 部署前已发现本轮之外的摘要补齐提交：summary hash e5e006ba4e9b63d9b2f370133e5ee4c59f25f560ae78c26f8151561c44c2ae67，42302 字，cursor 2903，checkpoint 8769。重启前后相同；下方“checkpoint=NULL、backfill 尚未启动”的描述仅为历史状态。
- 下次正式部署须保留诊断 hotfix。详见 [客户端上下文诊断 handoff](docs/HANDOFF-2026-12-15-client-context-diagnostic.md)。

## 1. 当前版本与生产状态

- 当前开发分支：`feature/rora-product-rework-2026-12-12`
- 分支建立点：`4db1ff94a98adb979efaf9c7635c5dea176e45ba`（`cac217...` 之后仅 docs-only）。
- 2026-12-14 第一轮产品重构已 commit / push，代码 commit 为 `4e23624586e7eceb8fb1ea11e02b5d001abc7ccb`。
- 2026-12-15 远程后续追加 production 摘要恢复/客户端诊断 docs-only 交接；本轮在这些文档之上收口摘要/日记上下文链，尚未部署。
- 2026-12-12 开始本轮文档收口前，远端代码 HEAD：`cac2172154e2f6a9f35a13d9beb9641030ec932d`
- `cac217...` 已经实际部署到 production；Codex 曾确认运行容器 `f1e9cfc04593`。
- 当前用户结论：**cac217 的核心代码已经上线，但 Dashboard / Continuity / IO / 设置中心产品验收不通过。**
- 用户于 2026-12-12 已明确确认 production **仅回滚代码/镜像**到旧稳定版本：
  `8d6fee6f902af669007b1430a0b7399d848e437a`
- 2026-12-15 只读 `docker ps` 显示的容器标签 `62655e528d81c73d6e6e254c6e335fee90738148` 与页首新交接一致：它是 8d6 基础镜像上的 summary-backfill / client-context-diagnostic 受控 hotfix 运行容器，不是本 feature 产品分支部署。
- **重要：8d6fee6... 只是当前 production 稳定回退版本，不是下一版开发代码基线。**
- 下一版功能开发必须继续基于 `cac2172154e2f6a9f35a13d9beb9641030ec932d` 的业务代码成果修改，不能从 8d6 重新建设。
- 当前远端分支在 `cac217...` 之后的提交均为 docs-only；因此新开发分支应从当前远端 HEAD 建立以保留最新文档，但其业务代码树必须先核实与 `cac217...` 完全一致，然后在该代码上继续修改。
- 本轮新增的权威产品规格：
  - `docs/rora-product-spec-2026-12-12.md`
  - `docs/dashboard-ui-interaction-spec-2026-12-12.md`

### 1.1 2026-12-14 开发实现状态

本节是当前代码事实，取代下文中“下一版待实现”的旧表述；下文 2026-12-12 验收问题仍作为需求来源保留。

已在 `cac217...` 业务基线上实现：

- 可追溯的 8 轮摘要 chunk，包含稳定 ID、session、真实来源消息 IDs/时间、模型及每日正式摘要收口状态。
- 北京时间每日唯一正式摘要，支持标题/正文、chunk+原文来源、编辑、重新生成、版本和恢复。
- 日记按自然连续对话段生成，使用规格确定的当天/次日 Prompt，支持人工整理、来源范围、版本、软删除/撤销。
- 整理进度队列，包含添加日期、预览分段、暂停/继续、失败详情、移除和原子拖动排序。
- memory / experience / summary chunk / daily summary / diary / topic / todo 统一来源链和 Dashboard 原文查看器。
- 信息卡四个入口、事实/理解/推断分层、待办完整状态/关联/来源/版本操作。
- 日历 65/35 主布局、摘要/日记/信/每天一句读取层、话题/待办单一右栏、长正文内滚动。
- IO 按日快照、固定类型卡、非空 merge/unavailable 规则、分类限频和失败不清空。
- 设置中心收敛为 8 个唯一分类，IO 普通设置只保留“接收/允许 Rora 使用”，保存条支持修改计数/放弃/保存。
- 历史资料文件上传/dry-run/核数/快照/apply/rollback 程序路径；未对 production 执行真实迁移。
- Dashboard 模块 lazy load、可见性轮询、GET inflight 去重、日历层/月份缓存、局部错误保留。
- Shadow Mind Phase A2 从普通导航隐藏，底层代码/数据保留；自动 continuity / organizer / experience 默认关闭。

本轮验证：

- 服务器现有 Gateway Python 3.12 环境：专项 `124 tests OK (7 skipped)`。
- 完整无 production DB 回归：`457 tests OK (39 skipped)`。
- 独立 PostgreSQL 17/pgvector：本轮产品模块 `5/5`；其他 PG 模块此前分离新库执行 `24/24`。
- JavaScript syntax、HTML parse、437 个 ID 无重复、`git diff --check` 全部通过。
- 隔离真实浏览器预览：1440 / 1024 / Chrome headless 实际最小 500px，90% / 100% / 110%，大量话题待办、长日记、慢请求、空状态、IO 失败均无 console error/水平溢出。

已知未收口：

- 本机 Chrome headless 将设定 390px 提升为实际 500px；CDP 精确视口路线两次失败后已按停止规则终止。精确 390px 仍需后续在可控浏览器环境复验。
- production `io-perception-bridge` 当前没有可供 Gateway 调用的 HTTP refresh 入口；Gateway 已提供明确 503/保留旧快照行为，但“手工重新获取”真实部署接线仍是上线前缺口。
- 历史资料只完成迁移程序和 dry-run 能力，未扫描、预览或写入 production 真实资料。
- 当前 feature 代码未部署；production 真实 revision 存在上述文档/容器标签差异，本轮不扩大审计。

### 1.1.1 2026-12-15 feature 核心链路收口

- 新增非破坏性 runtime summary selection：只对与 `summary_parts` 尾部按时间顺序严格完全匹配的 `summary_chunks` 做追溯；前缀按 legacy 原样保留，失配时完整 fallback，不猜测。
- 已有 active daily summary 的日期由每日正式摘要替代其 chunks，超出“最近几天”窗口的已收口日期不重复注入；未收口 chunks 保留。
- 日记不再被当作“近期连续摘要”注入；continuity context 只负责话题/待办，diagnostics 分开显示 legacy/daily/chunk/topic/todo 和 omitted 理由。
- 8 轮主链已实际使用 `SUMMARY_CHUNK_PROMPT`，保留原请求、监控、失败保护、CAS 和 chunk+cursor 事务。
- 已删除轮转后自动 summary->diary 运行链；兼容 key 默认 false，手工历史迁移工具保留。
- 每日正式摘要、日记、话题/待办拆成三套独立开关/运行条件，前两者默认 false；旧 Shadow Push 默认 false 且有产品级暂停门。
- 手工整理今天默认 `same_day`，历史日期默认 `next_day`，可在来源数量/分段/时间范围预览中切换。
- 从日记整理候选改为可搜索下拉选择的用户链，不再要求手输数据库 ID。
- IO bridge 已确认为现有 one-shot CLI，但无 HTTP 入口；已在仓库增加未部署的最小 HTTP wrapper 候选、隔离单测和部署设计。production bridge 仍未改动。
- 390px 仍未重试；保留 500px browser PASS 的原有结论。

## 1.2 2026-12-15 production 摘要恢复尝试与回滚

用户明确授权直接恢复当前 production 摘要轮转。通过 SentinelX 连接 production `8d6fee6...` 后，重新核实到真实边界：

- 最后一条已摘要 user：`#7213`
- 第一条未摘要 user：`#7215`
- boundary dry-run：checkpoint=7213，effective `a_start_round=2407`

但 production 8d6 的 `build_partitioned_messages()` 会把 checkpoint 之后尚未摘要的全部 B 区原文注入聊天请求。由于当前积压约 494 轮，正式确认边界后下一次真实聊天请求膨胀到约 456k tokens，上游 `openai/gpt-4o-2024-11-20` 以 128k context limit 返回 HTTP 400。

两次失败请求还会在调用聊天上游前先执行最多 2 次摘要轮转，因此 summary 曾短暂变化。随后已使用 repair snapshot ID 11 将 production 完整还原到恢复前状态：

- summary SHA256：`0f960bd0683ec6e00ecbf890a72e2d4e9e4670fcfdcb62ef8b18b6e22412d54a`
- summary chars：8588
- `a_start_round=2420`
- `summary_checkpoint_user_id=NULL`
- legacy boundary 再次处于未确认/暂停轮转状态

因此当前 production 聊天恢复为原 8d6 安全行为，摘要仍暂停。后续不得再次只写入旧边界 checkpoint；必须先解决“历史 backlog 全量进入 B 区聊天上下文”的兼容问题，或采用独立离线 backfill / bounded-B 方案。


### 1.3 2026-12-15 production 摘要补齐 hotfix

为解决 legacy boundary 恢复后 B 区全量历史进入实时聊天、导致约 456k token 上游 400 的问题，已从 production 稳定基线 `8d6fee6...` 单独创建并提交 hotfix：

- 分支：`hotfix/summary-backfill-2026-12-15`
- initial commit：`4642832d18288c22dbd7f4e5e3d6179be42df7be`
- current hotfix HEAD：`83090408eab0626ac43dee8e2046c410cc1058be`
- production 当前仍是原 `8d6` 容器，但已将该 hotfix 的 4 个文件受控覆盖到运行容器并重启；未重建 image，因此后续正式 redeploy 必须从该 hotfix commit 构建，不能仅按 image tag 判断运行代码。
- pre-hotfix 文件备份：`/home/ubuntu/backups/rora-summary-backfill-hotfix-20261215-010113`
- manual-UI v2 前备份：`/home/ubuntu/backups/rora-summary-backfill-v2-20261215-020248`

hotfix 行为：

- 新增单一入口“补齐缺失摘要”；v2 改为手动填写第一条未摘要 message ID、先预览前后原文和范围、再显式开始。
- 已核实边界固定为：最后已摘要 user `#7213`，第一条未摘要 user `#7215`。
- 当前范围为动态值，会随新聊天增加；2026-12-15 02:xx UTC live preview：起点 `#7215`、上一 user `#7213`、62 个完整 8 轮块、6 轮尾巴、目标 checkpoint `#8769`。
- backfill 在后台独立逐块生成；生成期间 current summary/cursor/checkpoint 不变，实时聊天继续走 unresolved legacy 的短上下文安全路径。
- 全部块成功后才在一个事务内保存快照并一次性更新 summary / cursor / checkpoint。
- 任一生成块失败、summary state 变化或历史源内容变化时不切换 current summary。
- 旧的复杂 summary-repair UI 在 production 页面隐藏，底层代码暂保留以便历史回滚，不作为当前恢复入口。
- 新接口已实测挂载：`/api/summary-backfill/preview`、`/api/summary-backfill/start`、`/api/summary-backfill/status`、`/api/summary-backfill/job/{job_id}`。Dashboard JS cache key 已更新到 `v=3.34-summary-backfill-manual`。
- production 当前 summary 仍保持原 hash `0f960bd0683ec6e00ecbf890a72e2d4e9e4670fcfdcb62ef8b18b6e22412d54a`、`a_start_round=2420`、checkpoint NULL；backfill 尚未由用户点击启动。

### 1.4 2026-12-15 Kelivo 客户端上下文兼容专项状态

摘要恢复过程中发现 Kelivo client system 长度从 1657/1671 等值在 2026-12-15 00:48 UTC 起连续变为 991 字（hash `2e01f857ad`，内容为 `<available_skills>...`）。

当前已确认：

- Gateway 自身 System Prompt、长期记忆、现有 summary、最近约 8 轮 DB 原文、当前时间注入仍正常进入聊天上下文。
- 12 月 2 日以后 partition 模式会丢弃客户端携带的旧 user/assistant 历史，以 DB 历史替代；若 Kelivo 的 BOTTOM_OF_CHAT 世界书以 user/assistant 形式发送，存在被误删的兼容风险。
- 当前 production 只新增了“最近一次原始 request outline”诊断：role / chars / hash / 前 1200 字 preview；完整原始 messages 和最终 upstream messages 全文查看器尚未上线。
- 历史服务器日志未保存每轮完整 request body，因此无法恢复 08:31 那个 1657 字 system 的完整正文。
- 世界书专项后续必须与摘要 backfill 分开处理；在该专项查清前不启动 backfill、不再修改 summary/cursor/checkpoint。

详见摘要恢复专项 handoff：`docs/HANDOFF-2026-12-15-summary-recovery.md`。

## 2. 2026-12-11/12 部署事实

### 已完成

- production predeploy baseline：
  `/home/ubuntu/backups/rora-predeploy-baseline-20261211-120138.json`
- runtime rollback snapshot：
  `/home/ubuntu/backups/rora-runtime-rollback-20261211-123119.json`
- deployment prep：
  `/home/ubuntu/backups/rora-deployment-prep-20261211-123512.json.pending`
- 两个后台任务持久化为 false：
  - `EXPERIENCE_CARD_AUTO_GENERATE=false`
  - `CONTINUITY_AUTO_ORGANIZE_ENABLED=false`
- 数据库轮换方案已经确定为 `DB-READY-B`：
  保留现有 `rora_gateway` role / owner / RLS / DDL 能力，只轮换密码，不在本次部署夹带最小权限架构重构。
- 用户已创建新的 OpenRouter key 与 DeepSeek key；DeepSeek memory / summary 可共用同一 key。
- `GATEWAY_SECRET / PUSH_SECRET / IO_INGEST_SECRET` 曾生成新值并在正式 deployment 中切换。
- production 已启动 `cac217...`，但正式 GO 没有完成，因为客户端鉴权与 Dashboard 产品验收出现问题。

### 凭据事故与当前边界

- 正式 deployment 指令中曾把 `GATEWAY_SECRET` 轮换夹带进功能部署，导致 Kelivo / Aru 原有 `X-Gateway-Key` 失效。
- 用户明确不满意该行为，并计划临时恢复原有客户端 secret 以恢复聊天。
- 旧 secret 曾进入旧 image history；因此恢复旧 secret 只能视为兼容性/可用性处理，后续安全轮换必须单独设计并由用户明确批准。
- **以后普通功能部署禁止顺带轮换客户端鉴权。**
- 代码部署、数据库迁移、凭据轮换必须分别授权。
- 后续优先实现短时间双 secret / previous-secret 兼容窗口，再做真正无停机轮换。
- 不得在文档、日志或回报中输出任何 secret 原文。

## 3. 当前 production 数据安全边界

除非用户明确批准独立数据迁移，不得因为代码回滚或 UI 重构：

- 覆盖 production 数据库。
- 用 baseline 恢复数据库。
- 重写原始 conversations。
- 重写当前 Prompt。
- 修复/推进 summary boundary、cursor 或 checkpoint。
- 自动导入历史信、每天一句话、旧摘要。
- 开启自动经历卡、自动 continuity organizer、旧主动消息或 Shadow Mind。

当前已知 baseline：

- System Prompt SHA256：
  `119d4b33d8d6b7fb5cd21e6e727d96a0657c8d8dcf6125769ad177a74eb11407`
- 当前 summary SHA256：
  `0f960bd0683ec6e00ecbf890a72e2d4e9e4670fcfdcb62ef8b18b6e22412d54a`
- summary chars：8588
- 历史 baseline：`a_start_round=2420`、`summary_checkpoint_user_id=null`、boundary=`legacy_cursor_only`
- **当前 production（2026-12-15 回滚后）：`a_start_round=2420`、`summary_checkpoint_user_id=null`；摘要仍暂停，聊天恢复原 8d6 安全路径。**

这些值用于部署/回滚异常核对，不代表应该主动迁移。

## 4. 2026-12-12 产品验收结论

此前“Dashboard 配置与 UI 已收口/已通过用户验收”的旧描述**已经失效**。

真实用户验收发现：

- 100% 浏览器缩放时保存入口可能不可见。
- 设置中心同一配置重复出现在多个分类。
- “其他”等分类命名和大量长说明不适合作为日常产品 UI。
- 日历当前“摘要 / 信 / 每天一句话”实现缺少日记完整产品能力。
- 历史摘要、真实信、每天一句话没有完成正式历史迁移。
- 话题/待办后端已有部分能力，但 Dashboard 只有半成品展示；缺少完整人工创建、编辑、历史生成、来源查看等。
- 旧摘要历史与新的 `diary_entries` 没有建立完整 verified source IDs 链。
- 当前连续摘要保存结构没有为每个摘要小块保存完整 source message IDs /时间范围 / 模型 /版本。
- IO 页面只展示最近若干 raw events，不能清楚表达每类最新生活状态；当前全局限频还可能让不同 IO 类型互相阻塞。
- IO 普通设置暴露“每几轮注入”“最大字符数”等不适合用户直接管理的内部参数。
- Shadow Mind Phase A2 当前产品无实际价值，应关闭/隐藏但保留代码和数据，未来“心潮”可能复用。
- 当前旧 Shadow Push 不是最终主动消息设计，应关闭，不作为完成品。
- Dashboard 当前单页存在过度加载、全局轮询、整块重渲染等性能问题；网页卡顿不能全部归因于网络。

完整新要求见：
`docs/rora-product-spec-2026-12-12.md`

## 5. 当前摘要/日记最终产品定义

### 摘要

- 保留现有每 8 轮生成一份小摘要的机制，避免重做已验证连续性。
- 每 8 轮小摘要单独保存，不滚动覆盖上一份。
- 每个小摘要必须补齐：
  `chunk_id / source_message_ids / source time range / model / generated_at / session`。
- 小摘要默认不在普通日历逐篇展示。
- 每个北京时间自然日最终生成一份唯一的**每日正式摘要**：
  - 一个标题；
  - 一篇整体正文；
  - 永久保存数据库；
  - 可编辑、可重新生成、可查看修改记录；
  - 可追到小摘要及原始消息。
- 正式摘要生成不能只做“摘要再摘要”；重要内容根据 source IDs 回看原文。

### 日记

- 日记不再按每 8 轮机械生成。
- 日记按自然连续对话段组织，一天可以 0～N 篇。
- 不强制标题。
- 普通 UI 直接显示：
  - 起止时间，例如 `00:02–00:49`
  - 来源消息数量，例如 `50 条来源消息`
  - 模型
  - AI整理 / 人工修改状态
- 日记支持“当天陆续”和“次日整理”两套 Prompt；默认推荐次日整理，同时支持当天陆续和手工整理。
- 日历某天和“整理进度”都可以触发同一个“整理日期”底层动作；这是允许的实用性重复入口。
- 每篇日记必须绑定 verified source IDs，支持 Dashboard 内部查看原文。

旧文档中的“日记仍按每8轮增量生成”已经被 2026-12-12 决策覆盖。

## 6. Source ID / 来源链

目标对象：

- memory
- experience card
- summary chunk
- daily summary
- diary
- topic/info card
- todo

都应具备真实来源链。

当前事实：

- 普通记忆 / 经历卡已有 verified source ID 基础。
- diary/topic/todo schema 已具备 source IDs 字段。
- 当前摘要小块仍未完整保存逐块 source IDs；必须在下一版补齐。
- 旧摘要直接导入 diary 时 source IDs 可能为空，不能误写成已解决。

历史来源无法确认时保留 unknown / imported / legacy，不伪造 ID。

## 7. 日历 / 信息卡 / 待办下一版方向

- 月历日期下可显示小数字表示当天日记篇数。
- 有聊天来源但无日记的日期，点开后直接提供“整理这一天”。
- 日期内容区类型：摘要 / 日记 / 信 / 每天一句话。
- 正文区域固定/限制合理高度，内部滚动，避免长信/长日记无限撑高整页。
- 右侧取消两个上下堆叠宣传板；改成一块完整高度 `话题 | 待办` tab 区域，内部滚动。
- 信息卡支持：
  - 人工新建
  - 从历史聊天生成
  - 从日记整理（0～N 张）
  - 自动增量
- 自动增量只处理 checkpoint 后新增内容，不代表禁止人工补历史。
- 信息卡与待办都必须支持编辑、来源、修改记录、状态管理。
- Dashboard 自己提供原文查看器，不依赖 Kelivo/Aru deep link。

## 8. IO 下一版方向

- 按日期查看：今天 / 昨天 / 前天 / 选择日期。
- 每天展示该日当前有效快照。
- 固定类型卡显示真实主值：活动、位置、天气、步数/运动、睡眠、健康、设备等。
- 今天没有数据不能拿昨天数据冒充。
- 同一天手工重新获取：
  - 新非空值覆盖旧值；
  - 新响应缺失某类型/字段不清空已有有效值；
  - 请求失败不覆盖；
  - 明确权限关闭/不可用才改变状态。
- 增加真实 bridge 手动 refresh。
- raw events 保留在技术详情，不作为主页面。
- 排查 Gateway 全类型共用限频与 bridge batching。
- 普通设置只保留“接收生活感知”“允许 Rora 使用生活感知”。

## 9. 设置中心与性能

- 一个参数一个正式位置。
- 普通设置说明短、单位明确；技术参数进高级详情。
- 保存入口在 100% 缩放下始终可见。
- 旧主动消息、Shadow Mind、自动 organizer、经历卡自动生成在重新验收前保持关闭。
- 页面改为 lazy load；后台轮询只在对应页面可见时运行。
- 局部修改只局部刷新，避免每次整块 `loadContinuity()`。
- 本地 UI 操作应即时响应，不等待网络。
- 减少整块 DOM 重建和不必要的动画/滤镜成本。

## 10. 历史迁移

历史摘要、信、每天一句话、旧资料一直是计划内需求。

下一版必须：

- 优先寻找真实服务器/数据库/项目文件来源。
- 支持文件导入/拖放，不只靠 textarea 粘贴。
- 只读解析 -> 预览数量/日期/重复/错误 -> 快照 -> 用户确认 -> 写入 -> 验证/回滚。
- 不要求用户逐条人工检查或搬运。
- 不猜 source IDs。

## 11. Coolify realtime

用户看到：
`Cannot connect to real-time service`

当前判断：这是 Coolify 自身 realtime/WebSocket UI 链问题，与 Gateway 主聊天鉴权问题分开。

后续独立核实；不要用“Disable realtime”作为根因修复。

## 12. 回滚后的开发入口

用户准备回滚 production 代码到 `8d6fee6...` 后：

1. 先核实实际 production revision、客户端聊天恢复情况和数据库/Prompt/summary 基线。
2. 不重新做已完成的 baseline、secret history、候选测试。
3. **开发基线固定为 `cac217...` 的业务代码，不得以当前 production 的 `8d6...` 作为新开发起点。** 为保留 2026-12-12 最新文档，实际新分支从当前远端 docs-only HEAD 建立；先验证 `cac217...HEAD` 只有文档差异，再开始业务代码修改。
4. 先建立差异矩阵：
   `最终产品要求 -> cac217 实现 -> 问题 -> 修改 -> 测试`
5. 按 `docs/rora-product-spec-2026-12-12.md` 与 `docs/dashboard-ui-interaction-spec-2026-12-12.md` 一次性实现和验收。
6. 不边上线边补 UI；开发/测试完成后再受控部署。
7. 每完成自然阶段更新本页和当前专项对应的 handoff。

## 13. 当前文档优先级

当前有效：

1. 实际生产/仓库/数据库
2. `CURRENT_STATE.md`
3. 与当前专项对应的最新 handoff；摘要恢复专项为 `docs/HANDOFF-2026-12-15-summary-recovery.md`
4. `docs/rora-product-spec-2026-12-12.md`
5. `AGENTS.md`
6. 历史日期 handoff/audit/roadmap

以下旧文档保持历史原样，但其中与 2026-12-12 新规格冲突的产品决策已 superseded：

- `docs/gateway-roadmap-handoff-2026-12-02.md`
- `docs/dashboard-config-audit-2026-12-08.md`
- `docs/HANDOFF-2026-12-09.md`
- 以及更早的日历/自动整理设计描述。

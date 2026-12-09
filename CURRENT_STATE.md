# Rora Gateway 当前状态

最后更新：2026-12-09（Asia/Shanghai）

> 本页是长期项目的当前真实状态首页，只保留仍然有效的事实。每完成一个自然功能阶段、发生关键架构变化、准备交接或准备部署时，都必须覆盖更新本页。

## 版本状态

- 当前 branch：`fix/stable-8d6-calendar-rora-2026-12-03`
- 上一个已交付功能 commit：`66b83a58b9bb700d7efc8e966fa8f3919442f93b`（Dashboard、startup defaults、测试与交接提交）
- PostgreSQL 全量条件测试与 Coolify 构建安全状态收口 commit：`ffac3937ccd92e8401f78f70ad044f7d3487f6e4`；其后仅允许交接规则/状态文字维护，实际远端 HEAD 以 GitHub 当前分支为准。
- 开发起点：`8d6fee6f902af669007b1430a0b7399d848e437a`
- 当前线上运行 commit：`8d6fee6f902af669007b1430a0b7399d848e437a`
- 当前开发内容尚未部署。
- 本阶段提交前基准 HEAD：`d4d4c7536e13dc456457e3f92e64a4a0041c6ae9`；最终 Dashboard 配置与 UI 收口代码、测试和交接文档与本文同一提交，交付 commit 以本文所在分支的当前 HEAD 为准。
- GitHub 远端分支：`origin/fix/stable-8d6-calendar-rora-2026-12-03`，已成功 push 并设置 upstream。

## 最高优先级限制

- 禁止部署，禁止写线上数据库。
- 禁止修改线上 Prompt、summary、cursor 或 checkpoint。
- 正式 Rora Prompt 只有一份，位于 `gateway_config.systemPrompt`；`system_prompt.txt` 仅在数据库不存在 Prompt 时作为 fallback。
- Prompt 强化必须在用户查看并确认完整预览后手动执行；禁止在应用启动时自动迁移或写入。
- `#7325` 只是摘要边界候选假设，不是已确认恢复边界；当前摘要恢复必须保持只读。

## 客户端架构与兼容性现状

- Rora Gateway 面向多个聊天前端提供同一套长期记忆与上下文能力；当前已知使用前端包括 Kelivo 与 Aru，后续其他兼容前端也应能够接入同一 Gateway，而不重新建立一套独立记忆。
- 客户端可以拥有各自的 System / 世界书 / UI 与工具协议差异；共享的聊天历史、记忆、摘要和长期状态不能依赖某一个客户端私有存储。客户端差异必须被诊断和隔离，不能因为切换前端而破坏共享记忆。
- **Aru 的工具重复调用问题仍未确认修复。** 当前仓库没有可证明该问题已经关闭的专项结论；后续处理时必须从真实 Aru 请求/工具调用链重新核实，不得把现有通用 tool-call 测试当成该 bug 已解决。
- 多前端兼容属于长期核心要求。任何新前端接入都要分别验证认证头、System / 世界书透传、multimodal、streaming、tool calls、历史持久化和同一记忆链路，而不是只验证“能返回文本”。

## 已完成并确认的主要功能

- 已从确切稳定版本重新建立干净开发线，并选择性移植所需能力。
- 保留每 8 轮摘要机制；支持真实摘要日期格式解析、摘要日历索引和北京时间最近 X 天滑动读取，旧摘要不删除。
- 统一日历支持“摘要 / 信 / 每天一句话”切换；每天一句话采用周期内稳定、跨周期轮转的持久分配设计。
- 话题池与持续进展共用同一套主题数据；待办独立管理 pending、needs_confirmation、completed、cancelled、changed 状态。
- 已实现 Prompt 只读合并预览，以及需显式确认的快照、CAS、手动执行和回滚机制；启动自动迁移已取消。
- 已实现摘要恢复的只读证据分析，以及快照、dry-run、CAS 和回滚能力；未在线上执行。
- 已增强客户端上下文诊断，可区分捕获内容、实际透传内容、最终上游布局和 provider usage，并用 hash 串联。
- 已将自包含 Dashboard 产品预览的视觉与交互方式合并进生产 Dashboard；日历、话题、待办和上游诊断继续读取真实 API，没有把示例数据带入生产页面。
- Dashboard 的 Prompt 管理已改为显式 preview → hash/CAS apply → snapshot → rollback；通用 `/api/settings` 已拒绝直接写 `systemPrompt`，数据库唯一真源仍是 `gateway_config.systemPrompt`。

## 2026-12-05 至 2026-12-07 验证结果

- 在与 `Dockerfile` 一致的 Python 3.12 一次性容器中重新运行完整测试：`408 passed, 32 skipped`（收集 440 项，2.39 秒）。当前 pytest 输出不再单列旧报告中的 13 个 subtests，因此不能继续把旧数字当作本轮输出。
- 重新运行 Prompt、Prompt 迁移、摘要边界专项：`25 passed`（1.07 秒）。
- `node --check` 已通过 `static/js/dashboard.js`、`static/js/legacy-boundary.js`、`static/js/memory-bulk-restore.js`。
- `templates/dashboard.html` 与 `previews/dashboard-product-preview.html` 均通过 Python HTML parser；`git diff --check` 通过。旧记录中的 `templates/dashboard-preview.html` 不存在于当前真实工作树，不能继续写成已验证文件。
- 2026-12-06 在服务器现有 Gateway Python 3.12.16 应用容器中复用 `/tmp/rora-pytest`（pytest 9.2.0），并使用独立一次性 `pgvector/pgvector:0.8.0-pg17` 测试数据库容器，重新运行 4 项真实 PostgreSQL 集成测试：`test_rora_prompt_postgres.py` 1 项与 `test_summary_boundary_postgres.py` 3 项全部通过，结果为 `4 passed in 3.16s`。测试显式清空生产 `DATABASE_URL`，只连接固定的隔离数据库 `gateway_test`；未连接或修改生产数据库。该结果验证了 Prompt CAS/回滚和摘要边界确认、冲突拒绝、事务回滚的真实 SQL 行为，不等同于应用完整首次启动写入的动态验证。
- 2026-12-06 使用同一服务器 Gateway Python 3.12.16 应用容器与独立一次性 PostgreSQL 17 测试库，对当前代码执行两次真实 `lifespan`。动态验证结果：33 张表齐全；哨兵 Prompt、聊天（含 metadata）、记忆、当前摘要、`a_start_round`、`summary_checkpoint_user_id`、历史摘要和已有 `partition_session_id` 两次启动均未变化；首次启动会把 6 个连续记忆自动化键覆盖为默认值并写迁移标记，但保留已有 `CONTINUITY_RECENT_DAYS=9`；迁移标记存在后，第二次启动保留人工改回的 `CONTINUITY_CONTEXT_ENABLED=false` 与 `CONTINUITY_AUTO_POLL_MINUTES=37`；同名 `user_birthday` 预置纪念日两次都被覆盖，旧 `story_anniversary` 被删除；隔离 session 无消息时两个真实后台首 tick 未写 topic、todo、job、token usage 或经历卡任务。测试未连接生产数据库，临时库、服务器临时源码和脚本均已清理。
- Dashboard 合并后专项测试：`19 passed in 2.15s`。随后在当前代码上重新运行完整无数据库回归：`412 passed, 32 skipped, 13 subtests passed in 6.19s`；唯一 warning 是 Starlette TestClient 对 anyio 旧别名的弃用提示。新增测试覆盖真实数据容器、诊断 API 接线、Prompt 安全流程 UI 和通用 settings 旁路拒绝。
- 2026-12-06 用本机无头 Chrome 的设备模拟接口审核当前生产模板，覆盖 1440px 桌面与 390px 手机视口；页面由 localhost 临时服务加载真实 HTML/CSS/JavaScript，并用受控代表性 API 数据验证日历、摘要、信、每天一句话、话题、待办、本轮上下文、hash 链、provider usage、当前/历史摘要和 Prompt 安全入口。页面级横向溢出、重复 ID、脚本异常均为 0；Prompt 错误确认词在 apply 与 rollback 两条路径都被拒绝。审核发现手机顶部状态区可读性不足，已改为两列布局，第三项与保存按钮独占整行并复验通过。临时服务器的图标路由 404 不属于 Dashboard 应用错误。
- startup-write 覆盖修复专项：普通测试 `11 passed in 2.07s`；随后在严格固定的隔离 `gateway_test` 中执行两次真实 `database.init_tables()`，结果 `1 passed in 2.17s`。人工连续记忆配置（包括空字符串值）、人工同 event type 纪念日、旧 `story_anniversary` 及原 `updated_at` 均保留；真正缺失的默认配置与预置纪念日仍会创建。
- 最终 Dashboard/startup/Prompt 专项：`11 passed in 2.90s`；随后在包含手机布局修复的最终工作树运行完整无生产数据库回归：`415 passed, 33 skipped, 13 subtests passed in 5.85s`。唯一 warning 仍是 Starlette TestClient 的 anyio 旧别名弃用提示。
- 2026-12-07 继续复用服务器现有 Gateway Python 3.12 容器、`/tmp/rora-pytest` 和服务器已有 `pgvector/pgvector:0.8.0-pg17`，在独立一次性 PostgreSQL 17 测试库中补跑此前完整回归跳过的其余 28 项真实 PostgreSQL 条件测试，结果为 `28 passed in 5.16s`。覆盖 conversation recycle 3 项、memory bulk restore 7 项、partition history 2 项、Pawwake migration 1 项、pinned memory 4 项、verified sources 4 项、experience cards transaction 7 项；测试显式清空生产 `DATABASE_URL`，临时数据库和源码目录均已清理。结合此前 Prompt/摘要 4 项与 startup defaults 1 项，33 项 PostgreSQL 条件测试现已全部在真实 PostgreSQL 路径通过。
- 2026-12-07 通过 GitHub Contents / Git Blob API 直接核实：基线 commit `8d6fee6f902af669007b1430a0b7399d848e437a` 中 `wheels/jieba-0.42.1.tar.gz` 仍为 19,214,172 字节，blob `101b2ef499c0c3044abc770cf6ba09bfce958463`；`static/rora-avatar.png` blob 为 `ec658ca366dc40dffea475324e4859685f96ec89`。Mac 工作树缺失是 partial clone / sparse checkout 的本地表现，不再视为 GitHub → Coolify 构建阻塞，不再进行 wheel SCP/rsync。
- 2026-12-07 已将当前全部有意修改提交为 `66b83a58b9bb700d7efc8e966fa8f3919442f93b` 并 push 到 GitHub 同名分支，未 merge `main`、未创建 PR、未部署。
- 2026-12-07 已在 Coolify 数据库中把 11 个敏感变量的 production/preview 共 22 条记录改为 `runtime=true, buildtime=false`；`PIP_INDEX_URL` 改为 `runtime=false, buildtime=false`。变量和值均未删除或轮换，运行中容器未重启。
- 从 GitHub 同名分支浅克隆 commit `66b83a58b9bb700d7efc8e966fa8f3919442f93b`，成功构建未启动、未部署的候选镜像 `rora-gateway-candidate:66b83a5`。候选 `docker history` 对当前运行容器的 11 个非空敏感值逐项核对均为 clean，且不存在敏感变量赋值；旧 `PIP_INDEX_URL` 不含 URL 认证结构，候选镜像未设置该环境变量。

## 2026-12-09 Dashboard 配置与 UI 收口最终状态

- UI 已通过用户验收并锁定：日历/信息卡、六类设置中心、模块摘要与原地展开、摘要管理、本轮上下文、System Prompt 和浅色语义按钮已收口；wide-1440 / narrow-390 均无水平溢出，browser console error 为 0。
- 用户策略设置已完整接入 `gateway_config → startup restore → /api/settings GET/PUT 校验 → runtime hot update → Dashboard`：主动消息上限/最短间隔/常规频率、记忆提取与注入开关、摘要异常提醒、连续整理周期/静默时间、经历卡自动生成周期/静默时间、IO 接收频率和共享召回预算。
- 设置页必须完整加载后才可保存；折叠和分类只改变展示，所有控件仍在 DOM 中。部分 API 保存只写提交字段，不会重置其他类别。
- 内部保护未暴露为普通设置：经历卡单次最多 1 张、经历/连续整理 batch limit、主动消息随机抖动、decision cooldown、Bark/HTTP 重试和 Prompt CAS/快照/回滚协议仍是内部安全与实现边界。
- 最终服务器 Gateway Python 3.12 专项：`311 passed, 7 skipped, 13 subtests passed in 5.25s`；覆盖 Dashboard/settings、push、IO、continuity、experience、memory、summary 和 Prompt。
- 服务器独立 PostgreSQL 17：settings/startup 持久化与重启恢复 `2 passed in 2.58s`，Prompt/摘要事务路径 `4 passed in 2.14s`；显式使用 `gateway_test`，未连接生产数据库。
- 最终完整无生产数据库回归：`420 passed, 34 skipped, 13 subtests passed in 6.26s`；唯一 warning 为既有 Starlette/anyio 弃用提示。JavaScript syntax、HTML parser、重复 ID 和 `git diff --check` 全部通过。
- 详细配置分类与固定边界见 `docs/dashboard-config-audit-2026-12-08.md`。

## 首次启动数据库写入审计

入口为 `main.py` 的 `lifespan`。仅当 `MEMORY_ENABLED=true` 时，依次调用 `init_tables()`、`init_continuity_tables()`、`init_calendar_content_tables()`、`ensure_token_usage_table()`，恢复数据库配置，执行一次性连续记忆默认配置迁移，并启动经历卡与连续记忆后台循环。

### Schema 初始化清单（33 张表）

- 核心与运行状态（22）：`conversations`、`memories`、`conversation_recycle_bin`、`shared_experience_cards`、`experience_card_generation_jobs`、`experience_card_auto_state`、`gateway_config`、`system_prompt_snapshots`、`session_cache_state`、`historical_summaries`、`summary_health_status`、`operational_health_status`、`important_dates`、`shadow_push_decisions`、`shadow_mind_state`、`shadow_mind_event_log`、`shadow_mind_state_history`、`thought_pool`、`drive_event_log`、`io_context_events`、`io_context_latest`、`token_usage`。
- 连续记忆（7）：`diary_entries`、`diary_entry_versions`、`topic_cards`、`topic_card_versions`、`todo_items`、`todo_item_versions`、`continuity_jobs`。
- 日历内容（4）：`calendar_letters`、`daily_quotes`、`daily_quote_cycles`、`daily_quote_assignments`。

DDL 主要使用 `IF NOT EXISTS` 或先检查后变更，重复启动在结构上基本幂等；还会尝试 `CREATE EXTENSION IF NOT EXISTS vector`。若扩展不可用则使用 JSON embedding 列，不会因此强制开启向量检索。经历卡任务状态约束会在每次启动时重建，旧列迁移与部分 `ADD COLUMN` 会为既有行补默认值，但没有发现启动时改写聊天、记忆、摘要正文、摘要游标或 checkpoint 的 DML。

### 业务默认值和条件写入

- `important_dates`：预置纪念日现按 `event_type` 使用 `INSERT ... ON CONFLICT DO NOTHING`，只创建真正不存在的记录；已有同名 event type 的人工字段和 `updated_at` 不再改写，旧 `story_anniversary` 也不再在启动时删除。
- 连续记忆默认迁移：仅当 `CONTINUITY_V2_AUTOMATION_DEFAULTS_APPLIED` 不为 `true` 时检查 7 个产品默认键；每个键只在数据库字典中完全不存在时初始化，已有 `false`、自定义数值或空字符串都保留，最后写入迁移完成标记。标记存在后不再写任何默认值。
- 分区 session：仅在启用分区、数据库尚无 `partition_session_id` 且环境变量非空时写入；已有数据库值只读取、不覆盖。
- Prompt：`lifespan` 不执行 Prompt apply 或自动迁移。首次实际请求调用 `get_system_prompt()` 时，只有数据库缺少 `systemPrompt` 才会把非空 `system_prompt.txt` fallback 写入；已有数据库 Prompt 不覆盖。
- 启动完成后两个后台循环会立即执行一次 tick 再休眠。经历卡循环仅在相应开关开启时可能写任务、卡片、状态、token usage 和健康状态；连续记忆自动整理默认会被上述迁移开启，满足活跃 session、静默时间、新消息和模型配置等条件时，可能写 topic/todo、版本、`continuity_jobs` checkpoint 和 token usage。这些不是 schema 初始化，生产部署前必须明确决定是否允许首次启动立即运行。

风险判断（静态审计 + 隔离 PostgreSQL 动态验证）：未发现首次启动直接重写现有 Prompt、摘要正文、摘要 cursor/checkpoint、记忆正文或历史聊天；已确认的同名 `important_dates` 和连续记忆默认配置覆盖风险已由“仅缺失初始化”关闭。启动仍不是纯只读：后台任务会立即 tick；无消息隔离场景已验证不写数据，但生产存在满足自动整理条件的新消息时仍可能按既有业务规则产生记录。

## 当前未完成事项

- Prompt 合并稿尚待用户审阅确认，未执行线上写入；客户端 System / 世界书的真实段落级重复仍无法完整核验。
- 摘要真实覆盖边界尚未确认，自动摘要恢复继续暂停；任何候选都不得直接执行。
- Dashboard 合并代码尚未部署，也未在真实生产数据上做浏览器端到端验收；真实信件与每天一句话数据尚未导入。
- Dashboard 配置与 UI 收口已通过验收和最终测试，但仍未部署；生产仍运行旧 commit。
- 开发分支已 push 但尚未部署；Coolify 应用当前仍配置旧来源分支/commit，正式部署前需要明确切换到已审核的 GitHub 同名分支和最终 commit。
- 两个后台循环启动后立即 tick 的既有行为未在本阶段修改；部署前仍需确认这符合生产预期。
- 旧 Gateway 镜像仍保留历史泄露值；新构建泄露路径已经关闭并由候选镜像验证，但旧凭据尚未轮换、旧镜像尚未删除。
- Aru 工具重复调用旧问题仍未确认修复，属于后续独立专项；本阶段没有完成该客户端专项排查，不得误写为已解决。

## 当前已知风险

- 线上摘要正文曾被整体替换和局部编辑，正文、旧游标与真实覆盖范围不完全一致；猜错边界会重复摘要旧事实。
- Prompt 强化可能与客户端 System / 世界书重复；缺少客户端原始分段时不能把合并后的 `role=system` 误判为单一来源。
- `previews/dashboard-product-preview.html` 仍只是示例数据参考；生产模板已经接入真实 API，但未部署前不能视为线上 Dashboard 已更新。
- 首次启动并非纯只读初始化；默认配置覆盖已修复，但立即后台 tick 在满足现有业务条件时仍可能产生新业务记录。
- 当前线上旧镜像历史元数据仍包含明文敏感配置。本文不记录具体值；新构建路径已关闭泄露，但必须在正式部署前轮换受影响凭据、更新 runtime 环境变量，并在新版本稳定和旧凭据失效后再处理旧镜像。

## 下一步

1. 下一阶段为生产部署准备：以已 push 的 GitHub 同名分支和最终 commit 为唯一代码来源，Mac 不作为测试、构建或依赖安装的前置环境。
2. 正式部署前制定并经用户确认凭据轮换清单、runtime 更新、Coolify 来源分支/commit 切换和回滚步骤。
3. 部署新镜像并验证稳定、旧凭据失效后，才可删除旧 Gateway 镜像；本阶段不执行这些动作。
4. 部署前再次确认是否接受两个后台循环启动后立即 tick 的既有行为。
5. Prompt 合并与摘要边界仍等待用户独立审阅确认，不与部署自动执行。
6. Aru 工具重复调用留待后续专项，不与本次部署自动捆绑。

## 详细文档

- [最新 GitHub/服务器交接（当前执行入口）](HANDOFF-2026-12-07.md)
- [2026-12-04 开发交接（历史资料，仅供追溯）](docs/HANDOFF-2026-12-04.md)
- [2026-12-04 部署前报告（历史资料，仅供追溯）](docs/predeploy-final-report-2026-12-04.md)
- [Rora Prompt 完整合并预览（尚待用户独立审阅）](docs/rora-prompt-merge-preview-2026-12-04.md)
- [摘要恢复只读证据报告（尚未执行线上恢复）](docs/summary-recovery-readonly-evidence-2026-12-04.md)
- [Dashboard 配置审计](docs/dashboard-config-audit-2026-12-08.md)
- [2026-12-09 最终交接](docs/HANDOFF-2026-12-09.md)

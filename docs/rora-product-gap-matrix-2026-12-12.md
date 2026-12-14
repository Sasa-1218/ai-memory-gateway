# Rora 产品重构差异矩阵 — 2026-12-12

> 基线：`cac2172154e2f6a9f35a13d9beb9641030ec932d` 的业务代码；开发分支从远端 docs-only HEAD `4db1ff94...` 建立。
>
> 本表是本轮实现清单。状态随代码和测试同步更新；“已存在”不等于已经满足产品验收。

| 最终规格 | cac217 当前实现 | 可复用部分 | 缺失 / 错误 | 主要修改位置 | 验收测试 | 状态 |
|---|---|---|---|---|---|---|
| 每 8 轮独立摘要 chunk | `session_cache_state.summary` 保存字符串数组，轮转 CAS/边界保护成熟 | 8 轮分区、checkpoint、CAS、失败保护 | 已新增独立 `summary_chunks`；来源 ID/时间/模型/收口状态由程序保存，legacy 不伪造 | `rora_product.py`, `database.py`, `main.py` | 真实 PostgreSQL 来源、chunk+cursor 事务测试 | completed |
| 北京时间每日唯一正式摘要 | 无独立表；历史摘要与 working summary 不是每日正式摘要 | 摘要模型调用、健康监控、原文读取 | 已新增唯一日记录、版本、chunk/原文关联、编辑/重生成/恢复 | `rora_product.py`, `main.py`, Dashboard | 真实 PostgreSQL 唯一约束、版本、原文链 | completed |
| 日记按自然连续对话段 | `diary_entries` 已有正文、日期、来源 ID、版本；当前手工创建/按来源重生成 | verified source IDs、版本快照、CRUD 基础 | 已接入规格 Prompt、北京时间分段预览、日期整理、队列、软删除/撤销、记忆参与开关 | `continuity_memory.py`, `rora_product.py`, `main.py`, Dashboard | 分段、来源范围、版本/CRUD 契约与 PG 测试 | completed |
| 整理进度 | 仅 `continuity_jobs` checkpoint/status；页面按钮散落在底部 | job 表、自动循环开关 | 已新增日期队列、预览、暂停/继续、失败详情、移除和原子拖动排序 | `rora_product.py`, `main.py`, Dashboard | 真实 PostgreSQL 原子排序及 stale order 拒绝 | completed |
| 统一来源链 | memory/experience 已有 verified IDs；diary/topic/todo 有部分 IDs | 原消息查询、经验卡来源预览 | 七类对象已统一 stable ID/session/message IDs/time/model/create source/version；legacy/imported/source_unknown 不伪造 | `rora_product.py`, `continuity_memory.py`, API, Dashboard | 来源合并、跨 session 拒绝、七类 viewer 契约 | completed |
| Dashboard 原文查看器 | 记忆检查器/经历卡各有局部来源弹窗 | `get_experience_source_messages`、conversation API | 已有统一对象入口、范围头部、顺序原消息与弱化 ID | `main.py`, `dashboard.html/js/css` | 七类对象路由/顺序/缺失提示 | completed |
| 信息卡四入口 | `topic_cards` + upsert + 自动增量；页面仅简化创建/状态 | schema、版本、自动 checkpoint | 已补人工编辑、历史/日记候选预览确认、事实/理解/推断分区、来源、版本、软删除 | `continuity_memory.py`, `main.py`, Dashboard | 四路径 API/UI 契约和来源链测试 | completed |
| 待办完整产品 | `todo_items` 支持五状态、来源 IDs、版本、自动增量 | upsert/status/版本 | 已补编辑、候选、信息卡关联/解除、来源、版本、软删除/撤销 | `continuity_memory.py`, `main.py`, Dashboard | CRUD、五状态、关联、来源、版本 | completed |
| 日历左主区 + 右侧整栏 | 当前月历 + 摘要/信/句子；话题/待办上下两块；日记隐藏在工程区 | 响应式月历与已验收主题样式 | 已改为 65/35、日记 tab/计数/时段/整理入口、单一话题待办右栏、长正文内滚动 | `dashboard.html/js/css` | 1440/1024/500实测；390 受 Chrome headless 最小视口限制待补 | completed_with_validation_gap |
| 有意义的修改记录 | 数据层有 versions；UI 用 `prompt()` 输入版本号 | 快照/恢复事务 | 已改为有意义写入快照、抽屉、当前/上一版/最初版和显式恢复 | `continuity_memory.py`, Dashboard | 版本 API/UI；无 browser `prompt()` | completed |
| IO 按日快照 | raw events + 全局 latest；Dashboard 最近 12 条 | 事件去重、latest upsert、鉴权、raw 保留 | 已实现按日 merge、固定类型卡、日期导航、分类限频和失败保留；production bridge 尚无可调用 refresh HTTP 入口 | `database.py`, `main.py`, Dashboard | PG merge/unavailable/部分缺失；浏览器错误态 | partial_bridge_integration |
| 设置中心唯一位置 | 分类首页/折叠卡/热更新已完成 | settings GET/PUT、持久化、startup restore | 已收敛为 8 个唯一任务分类；IO 普通页只保留接收/使用；sticky dirty bar 支持计数/放弃/保存 | `dashboard.html/js/css` | 设置专项、分类不重置、浏览器缩放 | completed |
| 历史资料迁移 | 摘要解析、信/句子 JSON textarea 导入 | 解析/去重的部分函数 | 已新增拖放/文件上传、dry-run 核数、快照、确认 apply 与 rollback；未扫描/写入 production 真实资料 | `rora_product.py`, `main.py`, Dashboard | parser 去重/unknown、PG apply/rollback | completed_not_executed |
| 实验功能默认关闭/隐藏 | DB 配置可关闭 auto continuity/experience；Shadow 页面和旧 Push仍可见 | 配置开关 | Shadow Mind 导航已从普通 UI 移除，底层保留；auto continuity/experience/organizer 默认关闭 | `main.py`, Dashboard, settings | 默认值与 UI 契约 | completed |
| Dashboard 按需加载/流畅性 | 单一 5300 行 JS；DOMContentLoaded 启动多路 60 秒轮询；`loadContinuity()` 全量并发重拉 | 现有 API 可拆分调用 | 已改为模块 lazy load、可见性轮询、GET inflight 去重、日历层/月份缓存和局部错误保留；单文件仍较大 | `dashboard.js` | 1440/1024/500、90/100/110%、慢/空/错/大列表；请求 3～7 次 | completed_with_followup |

## 已确认不在本轮夹带处理

- production deployment / runtime / secret。
- System Prompt 正文。
- legacy summary boundary、cursor、checkpoint 恢复。
- 旧聊天删除或 production 数据迁移执行。
- 新主动消息产品、Pawwake、Aru duplicate tool-call。

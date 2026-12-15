# Rora Gateway 专项 Handoff — Kelivo 世界书与客户端上下文透传 — 2026-12-15

## 1. 专项目标

本文件只处理：

- Kelivo 世界书是否完整发送到 Gateway
- 客户端 System / BOTTOM_OF_CHAT / USER / ASSISTANT 型注入经过 Gateway 后是否被保留
- Gateway 最终发给上游模型的 messages 是否与预期一致

本文件不处理摘要 backfill 本身。摘要恢复仅作为可能影响 production 上下文链的外部状态记录，不在本专项修改范围内。

## 2. 当前 production 基线

- production image：`8d6fee6f902af669007b1430a0b7399d848e437a`
- production container：`c00b243abd37`
- 当前 runtime 不是纯 8d6：容器内已受控覆盖摘要 hotfix 文件
- 当前摘要仍处于安全回滚状态：
  - summary SHA256：`0f960bd0683ec6e00ecbf890a72e2d4e9e4670fcfdcb62ef8b18b6e22412d54a`
  - `a_start_round=2420`
  - `summary_checkpoint_user_id=NULL`
- 本专项期间不要修改 summary / cursor / checkpoint，不要启动摘要 backfill，不要为了本专项顺带处理摘要逻辑。

## 3. 已确认的客户端 System 时间线

production 日志显示 client system 长度会变化：

- 2026-12-15 00:29 UTC：1671 字
- 2026-12-15 00:31 UTC：1657 字
- 2026-12-15 00:48 UTC 起：连续多次为 991 字
- 991 字 hash：`2e01f857ad`
- 已知 991 字内容为 Kelivo 注入的 `<available_skills>...</available_skills>`

北京时间对应：

- 08:31：client system 仍为 1657 字
- 08:33:59：发生过一次 legacy summary boundary confirm
- 08:48:33：下一次 Kelivo 请求第一次出现 client system=991 字

当前只能确认时间上相邻，不能据此认定摘要 checkpoint 修改直接导致 Kelivo system 变短。

关键原因：client system 捕获发生在 `body = await request.json()` 之后、Gateway 任何去重/摘要/记忆处理之前；因此 08:48 那次请求到达 Gateway 时，role=system 已经只有 991 字。

## 4. Gateway 当前客户端上下文处理逻辑

12 月 2 日起的 production ancestry 中，以下 commit 改写了客户端历史处理：

- `0516f3db00601532c42a84f99597f09d8e5a7606`
- `6cd6d564b89f...`
- 后续 commit 继续调整 trailing user / tool continuation 去重

当前 partition 模式行为：

- Gateway DB 历史作为 canonical 历史
- client system 在 passthrough 开启时保留并合并
- 客户端旧 user/assistant 历史会被当作冗余过滤
- 当前尾部 user 保留
- 当前有效 tool chain 按 tool_call_id 校验保留

因此存在明确兼容风险：

如果 Kelivo 的世界书尤其是 BOTTOM_OF_CHAT 条目被序列化成普通 user/assistant message，而不是 system，它可能被 Gateway 当成客户端旧历史一起过滤。

这个风险已经从代码结构确认，但还没有用完整原始 request 证明某一条具体世界书确实在这里被删。

## 5. 当前 Gateway 自身注入层状态

近期 production 诊断已确认：

- Gateway System Prompt：正常进入
- 长期记忆检索：正常工作
- 当前 summary：正常进入
- unresolved legacy 状态下最近约 8 轮 DB 原文：正常进入
- 当前时间注入：正常进入
- EXPERIENCE_RECALL_ENABLED：当前 False
- IO 事件：正常入库，但当前 8d6 普通聊天链没有自动注入 IO context

这部分暂不改。

## 6. 当前 System Prompt 版本差异

production 当前数据库 systemPrompt：

- chars：4452
- SHA256：`e3e8be3375e5ac76a172912514c6d38e8550f2f2516b6b54912d353ce9e550bf`

2026-12-11 predeploy baseline：

- chars：3597
- SHA256：`119d4b33d8d6b7fb5cd21e6e727d96a0657c8d8dcf6125769ad177a74eb11407`

gateway_config 只有 key/value，没有 updated_at 或审计表。当前只能确认 Prompt 版本发生过变化，不能从现有服务器记录确认谁、何时、为何修改。

本专项先确认“是否正确进入最终请求”，不要顺手改 Prompt 内容。

## 7. 当前诊断能力

当前 production 已上线：

- 最近一次 client system 完整内容：仅内存
- 最近一次原始 request outline：仅内存
- outline 字段：
  - index
  - role
  - chars
  - hash
  - 前 1200 字 preview

尚未上线：

- Kelivo → Gateway 原始 messages 全文查看器
- Gateway → upstream 最终 messages 全文查看器
- 原始 / 最终逐条 diff

历史服务器日志也没有保存每轮完整 request body，因此不能恢复 08:31 那个 1657 字 system 的完整正文。

Docker 当前日志策略：

- json-file
- max-size=10m
- max-file=3

## 8. 本专项正确执行顺序

1. 先核对当前 runtime 代码与本 handoff 一致。
2. 不修改摘要状态，不启动 backfill。
3. 只增加只读诊断：
   - 完整保存最近一次 Kelivo → Gateway 原始 messages 全文
   - 完整保存最近一次 Gateway → upstream 最终 messages 全文
   - 仅内存，不长期落盘，重启即清空
4. Dashboard 能逐条查看完整 message，不截断 1200 字。
5. 用一条明确会触发已知关键词世界书的 Kelivo 消息测试。
6. 对比：
   - Kelivo 是否实际发送世界书
   - 世界书 role / 位置
   - Gateway 去重前后是否保留
   - 最终 upstream 是否存在
7. 若确认 Gateway 误删，只做最小兼容修复。
8. 不要简单恢复全部客户端旧历史，以免重新引入重复上下文、tool-chain 兼容和 token 膨胀问题。

## 9. 修改边界

本专项可以修改：

- 客户端上下文诊断
- 与世界书 / synthetic client context 识别直接相关的最小过滤逻辑

本专项不得顺带修改：

- summary / checkpoint / cursor
- backfill
- Prompt 内容
- 记忆召回策略
- IO
- Shadow Mind / Push
- 鉴权
- credentials
- 其他 Dashboard 产品功能

如果最终证明问题需要改变整体“Gateway DB 历史为 canonical、客户端历史去重”的架构，先停下并向用户说明主路线影响，不自行扩大修改。

## 10. 新窗口入口

新专项窗口第一步：

- 读取项目入口
- 读取 `CURRENT_STATE.md`
- 读取本文件
- 核对 production runtime

然后只回答：

- 已确认事实
- 尚未确认部分
- 本专项是否影响整体架构
- 下一步最小只读验证动作

不要从摘要 backfill 继续执行。

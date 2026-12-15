# Rora Gateway Handoff — 2026-12-15 — 摘要恢复专项

## 1. 本次目的

处理 production 8d6 的 legacy 摘要边界恢复，并验证恢复后聊天是否仍可正常工作。

## 2. 当前 production

- production image：`8d6fee6f902af669007b1430a0b7399d848e437a`
- production container：`c00b243abd37`
- active session：`有网关后的第一个窗口6.14`
- 当前开发分支：`feature/rora-product-rework-2026-12-12`

## 3. 已确认的真实摘要边界

通过 production 原始 conversations 对照现有 summary 尾部，已确认：

- 最后一条已摘要 user：`#7213`
- 第一条未摘要 user：`#7215`
- `#7213/#7214` 的“臭姐姐偷换概念 / 要不要从姐姐身上下来 / 滑下去会抓回来”等内容已进入现有 summary。
- `#7215` 起的“算盘打得真好 / 摸锁骨 / 以前不怎么主动碰屁股”等内容未进入现有 summary。

production 自带 round 分组 dry-run 得到：

- first_unsummarized_user_id：7215
- checkpoint_user_id：7213
- effective_a_start_round：2407

## 4. 恢复尝试为何失败

正式写入 boundary 后，8d6 的 `build_partitioned_messages()` 依据 checkpoint 重新计算 first unsummarized round，并把：

- A 区：下一个 8 轮块
- B 区：A 区之后**全部尚未摘要历史**

都直接拼入聊天上游请求。

当前 backlog 约：

- 494 logical rounds
- 61 个完整 8 轮块
- 6 轮余量

因此下一次真实聊天请求构造成约 456,403 tokens，上游 `openai/gpt-4o-2024-11-20` 返回 HTTP 400：

- endpoint maximum context：128,000
- requested：约 456k

这是当前“上游失败”的直接根因。

## 5. 额外副作用

8d6 会在调用聊天上游前先执行摘要轮转。

因此两次失败聊天请求虽然没有得到 assistant 回复，但先生成了若干摘要块，current summary hash 从原始：

`0f960bd0683ec6e00ecbf890a72e2d4e9e4670fcfdcb62ef8b18b6e22412d54a`

短暂发生变化。

## 6. 已完成完整回滚

使用 boundary confirm 前自动生成的 repair snapshot ID 11，完整恢复：

- summary 正文
- `a_start_round`
- `summary_checkpoint_user_id`

当前 production 已恢复为：

- summary SHA256：`0f960bd0683ec6e00ecbf890a72e2d4e9e4670fcfdcb62ef8b18b6e22412d54a`
- summary chars：8588
- `a_start_round=2420`
- `summary_checkpoint_user_id=NULL`

因此：

- 刚才失败请求提前生成的摘要块已清除
- 旧 summary 未被污染
- 8d6 再次进入 unresolved legacy boundary 安全模式
- 正常聊天会只保留最近有限原文，不再把 494 轮 backlog 全量发送给上游
- 摘要轮转仍暂停

## 7. 后续正确恢复路线

不得再次单独写入 checkpoint=7213 后直接让普通聊天承担历史 backfill。

正确方案必须二选一：

1. **独立离线 backfill**：历史 8 轮块在聊天请求链路之外逐块生成并 CAS 写入，直到 backlog 收敛到安全范围，再启用正常 checkpoint。
2. **修改 8d6 / 新版逻辑为 bounded B**：聊天上下文只携带有限最近轮，摘要 backfill 与聊天上下文解耦。

在没有完成其中之一前，production 保持当前回滚状态。

## 8. SentinelX

生产服务器已于 2026-12-15 接入 SentinelX：

- hostname：`VM-0-8-ubuntu`
- agent：0.23.64
- 用户安装时选择 passwordless sudo，因此 agent 当前 root-equivalent

后续仍按最小变更原则操作。

## 9. 本次没有做的事

- 未部署 feature 分支
- 未修改 GATEWAY_SECRET / PUSH_SECRET / IO_INGEST_SECRET
- 未修改 Prompt
- 未修改 IO / Shadow Push / Shadow Mind
- 未迁移 production schema

# 2026-12-15 · 客户端上下文 / Worldbook 诊断 hotfix

## 当前生产与代码
- 生产容器 c00b243abd37，基础镜像 8d6fee6，保留此前 summary-backfill hotfix 83090408 的代码。
- 新诊断分支 `hotfix/client-context-diagnostic-2026-12-15`，代码 HEAD `2dc7700fb0a2cb98c5eca5ae2692a33a568c7906`，基于 83090408。
- 2026-12-15 03:55 UTC 已仅覆盖 main.py、request_context_diagnostic.py、static/js/dashboard.js、templates/dashboard.html、tests/test_request_context_diagnostic.py 并重启原容器。未重新构建镜像或更改 Coolify 设置；下次完整部署必须包含此 hotfix，不能以旧镜像版本号判定实际运行代码。
- 覆盖前备份：/home/ubuntu/backups/rora-context-diagnostic-20261215-before-2dc7700（目录 0700，main.py/dashboard.js/dashboard.html）。回滚恢复这三文件，移除新增诊断模块及测试文件，再重启原容器。不要回滚数据库。
- 未修改上下文过滤、Prompt、模型请求内容、认证机制、数据库配置或摘要流程。代码修改已提交到独立分支；其他开发分支未部署。

## 诊断功能
Dashboard → 设置 → 客户端 System → 完整请求诊断 / 对比。沿用已启用的 CLIENT_SYSTEM_CAPTURE，普通聊天自动捕获。每个请求四阶段：raw/filter/constructed/final。filter 以原始消息对象身份与实际保留列表记录序号及原因；不是内容相等推断。final 指发往转发函数前已构造的最终 messages，并非上游接收成功证明。不记录认证头；仅进程内保存，最多 10 条、3 天、64 MiB 总容量、每阶段 16 MiB，超限明确标记未保存而不截断。重启清空；明确标记的辅助请求不捕获，构建阶段提前失败的请求尚无完整快照。没有数据库持久化及任意跨客户端的可靠识别。客户端未提供的世界书来源名称不猜测。

## 验证
- 使用生产容器内相同 Python 环境，在 /tmp/rora-context-diagnostic-stage-20261215 独立复制代码测试；真实数据库和上游调用以模拟替代。
- 新诊断 4 项、Dashboard 鉴权 5 项、多模态 8 项、工具链 7 项、legacy checkpoint 18 项、transparency dashboard 6 项，共 48 项通过。
- 模拟非流式及实际分区构建的流式入口，核对诊断开关不改变出站 messages；测试原始多模态完整保存、过滤、容量、清空、辅助请求排除、未登录及模拟聊天 Key 被拒绝、no-store。
- 生产部署后健康检查 200，新诊断列表匿名 401，版本化 JS 资源 200。HTML 无重复 ID、Python 编译通过。尚未进行真实登录浏览器交互验收、JS 独立语法检查及真实 Kelivo 消息对照。
- 部署前发现本轮之外已有 POST summary-backfill/start 成功，实际数据库 summary SHA256 e5e006ba4e9b63d9b2f370133e5ee4c59f25f560ae78c26f8151561c44c2ae67，42302 字，a_start_round=2903，checkpoint=8769。部署后复核四项完全一致。不得恢复先前 NULL checkpoint。
- 本次唯一剩余现场验证：保持 Kelivo 设置不变，正常发送真实消息，登录 Dashboard 刷新请求列表，检查 raw/filter/constructed/final。若存在 Worldbook 误删，先分析再授权修改。旧 1657→991 原文仍无法还原。


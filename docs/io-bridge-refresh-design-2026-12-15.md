# IO bridge one-shot refresh 最小接线方案（2026-12-15）

## 已确认现状

- 服务器 `/home/ubuntu/io-perception-bridge/bridge.py` 已是 one-shot 命令：调用 Feedling `io_cli.py perception`，规范化事件，再用 `X-IO-Key` POST 到 Gateway。
- 命令有 90 秒采集超时和 30 秒 Gateway POST 超时；日志只记状态、数量和短 hash。
- systemd 定义为 oneshot service + 30 分钟 timer，但当前没有 HTTP refresh 服务。
- Gateway `POST /api/product/io/refresh` 已会请求 `IO_BRIDGE_REFRESH_URL`，可用 `X-IO-Bridge-Key` 鉴权；未配置时正确返回 503，不会清空已有快照。

## 最小实现

为 bridge 增加一个很小的独立 HTTP wrapper，不重写采集逻辑：

1. `POST /refresh`，只接受 JSON `{"target_date":"YYYY-MM-DD","force_refresh":true}`。
2. 要求 `X-IO-Bridge-Key`，用 `hmac.compare_digest` 与独立 `IO_BRIDGE_REFRESH_SECRET` 比较。该 secret 不复用 `IO_INGEST_SECRET`。
3. 使用非阻塞文件锁；已有采集运行时返回 `409 refresh_already_running`，不并发启动多个 `io_cli.py`。
4. 调用现有 `bridge.py` 的 `run_io_cli -> build_events -> post_gateway`，不经 shell，不回传原始感知数据。
5. 成功返回 `200 {"ok":true,"event_count":N,"gateway_status":200}`；采集失败返回 502，超时返回 504，响应只含脱敏错误类型。
6. `target_date` 只用于请求与返回标识；快照归属仍以数据源的 `observed_at` 和 Gateway 北京时间规则为准，不伪造历史采集时间。

## 快照保留规则

- 新非空类型值合并/覆盖当日同类型有效快照。
- 本次缺少某类型时，不清空当日旧有效值。
- 采集、鉴权、Gateway POST 或部分信号失败时，不清空旧值。
- 只有数据源明确返回 unavailable / permission revoked，才将对应类型更新为不可用。

## 隔离验证清单

- 用 fake `io_cli` 返回固定信号，用本地 fake Gateway 接收事件，不连 production。
- 验证错误 secret=401、正确 secret=200、并发=409、采集超时=504、Gateway 失败=502。
- 验证 HTTP 响应和日志不含位置/健康 raw payload、`IO_INGEST_SECRET` 或 refresh secret。
- 验证部分信号缺失和失败都不清空已有快照。

## 生产部署（本轮未执行）

1. 先在隔离目录/端口通过上述测试。
2. 新增受限 systemd service，以 `ubuntu` 运行，仅在 Gateway 可达的内部地址监听；不开放公网端口。
3. 在 bridge 和 Gateway runtime 同步设置独立 `IO_BRIDGE_REFRESH_SECRET`，Gateway 设置内部 `IO_BRIDGE_REFRESH_URL`。
4. 先用受控 refresh 请求验证，再由 Dashboard 验证完整链路。
5. 部署需另行用户授权；本轮没有修改 `/home/ubuntu/io-perception-bridge`、systemd 或 production runtime。

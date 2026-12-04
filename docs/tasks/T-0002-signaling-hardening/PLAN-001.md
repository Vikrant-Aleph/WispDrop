# PLAN-001｜信令层安全加固实施计划

任务：T-0002｜日期：2026-12-04 Asia/Shanghai｜状态：`APPROVED`｜绑定 [SPEC-001](SPEC-001.md)｜基准：`372814cf19d13dcc77300b23f4ff9f638458bb42`。

| 工作项 | 依赖 | 文件与验收 |
| --- | --- | --- |
| W-001 可信来源解析 | 无 | 新增 `server/client-ip.js`；`Peer`、HTTP 限流键与 `/ip` 共用；`TRUST_PROXY` 解析和校验进 `server/index.js`。AC-003。 |
| W-002 房状态与短码生命周期 | W-001 | 新增 `RoomRegistry`、`PairKeyStore` 与有界 `AttemptLimiter`（`server/room-registry.js`、`pair-key-store.js`、`rate-limiter.js`）；重写 `ws-server.js` 的房间/配对/限流路径。AC-001/002。 |
| W-003 转发与秘密房授权 | W-002 | `ws-server.js` 校验发送者成员关系、白名单信令字段与长度、信令频率；删除/轮换校验成员。AC-004。 |
| W-004 部署契约 | W-001 | `dev/nginx/default.conf` 覆盖 `X-Forwarded-For`；`docker-compose-dev.yml` 设 `TRUST_PROXY=1`；`docs/development.md`、`docs/architecture.md` 同步配置与稳定行为。 |
| W-005 验证 | W-001–W-004 | 新增 `dev/checks/security-unit.test.mjs`（无依赖，接入 `npm run test:check`）和 `dev/checks/security.integration.test.mjs`（需 `npm ci`）；运行 `node --check`、`npm run check`、`npm run test:check`、集成测试；记录实际结果。 |

**影响与回滚：** 仅服务端信令与开发/验证文档；不改客户端、存储或协议字段。回滚按路径恢复本次差异即可，不触碰原有工作区文件。若 `TRUST_PROXY` 未配置而实例位于代理后，IP 发现会合并为代理地址，限流也按代理聚合；这是有意的安全默认值，部署需显式配置，不退回到无条件信任来源头。

**审查：** 安全变更完成后交独立只读审查；审查通过前不宣称验收。未决问题进 `FIXES.md`，不覆盖历史。
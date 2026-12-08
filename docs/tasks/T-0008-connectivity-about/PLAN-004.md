# T-0008 PLAN-004｜NAT 启发式与 WSS 重连实施计划（批准版）

2026-12-08（Asia/Shanghai）｜主开发 Agent｜状态 **APPROVED**｜绑定 [SPEC-004](SPEC-004.md)。

- 批准依据：负责人对 [PLAN-003](PLAN-003.md) D-001～D-007 的逐项答复，见 [DECISIONS](DECISIONS.md)。
- 计划取代 [PLAN-003](PLAN-003.md)（该文件保留为影响分析历史，状态改为 `SUPERSEDED`）。
- 工作区：`D:\project\WispDrop-beta.2` / 分支 `beta/v1.11.5-beta.3`（从 `6ff10bb` 起）。**不推送、不打标签、不发布**。

## 工作项

| 项 | 实施 | 验收 |
| --- | --- | --- |
| W-015 REQ-301 | `network.js`：`CONNECTING` 忽略 `connection.change`；`OPEN` 用 2.5 s 活性门控，收到任意服务端消息即保留，静默才静默重连（不发 `disconnect`、不动 peerId/多标签列表、不发布 `ws-disconnected`）；`pagehide` 仍硬清理；`browser-tabs-connector.js` 增加空值/非数组/未命中防护。 | AC-301；扩 `connectivity-about.test.mjs`；浏览器 `--network-recovery` |
| W-016 REQ-302 | 新增 `public/scripts/nat-type.js`（`evaluate`/`fromStats`/`publish`，默认 `unknown`，无 `cone-like`）；`RTCPeer` 在 gathering 完成读取一次 stats 并发布；`failed` 时发布 `peer-connection-failed`；`NetworkStatusUI` 按可见性/信令/relay/去重提示一次。 | AC-302；新增 `nat-type.test.mjs`；扩 `connectivity-about` 提示用例 |
| W-017 REQ-303/305 | 探针页新增独立 NAT 区块与按钮（同一 PC、全部 URL、10 s、脱敏摘要、资源清理）；页脚 `#nat-type` 徽标，初始 `unknown`，`translation-loaded` 后本地化；`en`/`zh-CN`/`zh-HK`/`zh-TW` 新键。 | AC-303/305；扩 `ice-probe.test.mjs`；浏览器断言区块存在 |
| W-018 REQ-304/306 | 缓存 `.19` → `.20` 并同步图标/OPFS/浏览器断言；`main.js` 延迟脚本、SW 预缓存、探针页引入 `nat-type.js`；`package.json` 接入新测试；`architecture`/`development`/`host-your-own`/双语 README。 | AC-304/306；`check`、`test:check`、`test:security`、完整浏览器回环 |
| W-019 交付 | 版本 `1.11.5-beta.3`；生成 `IMPLEMENTATION-006.md` 并送独立审查（预计 `REVIEW-007`）。 | 未推送/未打标签；审查通过前不发布 |

## 验证

- 每步：`npm run check`、`npm run test:check`、`npm run test:security`。
- 主应用改动后：`node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy`。
- 全量：`node --test 'dev/checks/*.test.mjs'`（已知 Windows CRLF 下 CLI 三项需隔离 LF 复跑）、`git diff --check`。
- 自动测试不访问公网 STUN；真实跨网与发布链不属本轮。

## 风险与回滚

- 见 SPEC-004 §5；静默重连仍可能造成同房对端闪断。
- 回滚：撤回本轮提交回到 beta.2；缓存 `.20`/旧世代按既有逻辑清理，无数据迁移；beta.2 标签不动。
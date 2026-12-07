# T-0008｜审查问题台账

2026-12-07（Asia/Shanghai）｜主开发 Agent。受本轮用户授权在 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md) 内处理 [REVIEW-001](REVIEW-001.md#L59-L75)；不变更信令协议、发现策略、默认 STUN、公开接口或用户数据。开始时已独立复算待修候选：`D:\project\WispDrop` / `master` / HEAD `9540077ad15db0ec79df5ba733545ca68f78edf1`，19 路径，SHA-256 `e7723f7a10cb4c9fc0007377c931cc24241ebd011137491eebff7321d83a67d8`，与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md#L35) 和审查一致。

| ID | 首次发现 | 原级别 / 本轮优先级 | 核实及处理 | 状态 / 复审依据 |
| --- | --- | --- | --- | --- |
| R-001 | [REVIEW-001](REVIEW-001.md#L65-L75) | P3 / P3（不阻断，局部低风险） | 已复现：断线期间报告离线，信令恢复时两个模块重复派发「已连接」；收敛为 UI 单次派发。 | `VERIFIED`（[REVIEW-002](REVIEW-002.md#L65)）；修复前 8/9、当前 9/9、浏览器回环 63.0 s；原 P3 已关闭。 |

## R-001：重连成功提示重复

**修复前。** 审查候选的业务源码不变，仅加回归用例。断线 → 浏览器 `offline` → 无 `online` → 实际套接字打开，`NetworkStatusUI` 先清除离线提示并派发 `connected`，随后 `ServerConnection._onOpen` 又发布常规重连成功提示。两项实测：

- `node --test dev/checks/connectivity-about.test.mjs`：8 过 1 失败，退出 1。观测 `offline, connecting, connected, connected`，仅新增断言失败。原严重度维持 P3：多更新一次相同文案及 Toast 计时器，不是信令、配对或安全失效。
- `node dev/checks/browser-loopback.mjs --network-recovery --guard`：退出 1。真实回环 WS 关闭后注入 `offline` 事件，固定 `navigator.onLine=false`；已恢复连接，但 Chrome 记录 `offline, connected, connected`（浏览器断言只跟踪这两种提示）。

**修复。** [ServerConnection._onOpen](../../../public/scripts/network.js#L107-L111) 仍只在实际打开时发布 `ws-connected`，附带内部的 `showReconnectNotice`，不再直接派发成功 Toast。[NetworkStatusUI](../../../public/scripts/ui.js#L2862-L2886) 在需要替换离线提示或提示普通重连成功时只派发一次。保留正常首次打开静默、初始离线提示替换和 4008 配对限制后的重连提示抑制；其他内部监听者不读取新增字段。没有改 WebSocket 消息格式、服务端、拨号策略、配对校验或语言包。

**交付与回归。** [Service Worker](../../../public/service-worker.js#L3) 缓存世代 `.14` → `.15`，使缓存客户端能更新这两个脚本，策略不变且不强制刷新。[缓存激活测试](../../../dev/checks/icon-assets.test.mjs#L149-L200) 验证 `.13`、`.14` 均作为旧世代清除，保留 `.15`；[OPFS Worker 测试](../../../dev/checks/opfs-download-worker.test.mjs#L203-L212) 核对实际缓存名。[定向测试](../../../dev/checks/connectivity-about.test.mjs#L86-L132) 覆盖首次打开、重试和离线恢复；[4008 测试](../../../dev/checks/connectivity-about.test.mjs#L197-L211) 检查既有限制提示与之后普通重连；[浏览器回归](../../../dev/checks/browser-loopback.mjs#L357-L389) 同时核对提示次数、发现和刷新恢复。

## 修复后自检

Windows / Node `24.18.0` / npm `11.16.0` / Chrome `158.0.8127.108`。使用现有依赖，浏览器、HTTP、WS 和 CDP 限本机隔离环境，没有切换系统代理或连接公网 STUN/TURN。

| 复验命令 | 当前候选结果 |
| --- | --- |
| `npm run check` | 退出 0：28 JS、56 JSON、170 资源引用，0 问题。 |
| `npm run test:check` | 退出 0：37/37，含定向 9/9、4008、缓存激活。 |
| `npm run test:security` | 退出 0：10/10，含服务端配对限制。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume` | 退出 0（65.7 s）：重连仅一次 `connected`，再次发现、缓存页刷新、语言切换、微信/QQ UA 守护、小文件、OPFS/ZIP、完整性、500 MiB 续传均通过。 |
| `node --test 'dev/checks/*.test.mjs'` | 124/127，退出 1。仅 [CLI 三项](../../../dev/checks/cli-instance.test.mjs)重现既有 Windows 行尾问题（`git ls-files --eol -- pairdrop-cli/pairdrop` 为 `i/lf w/crlf`，默认 Bash 报 `set: -\r: invalid option`）。隔离导出这两份未改动的 HEAD blob，显式用 Git Bash 跑同一 CLI 检查，3/3、退出 0；未改 CLI 或放宽断言。 |
| `git diff --check` / `node --check dev/checks/connectivity-about.test.mjs` | 退出 0；Git 仅提示图标测试将来可能转换行尾。 |

## 候选与交接

- 修复后仍是 `D:\project\WispDrop` / `master` / `9540077ad15db0ec79df5ba733545ca68f78edf1` 加未提交差异，19 个非任务目录路径（18 已跟踪修改、1 未跟踪定向测试）。按 [IMPLEMENTATION-001 的算法](IMPLEMENTATION-001.md#L35)复算 SHA-256 `fe90d3ded6a56937db6de0a30823d745b74437e4b4308bbefe033b6744377761`。与原候选 `e772…67d8` 对比，除上文 7 个源码/测试路径与[任务索引](../INDEX.md#L12)外，其余候选文件字节未变；任务目录不参与指纹。未提交记录和测试不会自动跨 worktree 可见。
- 原 [REVIEW-001](REVIEW-001.md) 与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 字节未改；二者只绑定原候选，不能视为已复审新候选。现有报告仍说明基础实施；本台账补足局部差异与重新验证。原规格/计划未变，不生成新实施报告。
- 无被驳回或暂缓的审查缺陷。[U-001～U-008](REVIEW-001.md#L77-L87) 仍是验证边界：真实大陆链路/多 ICE、真实代理或半开连接、非 Chrome/移动端、旧安装 PWA 现场升级、CI/Docker/发布产物、繁中文案母语审校及窄屏视觉均未复验，不标已解决。无独立前端构建步骤；原候选未提交到 `master`、未合并、未部署；beta 测试标签按用户授权另行推送。
- 复审范围：对照原 R-001 和当前指纹，复跑定向通知序列及回环 `--network-recovery`；确认 4008 后提示不被普通重连提示覆盖、后续正常断线仍会提示，以及 `.15` 缓存与测试一致。

## 第 2 轮复审结论（2026-12-07）

[REVIEW-002](REVIEW-002.md) 独立复验：修复前定向 8/9（重复 `connected`），当前 9/9；真实 Chrome 回环 `--network-recovery --guard --stream --integrity --resume` 退出 0（63.0 s），通知序列 `offline, connected` 各一次；`npm run check` 0 问题、`test:check` 37/37、`test:security` 10/10；候选指纹 `fe90d3ded6a56937db6de0a30823d745b74437e4b4308bbefe033b6744377761`。R-001 → `VERIFIED`，未发现新增缺陷。任务仍 `IN_PROGRESS`；U-001 实网复验与最终验收未完成。

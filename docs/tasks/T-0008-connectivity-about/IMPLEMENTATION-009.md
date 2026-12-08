# T-0008 IMPLEMENTATION-009｜NAT 徽标移到「您可以被发现」方框左侧

2026-12-08（Asia/Shanghai）｜主开发 Agent｜用户指令：NAT 类型徽标要放在「您可以被发现：在此网络上／在房间 XXXXX 中」这一整个方框的**外面**，最终确认位置为**方框左边**。

- 基准：提交 `2265d85`（`release: WispDrop 1.11.5`）。本报告的 7 路径改动已提交为 `2189860`，并随 beta 分支合并进入 `master`（合并提交 `d998262`）。
- 依据：[SPEC-004](SPEC-004.md) REQ-305 与 [DECISIONS](DECISIONS.md) D-003/D-004。本次只改**呈现位置**，不改取值集合、判定逻辑、文案键或事件接线。
- 授权：本地实现与验证；未获推送、打标签、发镜像授权。

## 改动

| 文件 | 修改 |
| --- | --- |
| [public/index.html](../../../public/index.html#L162-L175) | 新增同级 `<div class="row center wrap discovery-row">` 作为一行：`#nat-type` 徽标在前，`.discovery-wrapper` 方框在后。徽标因此位于方框**左侧**且在同一视觉行内；方框本身结构未变，内部仍是「您可以被发现／在此网络上／已配对设备／公共房间」。 |
| [public/styles/styles-main.css](../../../public/styles/styles-main.css#L547-L563) | 新增 `.discovery-row { justify-content: center; gap: 6px; }` 与 `.badge-nat-type`（沿用 `.badge` 基础样式，使用独立 `--nat-type-color`，`align-self: center`、`word-break: keep-all`、`margin: 2px`）；主题变量新增 `--nat-type-color: #6b7280`。 |
| [public/service-worker.js](../../../public/service-worker.js#L3) | 缓存世代 `v1.11.5-wispdrop.21` → `.22`，让已安装 PWA 取得新的 HTML/CSS。 |
| [dev/checks/icon-assets.test.mjs](../../../dev/checks/icon-assets.test.mjs) / [opfs-download-worker.test.mjs](../../../dev/checks/opfs-download-worker.test.mjs) | 缓存名断言同步 `.22`；旧世代清除列表加入 `.21`。 |
| [dev/checks/connectivity-about.test.mjs](../../../dev/checks/connectivity-about.test.mjs) | 新增结构回归：徽标不在 `.discovery-wrapper` 内，且在文档中出现在方框**之前**（左），二者同处 `discovery-row`。 |
| [dev/checks/browser-loopback.mjs](../../../dev/checks/browser-loopback.mjs#L328-L349) | 真实 Chromium 中追加几何断言：`insidePanel === false`、`badge.right <= panel.left`（在左）、垂直区间与方框重叠（同一行而非堆叠）。 |

未改动：`nat-type.js` 判定、`FooterUI._setNatBadge`、`translation-loaded` 重放、失败提示逻辑、语言包、服务端与信令协议。

## 影响与兼容

- **视觉**：徽标与方框并排居中，位于方框左侧；窄屏空间不足时该行按 `wrap` 换行，徽标会落到方框上方一行，仍不会被包进方框。
- **行为**：`FooterUI` 用 `$('nat-type')` 按 id 取节点，移动 DOM 位置无需改 JS；`_evaluateFooterBadges()` 只统计 `.discovery-wrapper` 内 `hidden` 的 span，徽标移出后不再影响方框的 row/column 判定。
- **旧缓存客户端**：`index.html` 与 CSS 都在 SW 预缓存内，已递增 `.22`，旧 `.21` 及更早世代由既有激活逻辑清理；无数据迁移、无强制刷新。
- **回滚**：撤回本轮 7 个产品路径即可恢复「徽标在方框内」的旧布局。

## 验证

Windows / Node 24.18.0 / npm 11.16.0 / Chrome 158.0.8127.108；沿用现有依赖副本；HTTP/WS/CDP 仅回环，STUN 为 `.invalid` 或被夹具清空。

| 命令 | 结果 |
| --- | --- |
| `npm run check` | 退出 0：30 JS、56 JSON、172 资源引用，0 问题。 |
| `npm run test:check` | 退出 0：**84/84**（含新增布局回归）。 |
| `npm run test:security` | 退出 0：10/10。 |
| `node --test 'dev/checks/*.test.mjs'` | **173/176**，退出 1；失败仅为未改动的 CLI 三项（Windows 检出 CRLF），与历史一致。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | 退出 0（87.7 s）：几何断言通过（徽标在方框左侧、同一行、未包含），其余阶段无回归。 |
| 变异实验 | 临时副本把徽标移到方框右侧/下方，布局回归失败（2 项同名用例报告），恢复后通过。 |
| `git diff --check` | 退出 0。 |

## 候选

- 权威范围：提交区间 `git diff 2265d85 2189860` 的 **7 个产品路径**（任务目录内的 3 个记录路径不计入）：
  `public/index.html`、`public/styles/styles-main.css`、`public/service-worker.js`、
  `dev/checks/browser-loopback.mjs`、`dev/checks/connectivity-about.test.mjs`、
  `dev/checks/icon-assets.test.mjs`、`dev/checks/opfs-download-worker.test.mjs`。
- 已提交为 `2189860`，并随 beta 分支合并进入 `master`（合并提交 `d998262`）。审查方可用 `git diff 2265d85 2189860` 或 `git show 2189860` 复核，当前工作区无未提交差异。
- **更正（REVIEW-009 R-012）**：初版报告曾给出内容指纹 `e65be5fa…3eb9`，那是在提交前对工作区状态计算的，未记录状态前缀、字节来源与任务目录排除口径，事后无法唯一复现。该指纹已作废，改用上面的提交区间作为权威范围。

## 剩余风险与待确认

- 未做截图级视觉确认：深色主题下 `--nat-type-color` 对比度、窄屏换行后的间距未人工核验；真实手机上的排布也未见。
- 若希望徽标始终与方框同处一行（窄屏也不换行），需要另行约定（例如缩短文案或改为竖排），当前实现允许换行。
- 正式版 1.11.5 与本次改动已在本地 `master` 合并，但**未推送、无 `v1.11.5` 标签**；是否发布需另行授权。
- 本报告不是独立复审结论，7 个产品路径需独立审查；审查结论不影响它们已在本地 `master` 的事实。
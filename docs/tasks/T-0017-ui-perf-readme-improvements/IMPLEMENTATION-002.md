# IMPLEMENTATION-002 - T-0017 UI/性能/README 优化

- **任务 ID**: T-0017
- **实施者**: 主开发 Agent
- **实施日期**: 2026-12-10（Asia/Singapore）
- **报告版本**: 002（承接 [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)，不覆盖历史）
- **有效需求/方案**: [SPEC-001.md](SPEC-001.md)（REQ-008/REQ-009 为 REVIEW-002 后补齐）/ [PLAN-001.md](PLAN-001.md)
- **基准提交**: `16de2ec`
- **触发原因**: REVIEW-002 有条件通过。R-007 认定首轮把「事件委托」「Service Worker 缓存策略」列为非目标是未经批准的收窄；R-009 认定 CONTRIBUTING 书名仍截断且测试要求与仓库不符；R-012 认定记录指针不一致；R-010 要求确定未跟踪 HTTPS 制品归属。负责人 2026-12-10 指示：R-007 两项「现在就实现，纳入 T-0017」，R-010 制品「测试用的，删掉就好」。

## 1. 与 IMPLEMENTATION-001 的关系

IMPLEMENTATION-001 记录首轮交付（样式、图标预加载、README/CONTRIBUTING 整理）。本轮是**实质重交付**：新增两项功能改造（SW 预缓存分层、设备卡片事件委托），并修复文档保真问题。IMPLEMENTATION-001 的验证结论对本轮不再直接有效的地方已在第 6 节标明；其未变更部分的结论沿用。

## 2. 本轮实际变更

### 2.1 Service Worker 预缓存分层（REQ-008）

文件：`public/service-worker.js`

- `relativePathsToCache` 仍是唯一声明清单（门禁要求字面量），改为由它派生两层：
  - `shellPathsToCache`：应用壳 + `images/`、`sounds/`、`scripts/worker/` 等共享资源 + 默认语言包 `lang/en.json`。
  - `backgroundPathsToCache`：其余已启用语言。
- `install` 只 `cache.addAll(shellPathsToCache)`；`skipWaiting()` 时机不变。
- 新增 `fillLanguageCache()`：激活后**顺序**补入其余语言，逐条 `try/catch`，已存在则跳过；未纳入 `waitUntil`，因此不推迟 `clients.claim()` 与旧缓存清理。失败或未及补入的语言由既有 fetch 处理器在首次取用时缓存（该路径未改动）。
- 未改动：私有查询旁路、导航回退、OPFS 下载路由、缓存世代键规则、请求匹配方式。

为什么是"单一清单派生两层"：这样"新增资源忘记登记"这一缺陷类别仍然被同一份清单拦住，而不会被分层绕过。

### 2.2 设备卡片事件委托（REQ-009）

文件：`public/scripts/ui.js`

- `PeersUI._listenForPeerEvents()`：在稳定的 `x-peers` 容器上按事件类型各绑一次，用 `event.target.closest('x-peer')` 找所属卡片，再从 `$peer.ui` 取该卡的 PeerUI；按 `ui._shareMode.active` 区分普通模式与分享模式，保持原有监听集合差异（分享模式仅 `pointerdown`）。
- `touchend` 仍非 passive（长按要 `preventDefault()`），`touchstart` 两个处理器仍 passive。
- `PeerUI._bindListeners()` 只保留本卡 `<input type="file">` 的 `change`，且只绑一次（同时消除了此前每次切换分享模式都重复绑定的问题）。
- `_onRightClick`、`_onTouchEnd` 的设备名改从 `this.$el` 读取，不再依赖事件目标的偶发性。

### 2.3 CONTRIBUTING 保真修复（R-009）

文件：`CONTRIBUTING.md`

- 书名恢复为基线全文 `Insanely Simple: The Obsession that Drives Apple's Success`。
- 「为新功能添加测试」改为与仓库真实门禁一致：新增或改变行为需通过 `npm run check` 与 `npm run test:check`，仓库无 Lint/类型检查/业务 `npm test`，必要时在 `dev/checks/` 补充检查。
- 恢复基线中被首轮改写丢失的 `Priorities` 段、issue/PR 链接与 Dependabot 链接。

### 2.4 未跟踪 HTTPS 制品（R-010）

按负责人指示删除：`server/https-dev.js`、`server/certs/cert.pem`、`server/certs/key.pem`，空的 `server/certs/` 目录一并移除。未读取私钥内容。删除前已逐个 `Resolve-Path` 校验绝对路径位于 `D:\project\WispDrop\server\` 下。

### 2.5 守卫与文档同步

- `dev/checks/icon-assets.test.mjs`：install 断言改为"install 层 = 壳层"，并新增"两层并集 = 声明清单、无重复、仅语言包进入背景层"。
- `dev/checks/pwa-shell-upgrade.mjs`：`expectedPrecache` 改为壳层并新增并集断言；真实浏览器阶段的断言改为"等待中的世代预缓存其数量完整的 install 层"；保留行允许清单增加 install 日志那一行（消息由"All files cached"改为"Shell cached"，语义已变，属有意变更）。
- `dev/checks/ui-accessibility.test.mjs`：新增委托守卫（9 类事件不得绑在卡片上、必须在容器上、`touchend` 不得 passive）。
- `docs/architecture.md`：记录两层预缓存、默认语言包归属，以及背景补入不阻塞接管。

## 3. 设计选择与理由

1. **顺序补入而非并发**：首次访问时首屏仍在加载，约 50 个并发语言请求会与首屏抢带宽；顺序补入把成本放到首屏之后。
2. **默认语言包留在 install 层**：`index.html` 预加载它，且所有翻译以它为回退，把它移出关键路径会让离线首屏失去语言回退。
3. **不 await 背景补入**：`waitUntil` 会推迟接管与旧缓存清理，正是升级门控要避免的时序。
4. **委托保留两套模式判定**：分享模式的 `preventDefault()`/`stopPropagation()` 若扩散到普通模式，会破坏点击选文件与拖放。

## 4. 验证证据

环境：Windows，Node `v24.18.0`，npm `11.16.0`，Chrome `158`（`C:\Program Files\Google\Chrome\Application\chrome.exe`），仅回环。

| 命令 | 退出码 | 实际结果 |
| --- | --- | --- |
| `npm run check` | 0 | `Checked 31 JS files, 56 JSON files, 170 asset references and 111 i18n bindings; 0 problem(s).` |
| `npm run test:check` | 0 | `tests 142 / pass 142 / fail 0`（首轮为 141，新增委托守卫 1 项） |
| `node --test dev/checks/ui-accessibility.test.mjs` | 0 | 19/19，含新增 `device card events are delegated to the peer container` |
| `node dev/checks/pwa-shell-upgrade.mjs --static-only` | 0 | `PASS: static gate (old 32b14ba… = unversioned, new 1.12.4-wispdrop.1)` |
| `node dev/checks/pwa-shell-upgrade.mjs --browser <chrome>` | 0 | 6 个阶段全部 PASS，362 次夹具请求，无外部网络。关键行：`upgrade waits (installed), old window keeps 1.11.5-wispdrop.23, 35 assets precached for 1.12.4-wispdrop.1`；离线壳与私有查询回退通过；带门控回退通过 |
| `node --test dev/checks/icon-assets.test.mjs` | 0 | 7/7 |

**回归守卫的负向对照**：用 `git show 16de2ec:public/scripts/ui.js` 的 `_bindListeners` 正文跑同一守卫表达式，9 类事件（click/touchstart/touchend/drop/dragover/dragleave/dragend/contextmenu/pointerdown）全部被判为"绑在卡片上"，即该守卫在旧实现上失败、在新实现上通过。临时对照脚本写在 `dev/checks/.tmp-delegation-control.mjs`，执行后已删除，未入库。

**install 预缓存条目变化**：历史发布门的记录为 85 项（T-0016/T-0012 RELEASE 记录）。本次真实浏览器夹具报告 **35 项**，差额即移出 install 关键路径的已启用语言包（52 个 `lang/*.json`，合计 625,980 字节，约占 `public/` 非字体体积 1,803,630 字节的 35%）。

## 5. 未验证项

以下**未执行**，不得视为通过：

- 触屏真机/设备模拟下的长按发送与拖放（委托改造的核心人工复验项）。
- 浏览器实机视觉：设备卡片边框语义色、卡片淡出、雷达核心过渡、深色对比度。
- 全新安装后"从未取用过的语言包在离线时可用"——按设计此时可能尚未补入，属已记录边界而非缺陷。
- Docker 本地构建与运行、跨浏览器矩阵、托管 CI 的实际结果。

人工复验步骤：

1. `npm start -- --localhost-only`，浏览器开两个标签页访问 <http://127.0.0.1:3000>。
2. 互发现后：A 页点击 B 的设备卡片选文件 → 确认发送链路在委托改造后仍正常；B 接受后确认传输。
3. 拖放：把文件拖到设备卡片上，确认卡片高亮与发送。
4. 右键（桌面）/长按（触摸模拟）：确认弹出文字发送入口，且长按未被浏览器文本选择打断。
5. 关闭一个标签页，另一侧卡片应淡出而非瞬失。
6. DevTools → Application → Service Workers：确认缓存中不含非默认语言包作为 install 项；切换语言后该语言包应被缓存（首次取用路径）。

## 6. 对历史证据有效性的影响

- IMPLEMENTATION-001 中"未改动 Service Worker"的表述与"事件委托未实施"的差异说明，自本报告起**失效**，以本报告为准。
- IMPLEMENTATION-001 的样式、图标预加载、README 结构结论不受本轮影响，继续有效。
- 历史任务记录中出现的"85 项预缓存"是旧候选的快照，不适用于本候选的 install 层（现为 35 项）；这不改变那些历史任务的结论。

## 7. 剩余风险

1. **SW 背景补入是尽力而为**：Service Worker 可能在补入完成前被浏览器终止；此时该语言在离线首次访问时不可用，联网取用后即补齐。默认语言与壳不受影响。
2. **事件委托是发送链路的核心改造**：静态与夹具层已覆盖结构与语法，但没有真实指针/触摸事件的端到端自动化；仍需人工复验（第 5 节）。
3. **发布门夹具的语义变更**：`pwa-shell-upgrade.mjs` 的预缓存断言由"全部声明清单"改为"install 层 + 并集校验"。并集校验仍会拒绝遗漏，但阅读该夹具的人需要知道语义已变——已在文件内注释与本节记录。
4. 本轮未改 `fromNetwork` 的二次抓取行为（缓存未命中时 `updateCache` 会再 fetch 一次）；该点属既有实现，不在本轮授权范围，未作改动。

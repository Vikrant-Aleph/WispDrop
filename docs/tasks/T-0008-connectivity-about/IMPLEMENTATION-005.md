# T-0008 IMPLEMENTATION-005｜REVIEW-005 复核与 R-006 局部修复

2026-12-08（Asia/Shanghai）｜主开发 Agent｜在 [SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md) 已批准范围内复核 [REVIEW-005](REVIEW-005.md) 并处理其唯一新发现。本报告保留 [IMPLEMENTATION-004](IMPLEMENTATION-004.md) 原绑定不变，只补充其后的复核结论与 R-006 局部修复。仅本地实施与自检，不是独立复审、最终验收或发布结论。

## 对 REVIEW-005 的复核

| 复核项 | 结论 |
| --- | --- |
| 候选身份 | **一致**。写入前独立复算 33 路径、`7b7ad18ad433401f800aac6da850f29238cbd0596e46262e8f16915a2d0e89fd`，与报告一致；`master` 仍为 `9540077`。报告记录的「43 条状态／任务目录 10 条」是报告落盘前的快照；加入本报告后当前为 45 条／任务目录 11 条，指纹仍只排除任务目录。 |
| 门禁数字 | **一致**。`npm run check` 0 问题；`test:check` 66/66；`test:security` 10/10；完整套件 158 项 155 过 3 败，失败仅为未改动的 CLI 三项（Windows CRLF）。报告的浏览器时长（87.2 s）与本机记录（83.7 s）同为一次通过，时长差异不构成矛盾。 |
| R-004 / R-002 缓存残余 / R-005 身份残余 | **核实成立**。分类器、分支过滤、敏感参数只走网络、外壳回退与日志泛化均与报告描述一致；复核时重新运行定向与浏览器隐私阶段通过。 |
| R-006 | **核实成立**（唯一新缺陷）。[localization.js](../../../public/scripts/localization.js#L213-L219) 在缺键或占位符不匹配时把整个 `data` 写入 `console.warn`；调用侧确有 `{key: pairKey}` 与 `{name: peerDisplayName}`。报告关于 52 个语言包中 5 个缺该键（gl/gu/hi/kab/lv）且均不在启用列表的说法经脚本核对一致。 |
| 表述边界 | 报告称 AC-008「通过（本轮范围）」同时把 R-006 列为低概率缺口，措辞略保守但有说明，不算错误；修复后该缺口关闭。报告引用的旧版隐私测试为 15 项，本机现为 17 项（新增缺键日志两条），因此「14/15 失败」与本机对旧源码的计数不可直接比较，不据此判定报告失实。 |

## R-006 修复

- **修复前。** 新增回归在未改动的 `localization.js` 上失败：`notifications.pairing-key-invalidated` 缺键时日志包含合成配对码。旧源码隔离运行当前隐私套件时 2 项通过、27 项失败（含子用例计数），失败输出不回显私密值。
- **修改。** [logTranslationMissingOrBroken](../../../public/scripts/localization.js#L213-L221) 只输出语言、`key`、`attr` 和占位符**名称**（`Object.keys(data)`），不输出占位符值；正常插值、缺键回退空串、帮助链接与默认语言回退逻辑均未改。没有改翻译键、语言包、消息协议或界面。
- **交付。** 该脚本在 Service Worker 预缓存列表中，因此缓存世代 `.18` → `.19`（[service-worker.js](../../../public/service-worker.js#L3)），旧世代仍由激活逻辑删除；[图标/缓存测试](../../../dev/checks/icon-assets.test.mjs#L149-L200) 与 [OPFS Worker 测试](../../../dev/checks/opfs-download-worker.test.mjs#L203-L212) 同步，[浏览器隐私阶段](../../../dev/checks/browser-loopback.mjs#L720-L726) 断言 `.19` 是唯一缓存世代。
- **回归。** [隐私测试](../../../dev/checks/privacy-logs.test.mjs#L270-L305) 新增两条：缺键/占位符损坏时日志只含键名与占位符名、不含合成配对码或显示名；正常插值不受影响且不产生日志。

## 自检

Windows / Node 24.18.0 / npm 11.16.0 / Chrome 158.0.8127.108；沿用现有依赖副本；HTTP/WS/CDP 仅回环，STUN 为 `.invalid` 或被夹具清空，无公网访问。

| 检查 | 结果 |
| --- | --- |
| `npm run check` | 退出 0：29 JS、56 JSON、170 资源引用，0 问题。 |
| `npm run test:check` | 退出 0：68/68（隐私 17，其余不变）。 |
| `npm run test:security` | 退出 0：10/10。 |
| `node --test 'dev/checks/*.test.mjs'` | 157/160，退出 1；仍仅未改动 CLI 三项（Windows CRLF），隔离 LF 原件 + Git Bash 复跑 3/3。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | 退出 0（90.8 s）：全部阶段通过，含 `.19` 缓存断言、敏感链接不入缓存、日志仅固定消息。 |
| `git diff --check` | 退出 0。 |

## 候选与剩余风险

- 当前候选：34 个非任务目录路径（24 已跟踪修改、10 未跟踪），SHA-256 `e231ed744ce180a0b7c2912ff544fe9c31224526c24c01e5c8e7824f9dfea55b`，相对 004 的 33 路径新增 `public/scripts/localization.js` 的内容修改并把缓存测试同步到 `.19`。未暂存、未提交、无 beta.2 标签；`master` 未变。
- R-006 状态记为 `FIXED_PENDING_REVIEW`，需独立复审；不能自行标 `VERIFIED`。
- 未解决/未验证：AC-007 发布链（分支/标签推送、托管 CI、GHCR、pre-release）未执行；两张实际 Wi-Fi 的跨网结果未回传；浏览器历史、服务端/反代日志与原生网络面板仍可能保留 URL；Safari/Firefox、移动端窄屏与旧 PWA 现场升级未验证。报告 §5 的其余 P3 观察（数字型 IndexedDB 键、翻译键日志）仍为本轮外可选加固，未处理。

# T-0008 IMPLEMENTATION-003｜beta.2 第 3 轮审查返修

2026-12-07（Asia/Shanghai）｜主开发 Agent｜有效需求 [SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md)。本报告在 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 的 beta.2 基础实施上，补齐双语 README 与 [REVIEW-003](REVIEW-003.md) 返修后的完整候选、AC-008 证据和复审边界。保留历史实施和原审查原文；原「未通过」结论对其审查候选仍有效。当前只有本地自检，无独立复审、正式验收或发布结论。

## 当前候选

- `D:\project\WispDrop-beta.2` / `beta/v1.11.5-beta.2`，基准仍为 beta.1 提交 `fc372f31516577409e4ea69e4aa1b875034c5976`。原审查候选 25 路径、SHA-256 `bcf856d4b57af30772f9100dd1d102057bb891854bfcfa49e0915e12cbd96bfc` 已在写入前复算。返修后的 28 个非任务目录路径（21 已跟踪修改、7 未跟踪）按[既有指纹算法](IMPLEMENTATION-001.md#L35)复算为 `5b391256aadd7e7056710e3d0d1a1e22b766174708a797e8c67b4af7591c801e`，包含[中文 README](../../../README.md#相比-pairdrop-有哪些改进)与[英文 README](../../../README.en.md#what-changed-from-pairdrop)。另一 worktree 不会自动获得这些文件；`master` 保持 `9540077ad15db0ec79df5ba733545ca68f78edf1`。
- 本轮相对原审查候选只涉及 Service Worker 和三处浏览器应用日志、三份既有检查与一份新检查、测试入口和任务索引。未动 Docker/工作流、探针、四个 STUN 地址、信令/配对、存储模型或部署设置；未提交、打标签、推送或部署。

## 实施与 AC-008 证据

- **R-002 / AC-008**：缓存匹配使用完整请求，两条失败路径和更新成功/失败从前都会把整段 URL 或携带该 URL 的错误对象交给日志。以缓存未命中作为复现入口，没有更改 URL、缓存键、`ignoreSearch`、取网/重试策略或响应语义。[Service Worker](../../../public/service-worker.js#L113-L209) 对缓存读失败或未命中、更新成功/失败、取网失败只输出固定文本，不带地址、请求参数、片段或错误对象；更新中的 cache open、fetch 和 put 拒绝均进入既有「更新失败」分支，不产生孤立拒绝、不覆盖已交付的网络响应。缓存世代 `.16` → `.17`（[源码](../../../public/service-worker.js#L3)），旧世代清理机制不变。
- **R-005 / AC-008 同类日志**：移除[原始文件打开参数](../../../public/scripts/ui.js#L2936-L2954)、[本机显示名](../../../public/scripts/ui-main.js#L232-L239)及[设置键值](../../../public/scripts/persistent-storage.js#L60-L111)的冗余日志，文件选择/分享、事件派发、设置读写都不变。不将本轮声称为对浏览器原生日志、反代、`DEBUG_MODE`、缓存键等的全站隐私审计。
- **R-003**：本报告绑定 28 路径实际候选，含先前从 23 路径候选补进来的双语 README；不改写 002 的 23 路径历史证据。**R-004** 按已批准范围保留 beta.2 精确版本选择；如果将来另发 beta，发布前须另行核对/调整分支门禁、镜像 `latest` 别名和预发布配置，本轮不泛化其他标签。
- **其余验收**：AC-004/005/006/009/010 的本地范围按 002 实施，本轮重跑相关门禁、回环传输及诊断；AC-007 的托管 CI、镜像、标签与预发布仍未实际运行。四个公网端点的可达性、手机/两张 Wi-Fi 下的 `srflx` 与直连仍须实测，不能从本轮推出结论。R-001 的独立结论仍见 [REVIEW-002](REVIEW-002.md)。

## 验证结果

Windows / Node 24.18.0 / npm 11.16.0 / Chrome 158.0.8127.108，沿用现有依赖；所有自动网络验证均在本机回环，使用合成参数，没有公网 STUN/TURN 或生产访问。

| 检查 | 当前结果 |
| --- | --- |
| 修复前红灯 | 新增[隐私测试](../../../dev/checks/privacy-logs.test.mjs)仅运行两个 Worker 日志用例和三个应用日志用例（`node --test --test-name-pattern='update success\|network failures\|opening a file\|loading a saved\|writing, reading' dev/checks/privacy-logs.test.mjs`），5/5 按预期失败，不回显合成私密值。`node dev/checks/browser-loopback.mjs --sw-log-privacy` 在旧 Worker 的首次缓存未命中/更新路径退出 1，同样只报泄漏断言。 |
| `npm run check` / `npm run test:check` / `npm run test:security` | 全部退出 0；静态 29 JS、56 JSON、170 资源引用、0 问题；常设 55/55（隐私 9/9，含三个更新阶段失败子用例）；信令集成 10/10。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | 退出 0（79.9 s）。正常发现、断线恢复、语言、OPFS/ZIP、完整性、500 MiB 续传以及逐端点诊断均通过。通过已控制页面发送真实同源、带合成参数的请求：缓存更新成功、真实 HTTP 206 写入拒绝、真实拒绝跳转导致的网络失败均触发预期安全日志；页面/Worker 的应用控制台不含合成参数。本用例用静态资源 fetch，未用顶层分享/配对导航或检查浏览器原生网络面板。 |
| `node --test 'dev/checks/*.test.mjs'` | 144/147，退出 1；只有已知 Windows CRLF 的 3 项 CLI 失败。核实未改 CLI 两文件并从 Git 导出 LF 原件，隔离 Git Bash 复跑同一用例 3/3 退出 0。 |
| `git diff --check`、候选指纹、历史文件核对 | 退出 0；已批准规格/计划和原独立审查、原实施报告的字节未变；无 beta.2 标签。 |

## 复审交接

[修复台账](FIXES.md)中的 R-002、R-003、R-005 均为 `FIXED_PENDING_REVIEW`，R-004 因当前 beta 专用范围留待后续版本。独立复审应在同一 worktree 核对 28 路径候选和 R-002 的成功/失败四条日志路径、缓存世代、报告绑定与 R-005 正常行为；不能用本地自检代替复审或远程发布授权。

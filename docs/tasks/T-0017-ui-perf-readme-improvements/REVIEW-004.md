# REVIEW-004 — T-0017 UI/性能/README 优化（第四轮复审）

- **任务 ID**：T-0017
- **复审轮次**：4
- **复审日期**：2026-12-10（Asia/Singapore）
- **审查者**：独立审查 Agent（只读复审；仅同步任务记录）
- **复审对象**：[FIXES.md](FIXES.md) 第四轮 R-013（P1）修复；[TASK.md](TASK.md)、[SPEC-001.md](SPEC-001.md)（REQ-010/AC-011）、[PLAN-001.md](PLAN-001.md) 与 [PROGRESS.md](PROGRESS.md) 对应记录；[IMPLEMENTATION-002.md](IMPLEMENTATION-002.md) 仍为 SW 分层/事件委托的实质重交付，R-013 按局部修复记入 FIXES（符合协作约定，不强制新增 IMPLEMENTATION）
- **当前候选**：`HEAD` = `680fdca47999fcb8c658d7a05cef46a62724664c`（记录提交）；**代码候选** = `acf3d22`（R-013 修复）；基准 = `16de2ec8fc74651107c9d0a43e2a30413cdaf29`
- **工作区**：复审开始时 `git status` 干净；本轮仅同步记录并新增本报告，未提交
- **关联历史**：[REVIEW-001.md](REVIEW-001.md)、[REVIEW-002.md](REVIEW-002.md)、[REVIEW-003.md](REVIEW-003.md)（REVIEW-003 哈希核对未变，`19f87af2…`）

> 本复审只读：未修改任何业务源码、未改写历史 REVIEW/IMPLEMENTATION，未提交或推送。人工触屏/拖放/视觉/Docker/跨浏览器仍属未验证；本报告只对可重复的代码、门禁与夹具证据下结论。

## 1. 复审验证记录

环境：Windows，Node `v24.18.0`，npm `11.16.0`，Chrome `158.0.8127.108`；仅回环夹具。

| 命令 / 检查 | 退出码 | 实际结果 | 结论 |
| --- | --- | --- | --- |
| `git rev-parse HEAD` / `git status --short --branch` | 0 | `680fdca`；`master...origin/master`；复审开始时无改动 | 候选已提交，工作区干净 |
| `git log --oneline 286ce0e..HEAD` | 0 | `acf3d22`（R-013 修复）、`680fdca`（记录） | 与 FIXES 第四轮一致 |
| `npm run check` | 0 | `Checked 31 JS files, 56 JSON files, 170 asset references and 111 i18n bindings; 0 problem(s).` | **通过** |
| `npm run test:check` | 0 | `tests 143 / pass 143 / fail 0` | **通过**（较上轮 +1） |
| `node --test dev/checks/connectivity-about.test.mjs` | 0 | 18/18，含新增 `a language pack that cannot be fetched falls back to the default locale instead of failing startup` | **通过** |
| `node dev/checks/pwa-shell-upgrade.mjs --static-only` | 0 | `PASS: static gate ...` | 通过 |
| `node dev/checks/pwa-shell-upgrade.mjs --browser <chrome>` | 0 | 6 阶段 PASS，359 次夹具请求，无外部网络；install 35 项；离线壳与私有查询回退通过 | 通过（实施记录写 358，属正常波动） |
| `node dev/checks/browser-loopback.mjs --browser <chrome>` | 0 | 5.1 s；双 peer 互发现、两个 SW 已激活并控制、Unicode 文本往返、65536 B 文件 SHA-256 一致 | 通过（实施记录写 2.8 s，属环境波动） |
| `git diff 286ce0e..acf3d22 -- public/scripts/localization.js public/scripts/main.js` | — | 两处 fetch/JSON `try/catch`、`setTranslation` 三段回退、`fetchDefaultTranslations` 规范化、`initialize().catch` | 代码层核对通过 |
| `git hash-object` 对比 REVIEW-003 与提交版本 | — | 均 `19f87af242bd36dfad639df4980cd27fbc2f17c0` | 前轮 REVIEW 未被改写 |

回归测试抽查：新增测试使用真实 `localization.js` 与隔离上下文，模拟“德语浏览器 + de 包离线缺失 + en 已缓存”和“完全无缓存”两种场景，断言请求序列、`getLocale()`、`document.lang`、默认包取词与缺键空串；旧实现（`286ce0e`）的 `fetchTranslationsFor` 无 catch，同场景会 reject，负向对照结论可由旧代码直接推导，claim 成立。未独立重跑旧版对照脚本，但代码路径确定。

## 2. 逐项复验结论

| ID | 结论 | 证据与说明 |
| --- | --- | --- |
| R-013（P1） | **VERIFIED** | `fetchTranslationsFor` 的 `fetch`/`response.json()` 均捕获并返回 `false`；`setTranslation` 在请求 locale 未生效时回退默认包（并同步 `lang`/`dir`），连默认包也不可用时把默认 locale 置为当前并让缺键降级为空串；`fetchDefaultTranslations` 将失败规范化为 `{}`；`main.js` 增加 `.catch` 使失败可观察、不再是 unhandled rejection。新增单测 18/18，`test:check` 143/143；浏览器 SW 夹具与 loopback 复跑通过。R-013 原 P1 的“初始化整体中止”路径已消除 |
| R-001～R-006、R-008、R-011 | **维持 VERIFIED** | 本轮未改相关行为；门禁复跑通过 |
| R-007 | **维持 VERIFIED** | SW 分层/事件委托未回退；本轮夹具复跑通过 |
| R-009 | **维持 VERIFIED** | CONTRIBUTING 未回退；`test:check` 通过 |
| R-010 | **维持 VERIFIED** | 工作区无 `server/*` 未跟踪项；无密钥入库 |
| R-012（P3） | **VERIFIED（记录滞后再次出现，已由本复审同步）** | 本轮 FIXES 头写“工作区修复”、第四轮无提交链，TASK/PROGRESS 用“提交链末项”占位，未给出 `acf3d22`/`680fdca`。本轮已同步：候选改为 `680fdca`（代码 `acf3d22`），FIXES 增第四轮提交链，TASK/PROGRESS 补提交链。建议后续在提交时直接写入，不再留占位 |

## 3. 验收矩阵（本轮新增项）

| 编号 | 验收标准 | 结果 | 说明 |
| --- | --- | --- | --- |
| AC-010 | 卡片事件仅在 `x-peers` 绑定；普通/分享语义不变；守卫旧失败新通过 | 代码/静态 + loopback 通过 / 触屏与拖放未验证 | 普通模式 contextmenu 与真实传输通过；触屏/拖放/分享模式仍待人工 |
| AC-011 | 语言包 fetch 失败（离线）时初始化完成并回退默认语言；默认包也不可用时仍完成且缺键为空串；回归测试在修复前实现上失败 | **达成（单元级 + 门禁 + 夹具回归）** | 新增测试覆盖两种失败场景；旧实现无 catch，测试会失败；真实浏览器“非默认语言 + 离线”端到端夹具仍未执行（已记录） |
| AC-001～AC-009 | 此前各项 | 维持 | 见 REVIEW-003 |

## 4. 新问题与剩余风险

- **无新增 P0/P1/P2 代码缺陷。**
- **P3 行为边界（已由实施记录披露）**：离线时在语言选择器中主动切换到未缓存语言，会静默回退默认语言（控制台 warn），`localStorage` 仍保留选择；联网后再加载生效。该行为符合 AC-011 的最低要求，但缺少用户提示；可作为后续 UX 待办，不阻断本轮。
- **测试/验证边界**：真实浏览器“非默认语言 + 离线 + 该语言包未缓存”的端到端启动未做夹具；当前以单测 + 负向对照 + 既有浏览器夹具回归覆盖。SW 后台语言补入的完成度仍无自动断言（与分层设计的“尽力而为”一致）。
- **人工未验证**：触屏长按/拖放/分享模式、浏览器实机视觉（边框/淡出/雷达/深色对比度）、Docker 本地构建、跨浏览器矩阵、托管 CI 实际结果。
- **记录观察**：PLAN-001 的工作项表未加入 W-014（TASK 明确写“W-014 见 PROGRESS”）；SPEC-001 的 REQ-010/AC-011 为复审后追加，属 R-013 修复的追溯记录，建议负责人在最终验收时确认。均不影响代码结论。

## 5. 结论

**通过。**

- 原 P1（R-013）已由独立代码核对、回归测试、完整门禁、SW 浏览器夹具与 loopback 冒烟确认关闭；无 P0/P1 遗留；R-001～R-012 维持 VERIFIED。
- 审查循环可结束。人工触屏/拖放/视觉、Docker/跨浏览器/CI 与“非默认语言离线”端到端仍属未验证，应由负责人在最终验收中补齐；审查通过不等于验收、归档、合并或发布授权。
- 本轮未发现需要新的业务代码修复的缺陷；建议直接进入负责人最终验收。R-012 的记录滞后已由复审同步，后续维护中注意提交时直接写入候选/提交链。

## 6. 记录同步

- 已同步：`FIXES.md`（R-013 → VERIFIED、R-012 记录说明、候选 `680fdca`/`acf3d22`、第四轮提交链、复审结论）、`TASK.md`（阶段、候选、最新审查、工作区）、`PROGRESS.md`（阶段、候选、提交链、审查摘要）；新增本报告。均未提交。
- 未修改：任何业务源码、历史 `REVIEW-001/002/003`、`IMPLEMENTATION-001/002`、`SPEC-001`、`PLAN-001`、`docs/tasks/INDEX.md`。

## 7. 下一步建议

请负责人按当前候选（`680fdca`，代码 `acf3d22`）办理最终验收：补做触屏长按/拖放、浏览器实机视觉与（如适用）Docker/CI 检查，并确认 SPEC-001 中 REQ-010/AC-011 的追溯记录；满足后可按项目流程归档。审查通过不自动授权合并或发布。

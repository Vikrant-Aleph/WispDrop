# FIXES｜T-0020 问题台账

- 任务：[T-0020](TASK.md)（标准：多文件 + HTTP 公共行为；记录见 [SPEC-001](SPEC-001.md)、本文件、[PROGRESS](PROGRESS.md)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)）。
- 原始审查：[REVIEW-001.md](REVIEW-001.md)（第 1 轮独立只读审查，2026-12-13，结论「有条件通过」，无 P0/P1，3 项 P2/P3）。原文逐字保留为提交 `6b39d5c`，主开发未修改、未覆盖。
- 处理轮次：2026-12-13（Asia/Singapore），主开发 Agent。
- 候选标识：**产品代码 `7044459` 未变**（`git diff 7044459..HEAD -- public server package.json` 为空）；本轮唯一代码侧改动是测试 [dev/checks/seo-metadata.test.mjs](../../../dev/checks/seo-metadata.test.mjs)（提交 `753f18a`，+11 行）。记录文件（`TASK.md`、本文件、`SPEC-001.md`、`PROGRESS.md`、`INDEX.md`）随记录提交更新，不在上述产品路径差异内；核对命令：`git diff --stat 7044459..origin/master -- public server package.json dev/checks`。
- 状态说明：`FIXED_PENDING_REVIEW` 表示主开发已修复并自检，**尚未**经独立复审；主开发 Agent 不将任何一项标为 `VERIFIED`。

## 处理矩阵

| ID | 原严重程度 | 核实结论 | 实际优先级 | 状态 | 修改位置 |
| --- | --- | --- | --- | --- | --- |
| R-001 | P2 | 属实：实施报告与 `TASK.md` 声称“静态元数据与 `en` 包由测试守护/防漂移”，实际无该断言 | P2（验证声明不实 + 静默漂移风险） | `VERIFIED`（REVIEW-002） | [dev/checks/seo-metadata.test.mjs:74-83](../../../dev/checks/seo-metadata.test.mjs#L74-L83) |
| R-002 | P3 | 属实：已声明升级为标准，却缺 `SPEC`/`PLAN`/`PROGRESS` 与稳定 `AC` 编号（记录层，非代码） | P3 | `VERIFIED`（REVIEW-002；记录方式仍待负责人确认，非阻断） | 新增 [SPEC-001.md](SPEC-001.md)、[PROGRESS.md](PROGRESS.md)；[TASK.md:3](TASK.md#L3) 指针 |
| R-003 | P3 | 属实：`TASK.md` 的远端指针仍写 `origin/master = 181a1d6`，与当前远端不符 | P3 | `VERIFIED`（REVIEW-002） | [TASK.md](TASK.md)『工作区与可访问性』段 |
| R-004 | P3 | 复审新发现：SPEC-001 的 AC 证据序号与新增用例后的实际测试顺序不一致（AC-001/003/004） | P3（记录一致性，非阻断） | `FIXED_PENDING_REVIEW`（记录修正 `9dc111d`；REVIEW-002 §9 声明无需第三轮，待负责人验收确认） | [SPEC-001.md](SPEC-001.md) §4（第 33/35/36 行） |

---

## R-001｜实施报告与 TASK 声称的“静态元数据与 en 包由测试守护”不存在（P2）

- **首次发现轮次**：REVIEW-001（第 1 轮独立审查）。
- **原严重程度**：P2。
- **核实过程**：按审查位置逐项核对。修复前 [seo-metadata.test.mjs](../../../dev/checks/seo-metadata.test.mjs) 的全部 10 条用例都不比较“静态 `<head>` 值”与 `lang/en.json` 的 `document-titles.page-title` / `page-description`；静态一致性只在运行时通过同一语言包间接断言，`check-project` 也不比较这两处文本。以 Node 直读文件确认当前值确实相等（`<title>` = `WispDrop | Transfer Files Cross-Platform. No Setup, No Signup.`，描述亦一致），因此**是验证与措辞缺口，不是当前用户可见缺陷**。审查基准未过时：产品代码 `7044459` 与审查一致。
- **影响**：静态抓取/分享值与运行时标题、描述可静默分叉；实施报告“由测试守护/防漂移”的陈述不实，不能据此接受该保证。
- **根因**：以“同源复制 + 人工核对”代替自动化守护，收尾时把设计意图写成已实现。
- **修复**：在 [dev/checks/seo-metadata.test.mjs:74-83](../../../dev/checks/seo-metadata.test.mjs#L74-L83) 新增用例 `the English bundle repeats the served title and description verbatim`，断言静态 `<title>` 与 `en.document-titles.page-title`、静态描述与 `en.document-titles.page-description` 逐字相等。只改测试，不改产品源码；语言包与静态文本当前值无需调整。`IMPLEMENTATION-001.md` 的措辞在候选 `7044459` 时确实不成立，断言落地后该保证成立于 `753f18a`；实施报告作为历史交付按协议不覆盖，本条目承担更正与证据。
- **复验方法**（任选其一即可复现漂移检测）：
  1. 只改 [public/lang/en.json](../../../public/lang/en.json) 的 `document-titles.page-description` 一个字符，运行 `node --test dev/checks/seo-metadata.test.mjs` → 该用例 `1 fail`；恢复后 `11 pass`。
  2. 只改 [public/index.html](../../../public/index.html) 的静态 `<title>`，同样 `1 fail`；恢复后 `11 pass`。
  3. 回归：`npm run check`、`npm run test:check`。
- **验证证据**（本机，Node 24.18.0）：
  - 修复后 `node --test dev/checks/seo-metadata.test.mjs` → `tests 11 / pass 11 / fail 0`。
  - 变异 1（仅改 `en.json` 描述）→ `✖ the English bundle repeats …`，`pass 10 / fail 1`；以备份恢复后 `Get-FileHash` 与改动前 sha256 一致，复跑 `11 pass`。
  - 变异 2（仅改静态 `<title>`）→ 同一用例 `pass 10 / fail 1`；恢复后哈希一致，复跑 `11 pass`。
  - `npm run check` → `Checked 32 JS files, 56 JSON files, 170 asset references and 114 i18n bindings; 0 problem(s).`
  - `npm run test:check` → `tests 162 / pass 162 / fail 0`（审查时 161，+1）。
  - `node --test dev/checks/loopback-start.test.mjs` → `3 pass / 0 fail`（产品代码未变，复跑确认未受影响）。
  - `node dev/checks/pwa-shell-upgrade.mjs --static-only` → PASS（壳文件未变，仍 `1.12.4-wispdrop.5`）。
- **当前状态**：`VERIFIED`（REVIEW-002，2026-12-13）。
- **复审结论（REVIEW-002）**：`VERIFIED`。新增用例确为静态 `<title>`/描述与 `en` 包 `document-titles.page-title`/`page-description` 的逐字相等断言；在 `%TEMP%` 隔离副本中只改 `en.json`、或只改静态 `<title>`，均使该用例 `1 fail`，恢复后 `11 pass`，未改动仓库文件。仓库内 `node --test dev/checks/seo-metadata.test.mjs` 11/11、`npm run test:check` 162/162、`npm run check` 0 问题、`loopback-start` 3/3、`npm run test:security` 10/10、PWA 静态门禁 PASS。历史 `IMPLEMENTATION-001` 按协议未被覆盖，其原措辞在本轮由 [REVIEW-001](REVIEW-001.md) 与本条更正；`TASK.md:32` 的同句在断言落地后成立。审查 C1 满足。
- **复审依据**：REVIEW-001 §6 R-001、§7 C1、§9.1。复审只需只读核对新增断言、复跑上述命令与变异，不需要重审 REQ 矩阵的其余部分。

## R-002｜标准任务缺 `SPEC`/`PLAN`/`PROGRESS` 与稳定 `AC` 编号（P3，记录层）

- **首次发现轮次**：REVIEW-001。
- **原严重程度**：P3。
- **核实过程**：目录在审查时只有 `TASK.md`、`IMPLEMENTATION-001.md`、`REVIEW-001.md`；确认无 `SPEC`/`PLAN`/`PROGRESS`，`TASK.md` 与实施报告也只提到 REQ 编号而没有 `AC-00N`。审查基准与实物一致，属记录层缺口，不阻断代码与行为核实。
- **影响**：批准依据与验收标准只能从负责人口述记录重建；后续修复/复审缺少稳定 `AC` 指针。
- **修复**：按审查建议，不伪造事前批准文档，改为补齐**明确标注“事后整理”**的记录：
  - 新增 [SPEC-001.md](SPEC-001.md)：自包含需求/范围/非目标/约束与 `AC-001`～`AC-008`，头部声明“事后整理（RECONSTRUCTED），非事前批准，批准依据为负责人两轮直接指示”。
  - 新增 [PROGRESS.md](PROGRESS.md)：当前阶段、候选、验证与下一步的单点动态状态。
  - [TASK.md:3](TASK.md#L3) 更新记录规模说明与指针；`AC` 编号从此固定，复审与验收引用同一编号。
  - 未补 `PLAN`：工作在审查前已完成，事后编写“计划”会伪造流程；该取舍写在本条与 `SPEC-001.md` 头部。
- **复验方法**：`ls docs/tasks/T-0020-seo-metadata`；核对 `TASK.md:3` 指针、`SPEC-001.md` 的 RECONSTRUCTED 声明与 `AC-001`～`AC-008` 是否覆盖负责人两轮需求。无需代码门禁。
- **验证证据**：三个文件已落盘并在本轮记录提交中推送；`SPEC-001.md` §4 的 AC 编号与本文件处理矩阵、`PROGRESS.md` 引用一致；`IMPLEMENTATION-001.md` 保持原样（历史交付，不覆盖）。
- **当前状态**：`VERIFIED`（REVIEW-002，2026-12-13）。
- **未关闭的负责人部分**：REVIEW-001 §7 C2 还要求负责人确认“标准任务采用两轮直接指示 + 事后 SPEC 的记录方式”。主开发已给出可审查的记录方案，但**记录方式本身需负责人确认**，不属于主开发可自行批准的事项，见文末“未修复/待确认”。
- **复审结论（REVIEW-002）**：`VERIFIED`（记录缺口已补）。`SPEC-001.md` 自包含、头部标注 RECONSTRUCTED/非事前批准，`AC-001`～`AC-008` 覆盖 REQ-001～REQ-008；`PROGRESS.md` 与 `TASK.md:3` 指针存在；未补 `PLAN` 的理由（工作已完成，事后编计划会伪造流程）与审查 C2 的替代路径一致，未伪造事前批准。负责人对“记录方式”的确认仍是验收/治理项，不是复审阻断。
- **复审依据**：REVIEW-001 §6 R-002、§7 C2、§9.2。只读核对记录，无需重跑代码门禁。

## R-003｜`TASK.md` 的远端指针过期（P3）

- **首次发现轮次**：REVIEW-001。
- **原严重程度**：P3。
- **核实过程**：审查时（该版本）`TASK.md:97` 写 `origin/master = 181a1d6`，实际远端为 `25defc1`（其后 `7b10954`、`25defc1` 只改 `docs/tasks/`）；同文件 `:4` 与 INDEX 已记录后续提交，说明只是该段未同步。属实。
- **影响**：按恢复流程读该行可能把过期提交当作远端现状。
- **修复**：[TASK.md](TASK.md)『工作区与可访问性』段改为不随记录提交过期的表述：产品代码 HEAD = `7044459`、本轮测试修复 `753f18a`、核对命令 `git diff 7044459..origin/master -- public server package.json`（应为空）。不再写一个会立刻过期的远端 sha。
- **复验方法**：

  ```bash
  git diff 7044459..origin/master -- public server package.json   # 预期空
  git log --oneline -5 origin/master
  ```

- **验证证据**：本轮实测 `git diff 7044459..HEAD -- public server package.json` 为空；`TASK.md`『工作区与可访问性』段与 `PROGRESS.md` 的候选描述一致。
- **当前状态**：`VERIFIED`（REVIEW-002，2026-12-13）。
- **复审依据**：REVIEW-001 §6 R-003、§9.2。
- **复审结论（REVIEW-002）**：`VERIFIED`。`TASK.md`『工作区与可访问性』段（复审时第 107 行）改为“产品代码 HEAD = `7044459` + 测试修复 `753f18a` + 核对命令”，不再固定远端 sha；实测 `git diff 7044459..origin/master -- public server package.json` 为空，`git log --oneline -5 origin/master` 显示 `6d0fe1c`/`753f18a`/`6b39d5c`/`25defc1`/`7b10954`，与记录一致。

---

## R-004｜SPEC-001 的 AC 证据序号与新增测试后的实际顺序不一致（P3）

- **首次发现轮次**：REVIEW-002（第 2 轮独立复审）。由 R-002 的修复产物（新增 SPEC）引入，不是 R-002 原问题重开。
- **原严重程度**：P3（记录一致性；不影响代码、门禁或验收实质）。
- **位置**：[SPEC-001.md:33](SPEC-001.md#L33)、[:35](SPEC-001.md#L35)、[:36](SPEC-001.md#L36)（AC-001/AC-003/AC-004 的“判定方式”列）。
- **触发条件**：验收或复审人员按 AC 表给出的 `seo-metadata` 第 N 条去核对证据时。
- **实际结果**：R-001 的新用例 `the English bundle repeats the served title and description verbatim` 位于 [seo-metadata.test.mjs:74-83](../../../dev/checks/seo-metadata.test.mjs#L74-L83)，是当前第 2 条；其后所有用例序号后移一位。当前顺序：1 静态 head、2 新增互等、3 canonical/OG、4 JSON-LD（含 body 断言）、5 关于页、6 运行时、7 缺项回退、8 部署来源替换、9 不可解析回退、10 中文语言包、11 弹窗标题。SPEC 的 AC-001 仍写“第 3 条（body 无 JSON-LD/canonical/og）”（应为第 4 条）；AC-003、AC-004 仍写“第 2/8 条”（第 2 条现为新增互等用例；canonical/OG 静态断言在第 3 条，不可解析回退在第 9 条）。AC-002/005/006/007/008 的序号正确。
- **预期行为**：AC 的证据指针与当前测试顺序一致；更耐久的是直接引用用例名。
- **影响**：按 AC 核对时可能读错用例、误判证据覆盖；不影响产品代码、门禁结果或 AC 文字本身。
- **证据**：`^test\(` 的实际顺序（11 条）与 SPEC-001:33/35/36 原文；`753f18a` 的插入位置（旧第 2 条之前）。
- **根因线索**：新用例插入第 2 条后，SPEC 事后整理时只建立了 AC 编号，未逐条重排测试序号；部分行按新序、部分沿用旧序。
- **最小修复建议**：由主开发把三处改为当前序号（AC-001→第 4 条；AC-003→第 3/8/9 条；AC-004→第 3/8 条），或改用用例名引用；只改记录，不改测试。
- **修复（主开发，2026-12-13）**：[SPEC-001.md:33-36](SPEC-001.md#L33-L36) 的「判定方式」列改为与当前顺序一致，并在括号内附用例名以降低再次漂移的风险：AC-001 → 第 4 条（`the structured data describes the application without adding anything to the page` 的 body 断言）；AC-003 → 第 3 条（静态 canonical）、第 8 条（按来源替换）、第 9 条（不可解析回退）；AC-004 → 第 3 条（静态 OG）、第 8 条（`og:url` 随来源）。AC-002/005/006/007/008 未改（复审确认正确）。只改记录（提交 `9dc111d`），未改测试或产品代码。
- **复验方法**：列出 `^test\(` 顺序并与 SPEC §4「判定方式」逐行对照；无需重跑代码门禁。
- **验证证据**：`seo-metadata.test.mjs` 的实际 11 条顺序为 1 静态 head、2 `en` 包互等、3 canonical/OG、4 JSON-LD、5 关于页、6 运行时、7 缺项回退、8 部署来源替换、9 不可解析回退、10 中文语言包、11 弹窗标题；SPEC 三行与之逐条对得上（第 4 / 3+8+9 / 3+8 条）。`git show 9dc111d --stat` 显示仅 `SPEC-001.md` 3 行改动，`git diff 6d0fe1c..9dc111d -- dev public server package.json` 为空。
- **当前状态**：`FIXED_PENDING_REVIEW`——记录修正已完成并自检；REVIEW-002 §9 已声明 R-004 修正后无需另开 `REVIEW-003`，最终由负责人在验收时确认，主开发不自行标 `VERIFIED`。
- **验收结论（REPORT-001，2026-12-13）**：负责人指示「验收+归档+push」，[REPORT-001](REPORT-001.md) §3 确认 SPEC §4 三行与测试顺序逐行一致，R-004 记录修正由验收接受并随任务归档；状态保持 `FIXED_PENDING_REVIEW`（不经独立复审，不外标 `VERIFIED`）。

## 其他观察（审查未计入 R 编号，本轮处理）

- **O-001 命令简写不可直接复制**：[TASK.md:48](TASK.md#L48) 与 `IMPLEMENTATION-001.md` §6 曾把头 7 个测试写成 `receive-ui transfer-flow …`。本轮把 `TASK.md` 该行改为完整路径（可直接执行）；`IMPLEMENTATION-001.md` 为历史交付，按协议不覆盖，其简写在 `PROGRESS.md`/本文件里以完整命令补充。
- **O-002 夹具请求计数差异**：审查记 360 次、实施记 362 次，均 PASS。计数不属于门禁不变量；后续记录以当次实际输出为准，并注明浏览器版本。

## 未修复 / 待确认（不属本轮缺陷）

- **记录方式确认（REVIEW-001 C2 的负责人部分）**：是否接受“两轮直接指示 + 事后 SPEC/ PROGRESS”的标准任务记录方式。主开发不能代批；若负责人要求正式批准版 `SPEC`/`PLAN`，需先给出授权与范围。
- **外部环境验证（REVIEW-001 C3）**：真实 Googlebot/Search Console、真实 HTTPS 反向代理 + TLS、`zh-HK` 真实语言环境、弹窗开关的真实浏览器行为。均未验证，不因本轮修复视为已验证。
- **待负责人决定的产品取舍**（REVIEW-001 §8 已列）：站点默认语言、`og:image` 是否改绝对地址、来源异常是否告警、同一部署多主机名时 canonical 各自自指。
- **已知残余风险**（沿用 `IMPLEMENTATION-001` §7）：代理不转发公开 Host 时 canonical/sitemap 同错；`/` 不再发送 `Last-Modified`；`og:*`/JSON-LD 不随运行时语言变化；壳世代递增会使客户端重取壳。

## 复审建议

按 [REVIEW-001](REVIEW-001.md) §9：R-001 只读复核断言 + 复跑 `node --test dev/checks/seo-metadata.test.mjs`、`npm run check`、`npm run test:check` 与漂移变异；R-002/R-003 只读核对记录。产品代码未变（`7044459`），无需重做 HTTP/浏览器探针与 REQ 矩阵；若复审发现新问题，从 `R-004` 起编号。

该建议已由 [REVIEW-002](REVIEW-002.md) 执行：R-001～R-003 `VERIFIED`；新发现 R-004（SPEC 证据序号）已按本条修正（`9dc111d`），REVIEW-002 §9 声明无需第三轮，按 P3 记录项交由负责人验收时确认。

## 复审记录（REVIEW-002）

- 轮次/日期：第 2 轮独立只读复审，2026-12-13（Asia/Singapore）。
- 候选：产品代码 `7044459`（未变；`git diff 7044459..origin/master -- public server package.json` 为空）；唯一代码侧差异 `753f18a`（[seo-metadata.test.mjs](../../../dev/checks/seo-metadata.test.mjs) +11 行）；记录提交 `6b39d5c`、`6d0fe1c`；复审时 `HEAD` = `origin/master` = `6d0fe1c`，工作区干净。
- 结果：R-001～R-003 全部 `VERIFIED`；新增 R-004（P3，SPEC 证据序号）为 `OPEN`、非阻断。门禁实测：`npm run check` 0 问题；`npm run test:check` 162/162；SEO 单测 11/11；真实入口 3/3；VM 组 76/76；安全集成 10/10；PWA 静态门禁 PASS；`git diff --check` 0。R-001 的漂移检测在 `%TEMP%` 隔离副本中双向复现（只改 `en.json`、只改静态 `<title>` 均 `1 fail`；恢复后 `11 pass`），仓库文件未被改动。
- 审查循环：结束。硬性需求（AC-001～AC-008）已在 REVIEW-001 核实且产品代码未变；无 P0/P1；R-001～R-003 关闭；R-004 为非阻断 P3 后续项。
- 记录边界：本轮由审查者更新本文件状态与“复审结论”字段、[TASK.md](TASK.md) 的最新审查/状态字段，并新增 [REVIEW-002.md](REVIEW-002.md)；未改 `REVIEW-001.md`、`IMPLEMENTATION-001.md`、`SPEC-001.md`（R-004 待主开发修正）、业务源码或测试；未提交、未推送。
- 未完成：负责人确认记录方式与外部环境验证（见“未修复/待确认”）；[PROGRESS.md](PROGRESS.md) 与 [docs/tasks/INDEX.md](../INDEX.md) 的状态同步留给维护方。
- **主开发补充（2026-12-13）**：R-004 已按复审的最小修复建议修正（[SPEC-001.md](SPEC-001.md) §4 三行，提交 `9dc111d`），状态改为 `FIXED_PENDING_REVIEW`；`REVIEW-002.md` 与本轮记录（`FIXES`/`TASK`/`PROGRESS`/`INDEX`）同步提交推送。R-004 的最终确认按 REVIEW-002 §9 由负责人在验收时办理，主开发不自行标 `VERIFIED`。

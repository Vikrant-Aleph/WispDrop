# FIXES｜T-0020 问题台账

- 任务：[T-0020](TASK.md)（标准：多文件 + HTTP 公共行为；记录见 [SPEC-001](SPEC-001.md)、本文件、[PROGRESS](PROGRESS.md)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)）。
- 原始审查：[REVIEW-001.md](REVIEW-001.md)（第 1 轮独立只读审查，2026-12-13，结论「有条件通过」，无 P0/P1，3 项 P2/P3）。原文逐字保留为提交 `6b39d5c`，主开发未修改、未覆盖。
- 处理轮次：2026-12-13（Asia/Singapore），主开发 Agent。
- 候选标识：**产品代码 `7044459` 未变**（`git diff 7044459..HEAD -- public server package.json` 为空）；本轮唯一代码侧改动是测试 [dev/checks/seo-metadata.test.mjs](../../../dev/checks/seo-metadata.test.mjs)（提交 `753f18a`，+11 行）。记录文件（`TASK.md`、本文件、`SPEC-001.md`、`PROGRESS.md`、`INDEX.md`）随记录提交更新，不在上述产品路径差异内；核对命令：`git diff --stat 7044459..origin/master -- public server package.json dev/checks`。
- 状态说明：`FIXED_PENDING_REVIEW` 表示主开发已修复并自检，**尚未**经独立复审；主开发 Agent 不将任何一项标为 `VERIFIED`。

## 处理矩阵

| ID | 原严重程度 | 核实结论 | 实际优先级 | 状态 | 修改位置 |
| --- | --- | --- | --- | --- | --- |
| R-001 | P2 | 属实：实施报告与 `TASK.md` 声称“静态元数据与 `en` 包由测试守护/防漂移”，实际无该断言 | P2（验证声明不实 + 静默漂移风险） | `FIXED_PENDING_REVIEW` | [dev/checks/seo-metadata.test.mjs:74-83](../../../dev/checks/seo-metadata.test.mjs#L74-L83) |
| R-002 | P3 | 属实：已声明升级为标准，却缺 `SPEC`/`PLAN`/`PROGRESS` 与稳定 `AC` 编号（记录层，非代码） | P3 | `FIXED_PENDING_REVIEW`（记录方式仍需负责人确认，见“未修复/待确认”） | 新增 [SPEC-001.md](SPEC-001.md)、[PROGRESS.md](PROGRESS.md)；[TASK.md:3](TASK.md#L3) 指针 |
| R-003 | P3 | 属实：`TASK.md` 的远端指针仍写 `origin/master = 181a1d6`，与当前远端不符 | P3 | `FIXED_PENDING_REVIEW` | [TASK.md:106](TASK.md#L106) |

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
- **当前状态**：`FIXED_PENDING_REVIEW`。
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
- **当前状态**：`FIXED_PENDING_REVIEW`。
- **未关闭的负责人部分**：REVIEW-001 §7 C2 还要求负责人确认“标准任务采用两轮直接指示 + 事后 SPEC 的记录方式”。主开发已给出可审查的记录方案，但**记录方式本身需负责人确认**，不属于主开发可自行批准的事项，见文末“未修复/待确认”。
- **复审依据**：REVIEW-001 §6 R-002、§7 C2、§9.2。只读核对记录，无需重跑代码门禁。

## R-003｜`TASK.md` 的远端指针过期（P3）

- **首次发现轮次**：REVIEW-001。
- **原严重程度**：P3。
- **核实过程**：审查时（该版本）`TASK.md:97` 写 `origin/master = 181a1d6`，实际远端为 `25defc1`（其后 `7b10954`、`25defc1` 只改 `docs/tasks/`）；同文件 `:4` 与 INDEX 已记录后续提交，说明只是该段未同步。属实。
- **影响**：按恢复流程读该行可能把过期提交当作远端现状。
- **修复**：[TASK.md:106](TASK.md#L106) 改为不随记录提交过期的表述：产品代码 HEAD = `7044459`、本轮测试修复 `753f18a`、核对命令 `git diff 7044459..origin/master -- public server package.json`（应为空）。不再写一个会立刻过期的远端 sha。
- **复验方法**：

  ```bash
  git diff 7044459..origin/master -- public server package.json   # 预期空
  git log --oneline -5 origin/master
  ```

- **验证证据**：本轮实测 `git diff 7044459..HEAD -- public server package.json` 为空；`TASK.md:106` 与 `PROGRESS.md` 的候选描述一致。
- **当前状态**：`FIXED_PENDING_REVIEW`。
- **复审依据**：REVIEW-001 §6 R-003、§9.2。

---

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

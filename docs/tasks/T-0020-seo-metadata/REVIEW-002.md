# REVIEW-002｜T-0020 复审（R-001～R-003）与审查循环结束

- 审查者：独立审查 Agent（只读；未改业务源码、`REVIEW-001`、`IMPLEMENTATION-001`、`SPEC-001`）
- 轮次/日期：第 2 轮独立复审，2026-12-13（Asia/Singapore）
- 任务：T-0020（[TASK.md](TASK.md)、[SPEC-001](SPEC-001.md)、[PROGRESS](PROGRESS.md)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)、[FIXES](FIXES.md)）
- 结论：**通过**。原始 R-001～R-003 全部 `VERIFIED`；未发现产品回归或新的功能/安全缺陷；新发现 R-004 为 P3 记录一致性问题，非阻断。审查循环结束，可由负责人按当前候选办理最终验收（审查通过不等于验收、合并或发布授权）。

## 1. 复审对象与候选状态

| 项 | 核实结果 |
| --- | --- |
| 原始审查 | [REVIEW-001.md](REVIEW-001.md)（第 1 轮，有条件通过；无 P0/P1；R-001 P2、R-002/R-003 P3）。提交 `6b39d5c`；`git log --follow` 仅此一次提交，`git diff 6b39d5c..HEAD -- REVIEW-001.md` 为空，工作区无改动，**逐字保留属实**。 |
| 修复台账 | [FIXES.md](FIXES.md)（提交 `6d0fe1c`）。三项均 `FIXED_PENDING_REVIEW`，主开发未自标 `VERIFIED`；本轮由审查者复核并更新状态与复审依据（见 §8）。 |
| 关联实施报告 | [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)（候选 `7044459` 的原始交付；自 `25defc1` 后未改）。本轮为局部测试/记录修复，FIXES 已保存完整修复与验证证据，按协作约定不重复生成 `IMPLEMENTATION`；未发现需要重新交付的实质变更。 |
| 产品代码候选 | `7044459` **未变**。`git diff 7044459..origin/master -- public server package.json` 为空；壳世代仍 `1.12.4-wispdrop.5`。 |
| 本轮代码侧差异 | 仅 `753f18a`：`dev/checks/seo-metadata.test.mjs` +11 行、0 删除（R-001 的互等断言），已含在 `origin/master`。 |
| 记录提交 | `6b39d5c`（REVIEW-001 落盘）、`6d0fe1c`（SPEC/PROGRESS/FIXES/TASK/INDEX）。 |
| Git 状态 | 复审开始时 `HEAD` = `origin/master` = `6d0fe1c`，工作区干净、单 worktree。复审后仅记录文件有未提交改动（见 §8），无业务代码改动。 |
| 审查基准 | 无 `PLAN`；[SPEC-001](SPEC-001.md) 为事后整理（RECONSTRUCTED）、自包含并声明非事前批准，`AC-001`～`AC-008` 覆盖负责人两轮需求（本轮已逐条核对，见 §2 R-002）。 |

## 2. 历史问题复验（R-001～R-003）

### R-001｜静态元数据与 `en` 包缺自动互等守护（P2）——`VERIFIED`

- **原触发条件**：只改 `public/index.html` 的静态 `<title>`/描述，或只改 `lang/en.json` 的 `document-titles.page-*`，两者分叉。
- **修复核对**：[dev/checks/seo-metadata.test.mjs:74-83](../../../dev/checks/seo-metadata.test.mjs#L74-L83) 新增用例 `the English bundle repeats the served title and description verbatim`，两条断言分别是静态 `<title>` = `en.document-titles.page-title`、静态描述 = `en.document-titles.page-description`；读取真实文件、无替身，断言方向正确，未削弱既有用例（该提交 0 删除）。
- **独立复现**（`%TEMP%` 隔离副本，不改仓库）：
  - 仅改副本 `public/lang/en.json` 的描述一个字符 → 该用例 `1 fail`（`tests 11 / pass 10 / fail 1`）；
  - 仅改副本 `public/index.html` 的 `<title>` → 同一用例 `1 fail`；
  - 两处恢复后 → `11 pass / 0 fail`。
- **仓库门禁**：`node --test dev/checks/seo-metadata.test.mjs` 11/11；`npm run test:check` 162/162（+1）；`npm run check` 0 问题；`loopback-start` 3/3；`npm run test:security` 10/10；PWA 静态门禁 PASS。
- **记录措辞**：`TASK.md:32` 的“由新测试守护”在断言落地后成立；历史 `IMPLEMENTATION-001` 按“不覆盖历史报告”保留原文，FIXES 明确写出“在 `7044459` 时不成立、`753f18a` 起成立”的时间线，`REVIEW-001` 原文也保留该发现。处置可接受，**C1 满足**。
- **结论**：`VERIFIED`。无退回项。

### R-002｜标准任务缺 `SPEC`/`PLAN`/`PROGRESS` 与稳定 `AC` 编号（P3）——`VERIFIED`

- **修复核对**：新增 [SPEC-001.md](SPEC-001.md)（头部标注 RECONSTRUCTED、非事前批准、批准依据为负责人两轮直接指示；§4 含 `AC-001`～`AC-008`）、[PROGRESS.md](PROGRESS.md)；[TASK.md:3](TASK.md#L3) 有指针；未补 `PLAN` 并说明“工作已完成、事后编计划会伪造流程”。
- **AC 覆盖**：`AC-001`～`AC-008` 与负责人两轮需求及 REVIEW-001 的 8 项 REQ 一一对应；只记录既有验收标准，未新增或放宽需求，也未声称批准。`SPEC-001` 明确“不自行声明验收通过”，不赋予新授权。
- **独立核对**：文件存在且自包含；`TASK.md`、`FIXES.md`、`PROGRESS.md` 对 `SPEC`/`AC` 的引用一致；无伪造的“事前批准”或 `APPROVED` 标记。
- **负责人部分**：REVIEW-001 C2 允许“负责人确认记录方式 **或** 补事后 `SPEC-001`”；已走后一条，记录缺口关闭。负责人对“两轮直接指示 + 事后 SPEC”记录方式的确认仍是验收/治理项（`FIXES.md`「未修复/待确认」），不是复审阻断。
- **结论**：`VERIFIED`。

### R-003｜`TASK.md` 远端指针过期（P3）——`VERIFIED`

- **修复核对**：[TASK.md](TASK.md)『工作区与可访问性』段（复审时第 107 行）不再固定远端 sha，改为“产品代码 HEAD = `7044459` + 测试修复 `753f18a` + 核对命令”，并说明记录提交以远端为准。
- **独立复核**：`git diff 7044459..origin/master -- public server package.json` 为空（与记录一致）；`git log --oneline -5 origin/master` 显示 `6d0fe1c`/`753f18a`/`6b39d5c`/`25defc1`/`7b10954`，均可从记录找到。
- **说明**：审查者为写入本轮复审字段在 `TASK.md` 增加了一行，使该段由 106 行移到 107 行；`FIXES.md` 的指针已同步改为段名引用，避免再次随行号漂移。
- **结论**：`VERIFIED`。

## 3. 新发现

### R-004｜SPEC-001 的 AC 证据序号与新增测试后的实际顺序不一致（P3，非阻断）

- **首次发现轮次**：REVIEW-002（由 R-002 的修复产物引入，不是 R-002 原问题重开）。
- **位置**：[SPEC-001.md:33](SPEC-001.md#L33)（AC-001）、[:35](SPEC-001.md#L35)（AC-003）、[:36](SPEC-001.md#L36)（AC-004）的“判定方式”列。
- **触发条件**：验收/复审人员按 AC 表给出的“`seo-metadata` 第 N 条”去核对证据时。
- **实际结果**：R-001 的新用例位于第 2 条（`seo-metadata.test.mjs:74-83`），其后用例序号整体后移。当前顺序为 1 静态 head、2 新增互等、3 canonical/OG、4 JSON-LD（含 body 断言）、5 关于页、6 运行时、7 缺项回退、8 部署来源替换、9 不可解析回退、10 中文语言包、11 弹窗标题。SPEC 的 AC-001 仍写“第 3 条（body 无 JSON-LD/canonical/og）”（应为第 4 条）；AC-003、AC-004 仍写“第 2/8 条”（第 2 条现为新增互等用例；canonical/OG 静态断言在第 3 条，不可解析回退在第 9 条）。AC-002/005/006/007/008 的序号正确。
- **预期行为**：证据指针与当前测试顺序一致；更耐久的是直接引用用例名。
- **影响**：按 AC 核对时可能读错用例、误判证据覆盖；不影响产品代码、门禁结果或 AC 文字本身，故为 P3、非阻断。
- **证据**：`^test\(` 的实际 11 条顺序；`753f18a` 的插入位置；SPEC-001:33/35/36 原文。
- **根因线索**：新用例插到第 2 条后，SPEC 事后整理时只建立 AC 编号，未逐条重排测试序号，导致部分行沿用旧序。
- **最小修复建议**：由主开发把三处改为当前序号（AC-001→第 4 条；AC-003→第 3/8/9 条；AC-004→第 3/8 条），或改用用例名引用；只改记录，不改测试。
- **复验方法**：列出 `^test\(` 顺序并与 SPEC §4“判定方式”逐行对照；无需重跑代码门禁。
- **状态**：`OPEN`（P3；列入验收前记录收尾，不作为验收硬门禁）。

## 4. 回归与测试质量审查

- **改动范围**：本轮仅测试文件 +11 行与记录文件；`public/`、`server/`、`package.json` 相对 `7044459` 无差异，无新依赖、无构建/工作流变更、无新 HTTP/安全面。回归面为零；REVIEW-001 已核实的 HTTP/浏览器行为对同一产品字节仍然适用。
- **测试质量**：新用例直接针对此前无守护的重复文本，两个方向都能失败；读真实文件，未 mock 被比较的值，无时间/网络/顺序依赖，可在 CI 的 `test:check` 中稳定运行；既有断言未被删除或放宽（提交为纯新增）。
- **记录质量**：`FIXES.md` 的 R-001 修复与验证证据可复算；`TASK.md:48` 的七文件命令已改为完整路径，本次原样执行得 76/76，O-001 已处理；O-002 的夹具计数差异记录为非不变量，处理合理。R-004 是本轮唯一新增记录问题。
- **未重跑项**：`pwa-shell-upgrade --browser`、原始 socket 探针与 headless Chrome 未重跑——产品代码与壳文件逐字未变，REVIEW-001 的两轮浏览器门禁与 HTTP 探针结论继续适用；未运行 Docker、真实反代/TLS、爬虫或 CI 远端作业。

## 5. 复审验证记录（独立执行）

| # | 命令 / 探针 | 实际结果 |
| --- | --- | --- |
| 1 | `git status --short --branch --untracked-files=all`、`git worktree list`、`git rev-parse HEAD`/`origin/master` | 复审开始时干净；HEAD = origin/master = `6d0fe1c`；单 worktree |
| 2 | `git diff 7044459..origin/master -- public server package.json` | 空（产品代码未变） |
| 3 | `git diff --stat 7044459..HEAD` | 仅 `seo-metadata.test.mjs` +11 与 `docs/tasks/` 记录；无产品代码 |
| 4 | `git log --follow -- REVIEW-001.md`；`git diff 6b39d5c..HEAD -- REVIEW-001.md` | 仅 `6b39d5c`；无差异（逐字保留） |
| 5 | `node --test dev/checks/seo-metadata.test.mjs` | 11/11，exit 0 |
| 6 | 隔离副本变异：只改 `en.json` 描述 / 只改静态 `<title>`；恢复 | 各 `1 fail`（同一新用例）；恢复后 11/11；仓库文件未动 |
| 7 | `npm run check` | exit 0；32 JS、56 JSON、170 资源、114 i18n，0 问题 |
| 8 | `npm run test:check` | exit 0；tests 162 / pass 162 / fail 0 |
| 9 | `node --test dev/checks/loopback-start.test.mjs` | exit 0；3/3 |
| 10 | TASK.md:48 的七文件 VM 命令（完整路径） | exit 0；76/76 |
| 11 | `npm run test:security` | exit 0；10/10 |
| 12 | `node dev/checks/pwa-shell-upgrade.mjs --static-only` | exit 0；`new 1.12.4-wispdrop.5` PASS |
| 13 | `git diff --check` | 无输出，exit 0 |

## 6. 未验证事项与剩余风险

- **未验证**（沿用 REVIEW-001，不因本轮复审改变）：真实 Googlebot/Bingbot/Search Console 与社交抓取器；真实 HTTPS 反向代理 + TLS 下的 canonical/sitemap 选择；Chromium 158 之外的浏览器；真实已安装 PWA 升级（夹具模拟）；`zh-HK` 真实语言环境（本机 Chrome 将 `--lang=zh-HK` 映射为 `zh-TW`）；弹窗开关的真实浏览器标题恢复。
- **待负责人确认**：标准任务“两轮直接指示 + 事后 SPEC/PROGRESS、不补 PLAN”的记录方式；站点默认语言；`og:image`/`twitter:image` 是否改绝对地址；来源异常是否告警；同一部署多主机名时 canonical 各自自指。
- **记录保留的残余风险**（核对属实）：代理不转发公开 `Host`/`X-Forwarded-Proto` 时 canonical/sitemap 同错；按来源变化的响应依赖 `max-age=0` 与共享缓存按主机分键；`/` 不再发送 `Last-Modified`；`og:*`/`twitter:*`/JSON-LD 不随运行时语言变化；本地化标题依赖语言包加载、首帧为英文静态标题；描述文本仍双份存储（现由 R-001 的断言守护）。
- **未收尾记录**：R-004（SPEC 证据序号）待主开发修正；`PROGRESS.md` 与 `docs/tasks/INDEX.md` 的阶段/状态由维护方按本轮结论同步。

## 7. 审查结论与阶段

**通过**，审查循环结束。理由与终止条件：

- 原始硬性需求（`AC-001`～`AC-008`）已在 REVIEW-001 逐条核实且产品代码自那以后逐字未变；无 P0/P1。
- R-001～R-003 全部 `VERIFIED`，且本轮回合新门禁（SEO 11/11、`test:check` 162/162、`check` 0 问题、真实入口 3/3、VM 组 76/76、安全集成 10/10、PWA 静态门禁 PASS、`git diff --check` 0）通过。
- 新发现 R-004 为 P3 记录一致性问题，有明确修复方式与复验方法，按约定不阻断验收；其余未验证项属外部环境/负责人决策，不构成本轮缺陷。
- REVIEW-001 的 C1、C2 已满足（C2 走“补事后 SPEC”替代路径）；C3 的外部验证维持未验证，作为验收边界由负责人决定。

**本结论不构成**：需求变更授权、最终验收、代码合入、发布或部署授权。复审通过只表示“审查循环可结束、候选可进入最终验收”。

## 8. 记录边界

- 本轮由审查者新增本报告，并更新 [FIXES.md](FIXES.md) 的状态/复审字段与 [TASK.md](TASK.md) 的最新审查/状态字段；这些是未提交的工作区改动。
- 未修改 `REVIEW-001.md`（`6b39d5c` 原样）、`IMPLEMENTATION-001.md`、`SPEC-001.md`（R-004 待主开发修正）、`PROGRESS.md`、`docs/tasks/INDEX.md`、业务源码、测试或工作流。
- `PROGRESS.md` 与 `docs/tasks/INDEX.md` 的状态同步由维护方完成；本轮不代为提交或推送。

## 9. 复审范围与下一步

- 本轮之后不需要再开审查轮次：R-001～R-003 已关闭，R-004 为 P3 记录修正（修正后无需另开 `REVIEW-003`）；仅当产品代码再次变化时，才需按 REVIEW-001 §9 重核对应矩阵。新增问题继续从 `R-005` 起编号。
- **下一步建议**：请负责人按当前候选（产品代码 `7044459`）办理最终验收；验收前由主开发顺手修正 R-004 的 SPEC 证据序号，并同步/提交本轮记录（`REVIEW-002.md`、`FIXES.md`、`TASK.md` 及 `PROGRESS.md`/`INDEX.md` 的状态行），外部环境验证与待确认产品取舍由负责人决定。

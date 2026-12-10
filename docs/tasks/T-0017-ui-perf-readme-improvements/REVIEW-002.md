# REVIEW-002 — T-0017 UI/性能/README 优化（复审）

- **任务 ID**：T-0017
- **复审轮次**：2
- **复审日期**：2026-12-10（Asia/Singapore）
- **审查者**：独立审查 Agent（只读复审；仅更新任务记录）
- **复审对象**：`REVIEW-001.md` 的 R-001～R-011，以及 [FIXES.md](FIXES.md) 中标记 `FIXED_PENDING_REVIEW` 的修复
- **当前候选**：`HEAD` = `c0756f9869dc59c8cf127918129bf0c1c0027b7d`（仅更新 FIXES 的记录提交）；**代码候选** = `60e60e0`（`c0756f9` 相对它只改 `FIXES.md`）。基准 = `16de2ec8fc74651107c9d0a43e2a30413cdaf29`
- **工作区**：无未提交业务代码；本轮复审仅改记录（`FIXES.md`/`TASK.md`，新增本报告，均未提交）；未跟踪 `server/https-dev.js`、`server/certs/cert.pem`、`server/certs/key.pem`（R-010，非 T-0017 候选，未读取私钥）
- **关联版本**：[SPEC-001.md](SPEC-001.md)、[PLAN-001.md](PLAN-001.md)（均为实施后追溯补写，状态 `APPROVED` 并披露追溯性质）、[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)（修订版；未生成 `IMPLEMENTATION-002.md`）、[REVIEW-001.md](REVIEW-001.md)、[FIXES.md](FIXES.md)
- **提交链**：`d5caf57` → `bfc1aba` → `6abcc26` → `5f91672` → `a61cd14` → `200bea3` → `c9c5004` → `60e60e0` → `c0756f9`；本地 `master` 与 `origin/master` 同步（记录声称按用户要求逐项推送，审查侧无法从仓库独立核实该授权）

> 本报告只读复审：未修改任何业务源码、未改写 `REVIEW-001.md`/`IMPLEMENTATION-001.md`/`SPEC-001.md`/`PLAN-001.md`，未提交或推送。按协作约定同步了 [FIXES.md](FIXES.md) 的复审状态与 [TASK.md](TASK.md) 的最新审查指针（记录改动，未提交），并新增本报告。人工视觉/触屏/Docker 验证仍未执行。

## 1. 复审验证记录

环境：Windows，Node `v24.18.0`，npm `11.16.0`，`node_modules` 已存在（未重跑 `npm ci`）。

| 命令 / 检查 | 退出码 | 实际结果 | 结论 |
| --- | --- | --- | --- |
| `git rev-parse HEAD` / `git status --short --branch` | 0 | `c0756f9`；`master...origin/master`；仅 `server/*` 三项未跟踪 | 候选已提交，工作区无业务差异 |
| `git log --oneline 16de2ec..HEAD` | 0 | 9 个提交，与 FIXES 链一致（FIXES 只列到 `60e60e0`，见 R-012） | 可追溯 |
| `npm run check` | 0 | `Checked 32 JS files, 56 JSON files, 170 asset references and 111 i18n bindings; 0 problem(s).` | **通过** |
| `npm run test:check` | 0 | `tests 141 / pass 141 / fail 0` | **通过**（R-001 回归已消除） |
| `git diff 16de2ec..HEAD --stat` | 0 | 仅 README/CONTRIBUTING/INDEX/index.html/ui.js/styles 与任务记录；`dev/`、`package*.json`、`public/service-worker.js` 空 diff | 未削弱测试、未改依赖/SW |
| `git cat-file -s c9c5004:.../REVIEW-001.md` | 0 | `29597`，与工作区文件字节数一致 | REVIEW-001 未被改写 |
| `git diff --check 16de2ec..HEAD` | **2** | 仅 `FIXES.md` 的 Markdown 硬换行（行尾两空格）被报 trailing whitespace；业务文件无此问题 | 记录格式，非门禁失败 |
| 代码/文档通读 | — | `ui.js:177-189`、`:583/:595`、`:747-759`；`styles-deferred.css:21-26`、`:93-96`；`styles-main.css:461-476`；两份 README；CONTRIBUTING；SPEC/PLAN | 逐项核对见第 2 节 |

## 2. 逐项复验结论

| ID | 原级别 | FIXES 声称 | 复审结论 | 证据与说明 |
| --- | --- | --- | --- | --- |
| R-001 | P1 | 已修 | **VERIFIED** | `README.md:96` 与 `README.en.md:96` 均保留反引号 `GPL-3.0-only` 字面量；`readme-locales.test.mjs` 通过，`test:check` 141/141、exit 0 |
| R-002 | P2 | 已修 | **VERIFIED** | `ui.js:583`/`:595` 的 `touchend` 不再带 `{ passive: true }`；`:576`/`:582` 的 `touchstart` 保留 passive，且其处理器不调用 `preventDefault()`；`:747-759` 的长按逻辑与基线一致。真机/触摸模拟长按仍未执行（未验证项，不改变代码层结论） |
| R-003 | P2 | 已修 | **VERIFIED（附记录同步观察）** | 全部改动已提交并推送；`IMPLEMENTATION-001` 候选节改为基准 + 提交链；工作区无业务差异。复审时 FIXES 候选为 `60e60e0` 而 HEAD 为 `c0756f9`，PROGRESS 链止于 `200bea3`——记录指针漂移见 R-012（本轮已同步 FIXES/TASK），不影响验证绑定（代码在两提交间相同） |
| R-004 | P2 | 已修 | **VERIFIED** | `_onPeerDisconnected` 先加 `transitionend`（`once: true`）监听，再设 `removing` 属性，并设 250ms 兜底；`styles-deferred.css:21-26` 提供 `opacity/transform` 过渡与 `[removing]` 终态；`[status]` 下过渡被禁用时由兜底移除；`prefers-reduced-motion` 的全局 `transition: none !important` 也由兜底覆盖。全仓无设置 `removing` 的其他代码，无同名冲突。浏览器目视仍未执行（未验证项） |
| R-005 | P2 | 已修 | **VERIFIED（构建未验证）** | 两份 README 已删除 Docker Hub 徽章与 `wispdrop/wispdrop` 引用；改为 `docker build -t wispdrop:local .` + `docker run -p 127.0.0.1:3000:3000 wispdrop:local`，与 `docs/host-your-own.md:31` 一致；明确“上游 PairDrop 镜像不包含本项目的改动”和“仅绑定回环、生产见部署指南”。本地 Docker 构建未执行，属未验证项 |
| R-006 | P2 | 已修 | **VERIFIED** | `styles-main.css:461-476` 两行注释已恢复，`.radar-core` 回到原位置，最终 diff 只增加 `transition` 一行；`git diff 16de2ec..HEAD -- public/styles/styles-main.css` 不再出现注释删除 |
| R-007 | P2 | 已补 SPEC/PLAN | **OPEN（复审退回条件）** | SPEC-001/PLAN-001 已补，且明确标注“实施后追溯补写、非事前批准”，记录缺口基本补齐。但 `TASK.md:34` 仍写用户批准“除雷达波纹透明度外的全部改进”，而 SPEC 把 Service Worker 列为非目标、IMPLEMENTATION 承认“事件委托”未实施且无用户批准记录；两者存在实质矛盾。追溯文档不能替代对“收窄范围”的批准。详见第 3 节 |
| R-008 | P3 | 已修 | **VERIFIED** | `IMPLEMENTATION-001` 验证节只列实际执行过的 `npm run check`/`npm run test:check`/`git diff --check`，并单列“未验证项”；不再有“CSS 语法通过”等未执行声明。注：`git diff --check` 在干净工作区恒为 0，候选区间的实际输出见第 1 节 |
| R-009 | P3 | 已修 | **OPEN（复审退回）** | issue 查重、Dependabot、翻译路径已恢复（`CONTRIBUTING.md:42-50`）；但 `CONTRIBUTING.md:7` 书名仍为截断的 `Insanely Simple: The Success`（基线为 `The Obsession that Drives Apple's Success`），`a61cd14` 也未修；`CONTRIBUTING.md:38` “为新功能添加测试”仍与仓库“无业务 npm test”（`docs/development.md:28`）不一致。FIXES 的“已补回完整书名”不成立 |
| R-010 | P2（非 T-0017） | DEFERRED | **维持 DEFERRED（缺负责人批准记录）** | `server/https-dev.js`、`server/certs/*` 仍未跟踪，`.gitignore` 仅忽略 `/dev/certs`；FIXES 记“由负责人处理”，但没有负责人批准暂缓的记录。不阻断 T-0017 代码复审，但任何进一步提交前必须处理 |
| R-011 | P3 | 已修 | **VERIFIED** | 两份 README 的 `## ` 章节序列一致（快速开始 → 使用 → 架构 → 差异 → 参与/反馈 → 许可证 → 来源），重复的“从源码运行”/“Run it from source”已合并；`readme-locales.test.mjs` 通过 |
| R-012 | —（本轮新增 P3） | — | **OPEN** | 记录指针不一致：复审时 FIXES 候选 `60e60e0`、HEAD `c0756f9`；TASK 候选链曾未含后两个提交；PROGRESS 链止于 `200bea3`；TASK 曾称记录文件未提交（实际已在 `c9c5004` 提交）；INDEX 写“当前默认活动任务：无。T-0017 为最新活动任务”。复审已同步 FIXES/TASK，PROGRESS/INDEX 待收尾，详见第 3 节 |

## 3. 仍开放的问题

### R-007（P2，维持 OPEN）追溯 SPEC/PLAN 已补，但“收窄范围”缺批准

- **位置**：`TASK.md:32-35`；`SPEC-001.md:20-26`；`IMPLEMENTATION-001.md:46-53`；`FIXES.md` R-007
- **触发/核对**：对照原 `TASK.md` 范围（REVIEW-001 记录：含“事件委托”“Service Worker 缓存策略”）与当前记录。
- **实际结果**：SPEC-001/PLAN-001 已补（记录缺口解决），且诚实标注“实施后追溯补写”。但 `TASK.md:34` 声称用户批准“除雷达波纹透明度外的全部改进”，SPEC 却把 Service Worker 列为非目标、`IMPLEMENTATION` 记录“事件委托未实施”；没有用户/负责人对“跳过这两项”的批准或后续任务安排。
- **预期行为**：批准依据与实际范围一致：要么用户确认两项被排除（并写入批准依据），要么将其纳入后续任务并记录。
- **影响范围**：交付范围与批准范围的对应关系仍不可核实；用户若认为两项属于已批准范围，当前 SPEC 的 `APPROVED` 标签会造成误导。
- **证据**：`REVIEW-001.md:178-186`（原 TASK 范围）；`TASK.md:34`；`SPEC-001.md:25`；`IMPLEMENTATION-001.md:52`。
- **最小修复建议**（负责人/实施者）：由负责人在 `TASK.md`/`SPEC-001` 明确“事件委托、Service Worker 缓存优化不在 T-0017 范围（原因与后续安排）”，或恢复为需求并排期；同步修正 `TASK.md:34` 的批准表述。审查者不代为决定。
- **复验标准**：负责人确认记录可查；TASK/SPEC/IMPLEMENTATION 对两项的表述一致；R-007 方可关闭。

### R-009（P3，维持 OPEN）书名仍截断，“为新功能添加测试”仍与仓库不符

- **位置**：`CONTRIBUTING.md:7`、`:38`；`FIXES.md` R-009
- **触发条件**：贡献者阅读贡献指南或点击书单链接。
- **实际结果**：`Insanely Simple: The Success`（URL 未变，但缺失 “The Obsession that Drives Apple's Success”）；`a61cd14` 的 diff 显示改写时仍未恢复完整书名。另 `为新功能添加测试` 与 `docs/development.md:28`“没有单独 Lint、类型检查、业务 `npm test`”不一致（仓库只有 `npm run check`/`test:check` 与 `dev/checks/`）。
- **预期行为**：保留基线完整书名；测试要求写成仓库真实门禁。
- **影响范围**：文档准确性；FIXES 的“已补回完整书名”声明不实，会误导后续复审。
- **证据**：`git show 16de2ec:CONTRIBUTING.md`（完整书名）与 `CONTRIBUTING.md:7`；`git show a61cd14:CONTRIBUTING.md` 同样为截断版；`docs/development.md:28`。
- **最小修复建议**：恢复完整书名；将“为新功能添加测试”改为“新增行为需通过 `npm run check` 与 `npm run test:check`，必要时补充 `dev/checks/` 检查”，或在 `FIXES` 明确暂缓并说明理由。
- **复验标准**：`CONTRIBUTING.md:7` 与基线书名一致；测试表述与 `docs/development.md` 一致；FIXES 证据改为真实 diff。

### R-012（P3，本轮新增）记录候选指针与工作区描述不一致

- **位置**：`FIXES.md:7`；`TASK.md:21-22`；`PROGRESS.md:28-37`；`docs/tasks/INDEX.md:4-5`
- **触发条件**：按任一记录复核候选。
- **实际结果**：复审时 FIXES 候选为 `60e60e0` 而 HEAD 为 `c0756f9`（仅记录变更）；TASK 候选链写到“本文档提交”而未含 `60e60e0`/`c0756f9`；PROGRESS 链止于 `200bea3`；TASK 原称记录文件“工作区未提交”，实际已在 `c9c5004` 提交；INDEX 同时写“当前默认活动任务：无”和“T-0017 为最新活动任务”。本轮复审已同步 FIXES 头与 TASK 的候选/工作区/最新审查指针；PROGRESS 与 INDEX 仍待维护方收尾。
- **预期行为**：记录中的候选、HEAD、工作区状态与 `git status`/`git log` 一致；活动任务表述自洽。
- **影响范围**：复审交接时需额外推断真实代码点；不影响代码正确性。
- **证据**：`git rev-parse HEAD`、`git log --oneline 16de2ec..HEAD`、`git status`；上述记录行。
- **最小修复建议**：PROGRESS 补全提交链；INDEX 去掉“无”与“T-0017 活动”并存的矛盾表述；TASK 候选/工作区列与 FIXES 头已由本复审同步（`c0756f9`，代码 `60e60e0`）。
- **复验标准**：任取一条记录即可唯一定位 `HEAD`/代码提交；`git status` 描述与实际一致。

### R-010（P2，非 T-0017）DEFERRED 仍缺负责人批准

- 证据与复验方法见 REVIEW-001 R-010；本轮确认文件仍未被跟踪、未被 `.gitignore` 覆盖、未被任何记录归属。建议负责人明确“删除 / 加入 `.gitignore` / 纳入其他任务”三者之一并记录；在任何进一步提交前完成。该问题不阻断 T-0017 的代码复审，但阻断“直接提交整个工作区”。

## 4. 验收矩阵（按 SPEC-001 的 AC）

| 编号 | 验收标准 | 结果 | 说明 |
| --- | --- | --- | --- |
| AC-001 | 设备卡片语义色边框 | 代码达成 / 视觉未验证 | `styles-deferred.css:28-38`；hover/drop 特异性仍可覆盖 |
| AC-002 | 雷达核心与卡片移除过渡 | 代码达成 / 视觉未验证 | `styles-main.css:514` 过渡；`styles-deferred.css:21-26` + `ui.js:177-189` 接通移除过渡与兜底 |
| AC-003 | 深色 `--muted`/`--faint` 提高 | 达成 | `styles-main.css:52-53,83-84` |
| AC-004 | 需 `preventDefault()` 的触摸处理器非 passive | 达成 | `ui.js:583/595`；`touchstart` passive 安全 |
| AC-005 | 品牌 SVG preload | 达成 | `index.html:51`；静态门禁计入资源引用 |
| AC-006 | README 双语结构一致、无失效镜像、`readme-locales` 通过 | 达成 | 双语 `## ` 序列一致；`test:check` 通过 |
| AC-007 | CONTRIBUTING 保留原有效指引并含流程 | **部分** | issue 查重/Dependabot/翻译已恢复；书名仍截断（R-009） |
| AC-008 | `npm run check` 与 `test:check` 通过 | 达成 | 两命令 exit 0（见第 1 节） |

## 5. 未验证事项与剩余风险

- **未验证**：浏览器实机视觉（卡片边框、淡出、雷达核心过渡、深色对比度）、触屏长按真机/模拟、Docker 本地构建与运行、跨浏览器矩阵、托管 CI 的实际结果（提交已推送，但本审查未访问 CI）。
- **代码层推断**：R-004 的 `transitionend` 依赖卡片自身 `opacity/transform` 过渡；`prefers-reduced-motion` 下全局 `transition: none !important` 会禁用过渡，250ms 兜底保证最终移除；未发现 `x-peer` 子树中会冒泡触发 `transitionend` 的过渡。若人工目视发现淡出缺失，应优先检查该兜底与 `[status]` 场景。
- **剩余风险**：R-007 的范围授权、R-009/R-012 的记录准确性、R-010 的未跟踪私钥；前两项不影响已通过的代码门禁，但影响验收/收尾的可信度。

## 6. 结论

**有条件通过。**

- 未发现 P0；原 P1（R-001）已由独立复跑确认关闭；R-002/R-003/R-004/R-005/R-006/R-008/R-011 的修复与记录一致，代码层可通过。
- `npm run check`、`npm run test:check` 均通过；`dev/`、依赖、锁文件、Service Worker 无改动，未发现通过削弱测试获得的通过。
- 以下条件不满足前，不给出无条件通过，也不建议进入最终验收：
  1. **R-007**：负责人明确“事件委托 / Service Worker 缓存优化”不在 T-0017 范围（或排入后续任务），并修正 `TASK.md:34` 与 `SPEC-001` 的矛盾表述。
  2. **R-009**：恢复完整书名，并让测试要求在 `CONTRIBUTING` 与仓库实际门禁之间一致；或由负责人明确暂缓并更正 FIXES 的修复声明。
  3. **R-012**：维护方同步 PROGRESS/INDEX（及 TASK/FIXES 已由本复审同步）中的候选指针与活动任务表述。
  4. **R-010**：负责人决定未跟踪私钥/证书的归属，在任何进一步提交前处理。
- 这些条件均不需要新的业务代码轮次；R-001～R-006、R-008、R-011 的修复结论可在本轮结束。审查通过不等于验收、归档、合并或发布授权。

## 7. 记录同步与复审边界

- 本复审已更新：`FIXES.md` 的顶层候选/复审状态、台账状态、R-012 行与文末复审结论；`TASK.md` 的阶段、候选/工作区状态与最新独立审查指针。均为记录改动，未提交。
- 未修改：`REVIEW-001.md`、`IMPLEMENTATION-001.md`、`SPEC-001.md`、`PLAN-001.md`、任何业务源码；未更新共享 `docs/tasks/INDEX.md`（R-012 的 INDEX 项留给维护方统一同步）。
- 复审范围以本报告与 `REVIEW-001.md` 的稳定 ID 为准；同一问题沿用原 ID，新增记录问题使用 `R-012`。

## 8. 下一步建议

请负责人先确认 R-007 的范围与批准表述（在 `TASK.md`/`SPEC-001` 中落盘），并让维护方完成 R-009 的书名修正与 R-012 的记录同步；R-010 由负责人决定归属并在任何进一步提交前处理。以上完成后，再按当前候选（`c0756f9`，代码 `60e60e0`）办理最终验收；在条件满足前不视为验收完成，也不建议合并或发布。

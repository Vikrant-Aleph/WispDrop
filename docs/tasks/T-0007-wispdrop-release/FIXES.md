# 审查问题台账｜T-0007

对应 [REVIEW-001](REVIEW-001.md)（第 1 轮）、[REVIEW-002](REVIEW-002.md)（第 2 轮复审）与 [REVIEW-003](REVIEW-003.md)（第 3 轮归档复审）。原审查报告不改写；本台账记录逐项核实、修复与验证。`VERIFIED` 只转录独立审查者的结论并注明出处；主开发不自标。当前候选见 [TASK.md](TASK.md)、[IMPLEMENTATION-002.md](IMPLEMENTATION-002.md) 与 `candidate-manifest.json`（旧报告引用的 121/123 路径清单与 `7707efcb…`/`5939d3a3…` 只对应当时候选）。

| ID | 原严重度 | 核实结论 | 实际优先级 | 状态 |
| --- | --- | --- | --- | --- |
| R-001 | P2 | 成立：完整运行 6 通过 / 2 失败（L59、L72） | P2 | `VERIFIED`（[REVIEW-002](REVIEW-002.md) 结论） |
| R-002 | P2 | 成立：INDEX 无活动任务、目录缺 PROGRESS，任务无编号 | P2 | `VERIFIED`（[REVIEW-002](REVIEW-002.md) 结论） |
| R-003 | P2 | 成立：旧 `pairdrop.net` 配置被静默使用 | P2 | `VERIFIED`（[REVIEW-002](REVIEW-002.md) 结论；规范旧值范围） |
| R-004 | P3 | 成立：图标规格与缓存清理只靠一次性探针 | P3（已实现持久测试） | `VERIFIED`（[REVIEW-002](REVIEW-002.md) 结论） |
| R-005 | P3 | 成立：四个无引用 SVG symbol 仍随页面分发 | P3 | `VERIFIED`（[REVIEW-002](REVIEW-002.md) 结论） |
| R-006 | P2 | 成立：TASK 复审范围仍写 123；IMPLEMENTATION-001 计数与当前候选不符 | P2 | `VERIFIED`（[REVIEW-003](REVIEW-003.md) 结论） |

## R-001｜T-0006 历史测试在默认中文 README 上失败

- **根因**：双语 README 拆分发生在 T-0006 定稿之后；旧测试仍假设默认 `README.md` 为英文。
- **修改**：[docs/tasks/T-0006-about-links/tests/about-links.test.mjs](../T-0006-about-links/tests/about-links.test.mjs#L50-L80)。规范上游 `<...>` 行改读 `README.en.md`；fork 身份断言分别读两版（中文 `二次开发`、英文 `secondary development fork of`）；`_Send it_` 标题改读英文版。断言内容本身保留，不删除历史证据。
- **验证**：`node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs` → **8/8 通过，退出 0**（修复前 6/8，失败点 L59/L72 已复现记录在 [REVIEW-001](REVIEW-001.md)）。选择性 6 项仍通过。
- **复验方法**：完整运行上述命令应为 8/8；`readme-locales` 2/2 仍通过。

## R-002｜任务索引与有效版本记录缺口

- **核实**：INDEX 仍写“无活动任务”；交接目录只有 TASK、IMPLEMENTATION-001、REVIEW-001 和清单，无 PROGRESS，也无全局编号。审查依据成立。
- **处理**：本工作区的索引维护职责由主开发 Agent 承担，按索引既有规则分配 **T-0007**。用户随后指出还有七个未编号的 `wispdrop-*` 记录目录；按“单一任务 ID、不建并行无编号文档”将它们统一归并到 [T-0007-wispdrop-release](TASK.md)，逐轮笔记移入 [history/](history/README.md)（内容原样，仅文件名改为 ROUND-N），原目录删除；[REVIEW-001](REVIEW-001.md) 原文不改写。新增 [PROGRESS.md](PROGRESS.md)；[INDEX](../INDEX.md) 增加活动任务行并更新编号/更新时间；[TASK.md](TASK.md) 补当前候选、有效报告范围与待复审状态。
- **保留缺口**：本任务没有独立 `SPEC/PLAN`，因为需求直接来自用户逐轮指令与既有 T-0003/T-0006/T-0005 记录，且本轮是交接与局部修复而非新功能；已在 TASK 中说明。若负责人要求标准任务治理，可另立后续编号，不在本轮自行扩权。
- **验证**：从 `docs/tasks/INDEX.md` 一步可到 TASK/REVIEW/FIXES/PROGRESS；索引不再声称“无活动任务”。

## R-003｜旧 CLI 配置静默使用上游

- **核实**：新 CLI 读取现有 `DOMAIN` 后直接 `openPairDrop`；旧版本会自动写入 `DOMAIN=https://pairdrop.net/`，升级后确实会静默打开上游。审查依据成立。
- **修改**：[pairdrop-cli/pairdrop](../../../pairdrop-cli/pairdrop#L67-L101) 新增 `isUpstreamDomain` 与显式标记 `DOMAIN_EXPLICIT=true`；`requireDomain` 在无参、`-t`、文件发送前拦截无显式确认的 `pairdrop.net` 配置并退出 1；`-d` 写入显式标记，对上游地址打印“这是上游服务”的提示，保留有意使用的能力。旧配置不自动迁移、不覆盖。
- **验证**：[cli-instance.test.mjs](../../../dev/checks/cli-instance.test.mjs) 新增用例并更新既有断言，**3/3 通过**：旧上游配置在三种入口均退出 1、不创建 `opened-url`、不改写配置；`-d https://pairdrop.net/` 显式确认后发送恢复，URL 负载正确。`bash -n` 语法通过。
- **复验方法**：`WISPDROP_BASH` 指向 Git Bash 时运行该测试文件；手工用旧配置尝试无参/`-t`/文件，应看到拦截信息且不打开浏览器。

## R-004｜图标规格与缓存清理缺少持久测试

- **核实**：`check-project` 只校验清单 `src` 存在；Worker 单测只断言缓存名与路径，不触发 activate；本轮图标规格与旧缓存清理确实只由一次性探针验证。审查依据成立。
- **修改**：新增 [dev/checks/icon-assets.test.mjs](../../../dev/checks/icon-assets.test.mjs)（纯 Node，无网络、无浏览器）：解码 8 个 PNG 的 IHDR/IDAT（8-bit RGBA、非隔行），校验尺寸、四角 alpha（maskable/Apple 满底，其余透明）、通知提示点颜色与差异；校验清单图标集合与尺寸、`screenshots` 不回流、SVG 无脚本/外链、页面元数据引用存在；用 VM 触发 SW `install`/`activate`，断言预缓存新 SVG 与普通/通知 favicon、不含已移除解码包，activate 只删除 `.12`。加入 `npm run test:check`；[开发说明](../../development.md#环境与命令)同步。
- **验证**：`node --test dev/checks/icon-assets.test.mjs` **4/4 通过**。变异校验（临时修改，已恢复）：把 192 图标的 IHDR 宽度改为 193 → 失败；用普通 favicon 覆盖通知 favicon → 失败；反转 activate 清理条件 → 失败；恢复后 4/4 通过。证明测试能在真实缺陷出现时失败。
- **复验方法**：上述变异任一存在时测试必须非 0；当前候选应 4/4。

## R-005｜四个无引用的社交/捐赠 SVG symbol

- **核实**：`public/index.html` 仍有 `x-twitter`、`donation`、`mastodon`、`bluesky` 定义；全仓无 `<use>` 指向它们，按钮与运行时引用已在 T-0006 删除。审查依据成立。
- **修改**：[public/index.html](../../../public/index.html) 删除四个 symbol 及其内联版权注释。同时把本分支自绘的 7 个 `<symbol>` 由单行展开为多行；用脚本断言展开前后**去除空白后完全一致**（纯格式，无语义变化）。编辑后 `href="#x-twitter"`、`#donation`、`#mastodon`、`#bluesky` 均为 0 处。
- **验证**：`npm run check` 通过（28 JS、56 JSON、170 引用，0 问题）；关于页完整 8/8（其中历史 6 项选择性回归 6/6）；`icon-assets` 4/4；页面其余符号仍被引用并可加载（本机 Chrome 探针已删，改用既有关于页断言与静态引用检查）。未新增外部资源或 CDN。
- **复验方法**：`grep -c 'id="x-twitter"\|href="#x-twitter"' public/index.html` 为 0；打开 `/#about` 与页脚图标正常。

## R-006｜TASK 复审范围与 IMPLEMENTATION 计数和当前候选不一致

- **核实**：成立。修复轮只更新了 FIXES/PROGRESS；`TASK.md` 的“复审范围”仍写归并前的 123 路径，而候选与 TASK 其他位置已是 117；[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 的 24/24、34/34、6/6 是修复前结果，未标注历史边界。对应命令实测：`test:check` 28/28、五专项 35/35、完整 about 8/8，清单 117 路径。
- **根因**：动态结果与特定候选版本的实施记录混用；修复轮没有同步 TASK 的静态范围，也没有为修复后候选生成实施记录。
- **修改**：
  - [TASK](TASK.md)：复审范围改为当前 117 路径；状态与有效记录指针更新为 REVIEW-002 结论 + [IMPLEMENTATION-002](IMPLEMENTATION-002.md)。
  - [IMPLEMENTATION-001](IMPLEMENTATION-001.md)：仅在开头加“历史快照”适用边界与指向 002/FIXES/PROGRESS 的说明，正文与当轮数字不改；保留历史。
  - 新增 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)：绑定修复后 117 路径候选，记录修复轮改动、当前 28/35/8/10 与变异证据、与 001 的关系和剩余风险。
- **验证**：候选路径、`test:check`、五专项、about 的当前值在 TASK、FIXES、PROGRESS、002 中一致；001 保留旧值并明确非当前。清单复核命令输出 `117 candidate paths matched`（重算后哈希见 TASK）。复核方式：`git grep -n '123 路径\|24/24\|34/34\|6/6'` 只应出现在历史快照或历史记录中。
- **状态**：`VERIFIED（REVIEW-003）`（记录一致性修改已由独立复审确认；TASK 117、001 历史边界、002 当前候选、清单 `a636…`/117 一致）。

## U-008｜AGENTS.md 是否随候选提交（负责人确认）

- **来源**：[REVIEW-002](REVIEW-002.md) 未决项 U-008。候选含 `AGENTS.md` +62 行（全文 83 行，HEAD 21 行，属本项目文件），是环境/负责人追加的长期工程规则，不是产品改动。
- **确认**：负责人 2026-12-07（Asia/Shanghai）明确“AGENTS.md 要随候选提交”。据此，提交范围包含该文件，与 117 路径候选一并提交；`candidate-manifest.json` 已按现状记录其状态与 SHA-256，无需移出候选或重算路径。
- **边界**：该确认只解决提交范围，不构成推送、打标签、发布或部署授权；也未要求改动 `AGENTS.md` 内容。记录位置：[TASK](TASK.md)、[PROGRESS](PROGRESS.md)、[IMPLEMENTATION-002](IMPLEMENTATION-002.md)。
- **REVIEW-003**：第三轮复审按记录接受该确认，未读取会话原文；不影响产品代码结论。

## R-003 剩余边界（REVIEW-002 已列，维持）

- 当前 `isUpstreamDomain` 只匹配 `http(s)://pairdrop.net/*` 的规范值；大小写、无尾斜杠、带端口等手改变体不拦截。旧 CLI 自动生成的是规范尾斜杠值，原始场景已覆盖。扩展归一化会改动已被独立复审的行为，属 P3 可选加固，需负责人另行要求，不在本轮扩权。

## 共用验证与影响

- 修复触碰 `public/index.html`、`pairdrop-cli/pairdrop`、`package.json`、两份测试与文档；未改传输、信令、存储、许可或发布配置。
- 全量：`npm run check` 0 问题；`npm run test:check` 实测 28/28（新增图标 4 项）；五文件专项 35/35、安全集成 10/10（见 [PROGRESS](PROGRESS.md)）。
- 本轮未处理：真实 PWA/桌面图标、远程仓库、Docker/CI、完整首发 7 提交（REVIEW-001 U-001/U-002/U-004/U-005 维持）。R-004 新增测试只覆盖静态与本机 Worker 逻辑，不代替真机验证。
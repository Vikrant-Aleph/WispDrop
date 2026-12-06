# T-0007 / REVIEW-002：第 1 轮审查修复复审（第 2 轮）

- 任务：`T-0007-wispdrop-release`｜审查轮次：第 2 轮｜日期：2026-12-07（Asia/Shanghai）｜审查者：独立审查 Agent。只读审查，不接手实施。
- 审查对象：[TASK.md](TASK.md)、[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)、[REVIEW-001.md](REVIEW-001.md)、[FIXES.md](FIXES.md)、[PROGRESS.md](PROGRESS.md)、[candidate-manifest.json](candidate-manifest.json) 与 [history/](history/README.md)。
- 有效 `SPEC` / `PLAN`：本任务没有独立版本；[TASK.md](TASK.md#L10) 明确记录“交接与局部修复，需求来自 T-0003/T-0005/T-0006 及用户逐轮指令”，本轮按该记录和当前候选审查；若负责人要求标准任务治理，可另立后续编号，不把缺失当作本轮产品缺陷。
- 基准 / 候选：`D:\project\WispDrop` / `master` / HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`；相对本地分叉基线 `372814c` 领先 7 个已提交差异，未推送；候选 **117 个未提交路径**（17 删除、86 修改、14 未跟踪；当前 `git status` 共 132 条，含 T-0007 记录目录 15 个文件；排除整个记录目录后为 117）；无暂存、单一 worktree。清单原始字节 SHA-256 `2c1a84057711e09ad7d5301bed705eeb322f6a8efac80d1617c9c643034d856b`，`base`/`branch` 与现场一致；TASK 的清单复核命令实际通过，逐路径状态和 SHA-256 全匹配。

## 1. 证据与记录核对

| 项目 | 实测 |
| --- | --- |
| 任务状态 | INDEX 当前活动任务为 T-0007（`IN_REVIEW`）；TASK、PROGRESS、FIXES 均处于待复审状态；INDEX 可一步到达任务入口。 |
| 候选范围 | 当前 `git status` 共 17 D + 86 M + 29 `??` = 132 条；T-0007 目录内 15 个记录文件（含本报告）被清单排除，剩余 117 条与清单完全一致，无额外/缺失路径。 |
| 清单校验 | 清单 SHA-256 与 TASK 声明一致；117 个路径状态、SHA-256、删除存在性全部通过。 |
| 历史归并 | 七个 `wispdrop-*`/根级轮次记录已入 [history/](history/README.md)（ROUND-1～7）；旧目录与 `TASK-wispdrop-icon-readme.md` 均不存在；当前非历史文档无旧目录活跃引用；[REVIEW-001.md](REVIEW-001.md) 原文保留。归并属记录整理。 |
| `AGENTS.md` | 候选包含 `AGENTS.md` +62 行长期工程规则（[TASK.md](TASK.md#L7)、[PROGRESS.md](PROGRESS.md#L6) 记录为环境/负责人追加，不是产品改动）。提交范围仍待负责人确认，见 U-008。 |
| 实现报告 | [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md) 是原始实施记录；其当前报告中的测试计数与路径数已不匹配本轮候选，见 R-006。未替实施者改写该报告。 |

## 2. 实际验证记录

环境：Windows；Node `24.18.0`；npm `11.16.0`；Chrome `158.0.8127.108`；本机 Express/WS/Chrome 仅回环，未访问外部服务或生产数据。本次命令均在验证权限内执行。

| 命令 / 入口 | 实际结果 |
| --- | --- |
| TASK 清单复核命令（Node 内联，从仓库根） | **通过**：`117 candidate paths matched`；HEAD、分支、清单 SHA-256、逐文件哈希与删除项均匹配。 |
| `npm run check` | **退出 0**：28 JS、56 JSON、170 资源引用，0 问题。 |
| `npm run test:check` | **退出 0，28/28**：检查器 14 项、安全单测 10 项、新增图标资产测试 4 项。 |
| `node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs` | **退出 0，8/8**（修复前 6/8）；R-001 的两个英文 README 断言已修正，且仍分别覆盖中英文 fork 身份。 |
| `node --test dev/checks/cli-instance.test.mjs`（`WISPDROP_BASH` 指向 Git Bash） | **退出 0，3/3**；旧 `pairdrop.net` 配置的三种入口均被拦截；显式 `-d https://pairdrop.net/` 后恢复发送。 |
| `node --test dev/checks/icon-assets.test.mjs` | **退出 0，4/4**；覆盖 8 个 PNG 的 IHDR/IDAT 尺寸与四角 alpha、manifest 图标集合与 `screenshots` 缺失、通知提示点、页面元数据、SW install/activate。 |
| 五个专项（readme-locales、transfer-flow、opfs-download-worker、loopback-start、cli-instance，Git Bash） | **退出 0，35/35**（修复前 34/34）。 |
| `npm run test:security` | **退出 0，10/10**（本机回环 HTTP/WS）。 |
| 本机 `node server/index.js --localhost-only`（隔离端口 32126） | `/`、`/config`、`/manifest.json`、`/images/wispdrop.svg`、普通/通知 favicon、Apple touch、MS tile 均 **200**，Content-Type 符合预期；停止后无监听。 |
| Chrome 158 无头加载 `http://127.0.0.1:32126/#about` | DOM 有 2 个 `img.icon.logo`，无 `x-twitter`/`donation`/`mastodon`/`bluesky` 残留；关于页仍为新 GitHub/FAQ。 |
| SW 预缓存路径 | 从 `public/service-worker.js` 读取 86 个路径，经本机服务逐个请求：**86/86 2xx，无重定向**；含新 SVG、普通/通知 favicon，不含 `heic2any`。 |
| `git diff --check` | **退出 0**（仅既存 LF/CRLF 提示，无空白错误）。 |
| `git diff --exit-code 372814c -- LICENSE` | **退出 0**；根许可证与分叉基线逐字节一致。 |
| `node --test docs/tasks/T-0003-wispdrop-brand/tests/brand-review.test.mjs`（历史观察，非本轮门禁） | 1 通过 / 4 失败 / 1 跳过；其断言依赖旧上游链接和旧分享行为。T-0006 TASK 已把它标为历史证据；本轮未改，不能据此判本轮新增失败。 |

说明：R-004 的三处“故意改错均被捕获”的变异实验在原始报告中记录；本轮**没有为复验去修改业务文件**，而是独立运行新增测试并检查其断言路径。测试在错误尺寸/错误提示点/错误 activate 条件下确实有失败断言；变异实验的逐次执行仍属待复核证据（不影响 4/4 当前通过）。

## 3. 逐项复验

### R-001（P2）T-0006 历史测试在中文 README 上失败

- [about-links.test.mjs](../../../docs/tasks/T-0006-about-links/tests/about-links.test.mjs#L50-L81) 现在从 `README.en.md` 读取英文上游 `Upstream:` 行，并分别断言中文 `二次开发` 与英文 `secondary development fork of`；未删除原断言主题。
- 独立运行完整 **8/8**；选择性 6 项和 `readme-locales` 仍通过。
- **结论：`VERIFIED`。** 没有用删除/削弱旧断言换通过。

### R-002（P2）任务索引与记录缺口

- [INDEX.md](../INDEX.md#L4-L12) 已把 T-0007 列为当前活动任务，下一编号 T-0008；[TASK.md](TASK.md#L3-L10) 有状态、候选、有效记录和任务规模说明；[PROGRESS.md](PROGRESS.md#L1-L9) 存在并维护修复后状态。
- 没有独立 `SPEC/PLAN`；TASK L10 已明确这是交接与局部修复、需求来自既有记录；这消除了“无编号并行任务”的歧义，但若负责人按标准任务治理，仍可另立后续编号，而不是由本轮自行扩权。
- **结论：`VERIFIED`**（记录可恢复性达标；`SPEC/PLAN` 的治理选择保留给负责人）。

### R-003（P2）旧 CLI 配置静默使用上游

- [pairdrop-cli/pairdrop](../../../pairdrop-cli/pairdrop#L67-L115) 新增 `isUpstreamDomain`、`DOMAIN_EXPLICIT` 标记；[L364-L411](../../../pairdrop-cli/pairdrop#L364-L411) 在读取配置后、打开/准备载荷前拦截未显式确认的 `http(s)://pairdrop.net/*`，`-d` 写入显式标记并对上游服务给出提示。
- 独立运行 CLI **3/3**：旧配置的无参、`-t`、文件发送均退出 1、不创建 `opened-url`、不改写配置；显式 `-d https://pairdrop.net/` 后发送恢复，URL 正确。
- **剩余边界**：只识别带 `http(s)://pairdrop.net/` 的规范旧值；无尾斜杠、带端口或大小写变体不在此规则内。旧 CLI 自动生成的是规范尾斜杠值，因此不阻断本次修复的原始场景；若负责人要求覆盖手动改写变体，可另列 P3 归一化项。
- **结论：`VERIFIED`。**

### R-004（P3）图标规格与旧缓存升级缺持久测试

- 新增 [icon-assets.test.mjs](../../../dev/checks/icon-assets.test.mjs#L85-L199)，纯 Node 读取 PNG IHDR/IDAT 并展开滤镜，校验 8 个 PNG 尺寸、四角 alpha、通知点、manifest 图标集合/`screenshots`、页面引用，并用 VM 触发 SW install/activate。
- [package.json](../../../package.json#L11) 已把该测试加入 `test:check`；独立运行 **4/4**。
- 变异实验本轮未重做（避免修改业务文件），但测试断言确实覆盖“错误宽度、错误提示点、错误 activate 清理”三类条件，可由后续复审在隔离副本中复现。
- **结论：`VERIFIED`（当前测试通过；变异实验的独立重放列入剩余验证）。**

### R-005（P3）四个无引用 SVG symbol

- [public/index.html](../../../public/index.html#L764-L866) 已删除 `x-twitter`、`donation`、`mastodon`、`bluesky` 定义；全仓无这些 ID 的使用引用；本分支自绘的 7 个 symbol 仍被页面引用。`npm run check` 0 问题，完整 about 8/8（第 1 轮 6 项历史回归仍包含在内），页面 Chrome DOM 无残留。
- **结论：`VERIFIED`。**

## 4. 新发现

### R-006｜TASK 复审范围与 IMPLEMENTATION 计数仍对不上当前 117 路径候选

- **严重级别：P2（记录完整性）。**
- **文件/位置**：[TASK.md](TASK.md#L24) 写“候选全部 123 路径”；同一文件 [L6](TASK.md#L6) 与 [PROGRESS.md](PROGRESS.md#L5-L6) 写当前 **117** 路径；[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md#L17-L19) 仍写 `test:check` 24/24、五个专项 34/34、关于页 6/6，而 [PROGRESS.md](PROGRESS.md#L25-L30) 和本轮实测为 28/28、35/35、8/8。
- **触发条件**：审查者或后续 Agent 按 TASK/IMPLEMENTATION 复算范围或引用验证证据；会把 123 路径、24/34/6 项当成本轮候选结果。
- **实际/推导结果**：当前清单与 TASK L6 均为 117；实测 `test:check` 28/28、五个专项 35/35、完整 about 8/8。IMPLEMENTATION-001 是修复前原始实施记录，TASK L9 只说明其“121 路径候选与临时探针”被取代，未说明测试计数已过时；TASK L24 的 123 是归并前中间数。
- **预期行为**：当前候选记录只出现 117；IMPLEMENTATION-001 应明确标为历史快照或补充当前计数/新增 `IMPLEMENTATION-002.md`，保留旧数字作为当轮事实，不把旧结果写成当前结果。
- **影响范围**：审查/验收可追溯性与证据可信度，不影响产品功能；属于“实施报告明显过时”的记录缺口，而不是新的运行时缺陷。
- **证据**：manifest 117；TASK L6/L24；PROGRESS L25-L30；IMPLEMENTATION L17-L19；本轮命令结果。
- **根因线索**：修复轮只更新 FIXES/PROGRESS，TASK L24 未从归并前 123 同步；IMPLEMENTATION-001 保留原始计数，未加“历史/当前”边界。
- **最小修复建议**：把 TASK L24 改为 117；在 IMPLEMENTATION-001 开头加“历史实施快照，当前结果见 FIXES/PROGRESS”，或新增 `IMPLEMENTATION-002.md` 记录修复后候选与 28/35/8/8 证据（不改写旧内容）。
- **复验方法**：TASK L24 与清单 117 一致；从 IMPLEMENTATION 能明确区分历史与当前；复算清单和事务计数不再出现 123/24/34/6 作为当前值。

## 5. 验收矩阵

| 审查项 | 结论 | 依据 |
| --- | --- | --- |
| R-001 历史测试修复 | **通过** | 完整 8/8；双语身份断言保留 |
| R-002 索引与记录 | **通过（有治理选择）** | INDEX/TASK/PROGRESS 可一步恢复；无 SPEC/PLAN 已在 TASK L10 说明 |
| R-003 CLI 上游拦截 | **通过** | 3/3；旧配置拦截、显式确认可恢复；规范旧值覆盖 |
| R-004 持久图标门禁 | **通过** | 4/4、纳入 `test:check`；变异实验待隔离复现 |
| R-005 死符号清理 | **通过** | 4 个 symbol 删除；无引用；check/关于页通过 |
| 当前候选身份 | **通过** | 117 路径、清单 2c1a…、HEAD/分支/无暂存/单一 worktree 一致 |
| 产品核心行为回归 | **通过（本机范围）** | check、test:check、五个专项、安全集成、服务与页面回环均通过；图标与 SW 预缓存 86/86 |
| 当前记录一致性 | **未通过** | R-006：TASK 123 与 IMPLEMENTATION 旧计数 |
| AGENTS.md 提交范围 | **待确认** | TASK L7/PROGRESS L6；U-008 |
| 真实环境（PWA/远程/Docker/CI） | **未验证** | U-001/U-002/U-004/U-005 |

## 6. 未验证与剩余风险

- **U-001 真实已安装 PWA 升级**：本机 SW 逻辑、预缓存和 icon-assets 的 install/activate 模拟通过；真实系统 profile 的 `.12/.7 → .13` 图标刷新与离线仍显示未重放。
- **U-002 远程仓库 / FAQ / issue**：README 与文档指向 `https://github.com/Vikrant-Aleph/WispDrop`，本机 `origin` 仍为 `https://github.com/Vikrant-Aleph/PairDrop.git`；未联网核实重定向、默认分支和 FAQ blob。
- **U-003 用户入口视觉确认**：TASK 记录用户已确认微提亮图标；本审查未读取会话原文，不能替代最终用户验收。
- **U-004 Docker / CLI 归档 / 托管 CI / 跨平台**：本机无 Docker CLI；未运行构建、Compose、GitHub Actions、Android/iOS/Safari/Firefox、社交抓取或生产 HTTPS/TURN。
- **U-005 完整首发范围**：`372814c..HEAD` 的 7 个已提交差异未逐行重审；结论只覆盖当前未提交候选。
- **U-006 已删除预览与原始指纹**：原 6 组未跟踪预览不在 Git；`26b2d6e…` 等指纹不能重新计算，“只改标题”只能按记录与当前构图核对。
- **U-007 许可/发布解释**：`GPL-3.0-only` 标读、商标检索、产物对应源码入口未在本轮重新裁定。
- **U-008 AGENTS.md 提交决定**：+62 行长期规则属非产品改动；必须由负责人明确是否与 117 路径一起提交，或单独治理提交，不能由审查者默认授权。
- **U-009 历史测试债**：T-0003 品牌测试仍 1 通过 / 4 失败 / 1 跳过，依赖旧上游链接；T-0006 TASK 已标为历史证据，不是本轮门禁；若后续要求全量测试绿，应另列历史测试清理。
- **U-010 R-004 变异实验**：报告称三处变异被捕获；本轮为只读审查未修改业务文件，只独立运行 4/4 并检查断言，未逐次重放变异。

## 7. 结论与复审范围

**结论：有条件通过（复审层面，限当前未提交候选与本机静态/回环验证）。** R-001～R-005 均经独立复验，无 P0/P1 实际缺陷；`npm run check`、`test:check` 28/28、五个专项 35/35、完整 about 8/8、安全 10/10、服务/页面/预缓存均通过。当前候选的产品核心与第 1 轮问题修复一致。

尚未满足/需处理的条件：

1. **R-006（P2）**：修正 TASK L24 的 123 为 117，并在 IMPLEMENTATION-001 标出历史/当前边界或新增 `IMPLEMENTATION-002.md`，使当前 28/28、35/35、8/8 与旧 24/24、34/34、6/6 不被混读。
2. **U-008**：负责人明确 `AGENTS.md` +62 行是否纳入本次提交；若纳入，应有独立授权与提交边界；若不纳入，应移出候选并重算清单。
3. **U-001/U-002/U-004**：真实 PWA、远程仓库与 Docker/CI 仍在正式验收/发布前补验。

**复审范围（若后续改动）：**

- 仅修正 TASK/IMPLEMENTATION 记录：核对 TASK L24=117、IMPLEMENTATION 历史/当前边界、清单 2c1a… 与 117 路径即可；无需重跑产品门禁。
- 改 `AGENTS.md` 或提交范围：重新确认候选路径与清单哈希；不要用旧的 117/123 数字。
- 改图标/SW/README/CLI/package：重跑 `npm run check`、`npm run test:check`、五个专项、完整 about、CLI、安全与 86 路径预缓存，并独立复验 R-004 变异。
- 任何业务源码或记录改动：重新生成 `candidate-manifest.json` 并核对 SHA-256、HEAD、分支、未暂存状态；本轮报告不纳入候选。

**下一步：** 请负责人将当前候选、本 `REVIEW-002` 与 R-006 交主开发 Agent，先核实并修正记录边界；同时由负责人确认 U-008 的 `AGENTS.md` 提交策略。完成后再由独立审查复验（沿用 R-006），并在正式验收前补 U-001/U-002/U-004 的真实环境验证。审查者不代为修复、不合并、不推送、不发布。
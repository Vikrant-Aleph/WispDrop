# T-0008｜进度

2026-12-07（Asia/Shanghai），`D:\project\WispDrop` / `master`，HEAD `9540077ad15db0ec79df5ba733545ca68f78edf1`，开始时无未提交差异。Node 24.18.0 / npm 11.16.0，现有 Express/ws 依赖及本机 Chrome 可用。无外部访问、安装、提交或发布。

- W-001 `DONE`（本地基线）：`npm run check`（28 JS / 56 JSON / 170 资源，0 问题）与 `npm run test:check`（28/28）退出 0。专项在原业务代码上 1/7，退出 1：误报离线导致首次拨号数为 0、掉线重试数不足；配置前事件触发 TypeError；临时 HTML 响应触发 SyntaxError；前台恢复不拨号；关于页未接入翻译。4008 提示回归基线通过。
- W-002 `DONE`：修复信令恢复、配置启动和关于页三处文案的加载路径；未修改服务端信令或默认 STUN；缓存世代 `.13` → `.14`。首轮专项 7/7；首轮 Chrome 回环通过。新增断线/恢复通知竞态以及重新加入 IP 房的断言后，转综合自检。
- W-003 `DONE`（本地自检）：锁定 19 路径的候选，[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 保存基准失败、修复证据、CLI 环境差异及浏览器复验。未切换分支或工作区，未安装依赖或验证生产。
- W-004 `DONE`（第 1 轮审查后的局部返修、自检）：原候选 `e772…67d8` 经复算与 [REVIEW-001](REVIEW-001.md) 一致。R-001 在定向与 Chrome 回环均先失败、后通过；修复后的 19 路径候选 `fe90…7761`、命令退出状态及既有 CLI 环境差异详见 [FIXES](FIXES.md)，其中 R-001 为 `FIXED_PENDING_REVIEW`。用户授权限现有局部范围；规格、计划及历史报告未改，无外部访问、安装或集成发布操作。
- W-005 `IN_PROGRESS`（beta 测试分发）：`v1.11.5-beta.1` 由独立 beta 分支承载，用于实网复验；GHCR 镜像/Release 由既有标签工作流构建，结果以仓库运行记录为准；`master` 未移动。
- 复审交接：[REVIEW-002](REVIEW-002.md) 已完成独立复审，R-001 为 `VERIFIED`；负责人可据此与 beta 标签做实网测试并决定最终验收。
- 实网待确认：由有权限的实例维护者在实际大陆网络采集一次脱敏的 `/config`、WebSocket 握手/关闭、是否收到 `peers` 及 ICE/数据通道状态；没有这组信息不判定 STUN 为根因。
- W-006～W-008 `DONE`（beta.2 本地实施/自检）：用户批准四个 STUN；隔离工作区 `D:\project\WispDrop-beta.2` / `beta/v1.11.5-beta.2` 基于 `fc372f3`，原 `master` `9540077` 及其代码候选未变。锁定 23 路径的候选 `111857…64eb`，四地址配置、探针、日志脱敏、缓存、实跑结果见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)。用现有已装依赖的本地副本，未访问 registry 或公网 STUN。
- W-009 `IN_PROGRESS`：已完成本地工作流变更与差异核对；未提交或推送。独立审查先核当前候选，标签、托管 CI、镜像/Release 与用户跨网实测为之后的授权和验收门禁。
- beta.2 文档补充：按用户要求在[中文 README](../../../README.md#相比-pairdrop-有哪些改进)及[英文 README](../../../README.en.md#what-changed-from-pairdrop)说明四个 STUN 减少地区/网络不可达时对单一端点的依赖，只适用 beta.2 镜像，不保证跨网直连。按 [实施报告的算法](IMPLEMENTATION-002.md#候选与授权)复算，25 路径 SHA-256 `bcf856d4b57af30772f9100dd1d102057bb891854bfcfa49e0915e12cbd96bfc`；排除这两份 README 后吻合原实施候选 `111857…64eb`，代码及其验证边界不变。`node --test dev/checks/readme-locales.test.mjs` 2/2，`git diff --check` 退出 0。
- W-010 `DONE`（第 3 轮审查返修、本地自检）：核实 [REVIEW-003](REVIEW-003.md) 未通过及旧 25 路径指纹，在 `fc372f3` 上修复 AC-008 请求日志、收敛同类日志并递增缓存世代。当前 `D:\project\WispDrop-beta.2` 的 28 路径候选 `5b3912…801e`、修复前后检查和待确认范围见 [IMPLEMENTATION-003](IMPLEMENTATION-003.md) 与 [FIXES](FIXES.md)。R-002、R-003、R-005 `FIXED_PENDING_REVIEW`；R-004 留待未来 beta。未重新提交或发布，跨网实测当时仍待完成。
- W-012 `DONE`（REVIEW-005 复核与 R-006 修复）：复算报告候选 `7b7ad1…89fd`（33 路径）一致，门禁数字与报告相符；R-006 经隔离复现成立（旧源码上隐私套件 2 通过/27 失败，含子用例），已改为日志只记键名与占位符名并递增缓存 `.19`。当前 34 路径候选 `e231ed…a55b`；静态 68/68、信令 10/10、隐私 17/17、浏览器 90.8 s 通过，完整套件仍余未改动 CLI 三项（隔离 3/3）。R-006 `FIXED_PENDING_REVIEW`；详见 [IMPLEMENTATION-005](IMPLEMENTATION-005.md)。未提交、未发布、未运行托管 CI。
- W-013 `IN_PROGRESS`（beta.2 发布）：34 路径候选已提交为 `6ff10bb` 并打 `v1.11.5-beta.2`，按用户 2026-12-08 指令推送 `beta/v1.11.5-beta.2`；本次会话未联网复核远端 CI/GHCR/Release 与两张实际 Wi-Fi 结果。`master` 未移动，beta.2 标签不移动。
- W-014 `DONE`（SPEC-003 影响分析，未实施）：核对生效指针、`6ff10bb` 候选与现有代码；实测 Chromium 158 的 `srflx` 统计字段（见 [evidence/nat-stats-001](evidence/nat-stats-001/README.md)），确认 SPEC-003 依赖的本地基在默认浏览器中不可用、相同映射被去重导致 `cone-like` 不可观测；核实 `_disconnect()` 不删 `sessionStorage` peer_id、同 peerId 重连仍会有服务端 `peer-left/joined` 闪动。产出 [PLAN-003](PLAN-003.md)（DRAFT）与七项待确认决策；未改产品代码、未提交。
- W-015 `DONE`（SPEC-004/PLAN-004，本地 beta.3，自检完成）：负责人批准 D-001～D-007；已实现 REQ-301 活性门控、REQ-302 NAT 启发式与失败提示、REQ-303 探针 NAT 区、REQ-305 页脚徽标、REQ-304/306 回归/缓存/文档。29 路径候选 `3d8fa16…29fe`，静态 82/82、信令 10/10、浏览器 75.3 s、完整套件 170/173（仅未改动 CLI 三项，隔离 3/3）。详见 [IMPLEMENTATION-006](IMPLEMENTATION-006.md)；未提交、未推送、无 beta.3 标签，待独立复审。
- W-016 `DONE`（REVIEW-007 四项 P3 修复、本地自检）：R-007 记录精度、R-008 徽标接线回归（变异实验有效）、R-009 浏览器连接变化阶段（旧逻辑红灯已验证）、R-010 README 标签。当前 29 路径候选 `b37fb9…2a9c`；静态 83/83、信令 10/10、浏览器 86.7 s、完整套件 172/175（仅 CLI 三项，隔离 3/3）。详见 [IMPLEMENTATION-007](IMPLEMENTATION-007.md)；四项 `FIXED_PENDING_REVIEW`，未推送、未打标签、未发镜像。

## beta.3 发布（2026-12-08）

- 按用户「改好就发 beta-3」指示，在修正 REVIEW-008 R-011 记录后提交 `fe537b151bfe8d4b877f39c9f952a4844fd0c4a5`（47 路径，含记录），推送 `origin/beta/v1.11.5-beta.3` 并推送注释标签 `v1.11.5-beta.3`。
- 远端核对：`git ls-remote` 显示分支与标签均解析到 `fe537b1`；`refs/heads/master` 仍为 `9540077`，beta.1/beta.2 标签未移动。发布前门禁：`check` 0 问题、`test:check` 83/83、`test:security` 10/10、完整浏览器回环通过。
- 标签推送会触发仓库既有的 GHCR 镜像与 Zip Release 工作流，并因 beta 标签分类器标为预发布；实际运行结果以 GitHub Actions 记录为准，本轮未联网核对构建结果，也不代为声称镜像已可拉取。

## 正式版 1.11.5（2026-12-08）

用户指示：把当前 beta 转为正式版 1.11.5、删除项目内一切 beta 描述、用新稿替换双语 README（「相比 PairDrop」章节与旧 README 合并）、把中英混杂的 FAQ 统一并酌情补充问题。

- 版本与默认配置：`package.json`/`package-lock.json` 为 `1.11.5`；`rtc_config.beta.json` 更名为 `rtc_config.default.json`，Dockerfile 改为默认指向它并去掉「test image only」注释，运维仍可用 `RTC_CONFIG` 覆盖或设 `false` 回到上游单 STUN 默认。
- 发布工具：`dev/ci/classify-beta-tag.mjs`→`classify-release-tag.mjs`，输出 `is_prerelease`；两个发布工作流同步；测试 `beta-workflows`→`release-tags`。预发布命名规则本身保留，仅去掉 beta 专用的措辞。
- 缓存：`.20`→`v1.11.5-wispdrop.21`，旧世代清除列表含 `.13`～`.20`；图标/OPFS/浏览器断言同步。
- 语言包：四条失败提示中的「本 beta」改为「本次构建」，不再出现 beta 字样。
- 文档：双语 README 按用户新稿重写，「相比 PairDrop」合并旧 README 的多 STUN、网络变化重连、NAT 启发式、隐私与缓存条目；移除失效锚点 `turn-server-for-internet-transfer`，改用 `#specify-stunturn-servers`；`host-your-own` 的 beta 小节改为通用的内置 STUN/诊断/NAT 说明；`development` 去除 beta.3 措辞并更新脚本名。
- FAQ：`docs/faq.md` 统一为中文，按「传输文件 / 找不到设备或连不上 / 安装与浏览器 / 使用技巧 / 隐私与安全 / 项目与贡献」分组，保留原全部问答并新增「支持哪些浏览器」「内置浏览器为何只显示提示」「局域网看不到对方」「跨网配对成功但无卡片」「NAT 徽标含义」「配对/房间链接是否会被记录」。

验证：`npm run check` 0 问题（30 JS / 56 JSON / 172 资源引用）；`npm run test:check` 83/83；`npm run test:security` 10/10；完整浏览器回环 `--network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` 退出 0（85.5 s）；完整套件 172/175，仅未改动 CLI 三项（Windows 检出 CRLF），隔离 LF 原件 + Git Bash 复跑 3/3；README/FAQ 本地链接与跨文档锚点全部可解析。

## NAT 徽标位置调整（2026-12-08）

用户先要求把 NAT 徽标移出「您可以被发现」方框，随后明确为**方框左边**。实现为同级 `discovery-row`：徽标在前、方框在后，仍居中；缓存 `.22`；新增结构回归与真实 Chromium 几何断言（在左、同一行、未被包含），并用变异实验确认回归有效。验证：`check` 0 问题、`test:check` 84/84、`test:security` 10/10、完整浏览器回环 87.7 s、完整套件 173/176（仅 CLI 三项）。见 [IMPLEMENTATION-009](IMPLEMENTATION-009.md)；未推送、未打标签。

## 分支合并（2026-12-08）

用户指示把 beta 分支合并到主分支并删除 beta 分支。按用户对两项阻碍的选择执行：先提交 beta 工作区的 NAT 徽标左移改动（`2189860`），再提交 master 工作区遗留的 T-0008 早期未提交候选（`631b0b6`），随后 `merge --no-ff beta/v1.11.5-beta.3` 得 `d998262`。

- 冲突处理：16 个冲突文件。旧快照没有 beta 缺失的任何文件（`git diff --name-status 631b0b6 2189860` 无删除项），故统一采用 beta 树解决；合并后 `git diff 2189860 HEAD` 为空，即 master 树与 beta 最新提交逐字节一致。
- 删除：本地分支 `beta/v1.11.5-beta.1/2/3` 已删除；worktree `D:\project\WispDrop-beta.2` 已注销并删除目录；现仅剩 `D:\project\WispDrop` / `master`。标签 `v1.11.5-beta.1/2/3` 保留。
- 合并后验证（在 master 上）：`npm run check` 0 问题；`npm run test:check` 84/84；`npm run test:security` 10/10；工作区干净。
- 状态：`master` 领先 `origin/master` 8 个提交，**未推送**；无 `v1.11.5` 正式标签；远端 `origin/beta/v1.11.5-beta.1/2/3` 分支仍存在。

## REVIEW-009 三项 P3 处理（2026-12-08）

REVIEW-009 作有条件通过（R-007～R-011 全部 `VERIFIED`），提出 3 项 P3。逐项复核均属实并已修复，详见 [FIXES](FIXES.md#review-009-处理2026-12-08)：

- R-012：`IMPLEMENTATION-009` 的指纹 `e65be5f…` 无法复现（提交前工作区口径未记录）；已作废，改为以 `git diff 2265d85 2189860` 的 7 个产品路径为权威范围。
- R-013：`.nat-type-row` 无消费者，删除 3 行死 CSS；渲染不变，缓存世代维持 `.22`。
- R-014：[IMPLEMENTATION-008](IMPLEMENTATION-008.md) 与 TASK 的「已发布」措辞与实测矛盾；改为「正式版元数据已就绪、尚未发布」，并注明发布需另行授权。

验证：`check` 0 问题、`test:check` 84/84、`test:security` 10/10、完整浏览器回环 64.2 s、`git diff --check` 干净。三项状态 `FIXED_PENDING_REVIEW`，需独立复审。未推送、未打 `v1.11.5` 标签。

**待负责人决定**：REVIEW-009 R-014 指出的发布意图——是否打 `v1.11.5` 标签、推送 `master` 并让托管 CI 构建镜像与 Release。这属于新的授权节点，本轮未执行。

## 发布门槛（2026-12-08）

用户指示「等审查通过了再发布」，已记为 [D-008](DECISIONS.md#重评条件)：只有独立审查对当前 `master` 候选给出通过结论后，才执行打 `v1.11.5` 标签、推送 `master`、触发镜像与 Release。

当前状态：`master` = `715a821`（含 R-012～R-014 修复），领先 `origin/master` 10 个提交；工作区干净；无 `v1.11.5` 标签。R-012～R-014 为 `FIXED_PENDING_REVIEW`，等待复审。复审通过前不做任何发布动作。

## 第 10 轮复审与发布（2026-12-08）

[REVIEW-010](REVIEW-010.md) 对 `master`（`d8e1275`，含 D-008 门禁与 R-012～R-014 修复）作**通过**并结束审查循环：R-007～R-014 全部 `VERIFIED`；产品侧自 `3db6dca` 起只有 `styles-main.css` 删除 4 行无消费者规则，无回归。复跑 `check` 0 问题、`test:check` 84/84、`test:security` 10/10、完整套件 173/176（3 项为既有 CLI CRLF，隔离 LF + Git Bash 3/3）、浏览器回环 67.1 s、`git diff --check` 干净。

[D-008](DECISIONS.md#重评条件) 的发布前置条件（独立审查通过）已满足。用户随后明确授权发布 `v1.11.5`；据此执行：提交记录同步 → 打 `v1.11.5` 标签 → 推送 `master` 与标签 → 由既有标签工作流构建 GHCR 镜像与 Release，并核对 CI/镜像/Release 结果。`master` 原为 `9540077`，beta.1/2/3 标签不移动，不合并上游。

**发布结果（2026-12-08，已联网核对）**：

- 记录提交 `d9cc33b`，annotated 标签 `v1.11.5`（标签对象 `f98317d`）指向它；原子推送 `master` 与标签，`origin/master` 由 `9540077` 前进到 `d9cc33b`。
- 该提交的 5 条标签/推送工作流全部 `success`：Engineering checks、Security integration checks、GHCR Image CI、Docker Image CI、Zip Release。
- GHCR `ghcr.io/vikrant-aleph/wispdrop:v1.11.5` 已发布，4 个平台；`latest` 与 `v1.11.5` 清单一致（稳定版正确接管 `latest`）。beta.1/2/3 镜像标签保留未动。
- GitHub Release `v1.11.5` 已创建：`prerelease=false`、`draft=false`，含 `pairdrop-cli.zip`（25,686 B）。
- 名称「Docker Image CI」的实际运行同样为 success；其目标仓库未在本轮逐项核对，按工作流既有定义执行。
- 仍未验证：两台真实 Wi-Fi 的 NAT4/直连结果、跨浏览器与移动端、以及镜像的实际拉取运行。

## REVIEW-011 修复（2026-12-08）

用户对已发布 `v1.11.5` 指出 NAT 徽标未与方框横向中轴对齐，REVIEW-011 判未通过（R-015 P2、R-016 P3）。两项均核实属实：

- 真实应用页面测量：1280/900/600/390 四种视口偏移恒为 `−7.50 px`；显示额外徽标时因整行换行达 `−61.00 px`。根因 `.discovery-wrapper` 的 `margin-top:15px` 在 `align-items:center` 行内造成半个外边距偏移。
- 修复：外边距移到 `.discovery-row`（视觉下移量不变），行内禁止换行、面板可收缩；几何断言改为中线容差 `|Δ|≤1` 并覆盖两种页脚状态；缓存 `.22`→`.23`。
- 结果：8 组宽度×状态组合 Δ 全部 `0.00 px`，无横向溢出；变异实验还原旧 CSS 后新断言失败并报 `delta -7.50 px`。门禁：`check` 0 问题、`test:check` 84/84、`test:security` 10/10、浏览器回环 87.6 s、完整套件 173/176（仅 CLI 三项）。

详见 [IMPLEMENTATION-010](IMPLEMENTATION-010.md)。修复提交为 `bf65936`，已随 `master` 推送，**未打新标签**；`v1.11.5` 仍含该缺陷。

## 复审与归档（2026-12-08）

[REVIEW-012](REVIEW-012.md) 对 `bf65936` 作**通过**：独立测量 1280/900/600/390 四种宽度 × 「默认」「显示额外徽标」两种状态共 8 组，中线差全部 `0.00 px`、无横向溢出；我自行做的变异实验（还原旧 CSS）得到 `−7.50 px` 且新断言失败，证明 `|Δ|≤1` 断言能捕获原缺陷。门禁：`check` 0 问题、`test:check` 84/84、`test:security` 10/10、完整套件 173/176（仅 CLI 三项）、浏览器回环 69.9 s。R-015、R-016 均 `VERIFIED`，未发现新问题。

**用户决定：不发布新版本，任务归档。** 据此：

- 不创建 `v1.11.6`、不移动 `v1.11.5` 标签；`bf65936` 保留在 `master` 上但无对应发布标签，已安装客户端仍缓存 `.22`，不会自动获得该修复。
- `v1.11.5` 的 R-015（徽标中轴偏移 7.5 px）作为**已知限制**保留，不在本任务内继续处理；如后续需要，可按新任务重新评估。
- 按索引的稳定路径约定原地归档：目录 `docs/tasks/T-0008-connectivity-about/` 与任务 ID 不变，`TASK.md` 状态改为 `ARCHIVED`，索引移入历史任务。
- 全部问题 ID（R-001～R-016）状态：除 R-004 为有权用户接受的 `DEFERRED` 外，其余均 `VERIFIED`；无 `FIXED_PENDING_REVIEW`。

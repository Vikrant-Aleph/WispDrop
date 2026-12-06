# wispdrop-icon-handoff / REVIEW-001：当前候选独立审查（第 1 轮）

- 任务：`wispdrop-icon-handoff`（未分配全局 `T-` 编号；任务记录缺口见 R-002）｜审查轮次：第 1 轮｜日期：2026-12-06（Asia/Shanghai）｜审查者：独立审查 Agent。只读审查，不接手实施。
- 审查对象：[TASK.md](TASK.md)、[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)、[candidate-manifest.json](candidate-manifest.json)。有效 `SPEC` / `PLAN` / `PROGRESS`：目录内不存在，按 R-002 记为记录缺口；未把编号更大的未批准草案或历史实施报告当作当前依据。
- 基准 / 候选：`D:\project\WispDrop` / `master` / HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`，候选为 HEAD 加 **121 个未提交路径**（84 修改、17 删除、20 未跟踪），无暂存；[candidate-manifest.json](candidate-manifest.json) 文件 SHA-256 `7707efcb93d9289d11d8942ac94d070bdfb998bfaa6afc2416a411c35d116577`，清单内 `base` 与 HEAD 一致、`branch=master`、`forkBaseline=372814cf19d13dcc77300b23f4ff9f638458bb42`。
- 历史范围：HEAD 相对本地已知分叉基线 `372814c` 有 7 个已提交差异；本轮没有按“完整首发”逐行重审这 7 个提交（见 U-005），只把既有 REVIEW 当作历史证据，不代替当前候选验证。
- **结论：有条件通过（审查层面，限当前未提交候选与本机验证范围）。** 未发现 P0/P1；图标、缓存升级、清理、双语 README、CLI、Compose、第三方声明的核心改动与记录一致，已独立复跑注册门禁和专项测试。R-001（当前候选内含 2 个失败的历史断言）、R-002（任务索引与有效版本记录缺口）应在合并前处理；R-003（旧 CLI 配置静默使用上游）需有权人确认或补防护；R-004/R-005 为 P3 后续项。本结论不是正式验收、合并、推送、发布或部署授权。

## 1. 候选与证据核对

| 核对项 | 实测 |
| --- | --- |
| 工作区 / worktree | 唯一 `D:\project\WispDrop`；无其他 worktree；无暂存差异。 |
| 分支 / HEAD | `master` / `172f18dae66921d2c7f04580fba3ae79c24034c7`；相对 `origin/master` 领先 7 个提交，未推送。 |
| 候选数量 | `git status --porcelain=v1 -z --untracked-files=all` 共 124 个非记录路径；排除目录 `docs/tasks/wispdrop-icon-handoff/` 的 3 个记录文件后为 121，与清单 121 条完全一致；逐路径状态与 SHA-256 全部匹配，0 个额外或缺失。 |
| 清单指纹 | 清单原始字节 SHA-256 = `7707efcb…d116577`，与 TASK.md 声明一致。 |
| 删除项 | 17 个已跟踪删除在磁盘均不存在；清单中 17 个 ` D` 与 `git status` 一致。 |
| 未跟踪候选 | 20 个业务/记录文件存在且哈希匹配；其中新 SVG、`README.en.md`、两个新测试等必须随候选一起提交，普通 `git add -u` 会漏掉。 |
| 原任务交接命令 | TASK.md 的 Node 内联复核命令在 DSH workspace-write 沙箱内因 `execFileSync('git')` 的 `EPERM` 无法完成；这是沙箱子进程边界，不是候选失败。已用 PowerShell 对清单字节、路径集合、状态和逐文件 `Get-FileHash -Algorithm SHA256` 独立复算，结果全匹配。本审查新增的 `REVIEW-001.md` 位于清单排除目录，不改变 121 路径候选。 |

当前 `origin` 仍为 `https://github.com/Vikrant-Aleph/PairDrop.git`，而 README/文档指向 `https://github.com/Vikrant-Aleph/WispDrop`；这是外部发布身份待确认项（U-002），不是本地代码缺陷。工作区无 Docker CLI，尚未构建镜像。

## 2. 实际验证记录

环境：Windows；Node `24.18.0`；npm `11.16.0`；Chrome `158.0.8127.108`；本机 Express/WS/Chrome 仅回环；未访问外部服务或生产数据。

| 命令 / 入口 | 实际结果 |
| --- | --- |
| `npm run check` | 首次在 workspace-write 沙箱内因 28 个 `node --check` 子进程 `EPERM` 失败（沙箱限制，不是项目失败）；在本次授权环境以同一命令复跑：**通过，28 JS、56 JSON、170 个资源引用，0 问题**。 |
| `npm run test:check` | **通过，24/24**（检查器测试 + 安全单测）。 |
| `node --test dev/checks/readme-locales…`（实际为 `readme-locales`、`transfer-flow`、`opfs-download-worker`、`loopback-start`、`cli-instance` 五个文件），`WISPDROP_BASH=C:\Program Files\Git\bin\bash.exe` | **通过，34/34**；与 IMPLEMENTATION-001 的 34/34 一致。若 `bash` 解析到 WSL bash（本机 `C:\WINDOWS\system32\bash.exe`），两个 CLI 测试会因 CRLF 失败；这是 Windows 测试入口边界，项目已要求 Git Bash，不是产品失败。 |
| `node --test dev/checks/cli-instance.test.mjs`，`WISPDROP_BASH` 指向 Git Bash | **通过，2/2**；未配置 CLI 不创建配置/不准备载荷；显式 `-d` 保存地址；无效地址不覆盖；旧格式配置保留。 |
| `node --test --test-name-pattern='about page exposes|page metadata keeps|language packs name|runtime has no|remaining configured|missing config' docs/tasks/T-0006-about-links/tests/about-links.test.mjs` | **通过，6/6**；覆盖当前关于页、元数据、49 语言包、服务端占位与 custom/privacy 行为。 |
| 同一 `about-links` 测试文件完整运行 | **6 通过 / 2 失败**；两项仍以“默认 README 为英文”为前提。实现报告已披露并有双语专项替代，但测试文件作为候选一部分仍会失败，见 R-001。 |
| `npm run test:security` | **通过，10/10**（本机回环 HTTP/WS 安全集成）。 |
| `node docs/tasks/T-0006-about-links/evidence/legacy-config-probe.mjs` | **PASS**：旧 HEAD `ui.js` + 新四字段空占位配置不拒绝，custom/privacy 正常。 |
| 本机启动 `node server/index.js --localhost-only`（隔离端口 32124，`RTC_CONFIG=false`、`WS_FALLBACK=false`、`SIGNALING_SERVER=false`） | `/` 200 `text/html`；`/config` 200，`buttons` 为四个空占位 + custom/privacy；`/manifest.json` 200；`/images/wispdrop.svg` 200 `image/svg+xml`；普通 favicon 与 512 maskable PNG 200 `image/png`；进程停止后端口无监听。 |
| Chrome 158 无头直接渲染 `public/images/wispdrop.svg`，与 `android-chrome-512x512.png` 对比 | 两者 512×512；透明角一致；按白底合成后平均绝对通道差 **0.37**，仅 735/262144 像素差值 >24（重采样/抗锯齿边界）；关键采样点颜色一致。证明正式 PNG 与正式 SVG 同源，不是旧图残留。 |
| 8 个 PNG 规格与 alpha | favicon 96/96（普通与通知）、192 普通/192 maskable、512 普通/512 maskable、Apple 180、MS tile 150；普通 favicon/192/512 角 alpha=0；maskable 与 Apple 角 alpha=255（满底）；通知版与普通版差 398 像素（提示点存在）。尺寸与 manifest/IP 声明一致。 |
| 预缓存可达性 | 从 `public/service-worker.js` 读取 86 个 `relativePathsToCache`，经本机服务逐个请求：**86/86 返回 2xx，无重定向**（包含新 `images/wispdrop.svg`、普通/通知 favicon，且不含 `heic2any`）。 |
| Service Worker install/activate VM 模拟 | install 打开 `pairdrop-cache-v1.11.3-wispdrop.13`，预缓存含新 SVG 与通知 favicon、不含 heic2any；`skipWaiting()` 调用；activate 删除旧 `.12`，保留当前 `.13`。逻辑与报告一致。 |
| Chrome 158 无头加载 `http://127.0.0.1:32124/#about` | DOM 有 2 个 `img.icon.logo`，引用 `images/wispdrop.svg`；关于页仅有新 GitHub/FAQ 外链；无 `donation-btn`、无 `wifi-tethering`。 |
| `git diff --check` | 退出 0（仅有既存 LF/CRLF 提示，无空白错误）。 |
| `git diff --exit-code 372814c -- LICENSE` | 退出 0；根许可证与分叉基线逐字节一致。 |
| 49 个语言包差异 | 逐文件解析 HEAD 与工作区：49 个文件均**只**改 `about.github_title`，值均含 `WispDrop`、不含 `PairDrop`；无其他键差异。 |
| `node --test docs/tasks/T-0003-wispdrop-brand/tests/brand-review.test.mjs`（补充观察，非本轮门禁） | 1 通过 / 4 失败 / 1 跳过；其断言仍要求旧上游链接和旧分享行为，T-0006 TASK 已说明是历史证据、会被本次需求取代。本审查不把它计为新增阻断项，但保留其为历史测试债。 |

## 3. 需求与功能审查

| 审查项 | 结论 | 依据 |
| --- | --- | --- |
| A1 候选身份与可恢复性 | **通过** | HEAD/分支/清单哈希/121 路径/逐文件哈希均匹配；无暂存；单一 worktree；临时探针已不在工作区。 |
| A2 正式 SVG 与 8 个 PNG 接入 | **通过** | SVG 为折角纸页 + 两道波纹 + `#4d3c75/#292f52` 微提亮渐变；页脚/关于页/双语 README 均引用 `wispdrop.svg`；manifest、favicon、Apple、MS tile、通知与社交预览路径未变；PNG 尺寸、满底/透明与通知点独立核对。 |
| A3 PWA 缓存升级 `.12 → .13` | **通过（代码/单测/模拟）** | SW 缓存名 `.13`；旧缓存 activate 清理逻辑被 VM 模拟覆盖；86 个预缓存路径本机全部 200；OPFS 测试断言同步。真实已安装 PWA 升级见 U-001。 |
| A4 旧资产与活跃引用清理 | **通过** | 17 个已跟踪删除文件在磁盘不存在；当前 `public/`、`server/`、README 与当前用户文档中无 `pairdrop_screenshot*`、`logo_blue`、`logo_transparent_white`、`safari-pinned-tab`、`snapdrop-graphics`、`heic2any`、`pwa-install` 的活跃引用；manifest 已移除 `screenshots`。历史任务/审计中的旧路径按记录保留（U-006）。 |
| A5 双语 README | **通过** | 默认中文、英文版与语言切换、`#project-status` 锚点、本地链接、上游/本仓库 URL、`GPL-3.0-only`、启动命令均由门禁和专项测试核对；本地目标集合一致。外部仓库可达性见 U-002。 |
| A6 CLI 显式实例地址 / 不默认上游 | **通过（当前配置行为）** | 未配置时 `--help` 不创建配置；无参、`-t`、文件发送均先 `requireDomain` 退出 1；`-d` 校验 `http://`/`https://` 且必须以 `/` 结尾；无效 `-d` 不覆盖旧配置；示例配置使用回环。旧 `pairdrop.net` 配置的静默使用见 R-003。 |
| A7 Compose 构建当前源码 | **通过（静态）** | 三份 Compose 均以 `build: .` 取代上游镜像；保留服务名/端口/回环映射/代理或 coturn 配置；不再声明 PUID/PGID；Docker CLI 缺失，未实际构建（U-004）。 |
| A8 第三方声明与许可 | **通过（静态）** | 6 个 Font Awesome Pro 图标与语言图标已被本地绘制图形替换，页面无 `Font Awesome Pro/Commercial License` 注释；HEIC 解码包已删除，保留原文件传输；`THIRD-PARTY-NOTICES.md` 反映移除与剩余 Free 图标；`LICENSE` 未改；运行时依赖表与 `package-lock` 实测一致。许可解释/发布产物见 U-007。 |
| A9 门禁与专项测试 | **通过（有测试债）** | `check`、`test:check`、五个专项、安全集成、6 项关于页回归均通过；T-0006 完整 8 项中 2 项失败（R-001）；持久图标规格/真实缓存升级断言不足（R-004）。 |
| A10 任务记录与索引 | **未通过** | 当前 handoff 任务未进 `docs/tasks/INDEX.md`，索引仍写“当前无活动任务”；目录无 `SPEC/PLAN/PROGRESS`。见 R-002。 |
| A11 372814c..HEAD 的 7 个已提交差异 | **未覆盖** | 只核对了提交列表、范围和既有 REVIEW 记录；未把它们当作当前未提交候选的验证替代。完整首发审查需另立范围并重跑适用矩阵（U-005）。 |
| A12 真实用户路径 | **部分未验证** | 本机回环页面与图标通过；真实已安装 PWA、Android/iOS 桌面图标、社交抓取、远程仓库/FAQ、Docker/CI 未验证（U-001/U-002/U-004）。 |

## 4. 架构与维护性审查

- 图标接入没有引入新抽象：正式 SVG 是唯一几何源，8 个 PNG 沿用原文件名；页脚/关于页/README/清单/SW 的引用职责清楚；缓存代只按既有约定递增。
- `server/index.js` 为旧缓存客户端保留四个空按钮占位，`ui.js` 对缺失配置早退；这是有明确目的的兼容补丁，不是无意义兼容层，且由旧客户端探针覆盖。
- README 双语拆分是必要的用户入口改动；两版本地目标集合由专项测试保持一致。继承文档保留上游内部标识并加“继承自上游”说明，没有机械改名。
- 遗留：`public/index.html` 仍保留四个已无引用的社交/捐赠 `<symbol>`（R-005）；新图标测试依赖一次性 Chrome 探针（R-004）。二者是维护性/测试工程问题，不影响当前功能。

## 5. 正确性、安全与稳定性审查

- 输入/渲染：新增 SVG 无脚本、无外部引用、无事件属性；页面以 `<img>` 加载，不把 SVG 内联到已有 `use` 命名空间；静态服务器返回 `image/svg+xml`。未发现注入或跨域新面。
- 兼容性：旧客户端 + 新 `/config`（四空对象）不因缺字段抛错；新客户端 + 缺配置不抛错；新 SW 安装失败时不会激活清旧缓存；预缓存 86 路径本机均无重定向。未发现新 P0/P1 稳定性缺陷。
- 数据安全：候选不改传输、认证、信令、用户数据或日志；HEIC 原文件传输保留，缩略图拒绝路径有测试。CLI 旧配置迁移风险见 R-003。
- 资源生命周期：缓存代 `.13` 的 activate 会删除非当前缓存；这是继承策略，当前变更未新增资源释放问题。SW 安装/激活由 VM 模拟和 OPFS 单测覆盖。
- 依赖：候选未改 `package.json`/`package-lock.json`，依赖版本与第三方声明表一致；未新增外部脚本或 CDN。

## 6. 发现清单

### R-001｜T-0006 历史任务测试在当前候选上 2/8 失败

- **严重级别：P2。**
- **文件/位置**：[docs/tasks/T-0006-about-links/tests/about-links.test.mjs](../T-0006-about-links/tests/about-links.test.mjs#L50-L93)；失败断言在 L59 与 L72。相关记录：[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md#L18-L19)。
- **触发条件**：在 README 已改为默认中文后完整运行该测试文件；不限于选择性 6 项。
- **实际/推导结果**：完整运行 6 通过、2 失败。L59 仍要求 `README.md` 出现英文 `Upstream: <https://github.com/schlagmichdoch/PairDrop>`；L72 仍要求 `README.md` 出现 `/secondary development fork of/`。这两项只对英文版 `README.en.md` 成立。实现报告已说明“另有两项以默认 README 必须为英文为前提，由双语专项替代”，但测试文件仍作为候选一部分保留且失败。
- **预期行为**：候选内不应留下无说明的失败测试；历史断言应改为读取 `README.en.md`、或显式 `skip` 并注明由 `readme-locales.test.mjs` 取代，或拆成双语测试。
- **影响范围**：不影响产品功能；影响测试可信度、后续全量运行和候选提交质量。不是本轮新增产品回归，但属于当前候选的测试工程缺陷。
- **证据**：实际完整运行输出；选择性 6/6 输出；[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md#L19) 的披露。
- **根因线索**：README 本地化发生在 T-0006 定稿之后；T-0006 测试没有随双语 README 调整，新的双语专项只覆盖了其中一部分。
- **最小修复建议**：把 L59/L72 的读取目标改为 `README.en.md`（同时核对英文锚点/标题），或将这两项标为 `skip: 'superseded by readme-locales.test.mjs'`；保留历史证据，不删除旧断言内容。
- **复验方法**：完整运行 `node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs` 退出 0（8/8 或 6 通过 + 2 明确 skip），并复跑选择性 6 项和 `readme-locales` 2/2。

### R-002｜任务索引与有效版本记录缺口：handoff 任务未登记、无 SPEC/PLAN/PROGRESS

- **严重级别：P2。**
- **文件/位置**：[docs/tasks/INDEX.md](../INDEX.md#L4-L12)（仍写“当前无活动任务”，历史表只到 T-0006）；[TASK.md](TASK.md#L3-L13)（当前候选、基线、交接范围）；审查开始时目录内仅 `TASK.md`、`IMPLEMENTATION-001.md`、`candidate-manifest.json`，无 `SPEC-00N.md`、`PLAN-00N.md`、`PROGRESS.md`；本报告为审查产物，不计入 121 路径候选。
- **触发条件**：按 AGENTS.md / PROTOCOL.md 的恢复顺序，从任务索引定位当前任务或交接候选。
- **实际/推导结果**：索引无法把审查者/后续 Agent 导向本 handoff；任务没有全局 `T-` 编号，也没有批准生效的 SPEC/PLAN 和实时 PROGRESS。本轮只能以 TASK.md/IMPLEMENTATION-001.md 和清单为事实源。实施报告本身存在且未过期，因此不是“缺失 IMPLEMENTATION”问题；缺口在需求/计划/进度与索引记录。
- **预期行为**：项目负责人/索引维护者应在本轮审查后把该任务作为活动或 lightweight 记录登记到 INDEX，明确任务 ID、候选、范围、状态和入口；若按标准任务治理，则补批准生效的 SPEC/PLAN/PROGRESS，或明确记录为何按轻度任务处理。
- **影响范围**：交接/恢复/验收可追溯性；不影响产品运行，但会让后续审查无法从统一索引确认“当前候选”。
- **证据**：INDEX 当前内容；目录文件列表；Git 状态显示本任务目录 3 个未跟踪记录文件；TASK.md 自身声明“当前候选”。
- **根因线索**：本任务以未编号的 handoff 目录建立，未经过索引维护者分配；此前多个 `wispdrop-*` 设计预览任务也采用未编号目录，但本轮候选规模已超出纯预览。
- **最小修复建议**：负责人或索引维护者增加一条当前任务/交接记录（可保留目录名作为 lightweight 入口），或在获准后分配新的 `T-` 编号并补最小 SPEC/PLAN/PROGRESS；不重写历史任务。
- **复验方法**：INDEX 指向本任务；TASK/实现/清单/审查编号互相一致；从 INDEX 能在一步内到达当前候选与审查报告。

### R-003｜旧 CLI 配置指向 `pairdrop.net` 时仍静默打开上游

- **严重级别：P2（需有权人确认是否接受）。**
- **文件/位置**：[pairdrop-cli/pairdrop](../../../pairdrop-cli/pairdrop#L354-L359)（读取 `DOMAIN`）、[#L368-L371](../../../pairdrop-cli/pairdrop#L368-L371)（无参打开）、[#L384-L385](../../../pairdrop-cli/pairdrop#L384-L385)（`-t`）、[#L393-L395](../../../pairdrop-cli/pairdrop#L393-L395)（文件发送）；旧 HEAD 版本在 `git show HEAD:pairdrop-cli/pairdrop` 的 L341-L347 会在无配置时自动创建 `https://pairdrop.net/`。
- **触发条件**：用户保留旧 CLI 自动生成的 `.pairdrop-cli-config`（`DOMAIN=https://pairdrop.net/`），升级后运行 `pairdrop` / `pairdrop -t` / 发送文件。
- **实际/推导结果**：新 CLI 按“旧配置不迁移”读取现有 `DOMAIN`，不检查其是否仍指向上游，直接 `openPairDrop`。帮助文本会显示 `Configured instance: https://pairdrop.net/`，但普通发送不会额外告警。当前 CLI 测试只覆盖 `https://example.test/custom/` 形式的旧配置，没有覆盖上游默认值。
- **预期行为**：二选一：要么在检测到已知上游 `pairdrop.net` 时打印明确警告并在未显式 `-d` 前退出；要么由有权人明确接受“旧配置原样使用”的迁移边界，并写进交付记录。
- **影响范围**：旧 CLI 用户可能把文件/文本发送到非预期的上游服务；文件内容在 URL hash 中，不会先发给信令服务器，但仍可能建立错误目标的浏览器会话。属于迁移/隐私 UX 风险，不是服务器端数据泄露。
- **证据**：新 CLI 读取和打开路径；旧 HEAD 自动生成上游配置的代码；[docs/how-to.md](../../how-to.md#L28) 仅有文字警告；[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md#L37) 记录“旧 CLI 配置不迁移，已存在 `pairdrop.net` 的旧配置需使用者主动改设”。
- **根因线索**：需求选择“不自动迁移”后，实现将旧值作为普通配置直接使用，没有把“已知上游默认值”与用户主动设置的实例区分开。
- **最小修复建议**：读取配置后若 `DOMAIN` 主机为 `pairdrop.net`，打印“检测到旧上游配置，请用 -d 显式设置 WispDrop 实例”并退出 1；或在打开/处理载荷前要求一次确认。补一条 CLI 测试（旧 upstream 配置 -> 退出 1，且不创建 `opened-url`）；显式 `-d` 覆盖后仍正常。
- **复验方法**：临时目录写入旧 `DOMAIN=https://pairdrop.net/`，运行无参、`-t` 和文件发送均不打开浏览器/不准备载荷；运行 `-d` 后恢复正常；原 2/2 CLI 测试仍通过。

### R-004｜图标规格与旧缓存升级仅靠一次性探针，无持久自动化断言

- **严重级别：P3。**
- **文件/位置**：[dev/checks/check-project.mjs](../../../dev/checks/check-project.mjs#L233-L243)（manifest `icons` 只校验 `src` 路径存在，不校验尺寸/purpose/透明度）；[dev/checks/opfs-download-worker.test.mjs](../../../dev/checks/opfs-download-worker.test.mjs#L203-L221)（只断言缓存名/路径，不触发 activate 清理，也不校验 PNG 字节/尺寸）；[IMPLEMENTATION-001.md](IMPLEMENTATION-001.md#L20) 的真实图标与缓存升级验证来自已删除的临时 Chrome/CDP 探针。
- **触发条件**：后续替换图标为错误尺寸/错误 alpha、删除通知提示点、修改 manifest 尺寸、或 SW activate 不再清理旧缓存时，`npm run check` 与 `npm run test:check` 仍可能通过。
- **实际/推导结果**：本轮图标尺寸/满底/通知点与 SW install/activate 逻辑靠本审查的临时验证和 VM 模拟确认；没有持久测试会在上述真实缺陷出现时失败。当前候选本身无缺陷。
- **预期行为**：至少有一项可重复、无网络、无浏览器的测试覆盖：PNG IHDR 尺寸与 manifest/IP 尺寸一致、普通 favicon 透明角、maskable/Apple 满底、通知版存在提示点、SW install 预缓存新 SVG/通知 favicon、activate 删除旧 `.12`。可注册到 `npm test:check`，或另立后续测试任务。
- **影响范围**：维护期回归风险；不影响本候选当前功能。属于测试工程改进，不作为本轮验收硬门禁。
- **证据**：上述检查器/单测代码的覆盖范围；实现报告的临时探针说明；本审查的实际尺寸/alpha/SW 模拟结果。
- **根因线索**：本轮为一次性图标替换，验证以 Chrome 探针为主，没有把可自动化的部分固化到 `dev/checks`。
- **最小修复建议**：新增纯 Node `dev/checks/icon-assets.test.mjs`（读 PNG 头、清单、IP 声明；用 VM 触发 SW install/activate），加入 `npm test:check` 或单独任务；保留探针脚本但不要作为唯一证据。
- **复验方法**：故意改错一个尺寸/删除通知点/让 activate 不删旧缓存，测试必须失败；恢复候选后测试通过。

### R-005｜四个旧社交/捐赠 SVG symbol 仍留在页面，已无引用

- **严重级别：P3。**
- **文件/位置**：[public/index.html](../../../public/index.html#L784)（`x-twitter`）、[#L798](../../../public/index.html#L798)（`donation`）、[#L828](../../../public/index.html#L828)（`mastodon`）、[#L832](../../../public/index.html#L832)（`bluesky`）；引用它们的按钮已在 [public/index.html](../../../public/index.html#L738-L759) 与 [public/scripts/ui.js](../../../public/scripts/ui.js#L2634-L2669) 移除。
- **触发条件**：无功能触发；页面加载时仍携带无引用的 symbol 定义。
- **实际/推导结果**：grep 仅找到 `<symbol>` 定义，没有 `<use>` 指向这四个 ID；它们对应的按钮/配置/Runtime 引用已删除。页面仍保留少量无用的 SVG 字节和既有 Font Awesome 注释。
- **预期行为**：若确认不再使用，删除四个 symbol 并同步核对第三方声明；若有意保留作历史/兼容，应加注释说明保留原因，避免误以为仍在使用。
- **影响范围**：轻微死代码/维护成本；不影响图标加载或功能。不是 P1/P2，也不作为验收门禁。
- **证据**：grep 结果；移除按钮的 diff；T-0006 专项测试只断言按钮/DOM 不残留，不检查 symbol 库。
- **根因线索**：T-0006 删除按钮时只改了 DOM/JS/配置，没有清理 SVG symbol 库。
- **最小修复建议**：删除四个 `<symbol>`；运行 `npm run check`、T-0006 6 项回归，确认页面其他符号仍显示；若 Font Awesome 通知需要更新则同步。
- **复验方法**：`grep` 无 `#x-twitter/#donation/#mastodon/#bluesky` 使用；关于页/页脚图标仍正常；门禁通过。

## 7. 未验证事项、剩余风险

- **U-001 真实已安装 PWA 升级**：本审查验证了 SW 逻辑、预缓存可达性和旧缓存删除模拟，但没有在真实已安装 PWA 的系统级 profile 中复现“旧 `.12`/`.7` → `.13` 后图标刷新、离线仍显示”的用户路径。实现报告的同一 profile 探针不可独立重放。
- **U-002 远程仓库 / FAQ / issue 可达性**：README、FAQ、CONTRIBUTING、issue 模板指向 `https://github.com/Vikrant-Aleph/WispDrop`，本机 `origin` 仍为 `https://github.com/Vikrant-Aleph/PairDrop.git`；未联网核实仓库重定向、默认分支、FAQ blob 路径和 issue 入口。若远程未按预期创建/重命名，外链会 404。
- **U-003 用户视觉确认**：TASK.md 记录用户已确认“纸页 + 波纹”微提亮版；本审查未读取会话原文，不能替代用户对最终入口图标的正式验收。
- **U-004 Docker / CLI 归档 / 托管 CI / 跨平台**：本机无 Docker CLI；未运行 `docker build`、Compose 启动、CLI 归档、GitHub Actions，也未验证 Android/iOS/Safari/Firefox、真实社交抓取、生产 HTTPS/TURN 或实机 PWA。
- **U-005 完整首发范围**：`372814c..HEAD` 的 7 个已提交差异（品牌、安全加固、流式/续传/下载生命周期等）未在本轮逐行重审；T-0002/T-0003/T-0005 有历史独立审查，但本轮未重跑其全部浏览器/安全矩阵，不能把本结论当作完整首发验收。
- **U-006 已删除预览与原始指纹**：6 组 12 个未跟踪设计预览已删除；其中 `26b2d6e937eae9fda3f87f169d949820a4af2422` 等指纹无法从 Git 重新计算，故“最终 SVG 相对预览只改标题”只能按记录和当前构图核对，不能逐字节复验。删除前文件未纳入候选清单，无法恢复原件。
- **U-007 许可/发布解释**：`GPL-3.0-only` 的标读、商标检索、发布产物对应源码入口、Docker/CLI 归档来源等未在本轮重新裁定；沿用 T-0004/T-0006 的待确认记录，不把本审查当作合规结论。

## 8. 结论、复审范围与下一步

**结论：有条件通过（审查层面，限当前未提交候选与本机静态/回环验证）。** 未发现 P0/P1 实际缺陷；候选主体与 IMPLEMENTATION-001/TASK 记录一致，注册门禁与专项测试通过，图标/PNG/缓存预取/旧缓存清理/页面运行路径均可独立复核。R-001、R-002 建议在合并前处理；R-003 需有权人确认是否接受当前旧 CLI 迁移边界或补告警；R-004/R-005 为 P3 后续改进。U-001/U-002/U-004 等真实环境验证仍须在正式验收/发布前补齐。本结论不是正式验收、合并、推送、发布或部署授权。

**复审范围（若后续改动）：**

- 仅改记录/索引/用户确认：核对 INDEX、TASK、清单与用户确认记录一致即可，无需重跑产品门禁。
- 改 README/语言包/关于页：重跑完整 `about-links`（8/8 或明确 skip）、`readme-locales` 2/2、`npm run check`，并重新核对外部仓库/FAQ 目标。
- 改图标/SVG/PNG/Service Worker：重跑 `npm run check`、`npm run test:check`、五个专项 34/34，并重新验证 8 个 PNG 尺寸/alpha、通知提示点、86 个预缓存路径、旧缓存 install/activate 清理和页面实际加载。
- 改 CLI/Compose/发布配置：重跑 CLI 2/2、`test:security` 10/10；Docker/CI 仍未获真实环境权限时继续列未验证。
- 任何源码/文档/候选改动：重算 `candidate-manifest.json` 的 121 路径哈希/集合，确认清单 SHA-256、HEAD、分支和未暂存状态仍一致。

**下一步：** 请负责人将当前候选、本 `REVIEW-001` 与 R-001/R-002/R-003 交主开发 Agent，按“审查问题核实、根因修复与验证”处理并补真实实施/记录；R-003 需有权人先确认迁移告警策略；R-004/R-005 可另列后续测试/清理任务。审查者不代为修复、不合并、不推送、不发布；修复后再请独立审查沿用 R 编号复验。
# T-0004 / REVIEW-001：运行基线与许可/产物核对（第 1 轮）

- 任务：T-0004｜审查轮次：第 1 轮独立审查｜日期：2026-12-05（Asia/Shanghai）｜审查者：独立审查 Agent（只读，未改业务源码）。
- 审查对象：`D:\project\WispDrop` / `dev-custom` @ `372814cf19d13dcc77300b23f4ff9f638458bb42` 加**未提交工作区**；候选尚未形成可分发提交。审查时暂存区为空，工作区 138 项变更（含 T-0001/T-0002/T-0003 既有成果），唯一 worktree。
- 生效依据：[TASK](TASK.md)、[SPEC-001](SPEC-001.md)（`APPROVED`）、[PLAN-001](PLAN-001.md)（`APPROVED`）、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)（本任务唯一实施记录）、[PROGRESS](PROGRESS.md)。任务目录内无更高编号草案，未发现把未批准或失效版本当作基准。
- 实施记录缺口：**无**。`IMPLEMENTATION-001` 存在，§6 记录的 12 个 SHA-256 与当前字节逐一相符；未发现“报告遗漏改动”“把计划写成已完成”或“测试结论对应旧提交”。候选整体未提交，报告已如实声明。

## 1. 候选范围与差异识别

### 1.1 Git 现场

| 项目 | 实测 |
| --- | --- |
| 分支 / HEAD | `dev-custom` / `372814cf19d13dcc77300b23f4ff9f638458bb42`（上游 v1.11.3） |
| worktree | 仅 `D:\project\WispDrop` |
| 暂存区 | 空（`git diff --cached --stat` 无输出，退出 0） |
| 工作区 | 138 项；70 个已跟踪文件修改 + 约 68 个未跟踪文件/目录 |
| 未提交差异标识 | 不能只用 HEAD 识别候选：T-0004 记录的全部哈希均为未提交工作区字节，见 §1.3 |

### 1.2 T-0004 差异边界

候选是跨任务累积工作区，T-0004 的改动与 T-0003 的品牌改动在 `public/index.html`、`public/scripts/ui.js` 中交织；T-0003 快照不是 Git 提交，无法用提交级 diff 隔离。依实施报告与逐文件核对，T-0004 自述范围为：

- [public/index.html](../../../public/index.html#L35-L36)：仅 `twitter:image`/`og:image` 两行改为现存 `images/android-chrome-512x512.png`（其余品牌行属 T-0003）。
- [public/scripts/ui.js](../../../public/scripts/ui.js#L2516)：通知图标改为现存 `/images/favicon-96x96-notification.png`。
- [public/service-worker.js](../../../public/service-worker.js#L66)：字面预缓存补 `lang/pt.json`，未改 `cacheVersion`。
- [package.json](../../../package.json#L14-L15)、[package-lock.json](../../../package-lock.json#L10)：许可改 `GPL-3.0-only`，作者恢复上游署名；`package.json` 的 `check`/`test:check`/`test:security` 脚本属 T-0001。
- [THIRD-PARTY-NOTICES.md](../../../THIRD-PARTY-NOTICES.md)、[licenses/MIT-qrcode-svg](../../../licenses/MIT-qrcode-svg)（均为未跟踪新文件）。
- [README.md](../../../README.md#L131-L143)、[Dockerfile](../../../Dockerfile#L5-L8)、[.dockerignore](../../../.dockerignore#L6-L11)、[.github/workflows/zip-release.yml](../../../.github/workflows/zip-release.yml#L25-L34)、[docs/development.md](../../../docs/development.md#L32-L36)（该文件为 T-0001 交付物，本轮增量修改）。

未修改 `.github/workflows/github-image.yml`（`git diff --quiet` 退出 0），与报告一致。

### 1.3 实施报告哈希核对

| 文件 | 报告 §6 | 当前实测 | 一致 |
| --- | --- | --- | --- |
| `package.json` | `485d9fe1…b855f` | `485d9fe1…b855f` | 是 |
| `package-lock.json` | `19137baa…4e313` | `19137baa…4e313` | 是 |
| `public/index.html` | `418bcc24…1704b` | `418bcc24…1704b` | 是 |
| `public/scripts/ui.js` | `fc2dbfcd…3100d` | `fc2dbfcd…3100d` | 是 |
| `public/service-worker.js` | `4ea529b9…8251` | `4ea529b9…8251` | 是 |
| `README.md` | `f13fffa7…19de0` | `f13fffa7…19de0` | 是 |
| `docs/development.md` | `b490af78…ce2c41` | `b490af78…ce2c41` | 是 |
| `.dockerignore` | `0220a915…9462ec` | `0220a915…9462ec` | 是 |
| `Dockerfile` | `9898ae5f…482ee3` | `9898ae5f…482ee3` | 是 |
| `zip-release.yml` | `2dead40e…241c96` | `2dead40e…241c96` | 是 |
| `THIRD-PARTY-NOTICES.md` | `c248c5ae…3d167e` | `c248c5ae…3d167e` | 是 |
| `licenses/MIT-qrcode-svg` | `86c6943c…3ad882` | `86c6943c…3ad882` | 是 |

根 `LICENSE` 未改：`git diff --quiet -- LICENSE` 退出 0，SHA-256 `230184f6…f4809` 与报告一致。

## 2. 独立验证记录

> 环境说明：审查期间会话权限策略发生切换（由不受限切换为 workspace-write + 审批）。下表中标注“切换前”的项在切换前完成；切换后子进程管道与 Chrome 启动被沙箱拒绝（EPERM），因此部分复跑结果不可用。当前模式下复跑 `npm run check`/`npm run test:check` 得到的失败均为 `spawnSync … EPERM` 环境产物，不是代码失败，详见 §2.1。

| 验证 | 命令 / 方式 | 实测结果 |
| --- | --- | --- |
| 静态门禁（切换前） | `npm run check` | 退出 0；`Checked 23 JS files, 56 JSON files and 166 asset references; 0 problem(s).` |
| 门禁自测（切换前） | `npm run test:check` | 24 通过 / 0 失败（约 4.8 s） |
| 行尾空白（切换后复跑） | `git diff --check` | 退出 0（仅有 LF→CRLF 提示） |
| 修复前复现（切换前，临时副本） | 用 HEAD 原始字节还原 `index.html`/`ui.js`/`service-worker.js` 后运行检查器 | 退出 1，**恰好 4 条**：`pt.json` 未预缓存、`twitter:image`/`og:image` 缺图、通知图标缺图；与 PROGRESS 初始复现逐项一致，排除“削弱检查器获得绿色” |
| 检查器未被削弱 | 与 T-0001 `IMPLEMENTATION-004`、T-0002 `IMPLEMENTATION-002`–`004` 的记录比对哈希 | `check-project.mjs` `b66efb0e…7214c2`、`check-project.test.mjs` `6f29d81a…db71d` 均与两个任务的最新记录相符，说明 T-0004 未改检查器/测试 |
| JS 语法（切换后） | 逐个 `node --check`（共 23 个） | 23/23 通过，0 失败 |
| HTTP（切换前） | 127.0.0.1:3427，`PORT`、隔离 `RTC_CONFIG={"iceServers":[]}`、`WS_FALLBACK/SIGNALING_SERVER/DEBUG_MODE=false`、`--localhost-only` | `GET /` 200（63,191 字符 / 文件 63,420 字节，标题 `WispDrop \| Transfer Files…`）；`GET /config` 200，`signalingServer:false`、6 个按钮空对象；`/lang/pt.json` 200 `application/json`；两个图标 200 `image/png`（64,050 B / 12,282 B）；旧 512 路径 301 回根 |
| WS（切换前与切换后各一次） | 原生 `WebSocket` 连 `ws://127.0.0.1:3427/` | 收到 `ping` 并回 `pong`；`ws-config` 帧实测为 `{"type":"ws-config","wsConfig":{"rtcConfig":{"iceServers":[]},"wsFallback":false}}`；`display-name` 含 `peerId`/`displayName`/`deviceName`/`peerIdHash`；无 `peers` 帧（0 人） |
| 双浏览器（切换前） | 两个独立 `--user-data-dir` 的 Chrome 158 headless（CDP 9333/9334） | 双方各出现 1 个 `x-peer`，ID 交叉一致且互不相同；两侧控制台 `RTC: state changed: connected`、`RTC: channel opened with <对方ID>`，即 WebRTC DataChannel 建立 |
| PWA 运行时（切换前） | 同上，页面内 `caches`/`navigator.serviceWorker` 探查 | SW `activated`；仅 `pairdrop-cache-v1.11.3`；命中 `lang/pt.json`、`index.html`、`images/android-chrome-512x512.png`、`images/favicon-96x96-notification.png`；负对照 `public-does-not-exist.js` 不命中 |
| CLI 归档（切换前，临时目录复现工作流步骤） | `LICENSE` + 通知 + `licenses/*` 注入 `pairdrop-cli` 后用 .NET ZipFile 打包枚举 | 13 条目；含 `LICENSE`（35,823 B）、`THIRD-PARTY-NOTICES.md`（4,647 B）、4 份 `licenses/*` 与 7 个 CLI 文件；测试 ZIP 24,339 B（与报告一致）；测试物已删 |
| npm 元数据（切换前） | `npm pkg get license author`；`npm pack --dry-run --json` | `GPL-3.0-only`；作者为上游署名；dry-run 含 `LICENSE`、`THIRD-PARTY-NOTICES.md`、`licenses/*` 四个文本 |
| 许可资产（静态） | 文件与图片检查 | `licenses/` 四份文本、`public/fonts/OpenSans/OFL.txt` 存在且被 Git 跟踪（`MIT-qrcode-svg` 为新未跟踪文件）；二维码库头部为 `qrcode-svg v1.1.0 … MIT`；`heic2any.min.js` 实测含 `libheif` 字样 3 处，通知中的待确认项有事实基础；Font Awesome Pro 注释 6 处、对应 6 个 `<symbol>` 与通知所列一致 |
| 品牌回归（切换后） | `node --test docs/tasks/T-0003…/brand-review.test.mjs` | 失败：`spawn … EPERM`。属当前沙箱阻断子进程，非断言失败；报告“5 通过/1 跳过”未能独立复跑 |

### 2.1 环境限制（如实记录）

- 切换前会话为不受文件沙箱限制，上述门禁、双浏览器与归档验证均完成；切换后为 workspace-write + 审批，`node` 内 `spawnSync` 管道与 Chrome 启动均被拒绝（`EPERM`/`OpenProcess 0x5`）。
- 因此当前模式下 `npm run check` 会把 23 个 JS 文件报成 `spawnSync … EPERM`（23 problem），`npm run test:check` 与品牌测试同样因 EPERM 失败。这些是审查环境限制，不是候选代码缺陷；受影响的 JS 语法已用 23 次独立 `node --check` 补验通过。
- 未留下测试用服务或浏览器进程：3427/9333/9334/9440 均无监听。

## 3. 验收矩阵

| 要求 | 结论 | 证据与说明 |
| --- | --- | --- |
| REQ-001 / AC-001 | **满足** | 当前 0 problem、退出 0；修复前复现恰好 4 条；检查器/测试哈希与 T-0001 记录一致（无豁免、未改退出码）；未生成或替换图片；`git diff --check` 0。 |
| REQ-002 / AC-002 | **满足（文本/文件为记录级证据）** | 实施记录称 `npm ci` 安装 72 包，与工作区 `node_modules` 实测 72 个包目录一致（未重跑安装）；HTTP/WS/SW/发现/DataChannel 独立复验通过；文本与 65,536 B 文件的接收、SHA-256 一致来自实施记录，因审查中途环境切换未能独立复跑。启动参数与隔离配置与记录一致。 |
| REQ-003 / AC-003 | **满足** | 根 `LICENSE` 字节不变；`package.json`/锁根 `GPL-3.0-only`；作者为上游署名；README 新增 fork/GPL/溯源小节，About 保留 PairDrop 链接与 GPL 说明。`GPL-3.0-only` 属保守标读，报告已列为待负责人确认（非本轮缺陷）。**备注**：实施报告称“该措辞位于 FSF 附录模板”不够精确——`LICENSE` 第 572/574 行（第 14 条正文）也含该措辞；结论（无项目级 or-later 授权）不受影响，建议后续表述更准确。 |
| REQ-004 / AC-004 | **满足（静态）** | 无任何镜像/ZIP/Release 产物，未虚假声明来源；所有工作流 action 均为 SHA 固定（含本轮把 `zip-release.yml` 的 `@master` 改为 SHA）；CLI 归档含根许可证、通知、四份捆绑许可；Dockerfile 增 OCI 许可/源码标签，`.dockerignore` 反向包含通知；FA Pro（6 个图标）与 heic2any/libheif 单列为**待确认**，未写成已合规。镜像标签细节见 R-001，CLI 版本定位见 R-002。 |

## 4. 发现清单

### R-001 / P2 / 待验证：GHCR 标签构建可能用空值覆盖 Dockerfile 的许可证标签

- 位置：[github-image.yml](../../../.github/workflows/github-image.yml#L47-L62)、[Dockerfile](../../../Dockerfile#L7-L8)。
- 触发条件：推送 `v*.*.*` 标签，由 `github-image.yml` 构建并推送 GHCR 镜像。
- 推导结果：该工作流把 `docker/metadata-action` 的 `steps.meta.outputs.labels` 全量传给 `build-push-action`；metadata-action 的默认标签集包含 `org.opencontainers.image.licenses`，但该 workflow 未为其提供值。按 Docker `--label` 覆盖镜像 `LABEL` 的语义，Dockerfile 中新增的 `org.opencontainers.image.licenses="GPL-3.0-only"` 在标签构建的镜像上可能被置为空。
- 预期行为：发布镜像携带 `GPL-3.0-only` 许可标签，与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) §1 “镜像自身可携带许可与源码地址”一致。
- 影响范围：仅分发镜像的 OCI 元数据；镜像内的 `LICENSE`/`THIRD-PARTY-NOTICES.md`/`licenses/*` 文件不受影响，因此不构成许可文本缺失。
- 证据：workflow 的 `labels:` 接线为静态事实；metadata-action 默认输出值无法在本机离线确认（未获外网/CI 授权、本机无 Docker），故标**待验证**。
- 根因线索：许可证标签有两个来源（Dockerfile `LABEL` 与 metadata-action `labels`），未在 workflow 中显式声明 `licenses`。
- 最小修复：在 metadata-action 步骤增加 `labels: org.opencontainers.image.licenses=GPL-3.0-only`（或移除 Dockerfile 标签并集中在一处声明）。
- 复验方法：在获授权环境构建一个标签镜像，`docker inspect --format '{{json .Config.Labels}}'` 核对；或读取 metadata-action 的输出。

### R-002 / P3 / 确认：CLI 归档未记录版本/commit，通知中“按产物中记录的 commit 或 tag”对 CLI 不成立

- 位置：[zip-release.yml](../../../.github/workflows/zip-release.yml#L29-L34)、[THIRD-PARTY-NOTICES.md](../../../THIRD-PARTY-NOTICES.md#L13-L15)。
- 触发条件：从 Release 下载 `pairdrop-cli.zip` 后单独转存或再分发。
- 实测结果：归档 13 个条目（§2）中只有 `LICENSE`、通知、`licenses/*` 和 CLI 脚本，无版本文件或 commit 记录；镜像可由 metadata-action 的 `revision` 定位，CLI 不能。
- 预期行为：归档自身（或明确随附的说明）能定位到具体源码版本。
- 影响范围：归档脱离 GitHub Release 页面后无法确定对应提交；属于可追溯性/合规表述问题，不影响归档内许可文本。
- 根因线索：注入步骤只复制许可证与通知，未写版本标识。
- 最小修复：在归档前写入 `pairdrop-cli/SOURCE`（含 `${{ github.ref_name }}` 与 `${{ github.sha }}`）或等价版本文件。
- 复验方法：复跑暂存步骤并枚举归档条目。

### R-003 / P3 / 确认：产物内通知指向 `docs/development.md`，但镜像与 CLI 归档都不含 `docs/`

- 位置：[THIRD-PARTY-NOTICES.md](../../../THIRD-PARTY-NOTICES.md#L15)、[.dockerignore](../../../.dockerignore#L5)。
- 触发条件：在容器镜像或 CLI 归档内打开通知文件。
- 实测结果：该链接指向 `docs/development.md#ci候选与发布`；`docs` 被 `.dockerignore` 排除，CLI 归档也不含 `docs/`，链接在产物内必然失效（仓库内有效）。
- 影响范围：读者体验与发布前核对指引失效；不影响许可证内容本身。
- 最小修复：改指向仓库 URL，或把该核对要点直接内联到通知。
- 复验方法：在镜像/归档内检查链接目标是否存在。

### R-004 / P3 / 确认：`AGENTS.md` 仍称 npm 元数据与 GPL 不一致，与当前状态矛盾

- 位置：[AGENTS.md](../../../AGENTS.md#L15) 与 [package.json](../../../package.json#L15)。
- 触发条件：后续 Agent/维护者按项目指令恢复工作。
- 实测结果：指令文字仍为“当前 npm `ISC` 元数据与 GPL v3 许可证不一致，另案核实”；而 `package.json` 现为 `GPL-3.0-only`，[docs/development.md](../../../docs/development.md#L34) 已记为完成。
- 影响范围：项目级指令与事实不符，可能导致重复核实或误判许可状态；无运行时影响。
- 最小修复：更新该句为“已由 T-0004 对齐，后续变更须保持与根许可证一致”，保留“不改根许可证/署名”的约束。
- 复验方法：对比指令文字与 `package.json`/锁根字段。

## 5. 未验证事项与剩余风险

- **Docker**：无 `docker` 命令，构建上下文、`.dockerignore` 反向包含的实际效果、镜像内文件与标签均未验证（含 R-001）。
- **托管 CI**：未执行任何 workflow；除本轮修改的 checkout 外，其余 action SHA 的真实性未联网核验（未获外网验证授权），静态格式与注释版本一致。
- **浏览器矩阵**：仅 Chrome 158 headless 两个隔离 profile，且仅本轮切换前完成发现/DataChannel/缓存验证；Firefox、Safari/iOS、Android、真实手势、已安装 PWA 的升级、弱网、多标签同源均未验证。
- **文本/文件互传**：独立复跑未完成（环境切换阻断 Chrome）；实施记录给出了具体 DOM 操作、65,536 B 文件与 SHA-256，且数据通道已独立确认，剩余风险低但记录级。
- **许可/法务待确认（任务已登记，非本轮缺陷）**：`GPL-3.0-only` 标读需负责人/法务确认；Font Awesome Pro 6 图标再分发权利；heic2any 捆绑 libheif 的 LGPL 义务与源码提供方式；发布候选 commit/tag 未指定。
- **社交预览**：`og:image`/`twitter:image` 仍为相对 URL（既有模式，本轮未改）；抓取器是否接受未验证，属既有风险。
- **npm 包内容**：`npm pack` 实测 246 个文件，含 `AGENTS.md`、`AUDIT-001.md`、`docs/tasks/**` 等内部资料；当前无 npm 发布工作流，若将来发布 npm 包需加 `files` 白名单。
- **旧 PWA 升级**：仅在新 profile 验证缓存；`cacheVersion` 未变，按 `install` 全量 `addAll` 推理更新客户端会重新写入预缓存，但未用真实旧客户端验证。

## 6. 结论

**通过（T-0004 实施范围）。** 理由：

1. AC-001、AC-003 与 AC-004 的静态要求均由真实文件与独立命令核实；AC-001 的“修复前 4 条→当前 0 条”可复现，且检查器未被削弱。
2. AC-002 的 HTTP/WS/发现/DataChannel/PWA 缓存已独立复验；文本与文件逐项证据来自实施记录，未发现与代码或环境矛盾之处。
3. 未发现 P0/P1；R-001 为 P2 待验证（只影响镜像 OCI 标签，镜像内许可文本仍完整），R-002–R-004 为 P3 改进。
4. 实施报告与真实字节一致，未发现虚报。

**审查通过不等于任务验收、代码合并或发布授权。** 发布前仍须由负责人关闭 §5 的许可待确认项、绑定候选 commit/tag，并在获授权环境补验 Docker 与（如需要）文本/文件复跑。R-001 建议在首次 GHCR 发布前核实；R-002–R-004 可按收益处理。

## 7. 建议修复优先级与复审范围

| 优先级 | 项目 | 建议时机 |
| --- | --- | --- |
| P2（待验证） | R-001：镜像许可标签可能被空值覆盖 | 首次发布镜像前核实并（若成立）修复 |
| P3 | R-002：CLI 归档补版本/commit；R-003：产物内死链；R-004：AGENTS 过时表述 | 下一次触碰相应文件时一并处理 |
| 任务级（非 R） | FA Pro / libheif / GPL-3.0-only 标读 / 候选 commit | 对外分发前由有权人确认 |

复审范围（修复后）：仅覆盖 R-001–R-004 的差异、受影响的打包/工作流静态核对，以及 `npm run check`、`npm run test:check`、`git diff --check` 与相关文件哈希；无需重跑全部历史任务。

## 8. 下一步建议

由项目负责人将当前未提交候选、本 `REVIEW-001` 与 R-001–R-004（及 §5 的许可待确认项）交主开发 Agent 执行“审查问题核实、根因修复与验证”；如接受 R-001 的待验证状态，可先安排一次授权的标签镜像构建核验。审查者不代做修复或实施记录。
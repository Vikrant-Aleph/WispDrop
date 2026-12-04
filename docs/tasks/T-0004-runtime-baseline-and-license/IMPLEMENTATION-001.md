# T-0004 / IMPLEMENTATION-001

任务：T-0004｜实施者：主开发 Agent｜日期：2026-12-05（Asia/Shanghai）｜适用 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜工作区 `D:\project\WispDrop` / `dev-custom`，HEAD `372814cf19d13dcc77300b23f4ff9f638458bb42`｜候选为**未提交**工作区｜集成 / 发布：`NOT_MERGED` / `NOT_RELEASED`。

环境：Windows PowerShell 5.1.26100.9818、Node `v24.18.0`、npm `11.16.0`、Git `2.51.1.windows.1`、Chrome `158.0.8127.108`。Docker 未安装，未执行镜像构建、Compose、托管 CI、`npm audit` 或外网服务调用。

## 1. 实际修改与理由

### REQ-001 静态资源与 PWA 预缓存（未加豁免）

| 文件 | 改动 | 理由 |
| --- | --- | --- |
| [public/index.html](../../../public/index.html) | `twitter:image`、`og:image` 由 `images/logo_transparent_512x512.png` 改为现有 `images/android-chrome-512x512.png` | 原文件在 353a260（v1.11.3 之前的图标整理）被删除，引用从此断链；现存 512×512 品牌图语义等价，不新增素材、不改尺寸元数据。 |
| [public/scripts/ui.js](../../../public/scripts/ui.js) | `Notifications._notify` 的 `icon` 由 `/images/logo_transparent_128x128.png` 改为 `/images/favicon-96x96-notification.png` | 同名 128 图标同样已被删除；仓库现有通知图标即为该 96×96 文件，浏览器可缩放，且与页面 `changeFavicon` 使用同一素材。 |
| [public/service-worker.js](../../../public/service-worker.js) | 字面预缓存数组在 `lang/pt-BR.json` 之后加入 `lang/pt.json` | `pt` 已在 `localization.js` 的启用语言列表中，但从未进入预缓存；旧版 PWA 首次离线访问该语言会回退网络。仅补一条已存在文件，不改变缓存版本或策略。 |

未改检查器、未添加忽略名单、未生成或替换图片、未改 `cacheVersion`。

### REQ-003 许可元数据

| 文件 | 改动 | 理由 |
| --- | --- | --- |
| [package.json](../../../package.json) | `license: "ISC"` → `"GPL-3.0-only"`；`author: ""` → `"schlagmichdoch (PairDrop, https://github.com/schlagmichdoch/PairDrop)"` | 根 `LICENSE` 是 GPL v3 原文，旧的 ISC 与空作者是上游遗留的不一致。改为与根许可证一致的 SPDX 标识并恢复上游署名，不改包名、版本、依赖或内部标识。 |
| [package-lock.json](../../../package-lock.json) | 仅根记录（`packages[""]`）的 `license` 同步为 `GPL-3.0-only` | 静态门禁会比较根字段；改后 `npm ci` 仍退出 0，锁的依赖解析未变。 |

选择 `GPL-3.0-only` 的依据：仓库内没有“or any later version”的授权声明，`LICENSE` 中出现的该措辞位于 FSF 的附录示例模板，不构成对项目本身的“或更高版本”授权。这是对本仓库既有许可证文本的保守标读，不是法律意见；若负责人或上游明确“or-later”，应改为 `GPL-3.0-or-later` 并同步锁文件。根 `LICENSE` 未改动：`git diff --quiet -- LICENSE` 退出 0，SHA-256 仍为 `230184f60ba2feaf244f10a8bac053c8ff33a183bcc365b4d8b876d2b7f4809`（见 `git diff` 为空）。

### REQ-004 分发内容、第三方通知与源码获取

| 文件 | 改动 | 理由 |
| --- | --- | --- |
| [THIRD-PARTY-NOTICES.md](../../../THIRD-PARTY-NOTICES.md)（新增） | 项目许可与上游溯源、源码获取方式、内置组件（Open Sans、zip.js、NoSleep、heic2any、qrcode-svg、cyrb53、Font Awesome）、运行时依赖表，以及两项待确认项 | 镜像与 CLI 当前只带部分许可文本：`licenses/` 被 `.dockerignore` 排除、`zip.min.js` 无内嵌许可、qrcode-svg 缺许可文本。集中通知可让两个产物共用同一事实来源。 |
| [licenses/MIT-qrcode-svg](../../../licenses/MIT-qrcode-svg)（新增） | qrcode-svg 的 MIT 文本 | `public/scripts/libs/qr-code.min.js` 内嵌 `qrcode-svg v1.1.0 | MIT license` 注释，但仓库没有对应许可全文；补齐后与其它绑定组件一致。 |
| [README.md](../../../README.md) | 新增“License and provenance”小节 | 明确 fork 关系、`GPL-3.0-only`、上游链接、通知与许可位置、产物必须来自已发布 commit/tag 及其源码获取方式。保留全部原署名。 |
| [Dockerfile](../../../Dockerfile) | 新增 `org.opencontainers.image.licenses` / `org.opencontainers.image.source` 标签 | 镜像自身可携带许可与源码地址；`revision` 等标签由 `docker/metadata-action` 在标签构建时生成。 |
| [.dockerignore](../../../.dockerignore) | 移除 `licenses` 排除；在 `*.md` 后加 `!THIRD-PARTY-NOTICES.md` | 让镜像实际包含根 `LICENSE`、通知和四份捆绑许可文本；其余文档仍被排除。 |
| [.github/workflows/zip-release.yml](../../../.github/workflows/zip-release.yml) | `actions/checkout@master` → 固定 SHA `b4ffde6…`；新增一步把 `LICENSE`、`THIRD-PARTY-NOTICES.md`、`licenses/*` 放入 `pairdrop-cli/` 后再归档 | 原工作流 checkout 浮动的 `master`，标签发布可能打出非候选提交的内容；同时 CLI 包原先不含任何许可文件。 |

未修改 `.github/workflows/github-image.yml`：该文件在索引中是 CRLF 存储，且第 33 行本身已有行尾空格；任何新增行都会让 `git diff --check` 报 trailing whitespace（实测加入 license 标签后退出 2），而该标签对产物没有新增信息——镜像构建会读取 `Dockerfile` 的 `LABEL`，`metadata-action` 也默认生成 `source`/`revision`。因此回退该文件的改动，改用 Dockerfile 承载许可标签。

### 文档

[docs/development.md](../../development.md)：更正“门禁预期失败”的旧状态，记录四条问题的修复方式、门禁实测结果、本次本地验证的覆盖与未覆盖边界，并新增“许可与分发内容”一节。该文件在本工作区为未跟踪状态（T-0001 交付物），本任务只做增量修改。

## 2. 验证结果（命令与实测输出）

| 验证 | 命令 / 方式 | 结果 |
| --- | --- | --- |
| 静态门禁 | `npm run check` | 退出 0：`Checked 23 JS files, 56 JSON files and 166 asset references; 0 problem(s).`（修复前为 4 problem、退出 1） |
| 门禁自测 | `npm run test:check` | 24/24 通过，0 失败（5.3 s） |
| 空白/行尾 | `git diff --check` | 退出 0（仍有 Git 的 LF→CRLF 提示，不是 whitespace 错误） |
| 锁安装 | `npm ci --ignore-scripts --no-audit --no-fund`（改元数据前后各一次） | 两次均退出 0，`added 72 packages`；`npm ls --depth=0` 为 express 4.22.3、express-rate-limit 7.5.1、ua-parser-js 1.0.41、unique-names-generator 4.7.1、ws 8.23.0，与锁一致 |
| 许可文本未改 | `git diff --quiet -- LICENSE`；SHA-256 | 退出 0；`230184f6…f4809` 与 HEAD 相同 |
| npm 元数据 | `npm pkg get license author`；`npm pack --dry-run --json` | `GPL-3.0-only`；作者为上游署名；dry-run 文件表含 `LICENSE`、`THIRD-PARTY-NOTICES.md`、`licenses/*` |
| CLI 归档内容 | 按工作流步骤在 `%TEMP%` 暂存 `pairdrop-cli` + `LICENSE` + 通知 + `licenses/*`，用 .NET ZipFile 打包并枚举 | 归档含 `LICENSE`(35,823 B)、`THIRD-PARTY-NOTICES.md`(4,647 B)、`licenses/` 四个文本及全部 CLI 脚本；测试 ZIP 24,339 B；测试物已删除，未产生可发布产物 |
| Docker | 未执行 | 本机无 `docker` 命令；只做静态核对（见 §3） |
| 品牌回归 | `node --test docs/tasks/T-0003-wispdrop-brand/tests/brand-review.test.mjs` | 5 通过、0 失败、1 跳过（隔离 Chromium 排版需显式启用），说明本轮改的社交图片元数据未破坏品牌断言 |

### 2.1 HTTP 与 WebSocket（仅回环）

启动方式：`PORT=3210`、`RTC_CONFIG=<临时文件 {"iceServers":[]}>`、`WS_FALLBACK=false`、`SIGNALING_SERVER=false`、`DEBUG_MODE=false`、`npm start -- --localhost-only`；进程监听 127.0.0.1:3210，启动输出 `PairDrop is running on port 3210`。

| 探针 | 实测 |
| --- | --- |
| `GET /` | 200，63,420 字节，`<title>WispDrop | Transfer Files Cross-Platform. No Setup, No Signup.</title>` |
| `GET /config` | 200，`{"signalingServer":false,"buttons":{...}}`，各按钮字段为空对象（未配置环境变量） |
| 原生 WS（Node `ws`，`ws://127.0.0.1:3210/`） | 握手成功；先收到 `ping` 并回 `pong`；随后收到 `ws-config`（`rtcConfig: {iceServers: []}`、`wsFallback: false`）、`display-name`（含 peerId 与显示名）、`peers`（0 个） |
| 静态资源 | `images/android-chrome-512x512.png` 200 / `image/png` / 64,050 B；`lang/pt.json` 200 / `application/json` |

### 2.2 双浏览器发现、文本与文件互传

方法：两个独立 `--user-data-dir` 的 Chrome 158 headless 实例（CDP 端口 9222/9223），页面加载前注入 `peer-connected` / `text-received` 监听；交互走真实 DOM 事件（peer 的 `contextmenu` → 发送文本对话框 → `input` + 提交按钮；接收端 `#accept-request` 点击；文件经 `DOM.setFileInputFiles` 写入 peer 的 `input[type=file]`，触发应用自身的 change 处理）。

| 项目 | 实测 |
| --- | --- |
| 发现 | 两侧各自出现 1 个 `x-peer`，ID 互为对方；`sessionStorage.peer_id` 与对方看到的 ID 交叉一致，两个上下文 ID 不同 |
| 传输通道 | 两侧控制台出现 `RTC: state changed: connected`、`RTC: channel opened with <peerId>`；`peer-connected` 各触发 1 次，未出现 `peer-disconnected`，即走 **WebRTC DataChannel**（`iceServers: []`，无 STUN/TURN） |
| 文本 | 发送 `WispDrop probe 你好 👍 line 1\nline 2 特殊字符 & <tags>`；接收对话框 `#text` 内容逐字符相同，`text-received` 事件 1 次；随后用真实关闭按钮关闭对话框成功 |
| 文件请求 | 发送端选择 65,536 B 文件后，接收端弹出“文件传输请求”；点击接受 |
| 文件落盘 | 接收端出现“收到文件”对话框并自动触发保存；下载目录得到 `wispdrop-probe.bin`，65,536 B，SHA-256 `6fc179cfd193754e6109ad043f56d146c7e7d7c3623ffceae318266286f58388`，与发送端一致 |
| 收尾状态 | 发送端标题恢复为初始标题；接收端标题为“收到文件 - WispDrop”，仅“receive-file-dialog”保持显示（预期） |

说明：headless Chrome 的界面语言在本机解析为中文，故对话框文案为中文；这不影响断言。探针脚本为临时文件（`%TEMP%`），未进入仓库。

### 2.3 PWA 预缓存与资源引用（运行时）

| 项目 | 实测 |
| --- | --- |
| Service Worker | 注册作用域 `http://127.0.0.1:3210/`，状态 `activated` |
| 缓存 | 仅 `pairdrop-cache-v1.11.3`；`lang/pt.json`、`index.html`、`images/android-chrome-512x512.png`、`images/favicon-96x96-notification.png` 均命中 |
| 负对照 | 不存在的 `public-does-not-exist.js` 未命中，说明命中不是 `match` 的宽松行为 |
| manifest | `name`/`short_name` 均为 `WispDrop`；四个 icon 全部 200 / `image/png` |
| 旧断链路径 | `images/logo_transparent_512x512.png`、`images/logo_transparent_128x128.png` 直接 fetch 返回不可见重定向（status 0），不是图片 200；与 `server/server.js` 的静态未命中 301 回根一致。页面与脚本已不再引用它们 |

## 3. 分发来源与产物核对

- 本轮**没有**构建或产出任何镜像、ZIP、Release；没有可声明的分发物。工作流分析：
  - `docker-image.yml` 只在 `master` 的 push/PR 构建，checkout 已固定 SHA，不推送；本分支 `dev-custom` 不在触发范围。
  - `github-image.yml` 在 `v*.*.*` 标签构建并推送 ghcr，checkout 固定 SHA，标签构建的提交由该标签指向；镜像的源码/版本标签来自 `metadata-action` 默认生成。
  - `zip-release.yml` 原先把 checkout 浮动到 `master`，与实际发布的 tag 可能不一致；已改为固定 action SHA 并使用触发标签的提交，归档前注入许可与通知。
- 指定候选提交：记录中只有基线 `372814cf…`；本任务的候选是未提交工作区。**待确认**：如果负责人要求把某个具体 commit/tag 作为发布候选，必须明确给出；在此之前不能把任何构建物归到“指定候选”。
- 静态包含关系：根 `LICENSE` 不受 `*.md` 影响；`!THIRD-PARTY-NOTICES.md` 在 `*.md` 之后生效；`licenses/` 不再被排除，`Dockerfile` 的 `COPY . .` 会带入三者。由于无 Docker，**未验证**真实构建上下文与镜像内容。

## 4. 跨任务与并发边界

- 本任务运行期间，另一个会话在 00:53–00:55 写入了 [T-0003 REPORT-001](../T-0003-wispdrop-brand/REPORT-001.md)、其 `PROGRESS`/`TASK` 并把索引同步为“活动任务：无”。这些文件**未被本任务改写**；索引中追加 T-0004 时保留其历史行。
- 因此前序任务的候选哈希是**快照时点**，不描述当前工作区。T-0003 记录的 `public/index.html` SHA-256 `e933c0d4…08dcc4` 已被本任务改为 `418bcc24…704b`；其 55 条公开路径与 51 条语言包聚合、以及 T-0001/T-0002 涉及 `package.json`、`package-lock.json`、`README.md`、`Dockerfile`、`.dockerignore`、`zip-release.yml` 的候选哈希同样不再匹配当前字节。上述任务的验收结论只适用于各自快照，不应把旧哈希当作当前工作区标识；索引维护者若要复算，须按当前文件重新记录。
- 交接边界：只有 `D:\project\WispDrop`（唯一 worktree）可访问这些未提交改动与记录；其他分支或 worktree 不共享，`AUDIT-001.md` 等未跟踪证据也不在其中。

## 5. 未解决与风险

| 项目 | 状态 |
| --- | --- |
| 分发产物与候选提交 | 未构建、未打标签；产物来源绑定候选提交的声明**待确认**。发布前需在授权范围内由 tag 构建并复核摘要。 |
| Font Awesome Pro 图标 | 6 个内联图标标为商业许可，仓库无授权证明；公开分发前必须确认权利或替换。**待确认**，不视为合规。 |
| heic2any / libheif | 捆绑解码器含 `libheif`（LGPL-3.0）；未附该许可与源码提供方式。**待确认**。 |
| Docker / 托管 CI | 本机无 Docker；未运行 GHCR、`docker-image.yml`、`zip-release.yml`；未验证镜像实际内容、标签、架构与非 root 运行。 |
| 浏览器矩阵 | 仅 Chrome 158 headless（两个独立 profile，CDP 驱动）。Firefox、Safari/iOS、Android、真实用户手势、已安装 PWA 升级、弱网/大文件、多标签同源发现均未验证。 |
| TLS / 代理 / TURN | 未验证；回环结果不能推断公网可达性或 `TRUST_PROXY` 部署正确性。 |
| 供应链 | 未运行 `npm audit`、CVE 扫描或生命周期脚本审查；只验证了锁定安装可离线完成。 |
| 许可判断 | `GPL-3.0-only` 为保守标读，需负责人/法务确认；本记录不构成法律意见。 |
| 通知图标路径 | 仍沿用原实现的前导斜杠 `/images/…`，只替换为现存文件；子路径部署时该 URL 的解析未在本轮验证，也未改动。 |

## 6. 本任务改动的当前文件哈希（SHA-256，小写）

| 路径 | SHA-256 |
| --- | --- |
| `package.json` | `485d9fe15833797727b99208465d3226cd42848df684b62d795490abe72b855f` |
| `package-lock.json` | `19137baaeb745acee8dd4a6a9dd8d3c5bed3039899d6b689493a0cf8b864e313` |
| `public/index.html` | `418bcc24b29eee66d54ad3f5112ac6f0cb44bb137e69fc9b2087874857f1704b` |
| `public/scripts/ui.js` | `fc2dbfcd2f866bb496b28e54740b27cab9933edc6610cb9dcea4d98c9b13100d` |
| `public/service-worker.js` | `4ea529b9d183b58963c98d6996138d450dbaa4af53f5af49390b70fcc56d8251` |
| `README.md` | `f13fffa74b652122232e8bb8b83a2f8932c5e59f50b1dbb69f4196db1bd19de0` |
| `docs/development.md` | `b490af78e2271a7b773574066e9161d7ea2a29abc6a3bcdc192adf5e79ce2c41` |
| `.dockerignore` | `0220a9158c2c53104ca32f8fb3a0be2704b3356a1f825e243c5f0882589462ec` |
| `Dockerfile` | `9898ae5fc4bfca6ed63436c03e39f777b61087bf8c3a37806f0375831d482ee3` |
| `.github/workflows/zip-release.yml` | `2dead40e6cbb12acf3f9af7d74a23fe55ff967a1aa14ce9f6443dc0a92241c96` |
| `THIRD-PARTY-NOTICES.md` | `c248c5ae6785c21d9214073e40ea106ac107fbd595603f87743af17b723d167e` |
| `licenses/MIT-qrcode-svg` | `86c6943c204a985aeb681a24d3f268ad062b6742f29f1294252612081e3ad882` |

以上哈希为完成验证时的字节；T-0004 记录文件与索引不计入。未提交、未推送、未合并、未发布。
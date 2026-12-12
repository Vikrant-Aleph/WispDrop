# 开发、配置与验证

[架构](architecture.md)说明当前实现，[任务索引](tasks/INDEX.md)定位历史证据和未解决事项。以下区分源码工作区、浏览器验证、容器和正式发布，不能互相替代。

## 环境与命令

- 本轮静态门禁运行器为 Node `24.18.0`（本机 npm `11.16.0`，CI 由 setup-node 配置 Node 补丁版本）。这是检查运行器，不是应用支持范围或 Docker 运行时承诺。现有 `engines: >=15` 与锁定的 `express-rate-limit` 要求 Node `>=16` 有差异；正式 Node/npm 支持矩阵未定。`.npmrc` 启用 `engine-strict`，不靠关闭它绕过不兼容。
- 源码工作区有 `package-lock.json`，常规安装用 `npm ci`，不以 `npm install` 刷新锁。安装可能访问 registry、运行依赖生命周期脚本或写工作区；只读或无网络授权时不要运行普通安装。如有获准的完整离线缓存，可先在独立临时目录核对 `npm ci --offline --ignore-scripts --no-audit --no-fund`；缓存缺失报告阻塞，不回退外网。供应链检查在明确授权的独立环境执行，不能用静态锁检查替代 CVE 或生命周期审查。

| 源码工作区命令 | 用途与前置条件 |
| --- | --- |
| `npm run test:check` | 运行[检查器测试](../dev/checks/check-project.test.mjs)、[安全单测](../dev/checks/security-unit.test.mjs)、[图标资产门禁](../dev/checks/icon-assets.test.mjs)、信令恢复/关于页、ICE 配置与诊断、隐私日志、身份日志、发布标签静态回归，以及 README/双语指南与 FAQ 结构回归（[readme-locales.test.mjs](../dev/checks/readme-locales.test.mjs)：双语 README 与指南互换链接、本地目标存在、FAQ 折叠结构一致）、sitemap 来源解析、XML 转义与 robots.txt 的 `Sitemap:` 广告（[sitemap.test.mjs](../dev/checks/sitemap.test.mjs)）、静态 `<head>` 的 canonical/Open Graph/JSON-LD 与运行时语言、标题和描述同步（[seo-metadata.test.mjs](../dev/checks/seo-metadata.test.mjs)）。用合成事件、定时器、最小 DOM 和隔离 VM 验证行为，无需浏览器、依赖安装或外网；不替代实机验证。 |
| `npm run test:security` | 需要已装齐锁定依赖（express/ws）；运行回环 HTTP/WS 安全集成测试（房间/配对/来源/信令）。CI 的 [security-integration](../.github/workflows/security-integration.yml) 作业经负责人授权安装锁定依赖后执行它；结果只代表合成客户端，不代表浏览器或真实代理验收。 |
| `npm run check` | [静态门禁](../dev/checks/check-project.mjs)：`server` / `public` 的 JS 语法、项目/公开 JSON、锁的包身份、根依赖与必需直接包解析记录、PWA 清单、SW 字面预缓存、启用语言、延迟资源、HTML 的直接 `src`/资源 `link`/图片 Meta 和通知图标。JS 部分检查项目约定的唯一字面赋值和通知方法的独立字面选项，不运行浏览器脚本。复合赋值、常见直接数组修改和通知选项的组合表达式会报错；动态或间接引用不是可验证的静态契约，变更写法时同步更新门禁。HTML 扫描跳过原始文本内容，并解码数值和常见属性字符引用。它不完整解析 HTML/JS、动态 URL 或图片内容，也不替代 npm 安装和供应链检查。按工作区实际文件名大小写匹配；本地可见的未跟踪资源不一定进入 CI。无需依赖和网络。 |
| `node --test dev/checks/cli-instance.test.mjs` | 检查 CLI 未配置时不会启动浏览器或准备载荷，并保留已配置地址。使用临时目录和替身浏览器，不访问网络；需 Bash，Windows 可把 `WISPDROP_BASH` 指向 Git Bash 的 `bin/bash.exe`。 |
| `npm start -- --localhost-only` | 装齐锁定包并设置下节的隔离配置后启动；`node --test dev/checks/loopback-start.test.mjs` 使用同一 Node 入口自动核对本地 HTTP、配置与 WS 心跳。`npm run start:prod` 加限流及自动重启，不用于默认本地验证。 |
| `node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume` | 使用已安装 Chromium（可传 `--browser`），在隔离临时 profile 中验证普通传输、微信/QQ UA、OPFS/ZIP、流式验真和 500 MiB 接收端刷新续传。HTTP/WS/CDP 只用回环，ICE 仅接受同一台机器的地址；禁用 STUN/TURN 与 WS 回退。预留数 GiB 临时空间，不使用真实用户文件。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard` | 同一隔离环境先验证正常发现与传输，再关闭一个信令连接并固定其 `navigator.onLine` 为 `false`，验证自动恢复、缓存页面刷新及关于页语言切换。它不切换真实系统代理或测试公网 STUN。 |
| `node --test dev/checks/ice-config.test.mjs dev/checks/ice-probe.test.mjs dev/checks/nat-type.test.mjs dev/checks/loopback-start.test.mjs` | 验证验证镜像配置引用、完整 ICE 配置传递、文件覆盖与 `RTC_CONFIG=false`、探针逐项结果与 NAT 启发式、脱敏/关闭、重连行为。信令用本地替身或回环 Node，任何公共 STUN 都不被访问。 |
| `node dev/checks/browser-loopback.mjs --ice-probe` | 用真实 Chromium 和回环信令检查诊断页面（含 NAT 区块）、四端点结果及关闭路径。浏览器仍创建临时 PeerConnection，夹具在传给浏览器前清空 ICE 服务器列表，不发送 STUN，也不能证明跨网可达或真实 NAT4。 |
| `node dev/checks/browser-loopback.mjs --sw-log-privacy` | 在隔离 Chromium 检查页面和 Worker 日志、敏感链接不落入 Cache Storage，以及已缓存应用壳的离线回退；只用合成参数和回环服务。 |
| `node dev/checks/browser-loopback.mjs --resume-review` | 同样隔离运行，覆盖发送页刷新、同指纹文件内容改变、接收过程中实际点击取消与下一次传输。 |
| `node dev/checks/browser-loopback.mjs --download-lifecycle` | 对真实 Chromium 原生下载做取消后重试，并在测试用 Worker 实例通过 CDP 延缓 OPFS 读取至超过 60 秒；核对关闭结果后仍在读取、源保留、完整流读完后自动释放、下载字节数和独立 SHA-256。运行约 1–2 分钟，不改产品源码、不触达外部服务。 |
| `node dev/checks/browser-loopback.mjs --download-fallback` | 在临时 Chromium 页面只抑制下载 iframe 的导航；确认流式入口不会自动重复下载，真实点击「通过普通下载」后取得原 OPFS 文件并核对独立 SHA-256。此夹具不是浏览器企业策略或其他平台的实机验证。 |
| `node dev/checks/browser-loopback.mjs --resume --memory <新输出文件>` | Windows 上使用进程计数器和 CDP 记录两端实际内存时序；默认 500 MiB，可另用 `--memory-size 128` 获取对照。采样与比较命令见任务的 [内存验证记录](tasks/T-0005-resilient-transfers/FIXES.md)。 |
| `docker build . -f Dockerfile -t wispdrop:local` | [Dockerfile](../Dockerfile) 会安装 Alpine/Node/npm 及锁定包，需要相应镜像、仓库或授权缓存。前端没有单独 bundle；开发检查位于 `dev/`，不进入 Docker 构建上下文。标准和 coturn Compose 构建本工作区的 WispDrop；其服务名与 `container_name` 仍是继承的 `pairdrop`，不代表使用上游镜像。 |

没有单独 Lint、类型检查、业务 `npm test` 或前端 `npm run build` 门禁。审计 `ENG-04` 的四条 `public/` 问题已按最小改动修复：OG/Twitter 元数据改用现有的 `images/android-chrome-512x512.png`，通知图标改用现有的 `images/favicon-96x96-notification.png`，已启用的 `lang/pt.json` 进入 SW 字面预缓存。T-0004 的历史候选在当时通过 `npm run check`（23 JS、56 JSON、166 资源引用，0 问题）、`npm run test:check`（24/24）和 `git diff --check`；没有忽略名单或绕过退出码。当前候选不沿用该取样，按上表运行并查看 [当前任务](tasks/INDEX.md) 的验证记录。`test:security` 的依赖安装由负责人授权的独立 `security-integration` 作业执行；现有 `offline-checks` 保持无依赖，托管 CI 本轮未执行。静态通过不替代安装、启动、容器或跨浏览器验证，实测边界见 [T-0004 实施记录](tasks/T-0004-runtime-baseline-and-license/IMPLEMENTATION-001.md)。

T-0004 历史本地运行记录（非当前缓存世代；仅回环，Node `24.18.0`，Chrome `158.0.8127.108` 两个独立 profile 由 CDP 驱动）：`npm ci --ignore-scripts --no-audit --no-fund` 安装 72 包；`GET /` 200、`GET /config` 200；原生 WS 收到 `ws-config`（下发隔离的 `{"iceServers":[]}`）、`display-name`、`ping` 并回 `pong`；两个浏览器上下文互相发现并建立 **WebRTC DataChannel**；Unicode 多行文本往返一致；64 KiB 单文件经接收确认、落盘后 SHA-256 与发送端一致。Service Worker 注册为 `activated`，`pairdrop-cache-v1.11.3` 内含 `lang/pt.json`、`index.html` 及两个图标资源，不存在的路径未被缓存。未验证：Firefox、Safari/iOS、Android、已安装 PWA 的升级、TLS/反向代理、Docker 构建与运行、托管 CI、无 TURN 的公网可达性。

## 仅回环启动和配置优先级

在已批准的本地验证中，用自己创建的临时 JSON `{"iceServers":[]}`，将文件路径传给 `RTC_CONFIG`；同时明确 `WS_FALLBACK=false`、`SIGNALING_SERVER=false`、`DEBUG_MODE=false`，勿加回退或自重启 CLI 标志。建议查端口空闲再启动，不查询不属于本任务的服务。PowerShell 使用分开的环境变量赋值；POSIX shell 可给单次命令加环境变量前缀。成功启动后不经外网，先验证本地 `/`、`/config`、`/sitemap.xml` 和 `/robots.txt`，随后验证普通 WS 握手返回 `ws-config`、心跳和两浏览器上下文的正常发现。Chrome/Firefox/Safari/iOS 等能力、可信 HTTPS、权限、点对点发送、弱网等另行记录；不从回环测试推断无 TURN 的公网可达性。

当前解析规则见 [Node 入口](../server/index.js#L33-L70)：`PORT` 默认 3000，Node 需要 `--localhost-only` 才只绑定 127.0.0.1；容器映射和主机进程须分开确认。`--include-ws-fallback` **或**严格为 `true` 的 `WS_FALLBACK` 打开回退。未提供/设 `RTC_CONFIG=false` 都会下发默认 Google STUN；本仓库镜像则由 Dockerfile 设 `RTC_CONFIG` 指向 `rtc_config.default.json` 四端点；配置路径内容由服务端读取后发送给浏览器，不放服务端秘密。`SIGNALING_SERVER` 改用外部信令并关闭本机 WS 服务；与本机 RTC/回退/IPv6 本地化配置不要混用。`RATE_LIMIT` 只启用 HTTP 中间件（1000 次/5 分钟），不再声明代理跳数。`TRUST_PROXY` 声明可信反向代理跳数（默认 0，范围 0–10）：HTTP 限流键、`/ip` 与 WS 的 peer IP/IP 房共用同一解析，只取 `X-Forwarded-For` 右侧第 N 个合法 IP；未配置时完全不读来源头，XFF 数量不足或 token 非法时回退 socket 地址，`TRUST_PROXY` 自身非法时进程退出 1。N 必须精确等于实际可信跳数：高估且代理为追加型时，客户端伪造的左值可能成为来源；推荐覆盖型代理、N=1。IPv6 限流键归一化到 /64，IP 房仍按完整地址；`/ip` 返回完整解析地址供人工核对，限额键另行按 /64 归一化，两者是同一来源的不同用途，不要求字符串相同。开发 Nginx 以 `$remote_addr` 覆盖 `X-Forwarded-For`，开发 Compose 设 `TRUST_PROXY=1`。部署时按单跳代理核验唯一来源头、Upgrade 路径、TLS、日志脱敏及真实镜像，不直接采用上游示例参数。凭据留在获准的环境或受限挂载，不写进 Git、命令输出或任务记录。[部署文档](host-your-own.md)主体仍是上游示例（本轮只修正了 ICE 生效范围、品牌化示例与 Coturn 小节），实际生效值核对源码。

## CI、候选与发布

[Engineering checks](../.github/workflows/engineering-checks.yml) 对 `dev-custom` / `master` 的普通 PR 与分支 Push 运行无依赖的 `test:check`/`check`；经负责人授权的 [Security integration checks](../.github/workflows/security-integration.yml) 在独立作业中用 `npm ci --ignore-scripts --no-audit --no-fund` 安装锁定依赖后运行 `test:security`。两者均使用只读 token、checkout 不保留凭证、有超时、无发布凭据或产物推送。托管 CI 的 checkout/setup/安装依赖本身依赖平台与 registry 服务；本轮未执行托管 CI，`offline-checks` 现已无已知 `public/` 资源失败项。是否设为必需检查由仓库负责人另定，不在本地任务中操作。

预发布用的 `beta/vX.Y.Z-beta.N` 分支 push 同样触发这两项门禁。形如 `vX.Y.Z-beta.N` 的标签（四段均为不带前导零的数字，`0` 本身允许）标记为 GitHub 预发布，GHCR 不产生 `latest` 别名；正式 `vX.Y.Z` 标签与旧规则一致，会发布 `latest`。只在负责人批准后推分支和标签。静态规则与分类器由 `node --test dev/checks/release-tags.test.mjs` 验证，不代表托管工作流已通过。

## 许可与分发内容

根 [`LICENSE`](../LICENSE) 为上游 GPL v3 原文，保持逐字节不变；`package.json` 与 `package-lock.json` 根记录声明 `GPL-3.0-only`，并恢复上游作者署名，消除旧的 `ISC`/空作者不一致。第三方组件、捆绑许可与源码获取方式集中在 [`THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md)，许可文本在 [`licenses/`](../licenses/)。镜像通过 `Dockerfile` 的 OCI 标签声明许可与源码地址，并保留 `LICENSE`、通知与 `licenses/`（`.dockerignore` 只对通知文件做显式反向包含）；GHCR 工作流在 `metadata-action` 中显式追加 `org.opencontainers.image.licenses=GPL-3.0-only`，避免其默认的空值或仓库自动识别的 SPDX 覆盖 Dockerfile 标签。CLI 发布工作流在打包前把 `LICENSE`、通知、`licenses/` 与记录仓库/标签/commit 的 `SOURCE` 文件放入归档，并固定 checkout 到触发发布的 tag 提交，避免再用浮动的 `master`。正式镜像或 ZIP 都必须由本仓库已发布的 commit/tag 构建。源码提交、本地修复候选与分发产物是不同状态；候选以 [任务索引](tasks/INDEX.md) 指向的任务记录为准，未经产物验证不得宣称镜像或 ZIP 来自候选。现行候选对旧图标和 HEIC 转换包的处理见[第三方声明](../THIRD-PARTY-NOTICES.md#随-public-分发的内置组件)。

[现有镜像构建](../.github/workflows/docker-image.yml)与[标签镜像](../.github/workflows/github-image.yml)、[CLI 发布](../.github/workflows/zip-release.yml)相互独立。先绑定和验证实际候选，再单独批准合并、打标签、发布和部署。正式发版前核对对应源码与许可、构建来源、安装/升级、旧 PWA 缓存和协议兼容；事先确认可回到上一个已验证的提交/镜像以及存储兼容性，不擅自回滚或清理用户本地数据。

### 公开网站发布前核对

1. 先确定发布域名、交付形式和确切 commit/tag。从该候选构建，并核实临时工作区补丁未混入。线上保留许可、适用的第三方声明及可供访客下载的对应源码；仅链接上游或默认分支不够。
2. Express 的 [静态根](../server/server.js#L36-L40)为 `public/`，不会自动向网站访客提供根目录的许可文件。部署时准备站点内可访问的许可/源码页面，附该候选的 [GPL 文本](../LICENSE)、[第三方声明](../THIRD-PARTY-NOTICES.md)及固定版本的源码获取方式。可用现有关于页自定义按钮入口指向它（见[自定义按钮说明](host-your-own.md#customizable-buttons-for-the-about-wispdrop-page)）；不需要为此公开整个仓库目录。以未登录访客身份核对许可证、声明、下载及版本匹配。
3. 检查实际产物和已有 Service Worker 能否从旧缓存升级，确认移除的第三方脚本及旧品牌资产未被旧 CDN、镜像或缓存继续提供。核对计划分发的文档素材与目标地区、服务类别的商标权利。完成这些检查不等于获得正式发布授权。

匹配 `v*.*.*` 的 Git 标签推送会触发 GHCR 镜像与 CLI Release 归档的分发，目的地取决于实际推送的仓库；它们不会部署公网服务。发标签前，先核对本地 Git 推送目标、用户确认的 WispDrop 发布仓库、镜像标签及源码位置。没有批准则不推送标签。

# AUDIT-001｜接手审计：功能、工程与上线前风险基线

**日期：** 2026-12-04（Asia/Shanghai）　**状态：** 待决策，不代表实施、验收或发布授权。

**基线：** `dev-custom` @ `372814cf19d13dcc77300b23f4ff9f638458bb42`（`Increase version to v1.11.3`），版本 `1.11.3`。工作目录 `D:\project\WispDrop`。审计开始时 `git status --short --branch --untracked-files=all` 只有分支行，暂存、未暂存、未跟踪和已忽略现场均未报告文件；基线 182 个跟踪文件。不 stash、reset、clean、切分支、提交或推送。

仓库及适用的上一层未发现 `AGENTS.md`，仓库也无 `docs/tasks`、任务索引/活动或归档任务、已有审计或 `PAIRDROP_ROBUST_TRANSFER_SPEC.md`。因此根目录新增本编号报告，不造任务历史或实施报告。用户给出的 `[新品牌名]` 原样作为占位符；仓库目录名不作为品牌定稿。没有实际挂载的 `rtc_config.json` 或目标 VPS 的有效代理配置；已有模板不等于生产状态。

**结论：** 当前代码具备免账号发现、配对、房间和浏览器间传输路径；不具备磁盘流式接收、文件 SHA-256 或续传。静态证据足以把房间原型污染、配对限额范围和信令信任边界列为公开上线门槛，但本轮未发送攻击样本。关闭 WS 文件回退、也不部署 TURN 时，**发现成功不等于能够直连**；对无法建立可用候选对的网络组合，传输失败是架构边界。源码默认仍向浏览器下发 Google STUN，不能把本地静态资源自托管等同于运行时零境外依赖。

## 1. 项目地图及功能基线

```text
目标部署（未联调）
浏览器 A/B ── HTTPS / WSS ── Nginx ── HTTP / WS ── Node 127.0.0.1:3000
                                   Express：public/、GET /config、调试 /ip
                                   ws：发现、房间/配对、SDP/ICE；状态仅进程内
浏览器 A <══════ WebRTC DataChannel：文本、文件控制帧及分片 ══════> 浏览器 B
      两端 ICE 由 RTC_CONFIG 下发；目标配置只含指定 STUN，不含 TURN
      浏览器本地：local/sessionStorage、IndexedDB、CacheStorage；当前接收主体在内存
      系统 Share Target ──> SW ──> 本机 IndexedDB ──> 页面准备发送（独立于收件）
```

| 模块 / 入口 | 输入、输出与调用关系 | 易变边界 |
|---|---|---|
| [Node 入口](<server/index.js#L19-L70>) → [HTTP](<server/server.js#L9-L69>) | 启动参数、环境变量、可选本地 JSON → 创建 Express/HTTP，可挂同进程 WS；静态页面、`GET /config` 下发可选外部信令和按钮；`/ip` 仅加 HTTP 频控且调试时可见；未知路径重定向 `/` | 绑定地址、可信反代、启动及异常策略、配置类型和日志；`start:prod` 的 `--rate-limit` 预设 `trust proxy=5` 并附带自重启，不应视作适合单跳代理的固定配置。 |
| [WS 信令](<server/ws-server.js#L9-L131>)、[Peer](<server/peer.js#L8-L85>)、[随机/标识辅助](<server/helper.js#L1-L47>) | WS Upgrade、来源头、UA、JSON → 按 IP / 共享秘密 / 公共房发现，发 peer 元数据并转发 SDP/ICE；短码和连接/房间在内存。Peer 标识可凭进程本地盐生成的凭证复用，不是账户认证；无服务端用户数据库或文件上传存储路径 | 同一 WS 模块合并了房间、授权、协议路由和心跳。传输回退另有消息分支，非目标部署；心跳每秒 ping，约五秒无回包回收（注释称 10 秒，见 [实现](<server/ws-server.js#L452-L472>)）。 |
| [HTML](<public/index.html#L4-L42>) → [页面启动](<public/scripts/main.js#L1-L81>)、[UI 组装](<public/scripts/main.js#L167-L238>) | 原生 HTML/CSS/JS；先翻译和渐显，后加载静态脚本、接浏览器事件、在 WS 就绪后处理 URL 参数。主题/个人名/对话框、剪贴板与系统分享由 UI 层处理 | 初始化与语言、静态资源及信令状态相耦合；脚本/样式加载错误只记录时，外层 Promise 不结束，见 [加载包装](<public/scripts/main.js#L132-L165>)。 |
| [浏览器连接](<public/scripts/network.js#L26-L93>) → [PeersManager](<public/scripts/network.js#L982-L1069>) → [Peer/RTC](<public/scripts/network.js#L322-L690>) | `/config`、WS 推送、UI 自定义事件 → peer 实例/RTC 协商/控制与字节帧 → UI 进度、文件/文本事件；纯前端本地依赖，无 SPA 编译器或前端包管理入口 | 同一文件横跨信令、配对、会话和传输，UI 又把接收结果当作整组 `File`；新协议、接收器、下载状态需要明确契约。 |
| [持久存储](<public/scripts/persistent-storage.js#L7-L53>)、[标签协调](<public/scripts/browser-tabs-connector.js#L1-L59>)、[SW](<public/service-worker.js#L83-L101>) | IndexedDB v5：配对秘密、别名、自动接收设置、Share Target；localStorage 偏好和标签记录，sessionStorage 连接 ID/凭证、公房；SW 缓存静态应用，拦截系统分享 POST | 升级及多标签、同源更名、浏览器配额与权限；应用壳离线不包含在线发现或离线发送。 |
| [CLI](<pairdrop-cli/pairdrop#L26-L45>)、[容器入口](<Dockerfile#L1-L21>) | CLI 对本地文本或文件做 Base64 / ZIP，通过 URL 片段或剪贴板交给浏览器，并不实现独立传输协议。Docker 安装 Node/npm 与锁定依赖，拷贝静态应用，`npm start`，带 HTTP healthcheck | CLI 默认打开上游站，依赖系统打开/压缩/剪贴板组件；标准 Compose 指向第三方已发布镜像，不构建本分支。 |

仓库无独立自动化测试位置；矩阵中的“源码”表示调用链存在，不表示浏览器验收。

| 功能 | 入口、实际行为与限制 | 证据/状态 |
|---|---|---|
| IP 发现、免账号 | 连接后在同 IP 分组看到 peer，并非浏览器扫描局域网；共用公网出口的用户可能同组，私有来源会归并；IP 不是身份认证 | [Peer IP](<server/peer.js#L44-L85>)、[客户端入组](<public/scripts/network.js#L223-L243>)；源码。 |
| 设备配对 | 六位码或 QR；成功收录共享秘密，随后同秘密的设备可互相发现。保存在客户端，服务端重启不保留临时码。已配对可编辑/解绑、可选自动接收，默认关闭 | [服务端配对](<server/ws-server.js#L185-L239>)、[UI 配对](<public/scripts/ui.js#L1305-L1545>)、[首次存储](<public/scripts/persistent-storage.js#L117-L138>)；源码。 |
| 临时公共房 | 五字母码、QR、URL；一条连接只维护一个公房；所有成员可发现，最后成员离开后房间删除，刷新/重连可由前端尝试恢复。它不提供私密房间身份保证 | [公房后端](<server/ws-server.js#L242-L270>)、[空房清理](<server/ws-server.js#L370-L395>)、[UI 重连](<public/scripts/ui.js#L1790-L1839>)；源码。 |
| 文件发送与导出 | 设备卡选择、拖入或粘贴后选择对象；接收方接受后传输，可预览、下载、多个文件封 ZIP 或调用系统分享。iOS 当前按声明的批次总量 `>=200 MiB` 拒绝；程序点击、下载、分享及预览由平台决定 | [选取与拖入](<public/scripts/ui.js#L602-L662>)、[接收阈值](<public/scripts/network.js#L560-L586>)、[导出](<public/scripts/ui.js#L963-L1086>)；分片普通样本已本地验证，其余为源码。 |
| 文本、链接、剪贴板 | 显式粘贴/输入/接收后点击复制，不是后台自动双向同步；传输 Base64 只是编码，保密依赖 RTC。页面会把识别的 URL 变为可点击链接 | [文本通道](<public/scripts/network.js#L692-L706>)、[接收与复制](<public/scripts/ui.js#L2016-L2164>)；源码，浏览器权限未验证。 |
| PWA、多语言、本机持久化 | 安装、静态离线壳、系统分享入口、通知和防休眠按浏览器实现；语言缺项回退英语，配对持久性依赖浏览器存储。不支持无信令环境下打开新会话 | [PWA 配置](<public/manifest.json#L74-L90>)、[启动/注册](<public/scripts/main.js#L23-L93>)、[语言回退](<public/scripts/localization.js#L179-L207>)；静态文件已检查，浏览器未验证。 |
| 跨网络及零服务端文件存储 | 目标不启用 WS 业务帧回退且无 TURN，RTC 无兼容候选对时不会改走服务器。RTC 能力缺失才选 WS 回退（启用时），不是 ICE 失败自动降级。WS 仍处理连接与信令，STUN 会见到客户端网络地址 | [RTC 配置](<server/index.js#L38-L56>)、[回退开关](<server/ws-server.js#L91-L129>)、[通道选择](<public/scripts/network.js#L1044-L1060>)；代码路径已审，实际网络/地区未知。 |

## 2. 品牌引用盘点清单

基线跟踪文本按命中行计：`PairDrop` 87 文件 / 768 行，`Snapdrop` 4 / 15，`pairdrop.net` 9 / 21；另有 20 个跟踪路径名含旧品牌或谱系名称。计数不把资产像素和音译当作 ASCII 文本。旧名不能一概删除：Snapdrop/AirDrop 谱系、[Android 兼容事件](<public/scripts/network.js#L653-L671>)和真实署名分别保留。分发范围另核 [问题模板](<.github/ISSUE_TEMPLATE/bug-report.md>)、[捐助配置](<.github/FUNDING.yml>)、[GHCR 镜像命名](<.github/workflows/github-image.yml#L19-L21>)、[Windows 快捷方式](<pairdrop-cli/send%20with%20PairDrop.lnk>)、[安装文档](<docs/how-to.md#L43-L110>)和 [开发代理、证书](<dev/nginx/default.conf#L6-L34>)；不是本轮允许改名的内部标识。

| 分类 | 引用及证据 | 后续边界 |
|---|---|---|
| 界面文案 / SEO | [HTML 头](<public/index.html#L8-L36>)：页面标题、Apple 应用标题、application-name、OG 标题/URL、SEO/OG/Twitter 描述、作者字段；[关于区](<public/index.html#L731-L780>)：标题、版本、声明和外链；[无 JS 提示](<public/index.html#L904-L910>)仍显示 PairDrop。动态标题在 [关闭对话框](<public/scripts/ui.js#L744-L752>)、[接收文件](<public/scripts/ui.js#L1049-L1053>)、[请求](<public/scripts/ui.js#L1152-L1159>)、[接收文本](<public/scripts/ui.js#L2147-L2151>)；[ZIP 默认文件名](<public/scripts/ui.js#L1010-L1020>)也带品牌。 | HTML/Meta 和语言值可按规范改；动态 `document.title` 属用户可见标题，若需改只动文字来源。ZIP 文件名、无 JS 文案、应用名 Meta 和内联 Logo 如被视为超出严格白名单，先确认，不与内部重命名打包。作者字段不能仅因去指纹而冒名或删除归属。 |
| 界面文案 / 本地化 | 共 52 个合法 JSON、47 个可选择；47 个文件含 ASCII `PairDrop`，另 4 个以音译出现（[fa](<public/lang/fa.json#L5>)、[ml](<public/lang/ml.json#L10>)、[gu](<public/lang/gu.json#L3>)、[ta](<public/lang/ta.json#L9>)）；[gl](<public/lang/gl.json#L1>)为空对象。[简中示例](<public/lang/zh-CN.json#L3-L31>)覆盖关于、安装、引导/WebRTC，[通知与关于标题](<public/lang/zh-CN.json#L114-L148>)也有旧名。语言文件未发现 `pairdrop.net`；[支持清单与回退](<public/scripts/localization.js#L5-L25>)。 | 扫所有值及音译，而非只改中英文；JSON Key、变量占位符、语言标识及 DOM 映射不动。按语言保留溯源链接与说明语义。 |
| 视觉资产 | [HTML 图标引用](<public/index.html#L28-L41>)、[PWA 图标与 8 张截屏](<public/manifest.json#L4-L73>)：favicon 普通/通知、Apple touch、MS tile、192/512 普通与 maskable 等；`public/images` 共 20 项，另有 Safari SVG、蓝/白 Logo、Sketch 源稿；[安装示意图](<docs/pwa-install.png>)画面含旧品牌与发布者域，PWA 截图应同时检查二维码等画面内元素。页面[页脚](<public/index.html#L149-L159>)与[关于区](<public/index.html#L731-L737>)实际展示内联 `#wifi-tethering`，不是替换 PNG 就能换掉。Open Sans 和样式自托管见下节。 | 保持文件名与尺寸/透明区，测试 PWA、深浅主题、通知、已安装图标缓存。截屏不是图标，内联图形不在 `public/images`；如要换须确认范围。文档截图、旧 Sketch 单列，默认不删。 |
| 技术配置 / 分享域名 | [OG URL](<public/index.html#L22>)不是浏览器主动请求；[X 分享预填文本](<public/index.html#L751>)带硬编码官网。配对/公房 QR 已使用当前页面（[配对 QR](<public/scripts/ui.js#L1393-L1406>)、[公房链接](<public/scripts/ui.js#L1790-L1798>)）。[CLI 默认](<pairdrop-cli/pairdrop#L341-L351>)、[CLI 示例](<pairdrop-cli/.pairdrop-cli-config.example#L1>)、[服务端错误示例](<server/index.js#L123-L131>)、[README](<README.md#L6-L9>)、[FAQ](<docs/faq.md#L15-L30>)、[部署说明](<docs/host-your-own.md#L399-L422>)和 [CLI 指南](<docs/how-to.md#L27-L38>)仍提官网。 | 页面分享用当前 `window.location.origin` 生成并用 URL API 编码；保留已支持的路径语义，不能盲换现有邀请逻辑。OG 若需供不执行 JS 的抓取器正确读取，前端赋值不足；优先删错误 URL 或另审可信站点元数据方案。CLI 无 `window`，若纳入改造，宜显式本地配置目标而非默认官网；既有 CLI 配置不会自动迁移。文档和运维示例单独确认，不写真实域名/IP。 |
| 技术配置 / 存储与分发标识 | localStorage 当前无统一前缀：`language_code`、`theme`、`edited_display_name` 回退、`approve-share-text`、`peer_ids_browser` 见[语言](<public/scripts/localization.js#L19-L25>)、[主题](<public/scripts/ui-main.js#L39-L51>)、[显示名](<public/scripts/ui-main.js#L283-L328>)、[分享偏好](<public/scripts/ui.js#L2190-L2211>)、[标签](<public/scripts/browser-tabs-connector.js#L24-L59>)。另有 `BroadcastChannel('pairdrop')`（[实现](<public/scripts/browser-tabs-connector.js#L1-L16>)）、 [sessionStorage](<public/scripts/network.js#L223-L226>)、[IndexedDB](<public/scripts/persistent-storage.js#L7-L53>)、[SW 缓存名](<public/service-worker.js#L1-L2>)、[包名](<package.json#L1-L3>)、[Compose 名称](<docker-compose.yml#L1-L6>)、[CLI 发布名](<.github/workflows/zip-release.yml#L25-L36>)。 | 只对允许的 localStorage 键做有回退的一次迁移，避免旧/新标签分裂；不同源数据不自动迁移。CacheStorage / IDB / 协议字段 / JS 标识符 / CSS 类 / 文件名 / 包与容器标识不随品牌全局替换。PWA 更新测试需要兼顾 cache-first 和旧版客户端。 |
| 版权声明 | [根 GPL 文本](<LICENSE#L1-L6>)、[cyrb53 原作者注释](<server/helper.js#L49-L54>)、[Open Sans OFL](<public/fonts/OpenSans/OFL.txt#L1-L9>)、[ZIP BSD](<licenses/BSD_3-Clause-zip-js#L1-L13>)、[NoSleep MIT](<licenses/MIT-NoSleep#L1-L16>)、[heic2any MIT](<licenses/MIT-heic2any#L1-L16>)，以及 [QR 库 MIT 标头](<public/scripts/libs/qr-code.min.js#L1>)和 [Font Awesome 内联图标声明](<public/index.html#L828-L889>)。部分内联图标标商业许可，需复核适用授权；QR 未见独立完整声明，需复核分发通知。About 有 [原仓库链接](<public/index.html#L739-L745>)，未见指定的 GPL 二开说明；npm 元数据另写 `ISC`。 | 根 LICENSE 和所有原版权注释保持原样；About 应明确“基于开源项目 PairDrop (GPL-3.0) 二次开发”，保留原仓库链接。发布前复核对应源码入口、许可证和第三方通知，不能用品牌替换覆盖作者署名。 |

## 3. 安全与外部依赖风险点

以下只给防御性证据、影响和验收条件，不包含攻击载荷、复现脚本或爆破步骤。**静态确认**指可沿实现判定代码缺陷；目标部署是否可达、实际影响大小仍需按条件验收。工作量：S 为单个局部边界，M 为跨模块或需小型迁移/测试，L 为协议与兼容性工作。

| ID / 级别 / 状态 | 证据、根因与影响 | 修复方向 / 工作量 / 验收 |
|---|---|---|
| SEC-01 / 高 / 静态确认 | [公房入口](<server/ws-server.js#L253-L266>)未在服务端约束房号类型/格式，存在检查走普通对象的继承属性；[房间写入](<server/ws-server.js#L332-L348>)直接写该对象下的属性，[遍历](<server/ws-server.js#L398-L430>)用 `for…in`。`__proto__` 涉及读取继承原型对象后修改其属性，不仅是同名房间或前端规则绕过；继承成员可混入其他字典/房间的查找和枚举，风险为跨房串扰、状态污染及可用性损失。未确认任意代码执行或任意文件读取。 | 服务端先校验类型和严格格式；用 `Map`/无原型容器，房型分别存储，避免继承枚举；创建/重入语义明确分离。M；以输入边界拒绝、跨房成员隔离和合法五字母重连作为防御回归条件。 |
| SEC-02 / 高（公网配对开启）/ 静态确认 | [Peer 计数器](<server/peer.js#L26-L41>)每个连接实例独立，只覆盖相应加入操作；[WS 配对](<server/ws-server.js#L202-L228>)命中活跃短码便交付可持久共享秘密并消费码，[短码记录](<server/ws-server.js#L290-L310>)无独立 TTL，创建、取消、成功和断开控制其生命周期。Express [HTTP 限制](<server/server.js#L12-L25>)不计既有 WS 帧，`ws` 直接挂 HTTP [Server](<server/ws-server.js#L9-L18>)。因此连接内频控不能约束跨连接猜测；命中可建立未授权配对、干扰预期对端，不等价于自动读取对方文件。 | 按可信来源、操作及全局压力同时限额；短 TTL、单次消费、创建/并发上限、发起端确认。保持前导零的字符串验证，慎用按码封锁以免误锁他人。M；验收多个正常重连共享预算、到期不可用、成功仅消费一次、重复消费拒绝。 |
| SEC-03 / 高（公网部署条件）/ 代码信任缺口已确认，反代状态未查 | [Peer IP](<server/peer.js#L44-L85>)无可信代理判定，优先读 `CF-Connecting-IP`，再读首段 `X-Forwarded-For`；私网/环回会合并。仅覆盖其中一个转发头无法保证分组、日志来源或跨连接限额稳定；实际头和值是否可到达取决于 Nginx。[开发代理](<dev/nginx/default.conf#L6-L11>)未写 XFF，上游部署示例则写入 XFF，未处理 CF 优先级。 | Node 仅回环监听（容器内外绑定分别确认）；Nginx 按可信边界覆盖唯一来源头、丢弃其余来源声明，HTTP/WS 使用一致归一化；IP 不作为私密访问凭证。S/M；本地代理契约测试确认唯一可信来源、外来头不影响发现及计数，验收 Upgrade 路径。 |
| SEC-04 / 高 / 静态授权缺口 | [信令转发](<server/ws-server.js#L115-L131>)验证目标标识、查房和收件人，但未校验发件人是该类型房间的成员；房间键空间共享，秘密房[删除](<server/ws-server.js#L151-L183>)、[轮换](<server/ws-server.js#L273-L288>)也不验证操作者/房型。会使信令路由/配对状态依赖房号或秘密是否被获知；默认关闭业务回退也不限制 `signal` 附多余字段和转发量。不能将“业务不走中转”扩大为“服务端不会转发任意客户端数据”。 | 服务端按真实成员表做发送及变更授权，密钥生命周期、设备标识/能力与路由职责分离；只转发白名单字段、限制体积和频率。M；不同房成员矩阵、授权轮换/解绑和合法 SDP/ICE 正常传递，`WS_FALLBACK=false` 确认不转发业务帧。 |
| SEC-05 / 中（低配 VPS 需优先量测）/ 静态缺失 | [WS 构造与解析](<server/ws-server.js#L17-L18>)未显式设置产品可接受的 `maxPayload`、连接上限或 Origin/路径策略；[分派](<server/ws-server.js#L45-L69>)捕获 JSON 语法错误，不检查解析后的对象或字段形状；[异常处理](<server/index.js#L19-L31>)只是全局记录，启用自重启时会退出/派生。`_send` 检查的是 server 对象而非收件 socket 的 readyState，且没统一发送失败处理（[实现](<server/ws-server.js#L445-L450>)）。畸形业务消息、房间广播及断连可能放大资源/日志消耗，未测容量。 | Upgrade 校验（浏览器 Origin 限制作为一层，不代替授权），限制大小/连接/房间/帧，逐消息 schema，局部拒绝并控日志；用代理超时与进程监控验证预算。M；本地防御 fixture 确认拒绝输入不影响正常会话及全局进程。 |
| SEC-06 / 中 / 静态缺陷与风险 | [数组记录](<server/peer.js#L197-L206>)用 `in` 把房间秘密当数组键，而不是按值检查；[断连清理](<server/ws-server.js#L433-L443>)依赖它，重复注册/主动解绑可能保留过期秘密列表及额外遍历。心跳按 peer ID 建表，[凭证复用](<server/peer.js#L128-L136>)允许同一 ID 的生命周期交叠，旧连接清理与新连接状态存在竞争风险（时序未动态验证）。 | 用集合管理秘密；连接实例与持久 peer ID 分离或显式替换旧连接，关闭处理幂等；测重复注册、主动离开、断线重连、进程重启。M。 |
| SEC-07 / 中 / 静态确认暴露面，实地日志未知 | [WS URL](<public/scripts/network.js#L246-L264>)携带可复用的 peer 凭证；[启动调试](<server/index.js#L145-L151>)打印配置，[客户端 WS 日志](<public/scripts/network.js#L134-L142>)及[发送日志](<public/scripts/network.js#L213-L217>)记录信令对象，[RTC 日志](<public/scripts/network.js#L816-L820>)也记录控制帧；[Share Target 文本](<public/service-worker.js#L264-L271>)直接拼到 URL，靠 WS 就绪后 [页面清理](<public/scripts/main.js#L213-L235>)。对普通浏览器/反代是否及何时留下记录取决于配置、缓存与导航。 | 按字段脱敏，明确诊断日志级别；禁调试配置输出，代理不记录查询串凭证，分享数据用不含正文的短期本地批次 ID，并设置恰当 Referrer Policy。M；用合成数据验证日志、刷新、URL 与拒权情境。 |
| EXT-01 / 高（上线条件）/ 默认行为静态确认 | [默认配置](<server/index.js#L40-L56>)含 `stun:stun.l.google.com:19302`，未设/设 `RTC_CONFIG=false` 都走默认值，经 [WS](<server/ws-server.js#L27-L33>)给浏览器，发现 peer 后 [RTC](<public/scripts/network.js#L724-L779>)可在点击发送前尝试 ICE；仅加载首页不保证发 STUN。显式 `SIGNALING_SERVER` 也会让 [浏览器](<public/scripts/network.js#L246-L264>)改连指定主机。未访问 Google 或国内节点。 | 目标明确挂载只读 RTC JSON 并验证仅含批准的国内 STUN、不含 TURN；防缺省意外回退，验收静态启动配置、浏览器实际 ICE 候选路径、目标网络可达率须未来授权。S/M。 |
| EXT-02 / 中 / 静态确认 | [CLI](<pairdrop-cli/pairdrop#L341-L351>)初次使用会尝试生成官网默认配置，[运行时打开该目标](<pairdrop-cli/pairdrop#L26-L45>)。About 的 GitHub/FAQ、捐赠、X 是[点击外链](<public/index.html#L739-L776>)；社交/自定义按钮可通过 [配置](<public/scripts/ui.js#L2415-L2447>)覆盖，不属于默认 CDN。README 的 [Weblate 徽标](<README.md#L97-L100>)、[捐赠图片](<README.md#L119-L122>)和[技术文档外部图](<docs/technical-documentation.md#L41-L50>)只在渲染文档时生效，不同于应用请求。 | 若要分发 CLI 必须明确目标默认行为，未确认前不跑/不把它当独立品牌的一部分。保留溯源链接，其余外链按产品范围处置；OG/X 不再指向官网。S/M；离线拒绝外域的浏览器网络记录，加一份链接与依赖白名单。 |

**本地静态资源：** [HTML 加载](<public/index.html#L29-L41>)、[Open Sans 字体规则](<public/styles/styles-main.css#L248-L255>)、[延迟脚本清单](<public/scripts/main.js#L9-L21>)和 [SW 清单](<public/service-worker.js#L3-L31>)均为本地路径；未发现 Google Fonts 或境外 CDN 是字体、图标和脚本的正常加载来源。38 个 TTF 中入口只引用一个；4 个前端库同源加载。库名/许可证/注释里的 URL、SVG XML 命名空间不等于请求；zip.js 在应用侧用 [Blob 读写](<public/scripts/util.js#L65-L101>)，[HEIC 转换调用](<public/scripts/util.js#L477-L490>)当前停用。未发现仓库内 HTML、Express 或开发 Nginx 设置部署 CSP；新增时先考虑本地 WS、内联样式、`data:`/`blob:` 和 Worker 兼容，不以 CSP 替代 ICE 配置检查。实际浏览器网络瀑布和生产响应头未测，不能颁发零外联验收。OCI 镜像、Alpine/APK、npm registry、CI 服务是**构建/分发**依赖，不算应用首屏自动请求。

## 4. 传输层改造切入点

没有找到用户提到的规格；以下是基于实际实现的改造摸底，不代替正式协议规格。

**现状时序：** [UI 接受](<public/scripts/ui.js#L1101-L1174>) → [请求与头](<public/scripts/network.js#L436-L508>) → [有序 RTC DataChannel](<public/scripts/network.js#L745-L767>) → [FileChunker](<public/scripts/network.js#L1235-L1283>) 逐块读 64,000 字节，分区阈值 1,000,000 字节（常规满分区为 1,024,000，最后一段不另发分区 ACK 请求） → [分区处理](<public/scripts/network.js#L520-L555>)只按收到的控制消息继续 → [FileDigester](<public/scripts/network.js#L1285-L1312>)积累所有块成 `Blob/File` → [批次事件](<public/scripts/network.js#L641-L689>) → [预览/分享/ZIP/下载](<public/scripts/ui.js#L928-L1097>)。`getConnectionHash()` 算 SDP 指纹展示用的 cyrb53，不是文件摘要（[实现](<public/scripts/network.js#L823-L846>)）。

| ID / 级别 / 状态 | 证据与影响 | 改造切口与验收 |
|---|---|---|
| TX-01 / 高（大文件可靠性）/ 静态确认 | [接收缓冲](<public/scripts/network.js#L1285-L1312>)保留全文件块，[批次](<public/scripts/network.js#L641-L663>)保留所有 File；[UI ZIP](<public/scripts/ui.js#L990-L1025>)又用 [BlobWriter](<public/scripts/util.js#L65-L88>)组包。下载/预览产生 Object URL；当前这些 UI 路径没有配套回收。文件大小不代表浏览器可承载，实际内存峰值、配额和 iOS 能力未测。 | 抽取有界接收器（小文件内存、OPFS/直接写盘按能力），输出明确完成状态与可导出句柄；大文件首版可按文件导出，ZIP、预览、原生分享逐项适配，不再默认整批聚合。L；量测峰值、队列上限、对象 URL 回收、磁盘满/取消清理。 |
| TX-02 / 高（错误完成与可靠性）/ 静态确认 | [分片接收](<public/scripts/network.js#L619-L635>)忽略 0 字节，空文件的 header 不触发完成；[完成](<public/scripts/network.js#L641-L651>)先发完成帧再查大小和名称；分片越界检查发生在写入 digester 后，abort 不完整；`partition` 分支把消息对象传给预期 offset 的处理器，对端没有验证偏移（[ACK](<public/scripts/network.js#L503-L538>)）。[RTC send](<public/scripts/network.js#L903-L906>)无 readyState/背压，读取只监听 load，无统一失败/超时。 | 先用状态机定义 pending、accepted、receiving、verified、committed、failed/cancelled；显式处理 0B 与消息顺序，写入前验证元数据与边界，ACK 校验单调偏移。发送按 `bufferedAmount` 高/低水位，接收以写入能力限制未确认字节；异步处理串行，不让 `onmessage` 推进越过写入。M/L；测慢写、空文件、低水位恢复、取消/超时，双方不得误报成功。 |
| TX-03 / 中 / 静态确认及平台待验 | [SW 只覆盖受控 HTTP 请求](<public/service-worker.js#L169-L205>)，不会拦截 DataChannel 或 OPFS 操作。所有同源 POST 都被当前代码送进分享解析；[Share Target](<public/manifest.json#L74-L86>) → [SW `formData`/`arrayBuffer`](<public/service-worker.js#L228-L262>) → [页面全局 `getAll/clear`](<public/scripts/ui.js#L2675-L2695>)仍是另一条全量缓冲路径，事务未以批次完成为准，且有未明确终结的异常路径。缓存更新会二次 `fetch`，[激活](<public/service-worker.js#L208-L225>)删除同源所有非当前 CacheStorage 项，[排除](<public/service-worker.js#L138-L144>)仅按相对字符串匹配。 | 第一版保持数据流在 DataChannel/接收器，不用 SW/CacheStorage“透传”。若未来用合成 HTTP 下载路由，限定方法和路径，排除缓存与重复读取，隔离缓存前缀；Share Target 单改批次/提交和清理，不借它存续传状态。M；验证离线壳、更新、配置不缓存、分享事务异常及两标签隔离。 |
| TX-04 / 中（新能力前提）/ 当前未实现 | [关闭与重连](<public/scripts/network.js#L849-L887>)和 [peer 移除](<public/scripts/network.js#L1136-L1144>)只管理连接，没有跨会话的传输 ID、经确认偏移、校验器与恢复协商。当前大小/名称检查不证明内容完整；本轮 Node 对照摘要不是产品功能。 | 新旧 peer 协商版本/功能后再启用新帧。接收侧对同一字节流做增量 SHA-256（原生 `SubtleCrypto.digest` 并非流式接口，优先本地 Worker 和可审计的增量实现），全文件摘要、字节数和文件标识一致后才完成；摘要不是对端身份认证。L；已知向量、不同切分、独立源摘要、损坏/中断、混版回退。 |

**分阶段建议（本轮不实施）**

1. **先固定旧协议和背压。** 业务保持 WS 回退关闭；收敛取消/超时、0 字节、异常、ACK 与完成语义。若保留上游回退能力，控制帧双端分派/协议兼容另测，不为了兼容而开启目标部署回退。
2. **再做有界落盘。** `showSaveFilePicker` 在支持的安全上下文内由真实用户点击调用：在接收确认流程安排选择保存位置，或先写 OPFS 再由用户点击导出。现有 [500ms 自动点击](<public/scripts/ui.js#L1058-L1066>)和配对自动接收不能代替瞬时用户激活。先准备 sink 再向对端接受；无 API、拒权、磁盘满、撤销、后台挂起分别有明确结果。OPFS 受来源隔离、配额及网站数据清理影响，不是用户可见的永久下载；若采用同步 access handle，将其放在 Dedicated Worker，不放在 SW。新增 Worker/资源同时检查页面加载、SW 预缓存版本与旧版客户端。旧 UI 仍需小文件 `File`、移动分享及大文件降级的兼容约定。
3. **再引入协商的增量校验，最后才做续传。** 摘要进版本化控制协议，错误不得确认完成。续传需要稳定的 transfer/file ID、双方声明的内容标识、按实际提交的字节 checkpoint、配额/过期/垃圾回收、多标签互斥、已确认偏移和控制帧幂等；进度不等于持久提交。检查点允许使用能证明提交的写入/flush 或 close，并在元数据事务提交后确认；恢复时按截断/重读重哈希策略验证本地已有数据，不能用文件名/大小或未经验证的偏移继续拼接。

## 5. 工程成熟度、验证与未知项

| ID / 级别 / 状态 | 证据与影响 | 建议验收 / 工作量 |
|---|---|---|
| ENG-01 / 中 / 静态确认 | [包声明](<package.json#L7-L22>)只有 start/生产 start，Node `>=15` 却低于锁定的 [express-rate-limit 7.5.1 所需 Node >=16](<package-lock.json#L290-L299>)；[启用 engine-strict](<.npmrc#L1>)。锁为 v3，有依赖完整性；直接锁定 Express 4.22.3、express-rate-limit 7.5.1、ua-parser-js 1.0.41、unique-names-generator 4.7.1、ws 8.23.0。Docker 固定 Alpine tag，但非 digest、APK 安装未钉 Node/npm；无 `USER` 指令，不假定容器以非 root 运行。 | 制定实际支持的 Node LTS/npm 版本并锁构建输入；可复现镜像、非 root、锁文件一致性和启动用例作为交付门槛。M；未做联网 CVE 扫描，不判定依赖无漏洞。 |
| ENG-02 / 中 / 静态确认 | [CI](<.github/workflows/docker-image.yml#L14-L29>)只对 master Push/PR Docker build，不覆盖 `dev-custom` 门禁；[标签推镜像](<.github/workflows/github-image.yml#L14-L28>)及 [CLI ZIP](<.github/workflows/zip-release.yml#L14-L36>)有写权限和发布副作用，后者 checkout 浮动到 `master`；[Dependabot](<.github/dependabot.yml#L6-L19>)更新依赖不等于功能/安全验收。无 lint/test/build npm 脚本、独立测试目录或安全披露文档；README 提 BrowserStack，不是本分支可见的回归门禁。 | 先加无发布副作用的质量门禁：语法、锁定安装、HTTP/WS smoke、防御策略、浏览器点对点；发布前再验镜像、CLI 和运行用户。M。 |
| ENG-03 / 中 / 源码与打包配置不一致 | [根 LICENSE](<LICENSE#L1-L6>)是 GPL v3，[package 声明](<package.json#L11-L12>)与[锁文件](<package-lock.json#L6-L10>)却是 ISC；[Docker ignore](<.dockerignore#L1-L9>)排除独立第三方许可目录；[CLI 发布](<.github/workflows/zip-release.yml#L25-L36>)只打 CLI 目录，未见复制根许可。镜像 COPY 根 LICENSE，但 About 尚未提供指定溯源说明；未产出镜像/ZIP，因此不直接下法律结论。 | 维护者核对适用 SPDX 标识、源码供应与第三方通知。在构建产物内实际检查，不改根 LICENSE/作者版权；不把修改 npm 元数据混入狭义品牌改造。S/M。 |
| ENG-04 / 中 / 静态确认，使用影响待测 | [样式/脚本加载失败](<public/scripts/main.js#L132-L165>)缺 reject/兜底；[OG/Twitter 图片](<public/index.html#L35-L36>) 和 [通知图标](<public/scripts/ui.js#L2507-L2518>)分别引用不存在的 512 和 128 透明 Logo 路径，仓库实际为 [白色透明 Logo](<public/images/logo_transparent_white_512x512.png>)；这是文件断链，不代表生产响应必为 404（Express 对静态未命中 [301 回根](<server/server.js#L57-L59>)）。[预缓存](<public/service-worker.js#L32-L81>)未含已启用的 `pt`，有 `hi` 同为未预缓存但本身未启用。在线加载成功后相应资源才可能被补缓存。 | 增静态引用和离线 locale 门禁；对初始化失败提供可重试反馈，更新不依赖盲清缓存。S/M；首访离线、故障恢复、中英文/葡语、旧 PWA 与相同 URL 的品牌资源更新。 |

**文档与实际部署差异：** [README](<README.md#L42-L71>)的上游 TURN、复杂网络和自动下载不适作本项目上线承诺；[部署指南](<docs/host-your-own.md#L3-L18>)对跨网 TURN 的概括也不等于没有 TURN 就一定不能跨网，真正条件是 ICE 直连候选对可用。其 [示例](<docs/host-your-own.md#L104-L116>)仍有历史 `WS_SERVER`，源码读取 `SIGNALING_SERVER`；[Windows 环境变量例子](<docs/host-your-own.md#L239-L248>)没有按 PowerShell 分开设置。标准 [Compose](<docker-compose.yml#L1-L16>)会用第三方 `latest`，另有 [coturn Compose](<docker-compose-coturn.yml#L7-L29>)，两者均不应当作目标部署实物。PWA [清单](<public/manifest.json#L28-L31>)无显式 `id`、`start_url` 为 `./`，而 [分享 action](<public/manifest.json#L74-L86>)指向 `/`；若部署到子路径，需单测，而不是通过根路径的测试外推。开发 Compose 会启动证书创建、映射端口，[配置](<docker-compose-dev.yml#L17-L34>)只适合单独授权使用。相对应用根路径和服务端未知路由重定向也需要在代理下验证，不能只用首页 200 判定健康。

**已执行与结果。** 环境：Windows NT `10.0.26300.0`，PowerShell `5.1.26100.9818`，Node `v24.18.0`，npm `11.16.0`，Git `2.51.1.windows.1`。

| 命令或方式 | 状态与解释 |
|---|---|
| `git branch --show-current`、`git rev-parse HEAD`、`git status --short --branch --untracked-files=all`、`git diff --stat` / `--cached --stat`、`git diff --check` | 开始干净；`git diff --check` 退出 0。未执行会改变 Git 状态的操作。 |
| `node --check`，递归 `server` 与 `public` 的 `.js` | 19 个文件，0 失败；语法检查不是运行测试。 |
| Node 只读 `JSON.parse` + SW/manifest 本地路径检查 | 退出 0，解析 56 个 JSON（含 52 个语言包）；清单 78 个 precache 条目和 12 个 manifest 资产引用全部存在。`hi.json`、`pt.json` 不在 precache；OG 图片不属于此通过项，已另行盘点。 |
| Node 内存 fixture（加载真实 `FileChunker/FileDigester`，替代浏览器 `FileReader`；合成 `1,100,000` 字节）及 helper 断言 | 首次退出 1，原因是审计替身未在 `event.target.result` 上提供结果；修正替身后退出 0。18 块，唯一中间分区 `1,024,000`，尾块 `12,000` 字节，名字/大小/测试端 SHA-256 逐字节对照通过；随机字符串格式与本进程同值标识通过。这不验证真实 DataChannel、UI、应用级 SHA-256 或攻击样本。 |
| 隔离临时目录：`npm ci --offline --ignore-scripts --no-audit --no-fund --fetch-retries=0` | npm 退出 1，`ENOTCACHED`（`vary@1.1.2` 的 tarball 未缓存；不等于锁损坏，也不是出网失败）。没有在仓库安装依赖；`npm ls` 未运行，临时目录已清理。 |
| `npm start -- --localhost-only`（端口 3000；`WS_FALLBACK=false`、`SIGNALING_SERVER=false`、`DEBUG_MODE=false`） | npm 退出 1，`ERR_MODULE_NOT_FOUND: express`，未监听；事前/事后均无 3000 监听者。本轮没有 `GET /`、`GET /config`、WS 握手或浏览器功能验收。应用未启动，不会将默认 STUN 配置交给浏览器。 |
| 未执行：联网安装、`npm audit`、容器 build/Compose、发布、外部 API、真实网络/客户端联调、恶意消息或爆破验证 | 安装缓存不齐、无 npm test/build 脚本、容器构建需依赖仓库外镜像源；契合本轮授权边界。未读取生产配置/凭据，不把未跑项目记为通过。 |

**后续关键验收矩阵（未执行）：** 先备齐锁定依赖，在只回环的本地验证环境用 `iceServers: []` 的独立临时配置，先跑 HTTP/WS 和房间/代理授权的防御契约，再用两个独立浏览器上下文跑发现、配对、公共房、Unicode 文本和文件。验证 `0/1/63,999/64,000/64,001/1,024,000±1` 字节、单/多文件、取消、超时、慢写、权限/配额、网络断开/关闭/刷新、更新、混版；桌面 Chromium/Firefox 和 Safari/iOS、Android 分开记录 API 有无和处理结果。无 TURN 的真实跨网可达率与大陆访问、国内 STUN、HTTPS/WSS 和低配机容量需另行授权实测，不从回环结果推断。

**结束快照：** HEAD 和分支保持不变；项目差异仅为本审计报告，业务、样式、依赖、许可证与 Git 暂存区不变。本轮未保留验证临时文件。

**待决策与优先级：** 公开上线前先把 `SEC-01`、`SEC-02`、`SEC-03/04` 和 `EXT-01` 做成可验收的安全/部署门槛，并把对应功能未测的条件列明。品牌定稿、About 版权文案及动态标题/截屏/CLI 是否纳入需确认；真实域名、VPS 和代理配置未知。先不拆大模块、不改 IndexedDB 标识、不启用 TURN 或 WS 回退；ZIP 流式、跨版本断点、客户端导出方式要等协议、容量及浏览器矩阵有可测边界后再决定。审计报告不授权上述修改。

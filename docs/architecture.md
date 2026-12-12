# 当前架构与维护边界

这里描述当前仓库的实现与边界。首次接手的历史证据从[任务索引](tasks/INDEX.md)定位；共享状态与恢复规则见[协作入口](../AGENTS.md)。开发命令和部署配置见[开发说明](development.md)。

```text
页面 A/B ── HTTP(S) ──> Express：静态应用、GET /config
页面 A/B ── WS(S) ────> Node 信令：发现、房间、配对、SDP/ICE
页面 A   <═ WebRTC DataChannel：文件、文本及传输控制 ═> 页面 B
系统 Share Target → Service Worker → 本机 IndexedDB → 页面发送入口
```

| 模块 | 契约、依赖方向与变更注意 |
| --- | --- |
| [入口](../server/index.js)、[HTTP](../server/server.js) | 入口读配置并组装 Express 与 WS。静态应用和 `GET /config`（可选信令主机、关于按钮）供浏览器启动；`GET /sitemap.xml` 按请求携带的公开来源生成只含站点根的单条 sitemap（反向代理须转交公开 Host 与 `X-Forwarded-Proto`，后者仅在配置 `TRUST_PROXY` 后读取）；`GET /robots.txt` 用同一来源生成抓取策略并附绝对 `Sitemap:` 行，它是部署实例自带、唯一的 sitemap 发现通道（来源不可用时仍返回 200 与策略行，不返回错误，避免改变整站抓取语义）；`GET /` 与 `/index.html` 在静态挂载前按同一来源替换应用壳里的 canonical、`og:url` 与 JSON-LD `url`（来源不可用或壳不可读时回退文件中的默认值）；`/ip` 仅调试模式且 HTTP 限流打开时可用。没有前端编译步骤。 |
| [信令](../server/ws-server.js)、[Peer](../server/peer.js) | WebSocket 收发 JSON，维护 IP、临时公共房及配对秘密房，从进程内状态产生 peer 列表与事件，并转发 SDP/ICE。初次连接下发 `ws-config`（RTC 配置、WS 回退开关）；不依赖文件存储或账号数据库。房间按房型以 `Map` 分别存储，公共房号、秘密和短码先校验格式；转发、删除与轮换校验真实成员关系，信令只带白名单字段并限制长度。配对码 5 分钟过期、单次消费；同一连接连续五次有效六位输入未命中时，作废本连接未使用的码并关闭该连接，不撤销已建立的配对。来源与全局加入限额、每来源未决上限有界；来源 IP 由 `TRUST_PROXY` 统一解析（N 必须与实际可信跳数一致），未配置时忽略转发头，IPv6 限流键按 /64 聚合，发现房仍按完整地址。共享短码不是账号身份；服务端重启会清空临时配对状态。修改协议需考虑老 PWA 和 Android 兼容客户端。 |
| [页面启动](../public/scripts/main.js)、[本地化](../public/scripts/localization.js)、[UI](../public/scripts/ui.js) | 页面先加载语言、主题和本地资源，再通过事件驱动连接层。翻译键、事件和用户激活是边界；修改 UI 不应把浏览器权限或落盘状态转嫁给信令。`index.html` 的静态 `<html lang>`、`<title>`、`<meta name="description">` 与 JSON-LD 是抓取默认值（英文，单一语言），语言包应用后本地化层把 `lang`、标题和描述改为当前渲染语言；只有带 `document-titles.page-*` 的语言包覆盖默认值，缺项静默回退。 |
| [客户端网络](../public/scripts/network.js)、[NAT 启发式](../public/scripts/nat-type.js) | WS 客户端及 peer 管理把信令交给浏览器 RTC。网络信息变化时先等待服务端心跳，静默才以同一 peerId 静默重连，不发送硬断开；页面隐藏仍硬清理。发送受 DataChannel 水位和分区确认限制；接收接受后才开传，分区逐块写入再确认。小批次由 UI 下载／分享；大文件写用户选择的磁盘路径或由 [写入器](../public/scripts/stream-writer.js) 暂存 OPFS，较大批次 ZIP 输出也写入 OPFS。双方支持时在最终提交前逐文件增量校验 SHA-256；旧 RTC 对端仍可发送文件，新接收端提示未校验。使用支持持久断点的 OPFS 时，双方同意后在 DataChannel 交换文件指纹、检查点偏移和前缀摘要；重新选择原文件可从一致的前缀继续。NAT 徽标只根据同一连接中不同 STUN 的映射端点做客户端启发式，不宣称精确 NAT1～NAT4，也没有 TURN 中继。WS 回退默认关闭，且不是 ICE 失败后的自动兜底。 |
| [持久化](../public/scripts/persistent-storage.js)、[Service Worker](../public/service-worker.js)、[PWA 清单](../public/manifest.json) | 本机 IndexedDB 存配对与系统分享暂存，Storage API 存偏好和标签/会话信息。[续传管理](../public/scripts/resume-manager.js) 另用同源 `pairdrop_resume_store` 和独立 OPFS 目录，不迁移旧配对库；先落盘再提交偏移与版本化哈希上下文，同一文件指纹只允许一个续传写入者，断点保留 24 小时。SW 缓存应用壳、接 Web Share Target POST，不接管 DataChannel。预缓存分两层：install 只缓存应用壳与默认语言包（`lang/en.json`），其余已启用语言在 activate 后按顺序后台补入，并在首次取用时由 fetch 处理器缓存；两层合起来仍覆盖 `relativePathsToCache` 的全部声明，背景补入不阻塞接管与旧缓存清理。带配对、公共房或分享参数（`pair_key`、`room_id`、`base64text`、`base64zip`、`share_target`）的同源请求不读写运行期缓存，只按原 URL 取网；应用壳导航取网失败时才可回退到精确的、无查询串的预缓存页面，且不写入该链接。匹配使用完整请求键，不启用 `ignoreSearch`。[OPFS 下载](../public/scripts/worker/opfs-download.js)用独立于普通缓存的同源单次附件流，只服务本机已接收的暂存文件，读取期间持有共享锁；源流读完、且应用无待完成的分享等操作后，页面才自动释放文件。流失败或普通 Blob 下载不以固定秒数作完成依据。改名字、域名、缓存版本或路径须考虑同源数据和已安装版本。 |
| [CLI](../pairdrop-cli/pairdrop)、[Docker](../Dockerfile) | CLI 将本地 ZIP/Base64 或剪贴板内容交给浏览器，不实现传输协议。发送前必须配置实例地址，未显式确认的旧上游默认地址会被拦截；Docker 构建后拷贝静态应用并运行 Node。发布用的镜像、CLI 与本地候选是不同产物。 |

目标部署为 Nginx 前置 HTTPS/WSS、Node 仅回环可达、`WS_FALLBACK=false`、挂载指定 STUN、不部署 TURN；不是已实测生产配置。若无可用 ICE 直连候选，发现成功也不能发送。服务器仍处理连接和信令元数据；不要把无服务端文件持久化描述为无信令观察面。尚未修复的安全问题从[任务索引](tasks/INDEX.md)定位历史审计。

维护时先沿既有入口、调用者、协议与存储验证行为；依赖方向、公共接口或跨任务长期决策变化时同步更新本页，必要时创建 ADR。细节与验证结果留在相应任务，不复制到长期文档。

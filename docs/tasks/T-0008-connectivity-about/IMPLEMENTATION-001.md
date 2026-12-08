# T-0008 IMPLEMENTATION-001｜信令恢复与关于页本地化

2026-12-07（Asia/Shanghai）｜主开发 Agent｜[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)。基准 `9540077ad15db0ec79df5ba733545ca68f78edf1`（v1.11.4）；`D:\project\WispDrop` / `master` 未提交候选。此报告只覆盖本轮候选的实施和本地自检，不是独立审查、最终验收或发布记录。

## 复现与根因

| 问题 | 本轮证据及结论 |
| --- | --- |
| 1. 中国大陆不使用代理时不显示设备 | 真实故障未复现；没有受影响实例的脱敏链路记录。代码和回环分别验证了三层：`/config` 和 WebSocket 必须可达；[信令服务](../../../server/ws-server.js#L505-L539) 按服务端判定的客户端 IP 匹配自动发现房（配对码和公共房是另外的房型）；[页面](../../../public/scripts/ui.js#L94-L123) 先缓存 `peers`，收到 [RTC DataChannel 打开事件](../../../public/scripts/network.js#L1093-L1104) 才渲染卡片。STUN 不参与 IP 分房或配对码的校验；它不可达时若没有其他可用 ICE 路径，仍可能出现「信令已发现、页面无卡片」。回环禁用 STUN/TURN 仍成功发现和传输，不能用来证明境内 STUN 可达。`RTC_CONFIG` 已能传递多个 ICE URL，默认 Google STUN 自本地上游分叉以来未变；本轮不引入默认第三方端点或应用层轮询。 |
| 2. 关闭代理后持续离线，刷新不恢复 | 本地确定复现等价触发：配置/信令仍可达，但把浏览器 `navigator.onLine` 固定为 `false`。原代码初启不开 WebSocket（0 次尝试），断线后计时器也不拨号，没有 `online` 事件时永久失去恢复机会。另确认：配置完成前的网络事件引发 `TypeError`；代理式临时 200 HTML 响应引发 `SyntaxError`、请求不再重试；可见性监听使用不正确的属性检测；旧断线延时会让事件次序变为「已连接 → 断线」。这些是可复现的客户端故障，不能据此断定用户实际代理、DNS 或 WSS 的具体故障。 |
| 3. 关于页描述不随语言变化 | 原 HTML 的基线、署名和中文简介没有翻译键；[本地化实现](../../../public/scripts/localization.js#L121-L138) 只处理带翻译标记的元素。稳定复现原页面 3 项中 0 项接入该管道。 |

## 实施与影响

- [信令客户端](../../../public/scripts/network.js#L12-L113) 在已加载配置、页面未离开且无进行中的连接时允许拨号，不把浏览器在线提示当作端点可达性。保留原自动重试间隔总计 1.1 秒；[关闭事件](../../../public/scripts/network.js#L291-L340) 先发布断线，再由一个计时器重试；旧套接字事件不影响当前套接字。恢复前台或 BFCache `pageshow` 可以开始连接，`pagehide` 取消信令重试。`/config` 沿用单请求、1 秒重试，对传输失败、非 200、无效 JSON/对象统一恢复；无效响应体不写日志。迁移到标准 Page Visibility API，去掉[未用的旧探测](../../../public/scripts/util.js#L40-L44)。
- [连接状态提示](../../../public/scripts/ui.js#L2862-L2890) 不在已有信令连接时展示浏览器误报的离线；等待实际 WebSocket 打开才清除初始离线提示。4008 配对限制提示及恢复行为保持不变。没有新增心跳、超时、对端自动降级或配对动作重放。
- [关于页](../../../public/index.html#L718-L738) 将基线、GPL 署名和功能简介接入已有翻译。本轮提供[英语](../../../public/lang/en.json#L118-L129)、[简体中文](../../../public/lang/zh-CN.json#L118-L129)、[繁体中文（香港）](../../../public/lang/zh-HK.json#L112-L124)与[繁体中文（台湾）](../../../public/lang/zh-TW.json#L112-L124)；其他语言缺键时按既有逻辑回退英语。静态兜底也使用英语，链接和上游署名事实不变。缓存世代 `.13` → `.14`（[Service Worker](../../../public/service-worker.js#L3)），沿用原预缓存与激活清理规则，无数据迁移或强制刷新。
- [部署说明](../../host-your-own.md#specify-stunturn-servers) 新增多 STUN URLs 示例和三层排查顺序；[本地开发说明](../../development.md#环境与命令) 记录常设与浏览器回归。服务端、锁文件、公共信令协议和默认配置未改。未发布候选可撤回本轮差异；如后续正式发布再回滚，需使用相应静态资源版本重新走既有缓存世代更新，不清理用户站点数据。

## 自检证据

Windows；Node 24.18.0 / npm 11.16.0；已安装 `express@4.22.3` 和 `ws@8.23.0`，未重新安装。Chromium 为本机 Chrome 158.0.8127.108，两套临时 profile；HTTP/WS/CDP 仅回环、仅同一主机 ICE 候选，无外部 STUN/TURN 请求。

| 命令 / 夹具 | 实际结果 |
| --- | --- |
| `node --test dev/checks/connectivity-about.test.mjs` | 最终 8 项在仅含基准源码的隔离目录中 1 过、7 按预期失败，测试进程退出 1；4008 保持提示基线通过。最终候选纳入 `test:check` 后 8/8。 |
| `npm run check` / `npm run test:check` | 均退出 0；28 JS、56 JSON、170 资源引用、0 问题；36/36。覆盖静态缓存配置、定向事件/定时器、文案与语言回退。 |
| `npm run test:security` | 10/10，退出 0；含配对单次性、失败限制、可信来源 IP 分房。 |
| `node --test 'dev/checks/*.test.mjs'` | 工作区 123/126，退出 1。受影响检查均通过，包含真实 Node 入口的多 STUN URL 配置原样下发及 `ping`/`pong`；该探针使用合成 WS，不联系所列 `.invalid` 地址。失败仅为三个未修改的 CLI 用例：Windows 工作区该脚本为 CRLF，默认 Bash 报 `set: -\r: invalid option` 等。`git ls-files --eol` 证实 Git blob 为 LF；隔离导出两份未改动的 Git blob 并按文档指定 Git Bash 后，CLI 3/3、退出 0。未改 CLI 或工作区换行策略。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume` | 退出 0（87.5 s）。初始双端发现、双向 Unicode、小文件下载校验；关闭一个实际 WS 并固定该页 `onLine=false`，观察新连接及再次收到 IP 房 peer；缓存页面刷新仍可发现、离线提示被替换；英/简中/两种繁中及法语回退通过。微信/QQ UA 夹具、OPFS/ZIP、流式校验和 500 MiB 续传也通过。没有切换系统真实代理。 |
| `git diff --check` | 退出 0；Git 对一个文件提示将来可能转换行尾，无空白错误。 |

## 候选绑定与遗留

19 个非任务目录路径（18 已跟踪修改、1 个未跟踪测试），内容指纹 SHA-256 `e7723f7a10cb4c9fc0007377c931cc24241ebd011137491eebff7321d83a67d8`。复算：取 `git status --porcelain=v1 -z --untracked-files=all --no-renames` 的非空原始条目，排除本任务目录，按完整条目字典序排序；每项拼接「原始条目 + TAB + 对应工作区文件原始字节的 SHA-256 小写十六进制」，以 LF 连接（末尾无 LF），再作 SHA-256。原始条目前 3 字符为状态和分隔符。未提交代码和记录不会自动出现在其他 worktree。

- AC-001 已确认机制与配置通路，**中国大陆无代理故障根因待实网证据**；不能排除站点或信令不可达、代理改变 IP 房、ICE 候选不足。没有确认默认 STUN 受阻，也未触达真实接口或生产配置。只做了本地信令恢复和排查说明，未宣称根治问题 1。
- AC-002 / AC-003 本地通过。尚未验收真实系统代理开关、半开且浏览器未发关闭事件的 WS、跨浏览器/移动端和已安装旧 PWA 的现场升级；未运行 Docker 或托管 CI。历史任务证据仅用于界定行为，不替代本候选测试。未提交、未合并、未推送、未发布。

# T-0005｜IMPLEMENTATION-003：R-008 下载源生命周期

- 实施者：主开发 Agent `lead`。时间：2026-12-05（Asia/Shanghai）。依据 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md) 的 AC-007，以及负责人本轮批准的 [D-007](DECISIONS.md#L3)。原 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 和 [REVIEW-002](REVIEW-002.md) 原文保留，绑定修复前的 `f0ef8d09381aaaf7469c4c68d968cd5941d453acca41f6d624703509b630b13d` 候选。第 003 份报告新增 R-008 的实际改动和复验，不覆盖前轮证据。
- 工作区 `D:\project\WispDrop` / `dev-custom`；HEAD `75878c8cbe75171e23c94584cf329bacc56f5f4f` 不变。候选是此工作区的**未暂存、未提交差异**，附录绑定其代码、测试和相关资料。不新增提交、推送、合并、发布或部署。只检出 HEAD 或访问其他 worktree 不包含本候选。

## 实际改动

- [现有 SW](../../../public/service-worker.js)在普通网络、预缓存、Share Target 分支之前拦截同源、注册范围内的短时单次附件地址。[SW 下载模块](../../../public/scripts/worker/opfs-download.js)只读取两个受限的 OPFS 应用命名空间，校验临时来源、字节数和修改时间，在浏览器请求数据时读至多 64 KiB，不预读整文件；禁止缓存及 HTTP Range 消费，未登记／重复／其他已知发起者请求不走 Express。只在完整交付数据并释放 Worker 共享锁后发 `drained`，Worker 不删除文件。握手/未请求的短期超时只撤销登记，**不是数据读完或活动回收计时**。
- [页面桥接](../../../public/scripts/opfs-download.js)用 MessageChannel 等 SW 就绪，再自动发起原生附件导航。[接收界面](../../../public/scripts/ui.js)只在确知完整源读取且应用内不再分享／打包时回收 OPFS。关闭结果窗口不取消正在读的原生下载。读失败或取消时保留暂存；如结果已被关闭，当前页面将它排回结果队列但不盲目重启。浏览器控制器替换不会冒充读完。未能观察到下载是否启动或完成的 Blob 兜底，在当前文档保留源、URL 和可用锁；不再在关结果窗口后 60 秒删除 OPFS。原小文件内存 URL 延迟处理不受影响。
- [写入器](../../../public/scripts/stream-writer.js)把已完成文件的独占写入锁无间隙交接给页面共享读取锁；SW 另持同名共享锁，删除须独占。有效断点流程不变；同名指纹的 `.part` 没有断点记录时可能仍是已交付暂存，[续传管理](../../../public/scripts/resume-manager.js)保留它并回到独立临时文件，不覆盖在读数据。原 `files-received` 事件保留向后兼容字段，仅加已完成输出的内部引用。保留接收确认、SHA-256 校验、直写与现有 WebRTC 分片/恢复协议。缓存世代 `.5` → `.6`，新增页面桥接和下载 Worker 都在清单内；未改服务器、依赖清单、根许可证及原作者版权。

## 验证证据

环境：Windows、Node `24.18.0`、Chrome `158.0.8127.108`；HTTP/WS/CDP 仅回环、WebRTC 同机候选，不使用公网 STUN/TURN。所有夹具是合成数据。

| 命令 / 验证 | 真实结果 |
| --- | --- |
| `npm run check` | 29 JS、56 JSON、177 资源引用，0 问题。 |
| `npm run test:check` / `npm run test:security` | 24/24、10/10，退出 0。 |
| `node --test dev/checks/loopback-start.test.mjs dev/checks/opfs-download-page.test.mjs dev/checks/opfs-download-worker.test.mjs dev/checks/receive-ui.test.mjs dev/checks/resume-manager.test.mjs dev/checks/resume-timeout.test.mjs dev/checks/stream-writer.test.mjs dev/checks/transfer-flow.test.mjs` | 71/71，含实际 Node 启动、拒绝/取消/换 Worker、空文件/短读、慢速消费无活动计时、共享锁/非 OPFS 路由，以及前序状态机回归。 |
| `node dev/checks/browser-loopback.mjs --download-lifecycle` | 退出 0，97.4 s。51 MiB = 53,477,376 B。原生下载实际收到数据后取消，OPFS 源保留，重试使用新地址。受测 Chromium 实例的 Worker 通过 CDP 延缓实际 OPFS slice 读取，不改产品源码；关闭接收结果后 **61.025 s**，原生下载仍 `inProgress`，OPFS 文件存在且读量从 37,355,520 增至 37,421,056 B。关闭结果后 **87.937 s** 完整原生下载、自动释放和磁盘 SHA-256 一并通过：`cdcddb53236ca76cfa5720efd1e9d41f649fb7626da7d23f2180a61acbd9c8d7`。 |
| `node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume --resume-review` | 退出 0，117.5 s。50/51 MiB 单文件及大 ZIP 确认来自真实 OPFS，结果界面仍打开时在源读完后释放；500 MiB 接收端刷新后保持 262,144,000 B 断点并只发送同等长度尾部；清除 IDB/OPFS，下载 SHA-256 `bbc21746d1120dde34f0a0649d33809cd0908acc8cc2bb7cc758ae03c344e597`。微信/QQ、旧基线互传、验真、保存选择器替身、发端刷新、文件变化和真实取消回归均通过。 |
| `git diff --check`，历史原件与候选清单复核 | 退出 0；保留前序报告和两轮审查原件，无暂存或提交。 |

专项和全量均使用 [浏览器夹具](../../../dev/checks/browser-loopback.mjs)，其文件 SHA-256 `d5964c781fc37e20d3893bd93c871f78576c4ba02dd1d689c40d65f6acc7e24f`。测试通过浏览器原生下载观察磁盘结果，不把应用的「已交给浏览器」状态当作磁盘确认。R-008 为 `FIXED_PENDING_REVIEW`，未签发独立验收。逐项台账见 [FIXES](FIXES.md)。

## 限制与复审重点

- **源读完不等于最终落盘**。浏览器仍可在接收最后一块后因磁盘/目标异常失败；界面只说明数据已交给浏览器，默认不为这种事后失败保留一份附加副本。取消或源流未完整读取时才保留并允许重试。
- 页面或 Worker 被强行终止后，可能没有完成通知；源保守保留，之后按既有可确认所有权的过期清理处理。当前没有跨浏览器重启的下载列表；不支持安全锁的暂存不由其他标签自动扫除。当前无普通网站级最终保存通知，也没有绕过浏览器拦截自动下载的设计。
- 未实测 Firefox／Safari／移动端、已安装 PWA 升级、断电或浏览器进程强杀；未重采新的 128／500 MiB 进程内存，前序数值仍属于 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 和 [REVIEW-002](REVIEW-002.md) 的候选。没有运行 Docker 或托管 CI。独立复审优先核对慢下载、读取失败/取消、锁交接、同源能力 URL 与非缓存路由和兜底保留；本报告不是验收或发布授权。

## 未提交候选指纹

相对 `75878c8`，在 `public/`、`server/`、`dev/checks/` 及下列用户/开发/分发文档、内存证据范围内取改动路径及未跟踪文件；不含动态任务文档、索引和历史审查原件。按下列顺序（PowerShell `Sort-Object -Unique`），每行 `git hash-object --path=<路径>` 内容 ID、两个空格、路径，以 LF 结尾。累计候选清单 SHA-256：`93b4cd482a1c3918bfa6cf952d8c37a744409c8a423a1f19101eeb6902dec721`。

```text
304fa4b3e6382cac971338bfec19524e5e0ab4f3  dev/checks/browser-loopback.mjs
2b77afd0ba2af5eb114e9435919564f2a926ea3d  dev/checks/browser-memory.mjs
bd29567069d8f83f45e227a1d3d005ca8218cfc0  dev/checks/opfs-download-page.test.mjs
7dd14a907705129e506183295cc7715cbe1b78ff  dev/checks/opfs-download-worker.test.mjs
f65ba5c5fe54da56780e83008c7c7ba661018d4f  dev/checks/receive-ui.test.mjs
33dfa8429bde2fac3101346f377da101a7443aab  dev/checks/resume-manager.test.mjs
2246b325af723205382497fece5ba9daa098aa9a  dev/checks/resume-timeout.test.mjs
47f66c5871cc25537fe55b357472f7b70575b0fb  dev/checks/stream-writer.test.mjs
733a97a59ac196e7eaaff44deca0990e3f05a03c  dev/checks/transfer-flow.test.mjs
22ca7fcdceaf66bce55766b674d5435d32222994  docs/architecture.md
6b54ef3e0f0002dbe893a7496e1b4930c96be2d6  docs/development.md
2aca198788d869fcdc2c67d9790ea291e313874a  docs/faq.md
efe3a60d3be2c6f4f503e3ec59c7938bb77e51e3  docs/tasks/T-0005-resilient-transfers/evidence/TEST-001-browser-memory.json
dfb5624bc84a9452dbfa88f8f6a48af31f8bee3e  public/lang/en.json
bca2410d38bad33db0a5f9485cd30cf3b3a27e33  public/lang/zh-CN.json
cf4c2a524d3d3ea02eff8858017db3c62c9170b5  public/scripts/main.js
6695dd6956fe94161534c5266425103d80af55f2  public/scripts/network.js
a7c1e5184f8f0a150a2b95cebe5fee4498a06487  public/scripts/opfs-download.js
a5487a1c86a16a217550980d5dd522b0d3392b9a  public/scripts/resume-manager.js
e03ca83ef11d6597bee01f402c91144afc449726  public/scripts/stream-writer.js
2f3764b6daf24243133fce4c4d488c4c3da030a2  public/scripts/ui.js
3c33b615cd6cd6a3e8bf3022bf4bb46516e68298  public/scripts/worker/opfs-download.js
690db6aebc93c6e5f9ecbb48a5a75c88c9d18507  public/service-worker.js
4371773afc97147663631bf1d9f8fdfc007811cf  public/styles/styles-deferred.css
169c1eb0f1bdc98b831a0ba638f5425ee3dea241  THIRD-PARTY-NOTICES.md
```

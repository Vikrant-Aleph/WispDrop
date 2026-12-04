# T-0005｜进度与验证证据

工作区 `D:\project\WispDrop` / `dev-custom`；基准 `cb994241f604f199a8244e578c91b9df4b0cb909`。2026-12-05（Asia/Shanghai）批准后复核工作区、暂存区无差异；纳入任务编号与正式文档后仅本工作区可见，直到提交。授权见 [TASK](TASK.md)。

| 工作项 | 当前状态 | 候选／证据 |
| --- | --- | --- |
| W-001 信令、国内浏览器与本地化 | DONE | 阶段 1 通过自检和真实启动；提交以 `feat: signaling security and CN browser guard` 为准。 |
| W-002 背压与落盘 | DONE | 基于 `c4b2cf4`；自检和真实启动通过，提交以 `feat: WebRTC backpressure and OPFS/disk streaming` 为准。 |
| W-003 流式验真 | DONE | 基于 `07cd0f0`；自检与真实启动通过，提交以 `feat: streaming SHA-256 verification` 为准。 |
| W-004 续传与最终自检 | DONE | 基于 `7b57fa8`；源码和测试指纹、实际门禁及适用范围见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。提交以 `feat: resumable transfer via fingerprint and OPFS` 为准。 |

基线 Node `24.18.0`、npm `11.16.0`：`npm run check` 23 JS、56 JSON、166 资源引用，0 问题；`npm run test:check` 24/24；实施前 `npm run test:security` 9/9。新增第五次输错回归用例在原业务源码上因未关闭连接超时，退出 1；实现后全套安全集成 10/10，静态门禁与单测仍通过。阶段 1 `node --test dev/checks/loopback-start.test.mjs` 1/1（实际启动应用入口，HTTP `/`、`/config` 200、WebSocket 下发隔离 RTC 配置并持续心跳）；`git diff --check` 退出 0。`node dev/checks/browser-loopback.mjs --root <基准归档>` 与阶段 1 的 `node dev/checks/browser-loopback.mjs --guard` 都通过：Chrome 158 两个新 profile 经同一主机的本地 ICE 通道发现、双向 Unicode、真实下载 65,536 B 且 SHA-256 一致，SW 激活与控制。HTTP/WS/CDP 为 127.0.0.1；不使用 STUN/TURN。候选的微信、QQ UA 通过全屏提示、焦点隔离、无 SW 注册、无 IndexedDB 打开、无配置/WS、无延迟资源与 URL 消费检查；不等同微信/QQ 真机或已安装 PWA 升级验证。

阶段 2：`npm run check` 25 JS、56 JSON、169 资源引用，0 问题；`npm run test:check` 24/24，`npm run test:security` 10/10；阶段 2 定向检查和真实启动 25/25（`node --test dev/checks/stream-writer.test.mjs dev/checks/transfer-flow.test.mjs dev/checks/receive-ui.test.mjs dev/checks/loopback-start.test.mjs`）。Chrome `node dev/checks/browser-loopback.mjs --guard --stream` 通过：小文件走内存，精确 50 MiB 及禁用 picker 的 51 MiB 单文件真实 OPFS 落盘/下载，所得 SHA-256 与源一致；26+25 MiB 批次写入实际 OPFS ZIP，两条归档内容的 SHA-256 均匹配；可信点击期间调用选择器替身并验证取消无下载、无 OPFS 降级。原生保存对话框、2 GB／1.5 GB、500 MB+ 进程内存曲线和 iOS/Firefox 真机未验证；工作线程同步写入与延迟回收有模拟测试。

阶段 3：从官方 `emn178/js-sha256` 的 `v0.11.1` 获取未修改源码及 MIT 文本；SHA-256 分别为 `2db6c8e554fbee14672368a0d7551a8ddd841ee96c91526eb7987a0179cfc717`、`0fea2e0cffe72ee17adc25c42e55daf5c87c6e9cd5b3362ee4213890bda0ee7c`。不增加 npm 运行时依赖。静态检查 26 JS／56 JSON／172 资源引用、0 问题；`test:check` 24/24，`test:security` 10/10，传输／存储／界面／真实启动 29/29。Chrome `node dev/checks/browser-loopback.mjs --guard --stream --integrity` 通过：正常、空文件、51 MiB OPFS、ZIP 回归；两次本地翻转单字节的合成传输保留正确发送端摘要，接收端中英文都拒绝、未触发成功、文件交付或下载，后续正确发送恢复。混合版本兼容用合成对端覆盖，未测已安装旧 PWA 或 Android 客户端。

阶段 4 2026-12-05 04:17（Asia/Shanghai）：静态 0 问题，24/24 无依赖基线，10/10 信令，42/42 包含真实启动的定向检查。全量 Chrome 实测 500 MiB 接收端刷新、50% 续传，只发送剩余 250 MiB，完整下载与源 SHA-256 相同，断点记录立即清除且下载引用释放后实际临时文件删除。同源静态 fixture 另通过基准 SW → 候选 SW 和离线资源检查。待独立审查；从第四阶段提交同一版本取得源码与 [实施报告](IMPLEMENTATION-001.md)；既未合并、发布或部署，也无正式验收。

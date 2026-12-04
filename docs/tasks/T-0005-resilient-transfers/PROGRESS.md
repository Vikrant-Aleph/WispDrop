# T-0005｜进度与验证证据

工作区 `D:\project\WispDrop` / `dev-custom`；基准 `cb994241f604f199a8244e578c91b9df4b0cb909`。2026-12-05（Asia/Shanghai）批准后复核工作区、暂存区无差异；纳入任务编号与正式文档后仅本工作区可见，直到提交。授权见 [TASK](TASK.md)。

| 工作项 | 当前状态 | 候选／证据 |
| --- | --- | --- |
| W-001 信令、国内浏览器与本地化 | DONE | 阶段 1 通过自检和真实启动；提交以 `feat: signaling security and CN browser guard` 为准。 |
| W-002 背压与落盘 | TODO | — |
| W-003 流式验真 | TODO | — |
| W-004 续传与最终自检 | TODO | — |

基线 Node `24.18.0`、npm `11.16.0`：`npm run check` 23 JS、56 JSON、166 资源引用，0 问题；`npm run test:check` 24/24；实施前 `npm run test:security` 9/9。新增第五次输错回归用例在原业务源码上因未关闭连接超时，退出 1；实现后全套安全集成 10/10，静态门禁与单测仍通过。阶段 1 `node --test dev/checks/loopback-start.test.mjs` 1/1（实际启动应用入口，HTTP `/`、`/config` 200、WebSocket 下发隔离 RTC 配置并持续心跳）；`git diff --check` 退出 0。`node dev/checks/browser-loopback.mjs --root <基准归档>` 与阶段 1 的 `node dev/checks/browser-loopback.mjs --guard` 都通过：Chrome 158 两个新 profile 经同一主机的本地 ICE 通道发现、双向 Unicode、真实下载 65,536 B 且 SHA-256 一致，SW 激活与控制。HTTP/WS/CDP 为 127.0.0.1；不使用 STUN/TURN。候选的微信、QQ UA 通过全屏提示、焦点隔离、无 SW 注册、无 IndexedDB 打开、无配置/WS、无延迟资源与 URL 消费检查；不等同微信/QQ 真机或已安装 PWA 升级验证。

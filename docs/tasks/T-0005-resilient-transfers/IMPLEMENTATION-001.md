# T-0005｜IMPLEMENTATION-001：信令与大文件传输实施自检

- 实施者：主开发 Agent `lead`，负责归并差异、集成验证和阶段提交。生成：2026-12-05 04:16（Asia/Shanghai）。有效需求 [SPEC-001](SPEC-001.md)、方案 [PLAN-001](PLAN-001.md)，依据见 [TASK](TASK.md)。首份实施报告。
- 工作区 `D:\project\WispDrop` / `dev-custom`；基准 `cb994241f604f199a8244e578c91b9df4b0cb909`。阶段 1 `c4b2cf4b41a9ec2ef1e6b433336280eb882eef6e`、阶段 2 `07cd0f017e2aa858559872ec28e84054bcc4be95`、阶段 3 `7b57fa8fceac53317d763ba21eac3f780b903ebe` 均在各阶段候选分别通过实际本地启动后提交。阶段 4 验证完的源码/测试候选是阶段 3 加下列差异，随 `feat: resumable transfer via fingerprint and OPFS` 提交；只读取报告不能用同一 HEAD 推定未提交文件相同。附录用于校验报告所在提交的源码字节。
- 当前结论：实施自检完成，交独立审查。独立审查、用户正式验收、集成和发布未发生。无推送、部署、生产账号或生产数据操作。

## 实际实施与契约变化

1. **信令与国内适配。** 保留五位小写房号契约和既有 `Map` 隔离，[统一验证](../../../server/helper.js)显式排除保留键。[WS 配对](../../../server/ws-server.js)只计入同一连接上有效六位未命中；第五次撤销该连接自己的未消费码和待配对房，清理该连接并以 `4008` 发起关闭；别的连接及已配对设备的秘密不撤销。原有 TTL、限额、QR 等入口与 `RTC_CONFIG` 行为保留。启动守卫在创建应用前拦截微信、QQ，[静态页面](../../../public/index.html)提供中文引导与功能简介，外部导航链接不作运行时资源依赖。
2. **有界流控、磁盘保存与 ZIP。** [传输层](../../../public/scripts/network.js)最多读取 64 KiB 单片，DataChannel 在 1 MiB/256 KiB 结合 `bufferedamountlow`，在错误、关闭或取消时释放事件监听。已写分片才回复分区确认，兼容旧客户端嵌套 ACK。可信「接收」手势直接调用桌面保存选择器；[接收写入器](../../../public/scripts/stream-writer.js)区分小批次内存、桌面写入事务和 OPFS。大文件不走全量内存数组，不能写盘时明确失败。大批次使用内置 zip.js 流式输出到 OPFS；保留小文件、ZIP、手动下载和适用时的分享路径。下载/归档暂存经锁和生命周期管理，[界面](../../../public/scripts/ui.js)解除引用后延迟至少 60 秒回收。
3. **增量校验。** 原版 [js-sha256 v0.11.1](../../../public/scripts/vendor/sha256.js) 与 [MIT 许可](../../../public/scripts/vendor/sha256.LICENSE.txt)从固定上游版本取得，均未修改；登记于[第三方声明](../../../THIRD-PARTY-NOTICES.md)。未新增 npm 依赖，不调用 `crypto.subtle.digest`，前端不需 CDN。RTC 请求与响应协商 `sha256-v1`；完成帧绑定会话内 `fileId`、长度与摘要，接收端验证后才提交目标或释放下载。旧 RTC 对端仍可传输，新接收方提示未校验；已协商时无摘要不能正常完成。保留 Android 适配事件，未升级 WS 业务回退协议。
4. **断点续传。** [续传管理器](../../../public/scripts/resume-manager.js)用原始文件名、大小、`lastModified`、头 1 MiB SHA-256 的无歧义编码生成指纹；保留推断 MIME 前的时间戳。独立 `pairdrop_resume_store` / `checkpoints` 保存指纹、元数据、偏移、本地文件名、版本化 SHA-256 上下文与更新时间；不动配对库。专用 [OPFS 工作线程](../../../public/scripts/worker/opfs-writer.js)按偏移写入/截断，先 flush 再提交约 5 MiB 的检查点。仅在接收同意且支持 OPFS 续传时交换 `file-offer`/`file-accept`；重算并对照前缀、从偏移发送余下字节。过期、坏记录从零继续，前缀不一致或偏移非法至多回零一次。断线保留有效记录、主动取消销毁本次断点，验证成功清除记录并延迟回收用于下载的临时文件。直接写盘不持久化句柄或续传。
5. **上线边界。** [SW 清单](../../../public/service-worker.js)随四阶段更新缓存世代 `.1`→`.4`；新增脚本、哈希许可与 Worker 文件在同源预缓存。未更改根 [LICENSE](../../../LICENSE) 或原作者版权。更新[部署说明](../../host-your-own.md)、[架构](../../architecture.md)、[用户 FAQ](../../faq.md)和[本地验证入口](../../development.md)。仓库无已跟踪 CHANGELOG，未另起变更日志。默认配置没有新增外部端点或流量回退。

## 逐项验证与证据

| 验收 | 实际结果与范围 |
| --- | --- |
| AC-001、AC-002 | 既有安全集成回归及新增第五次时限用例通过，覆盖无效房号/保留名、合法房间、配对成功、限流保留、撤销范围与新连接恢复。新增用例在基准业务代码上因未关闭连接明确失败。 |
| AC-003、AC-004 | Chrome 微信/QQ UA 覆写均看到精确全屏提示、焦点隔离、无配置/WS/SW 注册/IndexedDB/延迟启动及 URL 参数消费；正常双端发现和本地资源加载无退化；回环 Node 下发挂载的隔离配置且 WS 回退关闭。未连接公网 STUN。 |
| AC-005 | 有界读、低水位唤醒、关通道清理及旧 ACK 的确定性测试通过。Chrome 完成 500 MiB 续传测试，但未取得可作性能门禁的 500 MB+ 进程内存曲线。 |
| AC-006、AC-007 | Chrome 真机同机双 profile：实际下载 50 MiB / 51 MiB OPFS 单文件，51 MiB 批次 ZIP 的两条归档内容均与源匹配，人工点击在激活调用栈触达选择器替身、取消无回退；UI/存储测试覆盖小批次、慢写、空文件、配额、并发、延迟释放。未以替身宣称原生保存框验收或 2 GB／1.5 GB 实机达标。 |
| AC-008 | 纯 JS 哈希对照 Node 独立 SHA-256，覆盖 0 字节与跨块边界；Chrome 正常和空文件真实下载一致。两个合成单字节差异测试（中/英文）均报错，无文件交付或下载；随后合法文件可继续传。仿真直写不提交校验失败的事务；旧协议走兼容合成测试。 |
| AC-009、AC-010 | Chrome 实测 500 MiB（524,288,000 B），接收页刷新前 IDB 和 OPFS 检查点均为 262,144,000 B；重选原文件并接受后从 50% 恢复，第二段 DataChannel 实际只发 262,144,000 B。最终下载 SHA-256 `bbc21746d1120dde34f0a0649d33809cd0908acc8cc2bb7cc758ae03c344e597`，断点记录清除，实际下载引用释放后观察到 OPFS 文件删除。定向测试覆盖截断未承诺尾部、损坏前缀/哈希上下文、偏移不合法回零一次、24 小时边界、写入/事务失败和活跃持有者隔离。 |
| AC-011 | 每阶段独立源码+测试审查与本地 Node 入口启动，HTTP 首页与配置 200、WebSocket 握手/心跳正常；阶段对应记录见 [PROGRESS](PROGRESS.md)。四阶段同一工作树独立提交；独立审查待办。 |

最终门禁（Windows / Node `24.18.0` / npm `11.16.0` / Chrome `158.0.8127.108`）：

```text
npm run check
npm run test:check
npm run test:security
node --test dev/checks/loopback-start.test.mjs dev/checks/receive-ui.test.mjs dev/checks/resume-manager.test.mjs dev/checks/stream-writer.test.mjs dev/checks/transfer-flow.test.mjs
node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume
git diff --check
```

如上命令均退出 0：静态 27 JS／56 JSON／174 资源引用，0 问题；无依赖基线 24/24；信令集成 10/10；阶段定向与实际启动 42/42；Chrome 全流程 114.1 秒，含真实 60 秒延迟回收、UA 阻挡、文本双向和小文件回归。HTTP、CDP 和 WS 用 `127.0.0.1`，ICE 候选限定为同一主机地址，未使用 STUN/TURN。阶段 4 首次浏览器运行在精确 50 MiB 用例暴露 vendored SHA-256 的 `is224` 初始为 `undefined`，导致快照检查拒绝；修正后重跑通过，已加入实际库的快照测试，不沿用失败候选的结论。

另在 Chrome 临时 profile 做同源 SW 更新／离线探查（隔离回环静态 fixture，用 `node --input-type=module -` 启动，非仓库自动门禁，退出 0）。先用基准归档 `public/` 使 `pairdrop-cache-v1.11.3` 控制页面，再将同一地址切到候选资源并调用 `ServiceWorkerRegistration.update()`；观察到 `.4` 控制端生效且旧缓存删除。关闭 fixture HTTP、禁用 Chromium HTTP 缓存后，首页、续传管理脚本、OPFS worker、哈希库和主 CSS 仍由 SW 返回 200，逐一核对响应体和候选磁盘 SHA-256 一致；`/config` 无缓存且按预期请求失败。该探查不代表自动更新时机、已安装 PWA 外壳或离线传输。

## 未验证范围与独立审查重点

- 未验证实际微信/QQ、Firefox、iOS/Android、Edge、原生保存框、2 GB／1.5 GB 平台表现及进程内存目标、浏览器配额压力的大规模实测、断电、发送端刷新实机重连（接收端已实测）、真实弱网/TLS/公网 ICE；未构建 Docker、未运行托管 CI、未验正式发布产物。没有单独前端打包器、Lint 或类型门禁。已安装旧 PWA 与 Android 客户端未做实机互操作；测试使用临时 profile。
- 跨标签页无法安全确认所有权时不自动回收无锁暂存；隐私模式、禁用站点存储或无可靠同步 OPFS 能力时可能只提供普通流式接收。通常要重读持久前缀以防错误复用；恢复到较大的偏移时会增加本地读盘时间但不重发前缀。浏览器不提供可靠下载完成信号，延迟回收对慢下载仍应由其他平台验证。
- 请独立审查阶段差异重点：第五次错误的连接范围和清理、数据通道/写入队列的取消及误 ACK、保存前完整性门禁、续传文件所有权和 IDB 提交顺序、缓存升级与旧客户端处理。用此报告的候选范围与上述命令复验；不同 worktree 需先检出相同候选提交。既有第三方发布许可待核实项未由本任务关闭。

## 阶段 4 候选内容指纹

以 `7b57fa8` 为基准，提取新增/改动的 `public/` 与 `dev/checks/` 路径，按路径排序，每行 `git hash-object --path=<路径>` 结果、两个空格、路径，以 LF 结尾。清单 SHA-256：`fea12e35cec822b54f481561c11f922ebb34a8b4e247716dae4f157af44053b7`。不包括随候选提交的任务文档与说明；这些文档可直接从候选提交读取。

```text
cd2cdd7bb75da45b61ec4c78677c59640825b313  dev/checks/browser-loopback.mjs
0b82490e8709ea274eddbf4c55e8a2b49a35f6b1  dev/checks/resume-manager.test.mjs
67e195f3da3df6b67fb3b784f49cb88ac6d5972c  dev/checks/transfer-flow.test.mjs
b9adbbf9e7c4b62ddc6fdd87a6734f694f1b18a5  public/lang/en.json
a889b8ad7d5c3844c9b9dffe4ccde27346703e78  public/lang/zh-CN.json
f60b3755c78c96be126c2f92679fe787ef7557e0  public/scripts/main.js
0adbd5ef7fea6c03abb100ff2b47cb14731a1704  public/scripts/network.js
af3b5b2997b7887c6137dcb316832dd325717121  public/scripts/resume-manager.js
b204601082f6204060f964853809a726028a091c  public/scripts/stream-writer.js
b0ce186b07e897d4478fc9393486ee1022e93345  public/scripts/util.js
e924a389f4014676db658f5d5620510d1d957350  public/scripts/worker/opfs-writer.js
0a5e11c6afd3e73c57c174a28ae0d21f74f803fe  public/service-worker.js
```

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

阶段 4 2026-12-05 04:17（Asia/Shanghai）：静态 0 问题，24/24 无依赖基线，10/10 信令，42/42 包含真实启动的定向检查。全量 Chrome 实测 500 MiB 接收端刷新、50% 续传，只发送剩余 250 MiB，完整下载与源 SHA-256 相同，断点记录立即清除且下载引用释放后实际临时文件删除。同源静态 fixture 另通过基准 SW → 候选 SW 和离线资源检查。历次独立审查前的交付证据见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)；既未合并、发布或部署，也无正式验收。

## REVIEW-001 修复轮

- 在 `D:\project\WispDrop` / `dev-custom`，以审查的 `75878c8cbe75171e23c94584cf329bacc56f5f4f` 开始；仅已有未跟踪 [REVIEW-001](REVIEW-001.md)，不修改它或历史实施报告。当前为未提交候选，其他 worktree 不自动可见。
- 当前已完成：确认 R-002/R-003/R-005/R-006；R-004 在基准运行新增进度断言 3/3，通过协议阶段证伪；R-007 可控时钟确认并修复握手超时丢弃断点；R-008 两种限速尝试与浏览器暂停都未形成跨越回收时点的真实未完成下载，不宣称消除风险。逐项证据、变更和状态见 [FIXES](FIXES.md)。
- 最终候选已完成自检，待独立复审：[IMPLEMENTATION-002](IMPLEMENTATION-002.md) 绑定源码、测试和证据指纹。最终静态 0 问题，无依赖基线 24/24、信令 10/10、定向与启动 49/49；连续 Chrome 全量（含新增焦点模式的一次）均退出 0，128/500 MiB 的真实进程曲线均已落盘。仍有 R-008 慢下载未获可靠验证，无风险接受或正式验收。
- 未提交、推送、合并、部署或构建产物；复审直接读取同一工作区（包括未跟踪测试和证据）或校验过内容指纹的副本。

## REVIEW-002 后的 R-008 修复轮

- [REVIEW-002](REVIEW-002.md) 对 [IMPLEMENTATION-002](IMPLEMENTATION-002.md) 绑定内容有条件通过；本轮沿用同一未提交工作区和 HEAD，保留审查、往期报告及用户未提交内容。负责人已批准 [D-007](DECISIONS.md#L3)；仅调整 OPFS 下载/回收，不另行提交。
- [IMPLEMENTATION-003](IMPLEMENTATION-003.md) 绑定当时的未提交候选。静态 0 问题，基线 24/24、信令 10/10、定向和启动 71/71；Chrome 慢下载/取消专项 97.4 秒、前序功能全量 117.5 秒，均退出 0。R-008 当时待独立复审；该次实施记录未重新采样内存。

## REVIEW-003 后的局部修补（2026-12-05，Asia/Shanghai）

- [REVIEW-003](REVIEW-003.md) 的候选 `93b4cd48…` 逐文件重算一致；本次沿用 `D:\project\WispDrop` / `dev-custom`，HEAD `75878c8` 不变，保留所有历史原件。仅修改 OPFS 结果的普通下载备选、相关提示/缓存测试与记录，不改变安全检查或范围。
- 挂起/失败时用户可显式下载原文件，前序慢 OPFS 自动清理不受影响。最终静态 0、24/24、10/10、74/74；Chrome 普通下载专项 6.9 秒、含慢下载及 500 MiB 续传的全量 214.6 秒均通过。[TEST-002](evidence/TEST-002-browser-memory.json) 补当前候选 128/500 MiB 两条原始内存曲线；前序证据保留历史标签。
- [REVIEW-004](REVIEW-004.md) 已通过，2026-12-05 负责人指示“归档吧”。当前无待复审项；R-009–R-011 均已由 REVIEW-004 复验，R-001–R-008 沿用 REVIEW-003 结论。相对 HEAD 的累计候选指纹、已实测命令和残余边界均在 [FIXES](FIXES.md)。无额外编号实施报告（局部兼容补丁）；归档前未暂存、提交、推送、合并、发布或部署，随后按负责人要求执行提交和主分支合并（见下节）。

## REVIEW-004 通过并归档（2026-12-05，Asia/Shanghai）

- REVIEW-004 在 `547880b1…` 未提交候选上复跑：静态 29/56/177、0 问题；24/24、10/10、74/74；`--download-fallback` 7.1 秒；含慢下载和 500 MiB 续传的全量 212.9 秒，均退出 0。R-009 的 50 MiB 普通下载回退、R-010 的 `TEST-002` 当前输入/曲线、R-011 的台账同步均已复验。
- 负责人接受本机 Chrome/Node 回环范围并指示原地归档；[REPORT-001](REPORT-001.md) 记录最终验收、剩余限制、回滚和集成/发布状态。跨平台、2 GB/1.5 GB、企业下载策略、Docker/发行产物等仍未验证，归档不把它们变为已通过。
- 归档时未提交、未推送、未合并、未发布或部署；候选当时仅对 `D:\project\WispDrop` / `dev-custom` 工作区可见。随后负责人要求提交工作区并合并主分支。

## 提交与主分支合并（2026-12-05，Asia/Shanghai）

- 归档候选以 `da917fcb6a5690910eea40ef9e12f37fc0a8095a` 提交（39 个文件）；`master` 从 `372814c` 快进到该提交，当前 `dev-custom` 与 `master` 指向同一代码提交。
- 提交后仅在本地 `master` 追加归档/集成记录；`master` 领先 `origin/master`，未推送；未合并远程、未创建 Release、镜像或部署。
- 以后开发切换到 `master`。`da917fc` 的代码、测试、归档记录和 `REVIEW-004` 证据均已纳入；跨平台、2 GB/1.5 GB、企业策略、Docker/发行产物仍为未验证范围。

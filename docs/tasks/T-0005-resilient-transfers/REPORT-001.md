# REPORT-001｜T-0005 信令与大文件传输：归档记录

- 任务：T-0005｜日期：2026-12-05（Asia/Shanghai）｜关联 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)（`APPROVED`，无替代版本）｜**审查循环结束，按负责人指示原地归档**。
- 候选：归档前为 `D:\project\WispDrop` / `dev-custom` @ `75878c8cbe75171e23c94584cf329bacc56f5f4f` 加未提交工作区（暂存区空，唯一 worktree；累计指纹 `547880b1a574d355fd702811ee1609e638ec0f4bb72288cab15ea857c2872d16`）。归档后按负责人要求提交为 `da917fcb6a5690910eea40ef9e12f37fc0a8095a`，并从 `dev-custom` 本地快进合并到 `master`。
- 审查结论：[REVIEW-003](REVIEW-003.md) 通过原 `93b4cd48…` 候选（限本机 Chrome/Node 回环）；[REVIEW-004](REVIEW-004.md) 对随后 R-009–R-011 局部修补独立通过。R-001–R-008 维持 REVIEW-003 的 `VERIFIED`；R-009–R-011 由 REVIEW-004 `VERIFIED`；R-004 为 `REJECTED`。没有新 P0/P1。
- 负责人决定：2026-12-05 先指示“归档吧”，结束审查循环并原地归档；随后明确要求提交工作区并合并当前分支到主分支。归档与合并接受本机回环范围的审查结论，不授权推送、发布或部署。归档候选以 `da917fc` 提交并从 `dev-custom` 快进到 `master`；`master` 当前领先 `origin/master`，未推送。
- 集成 / 发布：`MERGED（本地 master，未推送）` / `NOT_RELEASED`。未创建正式 Release、镜像或远程推送。

## 验收结论

| 范围 | 结论 |
| --- | --- |
| AC-001 静态门禁 | **通过。** `npm run check` 退出 0；29 JS、56 JSON、177 资源引用、0 问题。 |
| AC-002 无依赖/信令安全 | **通过（合成/回环）。** `npm run test:check` 24/24；`npm run test:security` 10/10。 |
| AC-003 国内浏览器遮罩 | **部分满足。** Chrome UA 遮罩和隔离路径通过；真实微信/QQ、已安装旧 PWA/Android 未验证。 |
| AC-004 本地 HTTP/WS/RTC 配置 | **通过（回环）。** 真实启动及回环 HTTP/WS 定向通过；公网 TLS、STUN/TURN 未验证。 |
| AC-005 大文件内存 | **通过（本机进程树观察）。** `TEST-002` 当前 128/500 MiB 输入指纹和 35/125 个样本已核对；不是通用上限或 2 GB 证明。 |
| AC-006 50 MiB+、ZIP、保存路径 | **部分满足。** 真实 50/51 MiB OPFS、ZIP、picker 替身和普通下载回退通过；2 GB/1.5 GB、原生保存框、移动端和慢盘/配额未验证。 |
| AC-007 慢下载/回收 | **通过（本机 Chrome）。** 慢下载跨 61 s 仍读取，源在完整响应后回收；取消/重试、普通下载回退和哈希通过。 |
| AC-008 空文件/验真/旧对端 | **通过（已测范围）。** 空文件、跨块边界、翻转字节、直写失败和合成旧协议对端通过；旧 PWA/Android 实机未验证。 |
| AC-009 断点/清理/锁 | **通过。** 指纹、5 MiB 检查点、24 h、损坏/截断、清理、锁隔离测试通过；未改服务器或存储 schema。 |
| AC-010 刷新/取消/发送端变化 | **通过（已测范围）。** 500 MiB 接收刷新、发送刷新、同指纹内容变化、真实取消通过；直接保存取消未独立重跑。 |
| AC-011 最终自检 | **通过（本环境）。** 静态、无依赖、信令、74 项定向、含慢下载和 500 MiB 续传的全量 212.9 s 均退出 0；SW `.7`。 |

## 验证证据

- `npm run check`：退出 0；29 JS / 56 JSON / 177 资源引用，0 问题。
- `npm run test:check`：24/24；`npm run test:security`：10/10；`node --test` 覆盖真实启动、下载桥/Worker、接收 UI、断点、流式写入和传输流程：74/74。
- `node dev/checks/browser-loopback.mjs --download-fallback`：7.1 s，50 MiB 真实 OPFS 普通下载 SHA-256 `f1bf9c725911b8385ea8bd5c873ecca45d723a3c8fd9d36cfc2f22af50a2cd45`；关结果后源和对象 URL 保留。
- `node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume --resume-review --download-lifecycle --download-fallback`：212.9 s，退出 0；50/51 MiB、ZIP、验真、500 MiB 续传、真实取消、慢下载跨 61 s、回退和微信/QQ 遮罩均通过。
- 候选指纹按 FIXES 的 27 路径清单重算 `547880b1…c2872d16` 一致；`TEST-002` 的 153 文件浏览器输入指纹 `af6d9b…144b9`、原始文件 SHA-256 `f0d071…2fd340` 已核对。
- `git diff --check`：退出 0；工作区无暂存、无新提交。

## 剩余限制与开放项

- **平台/策略**：Firefox、Safari/iOS、Android、Edge、真实微信/QQ、真实下载保存框、企业下载策略、旧 PWA 升级、慢盘/配额、真实弱网/TLS/公网 STUN+TURN 未执行。
- **规格边界**：2 GB/1.5 GB、已批准设备不可用场景仍按 SPEC 列为未验证；不能把本机 Chrome 结果外推。
- **普通下载回退**：只覆盖 OPFS 结果；需要浏览器允许对象 URL 下载。若浏览器同时拦截流式和普通下载，只能提示检查站点权限；混合旧 HTML 缓存下按钮缺失分支未实测。
- **内存**：500 ms 采样、两段续传、浏览器进程树；`TEST-002` 的 128 MiB 接收端增量大于夹具本身，不能宣称所有样本无峰值或 150 MB 单页面阈值。
- **工程**：Docker、托管 CI、分发产物、正式发布、直接保存取消后的磁盘目标未验证；仓库无独立前端构建门禁。

## 记录与回滚

- 记录：[TASK](TASK.md)｜[SPEC-001](SPEC-001.md)｜[PLAN-001](PLAN-001.md)｜[PROGRESS](PROGRESS.md)｜[FIXES](FIXES.md)。
- 实施：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)｜[IMPLEMENTATION-002](IMPLEMENTATION-002.md)｜[IMPLEMENTATION-003](IMPLEMENTATION-003.md)；历史报告未被改写。
- 审查：[REVIEW-001](REVIEW-001.md)｜[REVIEW-002](REVIEW-002.md)｜[REVIEW-003](REVIEW-003.md)｜[REVIEW-004](REVIEW-004.md)。
- 证据：[TEST-001](evidence/TEST-001-browser-memory.json)（历史）｜[TEST-002](evidence/TEST-002-browser-memory.json)（当前输入/曲线）。
- 回滚：归档候选现为 `da917fc`（包含归档记录与实现）；回滚需恢复该提交涉及的代码、测试和文档，或从 `75878c8` 父提交恢复。无服务端、依赖、许可证或 schema 迁移；未授权自动回滚、推送或发布。
- 跨 worktree：提交 `da917fc` 及其审查/证据已进入 `dev-custom` 和本地 `master`；`origin/master` 尚未更新（本地领先、未推送）。其他 worktree 仍需实际获取该提交或核对内容指纹。

**归档结论：T-0005 在已批准的本机 Chrome/Node 回环范围内完成审查并原地归档；R-001–R-011 均有结论，没有未关闭 P0/P1。归档后按负责人要求提交 `da917fc` 并本地快进合并到 `master`，未推送。未验证平台、2 GB/1.5 GB 和企业/真实设备场景保持开放，不因归档或本地合并变为已通过；本结论不等于远程合并、发布或部署。**
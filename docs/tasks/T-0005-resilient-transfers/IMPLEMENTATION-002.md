# T-0005｜IMPLEMENTATION-002：REVIEW-001 修复候选

- 实施者：主开发 Agent `lead`，生成：2026-12-05 06:08（Asia/Shanghai）。关联 [SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)（均仍 `APPROVED`）及 [REVIEW-001](REVIEW-001.md)；授权和状态见 [TASK](TASK.md)。本轮新增用户可达的取消、修复超时断点被销毁，并补硬性内存验收证据，属实质增补，故提供第 002 份报告。原 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 原文保留，仅绑定已提交的原候选。
- 审查基准：`75878c8cbe75171e23c94584cf329bacc56f5f4f`（原任务基线 `cb994241f604f199a8244e578c91b9df4b0cb909`，四阶段提交不改）。修复候选：`D:\project\WispDrop` / `dev-custom`，HEAD 不变，另加附录的未暂存、未提交差异。独立复审需直接访问该工作区或另取相同内容；只检出 HEAD 不包含修复、部分测试或原审查文件。无额外提交、推送、合并、发版、部署或外部运行验证。

## 改动和兼容边界

1. **R-002 / AC-010：** [接收 UI](../../../public/scripts/ui.js)在对应发送设备卡片显示可聚焦的「取消接收」，不会激活同卡片的发送/分享入口。网络只对匹配当前已同意请求的操作取消，不把刷新/通道断开等同为取消；最终保存提交前撤下按钮。[续传存储](../../../public/scripts/resume-manager.js)按所持有的本次文件锁收敛写入并清除当次已匹配断点，若验证尚未完成，只有本地操作能指定丢弃已关联记录。已经最终提交的文件不会被撤销；若尚未收到文件指纹，则没有依据删除旧传输的残留。接收端复用拒绝响应形状，原因增补 `file-transfer-canceled`；无新协议帧、配置、依赖、权限、存储 schema 或迁移。旧版发送端可能只显示通用失败；未重新声明已安装旧客户端的实机互操作。
2. **R-007 / AC-010：** [网络状态机](../../../public/scripts/network.js)等待续传 header 时，保留本次已验证断点以应对本地握手超时或对方通用流错误，释放持有的检查点所有权；本地续传准备超时有中文和英文提示。未延长 120 s、未新增活动保活；明确取消和验真失败不享受保留。真实慢设备可能多次触及截止，本轮不宣称消除此限制。
3. **R-001 / AC-005、R-003 / AC-011、R-006 / AC-010：** [浏览器夹具](../../../dev/checks/browser-loopback.mjs)只容忍 OPFS 已删除的 `NotFoundError`，补真实发送页刷新、同指纹变更、取消及 128/500 MiB 内存场景。[采样器](../../../dev/checks/browser-memory.mjs)仅供本地测试，不进入前端运行路径；[原始内存时序](evidence/TEST-001-browser-memory.json)供复算。
4. **R-004、R-005、R-008：** R-004 在基准上通过新增断言，未改进度逻辑；[开发](../../development.md)、[FAQ](../../faq.md)和[分发说明](../../../THIRD-PARTY-NOTICES.md)修正文档边界。R-008 保持打开，未更改 60 秒回收策略、未豁免。静态资源改动仍全在 [SW 清单](../../../public/service-worker.js)，缓存 `.4` → `.5`；没有修改根 [LICENSE](../../../LICENSE)、原作者版权、服务器或 npm 依赖。

## 自检记录

逐项状态、根因、命令和复验入口见 [FIXES](FIXES.md)。未被涉及的信令、UA 拦截、落盘、验真、PWA 既有设计延用 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 的历史结论边界；本轮在同候选重跑了以下适用检查。

```text
npm run check
npm run test:check
npm run test:security
node --test dev/checks/loopback-start.test.mjs dev/checks/receive-ui.test.mjs dev/checks/resume-manager.test.mjs dev/checks/resume-timeout.test.mjs dev/checks/stream-writer.test.mjs dev/checks/transfer-flow.test.mjs
node dev/checks/browser-loopback.mjs --resume-review
node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume --resume-review
node dev/checks/browser-loopback.mjs --guard --stream --integrity --resume
git diff --check
```

静态输出 27 JS、56 JSON、174 资源引用、0 问题；无依赖 24/24，信令 10/10，含真实启动和 HTTP/WS 的定向回归 49/49。重点对比：原候选取消定向用例因无操作失败；原候选时钟测试在两个已接管断点超时用例为红（累计 2/4），修复后 4/4；原候选新增接收端进度断言反而 3/3，证伪 R-004。第一次新增真实取消路径因原有进度卡片禁用指针命中而失败，修复只恢复按钮的指针事件，未放开该卡片其余控制。最终合并的 Chrome 全量命令退出 0（132.3 s），含实际 500 MiB 接收端刷新、250 MiB 续传尾部、最终完整校验及延迟删除；同次也包含 R-006 的三个发送端场景，以及 R-002 实际点击后的约 10 ms 清理。该时间是本机观测，不是性能 SLA。随后原全量命令连续复跑同样退出 0（114.7 s），再次完成 500 MiB 恢复、校验和实际回收。SW `.5` 的字面清单另核对覆盖全部 6 个改动的预缓存资产。

### AC-005：128 / 500 MiB 同机对照内存

Windows 11 Pro x64 build 26300、Intel i5-14600K、Chrome `158.0.8127.108`、Node `24.18.0`。针对同一程序输入各启动两棵独立浏览器进程树（发送、接收，PID/启动计数防混入），CIM 按约 500 ms 采样，`Runtime.getHeapUsage` 增补页面 JS 堆。排除服务端 Node、采样进程和系统文件缓存；共享工作集、私有提交与私有驻留分别记录。基线在小文件冒烟和夹具准备后、发送大文件前；峰值取完整下载验真前的采样窗口；结束取实际 OPFS 回收以后。两次分别取得 140/188 个样本，周期中位数 499/500 ms，无 OS/CDP 采样缺口；初传和尾部续传都采到非 0 非完成的进度点。两次同机回环传输、落盘哈希和清理均通过（74.3/98.4 s）。

| 夹具 | 发送端私有驻留：基线 → 峰值 → 结束（MiB） | 接收端私有驻留：基线 → 峰值 → 结束（MiB） |
| --- | ---: | ---: |
| 128 MiB | 267.07 → 311.93 → 210.09 | 264.50 → 369.95 → 241.23 |
| 500 MiB | 250.93 → 346.13 → 214.05 | 268.19 → 391.55 → 254.32 |

文件体积增加约 3.91 倍，采样峰值相对基线增量分别只增加约 2.12 倍（发端）与 1.17 倍（收端）；500 MiB 页 JS 堆全程采样峰值约为发端 2.31 MiB、收端 29.27 MiB。证据支持这两次真实传输中没有观察到与整个文件等量的私有驻留堆积，不能排除采样间短时峰值、缓存影响或别的平台差异。总浏览器进程树不可代替 AC-006 的单页面 150 MB 目标。

```powershell
node dev/checks/browser-loopback.mjs --resume --memory <new-128.json> --memory-size 128
node dev/checks/browser-loopback.mjs --resume --memory <new-500.json>
node dev/checks/browser-memory.mjs --compare <new-128.json> <new-500.json> <new-comparison.json>
```

示例参数应替换为尚不存在且可写的文件。原始取样与处理见[曲线数据](evidence/TEST-001-browser-memory.json)。用于两次采样的浏览器输入指纹为 `c57efe00fb69b07a4158ff602b2e4461f15746f6f726fba2d90c29522e53af4f`（`git ls-files -- public server package.json package-lock.json` 依次加浏览器夹具、采样器，对各文件 `Get-FileHash` 的大写 SHA-256 逗号连接后取 UTF-8 SHA-256），主开发已独立重算一致。

## 剩余风险与交给复审者的材料

- **R-008 `OPEN`，非授权暂缓。** Chrome 回环探查未获得跨过 60 秒清理点的真实未完成下载；未确认具体损坏，也不能据此认可旧回收时间。需要能控制实际 OPFS 下载速度的平台证据，或由负责人另行批准保守留存/磁盘配额取舍。AC-007 仍有该项证据缺口。
- R-007 只修正已证实的断点丢失，不承诺慢设备不会超时。未跑 Firefox／Safari／移动端实机、安装后的旧 PWA、原生保存框、2 GB／1.5 GB 内存目标、真实代理/公网服务、Docker 与托管 CI；前端无单独构建或类型门禁。原候选的同源 SW 升级离线夹具不等于本轮已安装 PWA 升级验证。
- 本轮无任何 `VERIFIED` 标记。复审优先对照 R-001 原始采样与输入指纹；复验真鼠标取消和下一次传输、前缀变化、超时/断开与明确取消的差别，核查测试竞态只容忍缺失条目。独立复审、正式验收、源代码集成及发布仍分开。

## 未提交候选内容指纹

相对 `75878c8`，以下是运行时、测试、开发/分发/FAQ 文档和原始证据文件；不包含 [TASK](TASK.md)、[FIXES](FIXES.md)、[PROGRESS](PROGRESS.md)、本报告、索引和历史原件。每行是使用 `git hash-object --path=<路径>` 得到的 Git 内容 ID、两个空格、路径，按以下顺序，以 LF 结尾。清单 SHA-256 `f0ef8d09381aaaf7469c4c68d968cd5941d453acca41f6d624703509b630b13d`。原审查文件仍为进入本轮时的 SHA-256 `7e9ccba9fa6380c9ed055153545a609129152d41b9a2ee157b5c9886551f1bf4`。

```text
6c97da1ef08cf98e8b48706e5edd922ae475bcfd  dev/checks/browser-loopback.mjs
2b77afd0ba2af5eb114e9435919564f2a926ea3d  dev/checks/browser-memory.mjs
28020146b52ac7f2fcb832d1e38ac424d290ada9  dev/checks/resume-manager.test.mjs
2246b325af723205382497fece5ba9daa098aa9a  dev/checks/resume-timeout.test.mjs
dcd159895b985626f955b1ee422eef07098f117f  dev/checks/transfer-flow.test.mjs
5806cf681d22e9282cd989e45977eec8258fbf8b  docs/development.md
5fac407ae32a4dab5a7ce13d461e6b1f14d58a90  docs/faq.md
efe3a60d3be2c6f4f503e3ec59c7938bb77e51e3  docs/tasks/T-0005-resilient-transfers/evidence/TEST-001-browser-memory.json
fdeebe742f1e70154f86d2ddff2ef70b430e8542  public/lang/en.json
00699f9b1a52ee21011439b56d849431d72ff20d  public/lang/zh-CN.json
dd948641dacedb9672ba1a62bc1b353d9f9548e6  public/scripts/network.js
c22a4b8d8bcb50789ec849360e1cbcc12a0f7fde  public/scripts/resume-manager.js
f108d440bb5dbb5f96f595c9cb729e043e189d91  public/scripts/ui.js
ca7f9d25d1c1facd45563afda1f959eaa7cbeb3f  public/service-worker.js
4371773afc97147663631bf1d9f8fdfc007811cf  public/styles/styles-deferred.css
169c1eb0f1bdc98b831a0ba638f5425ee3dea241  THIRD-PARTY-NOTICES.md
```

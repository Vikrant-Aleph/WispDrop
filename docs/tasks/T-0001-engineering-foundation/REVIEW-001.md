# REVIEW-001｜C01 独立审查

任务：T-0001｜轮次：001（首次审查）｜日期：2026-12-04 Asia/Shanghai｜审查者：`foundation-review`，未参与实施。关联 [SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)、[TEST-001](TEST-001.md)。

**结论：未通过。** C01 的实际静态门禁仍如实报告四条历史资产问题，未新增诊断，且没有把红灯说成绿灯。阻断项是本候选新建的检查器：它对合法的等价声明会漏报，能让既有问题从门禁输出消失。`AC-003` 不能通过，`AC-005` 不能据此进入正式验收。未收到负责人接受 P1 剩余风险的授权；本记录不签发验收、合并或发布结论。

## 候选、授权与现场

- 按[根规则](../../../AGENTS.md) → [索引](../INDEX.md) → [任务](TASK.md)恢复，核了有效需求、进度、方案、决策及[送审快照](checkpoints/CHECKPOINT-001.md)。索引、任务状态和送审指针一致：`IN_REVIEW` / W-004，`SPEC-001` 与绑定它的 `PLAN-001` 均为 `APPROVED`，无待批版本；批准依据为任务入口所记的三步治理方案。独立审查授权限于本地无网络读取、复跑和本文件，不包括实施、依赖安装、应用启动、提交或其他外部操作。
- `git status --short --branch --untracked-files=all`、`git worktree list`、`git rev-parse HEAD`、`git diff --cached --name-status` 核对：仅 `D:\project\WispDrop` / `dev-custom`，HEAD `372814cf19d13dcc77300b23f4ff9f638458bb42`；无暂存差异，唯一已跟踪修改 [package.json](../../../package.json) 仅增两个 npm 脚本。候选其余 11 项为未跟踪文件。锁、业务源码和资源、运行配置、依赖声明、许可证、Docker 及原工作流无差异。原未跟踪 [AUDIT-001](../../../AUDIT-001.md) 未移动，原始字节 SHA-256 为 `41fd99822e1f757c20ddaa0e3cf0f9e5f0d7fd04ba36bad95fdf19b7646ccba0`。
- 对实施报告的 12 条路径逐项以实际字节重算 SHA-256，与表逐项一致。用路径 Ordinal 排序，拼接 `path + TAB + lowercaseSha256 + LF`，按 UTF-8 计算清单 SHA-256：`47a701cdab52c04d709f59d717f4136fbac78700573015d70a1117321b7db43a`。审计不属候选；索引、任务入口、进度、实施报告、审查及快照按实施报告排除在指纹之外，逐项另核。写前再次核对 HEAD、暂存、清单及本审查路径不存在。结论仅适用这个工作区中的上述未提交实物和已核指针，不可套用到同 HEAD 的另一工作区或变更后的候选。

## 独立运行与证据

环境：Windows PowerShell，Node `v24.18.0`，npm `11.16.0`，Git `2.51.1.windows.1`。npm 复跑设 `NPM_CONFIG_OFFLINE=true`、`NPM_CONFIG_UPDATE_NOTIFIER=false`、`NPM_CONFIG_LOGS_MAX=0`；未安装依赖，工作区无 `node_modules`。自测使用既有的自动清理系统临时 fixture；追加反例均通过 Node 标准输入，以内存覆盖读取输入，没有改源码或写追加 fixture。

| 命令 / 方法 | 独立结果 |
| --- | --- |
| `npm run test:check` | 退出 0，5/5：正常声明、JS/JSON/根依赖范围错误、大小写/缺图/外链脚本/缺预缓存语言、缺锁根记录、computed precache。正反例均有实际断言；它们未覆盖下面的反例。 |
| `npm run check` | 退出 1，19 JS、56 JSON、165 条资产引用，4 个诊断：`lang/pt.json` 没进预缓存；Twitter/OG 分别指向缺失的 `images/logo_transparent_512x512.png`；通知引用缺失的 `/images/logo_transparent_128x128.png`。 |
| 同一 `checkProject()` 对照基准 | 确认扫描的业务树、锁和 RTC 示例对 HEAD 无改动，也无未跟踪/已忽略的额外扫描输入；仅在内存以 `git show HEAD:package.json` 替换包清单读取。退出 0，`assert.deepEqual` 验证计数和四条诊断逐项相同。另查 HEAD 原声明、图片树和语言表，与历史审计 ENG-04 相符。未另建工作树。 |
| `git diff --check`；未跟踪内容补查 | 已跟踪差异退出 0；以 `/dev/null` 为基准对当时 16 个非审计、未跟踪新增逐个 `git diff --no-index --check`，无空白诊断。 |
| 两个 `node --check`；候选文档本地引用 | [检查器](../../../dev/checks/check-project.mjs)和[测试](../../../dev/checks/check-project.test.mjs)语法检查均退出 0。另对当时 13 个未跟踪治理 Markdown 查 87 个本地目标均存在，显式行号未超出目标文件。 |

## 发现

| ID / 严重度 / 状态 | 证据与影响 | 独立复验标准 |
| --- | --- | --- |
| R-001 / P1 / CONFIRMED | [检查器：HTML 属性及分支](../../../dev/checks/check-project.mjs#L123-L140)依赖[仅支持带引号值的解析](../../../dev/checks/check-project.mjs#L27-L30)。内存中仅去掉 Twitter/OG 属性名对应值的引号（`name`/`property` 的值不变），原有两条缺图被跳过，诊断从 4 降为 2。另加合法的未引号 `src` 缺失脚本，没有新增诊断；给同一 `src` 加引号则得到第 5 条。不是基线素材缺失本身，而是所承诺的 HTML 声明门禁会漏检。 | 对同一已覆盖标签和属性，合法加引号或未加引号的值都得到同样的检查结果；增加缺失脚本及两个社交图片反例。 |
| R-002 / P1 / CONFIRMED | [字面量查找](../../../dev/checks/check-project.mjs#L15-L24)直接取原始源码中的首个正则匹配，不区分活跃声明、注释或文本。[预缓存检查](../../../dev/checks/check-project.mjs#L106-L115)因此可能读取错清单。内存中仅在实际 SW 前加含 `pt` 的注释参考清单，实际数组未动，语法退出 0，`pt` 诊断消失，4 降为 3。现有 computed 反例未覆盖注释中有字面量而活跃声明不同的情况。 | 以有效源码中的声明为准；无法明确定位或超出支持语法应报错，不得用注释或文本兜底。补充真实声明与注释冲突的反例，覆盖预缓存/语言和复用的延迟清单解析。 |
| R-003 / P1 / CONFIRMED | [通知图标检查](../../../dev/checks/check-project.mjs#L144-L149)用行首锚点且不检查目标声明是否完全没被提取。内存中仅把原图标字段移到前一行，JS 语法退出 0、资源路径未变，原通知诊断仍从 4 降为 3。 | 同一通知选项的多行或同行书写都应报告同一缺图；未识别受约束声明时不得静默通过，补相应回归用例。 |
| R-004 / P2 / CONFIRMED | [根锁比较](../../../dev/checks/check-project.mjs#L77-L92)能识别根依赖范围变化，但没有检查 v3 锁中实际解析项或顶层身份。内存中分别删掉 `packages["node_modules/express"]`、使锁顶层 `name` / `version` 与包清单不符，输出均与原 4 条诊断逐项相同；改 `packages[""].dependencies.express` 则得到锁诊断。[正常 fixture](../../../dev/checks/check-project.test.mjs#L8-L23)声明了一个依赖，锁只有根记录仍通过。开发文档已称“根锁元数据”，但批准的 `AC-003` 称“锁清单一致性”；现有证据只支持较窄口径。 | 明确验收口径；若验收覆盖实际锁清单，至少验证当前 v3 格式的顶层身份和直接依赖解析项，补有解析项的正例及缺失反例。静态检查不等于安装或完整供应链验证。 |

## 其他验收范围

- **AC-001 / AC-002：** 现场、审计哈希和批准边界相符；长期入口、结构说明、开发脚本及链接可用。回环监听、默认 RTC 与外部信令、调试 HTTP 限流前提由[启动入口](../../../server/index.js#L33-L70)和[HTTP 源码](../../../server/server.js#L35-L69)交叉核对；静态核对不代表部署实测。`dev/` 已被 [.dockerignore](../../../.dockerignore#L1-L8) 排除，运行支持与依赖未迁移。
- **AC-003（CI 配置部分）：** [新增工作流](../../../.github/workflows/engineering-checks.yml)静态核对：普通 PR/分支 Push（`dev-custom`、`master`），非 `pull_request_target`，无 tag 触发；全局仅 `contents: read`，checkout 不持久化凭证；两个 Actions 均固定提交 SHA，固定检查用 Node 补丁版、5 分钟超时；无密钥引用、项目安装、发布、产物上传或 `continue-on-error`。命令与本地一致，两步验证的失败不静默放行。托管环境 checkout/setup 不是离线过程；没有实跑 Actions、解析校验、验证远程固定引用或设必需检查。旧镜像、标签和 ZIP 工作流不在候选差异中。
- **AC-004：** [持久化协议](../PROTOCOL.md)覆盖轻量/标准/复杂分级，编号协调与稳定 R-ID、权威指针、批准及例外、角色分离、工作项/任务/集成状态、候选身份与证据失效、检查点、跨 worktree 访问和原地归档。本次按规则独立恢复了真实 C01；[TEST-001 的隔离演练](TEST-001.md#L16-L28)覆盖待批高版本、错配停点、源码变化、不重编号的两轮审查、局部修复与实质重交、旧验收失效、跨 worktree 可见性和归档。错配及部分审查场景是隔离文档推演，非正式任务状态变更；临时演练已清理，本轮核对其记录而未复建，未验证不同客户端的自动规则加载或切换模型。
- **AC-005 及未验证项：** 实施报告与本审查已绑定同一候选；验收仍待解决上述问题。离线缓存缺 `vary@1.1.2` 是 [TEST-001 的实施证据](TEST-001.md#L13)，本轮未重跑安装。HTTP/WS、PWA/浏览器、实际传输及网络矩阵、容器构建、外部依赖审计、线上部署和托管 CI 均未验证，不用静态结果或替身替代。不另计四条历史资产诊断为候选错误。

**下一步：** 由负责人协调主开发把 R-001～R-004 纳入修复台账，按授权修正工程门禁和测试，保留历史报告，并绑定变更后的候选及受影响证据，再由未参与修复的审查者复验。不要在此任务内擅自修历史资产、跳过红门禁或改变必需检查设置。

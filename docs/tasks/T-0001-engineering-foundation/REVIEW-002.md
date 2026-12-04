# REVIEW-002｜C02 独立复审

任务：T-0001｜轮次：002｜日期：2026-12-04 Asia/Shanghai｜审查者：`foundation-review`，未参与实施或修复。关联 [SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)、[IMPLEMENTATION-002](IMPLEMENTATION-002.md)、[TEST-002](TEST-002.md) 及 [FIXES](FIXES.md)。[REVIEW-001](REVIEW-001.md) 与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 保留，仅适用 C01。

**结论：未通过。** R-001、R-004 可在 C02 标记 `VERIFIED`；R-002、R-003 的首审样本已正确处理，但独立复审仍证实检查器可以把无关的声明当成目标，吞掉原 `pt` 缺预缓存或通知缺图诊断，两个 P1 均不能关闭。另发现 R-005（P2）。本轮实物门禁仍如实报告四条历史诊断；不把历史资源问题本身算成候选缺陷。`AC-003` 尚未通过，不进入正式验收。没有负责人接受 P1 剩余风险的授权。

## 恢复与适用范围

- 按[根规则](../../../AGENTS.md) → [索引](../INDEX.md) → [TASK](TASK.md) → 有效需求、进度、方案与决策恢复。当前 `IN_REVIEW` / W-004，`SPEC-001` 和绑定它的 `PLAN-001` 均获批，无待批版本；当前实施入口为 `IMPLEMENTATION-002`。台账 4 项在复审前均为 `FIXED_PENDING_REVIEW`。批准仍限治理与工程工具，未授权修业务资产、安装依赖、运行应用、联网、提交或发布。仅创建本审查，不改台账或状态入口。
- `git status --short --branch --untracked-files=all`、`git worktree list`、`git rev-parse HEAD`、`git diff --cached --name-status` 核实：仅 `D:\project\WispDrop` / `dev-custom`，HEAD `372814cf19d13dcc77300b23f4ff9f638458bb42`，无暂存差异；[包脚本](../../../package.json)是唯一跟踪修改，仅增加两个检查命令，其余候选文件未跟踪。业务树、锁、配置模板、许可、Docker、旧工作流无差异。原未跟踪 [AUDIT-001](../../../AUDIT-001.md)仍在原路径，SHA-256 `41fd99822e1f757c20ddaa0e3cf0f9e5f0d7fd04ba36bad95fdf19b7646ccba0`。
- 对实施表的 13 个文件逐项以实际字节复算 SHA-256，与表一致。路径 Ordinal 排序，按 `path + TAB + lowercaseSha256 + LF` 拼接计算 UTF-8 清单 SHA-256：`74f2878060ef65e0e49e46f4d9d691ad8aaa59e3486c0d13090c16937dab75f3`。审计不属候选；任务索引、任务入口、进度、台账及实施/审查/检查点等指针和记录另核，不作为静态清单项。落盘前再次验证清单、HEAD、暂存和本审查路径不存在。结论不适用于其他工作区或后续差异。

## 独立复跑

Windows PowerShell；Node `v24.18.0`，npm `11.16.0`，Git `2.51.1.windows.1`。npm 设置 `NPM_CONFIG_OFFLINE=true`、`NPM_CONFIG_UPDATE_NOTIFIER=false`、`NPM_CONFIG_LOGS_MAX=0`，工作区无 `node_modules`。自测使用既有的自动清理系统临时 fixture；独立反例通过只读内存替换和 Node 标准输入，不写业务或样本文件，不执行浏览器逻辑。

| 命令 / 方法 | 实际结果 |
| --- | --- |
| `npm run test:check`；对检查器和自测分别 `node --check` | 自测 9/9，两次语法检查退出 0。新增 4 例的断言与 [TEST-002](TEST-002.md) 一致，未覆盖本文的额外反例。 |
| `npm run check` | 退出 1，19 JS、56 JSON、165 条资产引用，四条诊断：`lang/pt.json` 不在预缓存；Twitter 和 OG 各指向缺失的 `images/logo_transparent_512x512.png`；通知指向缺失的 `/images/logo_transparent_128x128.png`。 |
| 同一 `checkProject()` 对照 HEAD | 已核实 `server` / `public` / 锁 / RTC 示例均无跟踪或额外未跟踪、已忽略输入差异。只在内存替换为 `git show HEAD:package.json`，`assert.deepEqual` 对比通过，计数和四条诊断逐项相同。 |
| `git diff --check` 与未跟踪补查 | 退出 0；对落盘前 20 个非审计未跟踪文件逐一以 `/dev/null` 为基准做 `git diff --no-index --check`，无空白诊断。 |

## 复审结果与新问题

| ID / 严重度 | 结论 | 独立证据与后续复验标准 |
| --- | --- | --- |
| R-001 / P1 | `VERIFIED`（原带引号/不带引号差异） | 保留原社交图片路径，去掉两个角色属性的引号，C02 仍报原四项；另加入缺失脚本，`src` 有无引号均得完全相同的第 5 条诊断，前置的属性含引号内 `>` 也不影响识别。见[属性和资源分支](../../../dev/checks/check-project.mjs#L40-L47)。独立的新 HTML 语义问题另见 R-005。 |
| R-002 / P1 | `CONFIRMED`，不能标 `VERIFIED` | 含正确参考值的块注释和普通字符串不再遮蔽实际 SW，单独的 computed SW 清单也会显示格式诊断，首审样本已解决。但[数组读取](../../../dev/checks/check-project.mjs#L26-L35)只计算可匹配的字面量，不核实际作用域或同目标的非字面量赋值。只在内存把原 SW 清单包在 `Object.freeze` 内（内容不变），再在未调用函数内保留同名参考表，参考表比真实清单多 `pt`；它错误接受函数局部表。同理，语言列表先初始化为空字面量、紧接着用 `Object.freeze` 设为原来的列表，门禁只取初始化。两个变体均通过 `node --check -`，实际仍缺 `pt`，结果 4→3，未报声明不支持。应识别原有消费位置所属的实际声明；额外同名声明或未支持的赋值使目标不明时必须报错，不能选择恰好命中正则的项。 |
| R-003 / P1 | `CONFIRMED`，不能标 `VERIFIED` | 原通知字段移至同行后结果仍是四条；只留注释而无图标字段能报缺少声明。但[检查器](../../../dev/checks/check-project.mjs#L174-L188)以全文件中任一活跃 `icon:` 满足 `found`，不确认属于[实际通知参数](../../../public/scripts/ui.js#L2507-L2518)。内存中把通知选项的静态键换为等价的 `['icon']`，原路径不变，再加入一个不参与通知的 UI 配置，其 `icon` 指向现有图片。变体语法退出 0，实际通知缺图消失（4→3），也未报格式不支持。应绑定到通知实际使用的选项；无关字段不能让应报错的通知声明静默通过。 |
| R-004 / P2 | `VERIFIED` | 内存中删除 `node_modules/express` 记录并改锁顶层名称、版本，除原四项外，精确增加预期的三条锁诊断。[锁检查](../../../dev/checks/check-project.mjs#L95-L120)符合[开发说明](../../development.md#L10-L17)所限的顶层身份、根字段和必需直接记录，不是 semver 解析、完整解析图或安装验证。 |
| R-005 / P2（新增） | `CONFIRMED` | [HTML 扫描](../../../dev/checks/check-project.mjs#L152-L171)不区分标签文本语境，也不解码属性字符引用。内存中在只读 `textarea` 内显示图片标签样例，非实际图片元素却新增一条缺图（4→5）；只把两个图片 Meta 的角色冒号改成浏览器等价的数字字符引用 `&#58;`，结果 4→2。这是合法 HTML 语境/解码的问题，不是 R-001 的引号问题。当前页面不使用这些写法；应补上下文及属性解码的用例，或对影响受检声明但不支持的写法明确报错，不能把样例文本当正式标签、也不能静默漏掉直接声明。 |

## 范围与下一步

- [只读 CI](../../../.github/workflows/engineering-checks.yml)字节与 C01 相同：普通 PR 和目标分支 Push，`contents: read`、无持久凭证、固定 Actions 与检查运行器、5 分钟时限，无标签、产物和发布操作；两命令一致，无忽略门禁退出码。托管执行未验证。根规则、协议和原隔离恢复演练适用范围无变化；本轮实际恢复了当前候选，未重演另一 worktree 或客户端自动加载。
- 开发说明如实限定不做通用 HTML/JS 解释、动态 URL 或完整锁图；本轮 P1 是超出受支持形态时**没有报错且错认了目标**，与 [D-004](DECISIONS.md#L15-L17)及[实施声明](IMPLEMENTATION-002.md#L5-L9)的停点不符。离线缺包仍是 [TEST-001](TEST-001.md#L13) 的历史实施证据，本轮未重新安装；HTTP/WS、真实浏览器及传输、容器、外网和托管 CI 均未验证。`NOT_MERGED` / `NOT_RELEASED`，不签发验收结论。
- 由主开发维护台账：R-001、R-004 可引用本卷标记 `VERIFIED`，R-002、R-003 保留原编号并继续修复，R-005 纳入追踪。下一步按授权修正门禁及测试、绑定新候选，再独立复验；不修历史资产、不改变工作流必需性、不借复审提交或发布。

# REVIEW-003｜C03 独立复审

任务：T-0001｜轮次：003｜日期：2026-12-04 Asia/Shanghai｜审查者：`foundation-review`，未参与实施或修复。关联 [SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)、[IMPLEMENTATION-003](IMPLEMENTATION-003.md)、[TEST-003](TEST-003.md)、[FIXES](FIXES.md)；[首审](REVIEW-001.md)和[第二轮](REVIEW-002.md)仍分别绑定 C01 和 C02。

**结论：未通过。** R-001、R-004、R-005 可在 C03 标为 `VERIFIED`；R-002、R-003 的上一轮反例均已改善，但两项的验收停点仍能漏报，P1 保留原编号，不可关闭。新证据是同一目标声明/选项的反例，不另外编号。未获负责人接受 P1 剩余风险的授权，`AC-003` 不通过，不进入正式验收。实际 C03 未掩盖四条历史诊断，历史红灯本身不是本候选缺陷。

## 候选与现场

- 按[根规则](../../../AGENTS.md) → [索引](../INDEX.md) → [TASK](TASK.md)及有效需求、[进度](PROGRESS.md)、方案与[决策](DECISIONS.md)恢复；`IN_REVIEW` / W-004。`SPEC-001` 和引用它的 `PLAN-001` 均获批，没有待批准版本。只复审并创建本文件，不改台账、任务状态、源码、依赖或发布设置。
- `git status --short --branch --untracked-files=all`、`git worktree list`、`git rev-parse HEAD` 和暂存差异核对：仅 `D:\project\WispDrop` / `dev-custom`，HEAD `372814cf19d13dcc77300b23f4ff9f638458bb42`，暂无暂存差异。[包清单](../../../package.json)是唯一跟踪修改，其余候选文件未跟踪。业务源码、资产、锁、配置模板、许可、Docker、旧工作流均无差异。[原审计](../../../AUDIT-001.md)仍为候选外未跟踪文件，实际 SHA-256 `41fd99822e1f757c20ddaa0e3cf0f9e5f0d7fd04ba36bad95fdf19b7646ccba0`。
- 实施表 14 个路径逐项按实际字节复算，均匹配。路径 Ordinal 排序后以 `path + TAB + lowercaseSha256 + LF` 拼接，UTF-8 清单 SHA-256 为 `b8cd319559711ad2236a825daa81893973d550ff2aefadf4fb118936fecc2158`。索引、状态、台账、实施/审查报告及快照按路径另核，不进入聚合哈希。落盘前确认本文件不存在、HEAD 和暂存不变，重新核 14 项与聚合均一致。结论不适用于其他工作区或后续修改。

## 独立验证

Windows PowerShell；Node `v24.18.0`，npm `11.16.0`，Git `2.51.1.windows.1`。npm 设置 `NPM_CONFIG_OFFLINE=true`、`NPM_CONFIG_UPDATE_NOTIFIER=false`、`NPM_CONFIG_LOGS_MAX=0`；无 `node_modules`。独立反例只替换内存读入文本，JS 样本以 `node --check -` 检查语法，不运行浏览器逻辑、不落样本文件。

| 命令 / 方法 | 独立结果 |
| --- | --- |
| `npm run test:check`；检查器和测试分别 `node --check` | 自测 12/12、退出 0；两次语法检查退出 0。审阅了三条新增用例的正反断言。 |
| `npm run check` | 退出 1；19 JS、56 JSON、165 条引用。四条诊断：`lang/pt.json` 缺预缓存，Twitter/OG 各指向缺失的 `images/logo_transparent_512x512.png`，通知指向缺失的 `/images/logo_transparent_128x128.png`。 |
| 同一 C03 检查器对照 HEAD | 核实扫描的业务树、锁和 RTC 示例对 HEAD 无差异，也无额外未跟踪或已忽略输入；仅在内存用 `git show HEAD:package.json` 替代包清单读取。`assert.deepEqual` 通过，计数和四条诊断逐项一致。 |
| `git diff --check`；未跟踪补查 | 退出 0；审查文件创建前 23 个非审计未跟踪文件以 `/dev/null` 为基准做 `git diff --no-index --check`，无空白诊断。 |

## R 项判定

| ID / 严重度 | C03 结论与证据 |
| --- | --- |
| R-001 / P1 | **`VERIFIED`，未回归。** 两个图片 Meta 的角色去引号后仍有原四条。增加同一个缺失脚本，`src` 有无引号都新增相同的第 5 条诊断；同时包含引号内的 `>`，没有截断标签。 |
| R-002 / P1 | **`CONFIRMED`，不能 `VERIFIED`。** 上一轮的注释假清单不影响实物，`Object.freeze` 的实际 SW 清单与同名局部字面声明并存、语言表先初始 literal 再用计算表达式直接赋值，两者现在都报 `expected exactly one assignment in active source`，不再静默采用参考表。但[写入筛选](../../../dev/checks/check-project.mjs#L26-L39)只数普通 `=`。同一直接属性 `Localization.supportedLocales` 先字面初始化为空数组，紧接用 `&&=` 写回原语言表，语法退出 0；左值为空数组仍为真，实际启用 `pt` 的语义未变，但门禁只读第一次写入，4→3，既不报 `pt` 也不报不支持。应在本项目受检目标上拒绝额外的直接写入（含复合赋值），不是要求解释其表达式。 |
| R-003 / P1 | **`CONFIRMED`，不能 `VERIFIED`。** 上一轮 `['icon']` 加无关 UI 的 `icon` 对象，仍准确报原通知缺图；真正通知选项中没有图标时明确报无声明。但[选项读取](../../../dev/checks/check-project.mjs#L82-L88)只排除少数对象闭合后的字符。仍在 `_notify` 中、仍以 `const config` 直接传给 `new Notification`，在内存中令右侧为两个对象的 `&&` 表达式，左侧图标是存在的素材，右侧是原实际配置和缺图。语法退出 0，左侧对象为真，实际选项是右侧；检查器把左侧误当完整字面对象，4→3，未报不支持。应验证整个 `config` 初始化式是项目约定的单个字面对象，而非只接受以对象开头的前缀。 |
| R-004 / P2 | **`VERIFIED`，未回归。** 内存变体删锁中的 `node_modules/express` 记录并改锁顶层包名和版本，原四项之外精确增加三条对应锁诊断。范围仍是顶层身份、根字段与必需直接解析记录，不是完整锁图或安装验证。 |
| R-005 / P2 | **`VERIFIED`。** 在 `textarea` 中显示缺失图片标签样例不再增加诊断；原图片 Meta 的角色冒号分别改为数字和命名字符引用，并编码内容路径的斜线，结果仍与原四条逐项一致。对应[原始文本扫描与常见属性解码](../../../dev/checks/check-project.mjs#L110-L142)，不外推为完整 HTML 解析。 |

## 范围与下一步

- [开发说明](../../development.md#L10-L17)明确只检项目约定的唯一字面赋值和通知选项，不要求解析任意 JS/HTML。上述剩余两例均在实际受检目标处：一处直接多写，另一处右侧不是单个字面对象。[D-004](DECISIONS.md#L15-L17)要求不支持时不能自动当通过；能明确拒绝即可，不要求推导运行时值。
- [只读 CI](../../../.github/workflows/engineering-checks.yml)字节与前轮一致。静态核对普通 PR / 分支 push、`contents: read`、不持久化凭证、固定 Actions / Node、超时、同两条检查命令，无标签、写权限或发布产物。没有运行托管 CI。根入口、任务协议和[原隔离恢复演练](TEST-001.md#L16-L28)仍按原范围适用；本轮核对真实当前指针，未复建演练 worktree。
- [缺离线缓存](TEST-001.md#L13)仍为历史实施证据（`vary@1.1.2`）；本轮未安装依赖、启动应用、联网或提交。HTTP/WS、实际浏览器/PWA/传输、容器、外部网络和托管 CI 均未验证；`NOT_MERGED` / `NOT_RELEASED`。
- 下一步由主开发把 R-001、R-004、R-005 的 C03 复验结果入账，保留 R-002、R-003，修正两类不支持的声明未报错问题并增加反例，再绑定新候选交独立复验。不要修历史资产或改变门禁权限来使当前报告变绿。

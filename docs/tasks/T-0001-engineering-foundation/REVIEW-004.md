# REVIEW-004｜C04 独立复验

任务：T-0001｜轮次：004｜日期：2026-12-04 Asia/Shanghai｜审查者：`foundation-review`，未参与实施或修复。关联 [SPEC-001](SPEC-001.md)、[PLAN-001](PLAN-001.md)、[IMPLEMENTATION-004](IMPLEMENTATION-004.md)、[TEST-004](TEST-004.md) 与 [FIXES](FIXES.md)。本轮复验 [REVIEW-003](REVIEW-003.md) 的未关闭项；历史审查保持原候选适用范围。

**结论：通过。** R-002、R-003 已独立复验，可标 `VERIFIED`；R-001、R-004、R-005 在 C04 未回归，保留 `VERIFIED`。在批准的工程基础与静态检查范围内，没有新增阻断项或未关闭 P1，可以进入正式验收。这个结论不等于项目门禁已绿：C04 仍以非零退出如实报告四条历史资产诊断，也不等于业务、托管 CI 或发布验收。

## 候选与恢复

- 按[根规则](../../../AGENTS.md)、[索引](../INDEX.md)、[TASK](TASK.md)、有效需求、[进度](PROGRESS.md)、方案与[决策](DECISIONS.md)恢复。`IN_REVIEW` / W-004，`SPEC-001` 和与它绑定的 `PLAN-001` 均已批准，无待批版本；有效实施报告为 `IMPLEMENTATION-004`。仅获授权创建本复验记录，不改台账、源码或任务指针。
- `git status --short --branch --untracked-files=all`、`git worktree list`、`git rev-parse HEAD`、暂存差异核对：仅 `D:\project\WispDrop` / `dev-custom`，HEAD `372814cf19d13dcc77300b23f4ff9f638458bb42`，无暂存差异。[包清单](../../../package.json)是唯一跟踪修改，仅增加两个检查脚本；其余候选路径未跟踪。业务源码和资产、锁、配置模板、许可、Docker、旧工作流无差异。原未跟踪 [AUDIT-001](../../../AUDIT-001.md) 仍在原路径，实际 SHA-256 `41fd99822e1f757c20ddaa0e3cf0f9e5f0d7fd04ba36bad95fdf19b7646ccba0`。
- 实施表的 15 项逐项按实际文件字节重算 SHA-256，与表相符。路径 Ordinal 排序，以 `path + TAB + lowercaseSha256 + LF` 拼接的 UTF-8 清单 SHA-256：`2d5eb734290a0ea633d621b3231f818c3ee10189f767d8a9a3a011ad051c7b29`。索引、状态、台账及实施、审查、快照等不计入清单，另核其指针。写前确认本文件不存在，再核 15 项、聚合、HEAD 与暂存；结论仅绑定该未提交差异和工作区。

## 独立复跑

Windows PowerShell，Node `v24.18.0`，npm `11.16.0`，Git `2.51.1.windows.1`。npm 离线，禁更新通知和 npm 日志，工作区无 `node_modules`。自测使用既有自动清理的临时合成项目；追加反例只覆盖内存读取并用 `node --check -` 验证 JS 语法，不改产品文件或执行浏览器代码。

| 命令 / 方法 | 结果 |
| --- | --- |
| `npm run test:check`，分别对检查器和测试运行 `node --check` | 自测退出 0，14/14；两次语法检查均退出 0。新增断言覆盖复合写入、直接索引/数组方法修改、组合初始化式和额外使用通知选项。 |
| `npm run check` | 退出 1；19 JS、56 JSON、165 条引用。4 条既有诊断：`lang/pt.json` 缺预缓存，Twitter/OG 各指向缺失的 `images/logo_transparent_512x512.png`，通知指向缺失的 `/images/logo_transparent_128x128.png`。 |
| 同一 C04 `checkProject()` 对照 HEAD | 核实扫描的业务树、锁和 RTC 示例对 HEAD 无差异，无额外未跟踪或已忽略扫描输入；只在内存以 `git show HEAD:package.json` 替换包清单读取。`assert.deepEqual` 通过，计数与四条诊断完全相同。 |
| `git diff --check` 和未跟踪补查 | 退出 0。创建本卷前，对 26 个非审计未跟踪文件逐项以 `/dev/null` 为基准做 `git diff --no-index --check`，无空白诊断。 |

## 稳定问题编号与复验结论

| ID / 原严重度 | C04 判定与证据 |
| --- | --- |
| R-001 / P1 | **`VERIFIED`，无回归。** 原社交角色以无引号写法仍保留诊断；另加无引号的缺失脚本，得到预期第 5 条诊断。先前有/无引号对照自测通过。 |
| R-002 / P1 | **`VERIFIED`，可关闭。** 独立重放上一轮原路径：在本地化源码的内存副本中，同一语言字段先字面初始化为空数组，再以 `&&=` 写回原数组。语法退出 0，C04 在本地化声明位置明确报 `expected exactly one assignment in active source`，其余三条历史诊断未变；不再静默接受第一次赋值。[写入筛选和直接修改检查](../../../dev/checks/check-project.mjs#L26-L61)与新增断言一致，以前的注释假清单和 computed/同名清单测试也均通过。 |
| R-003 / P1 | **`VERIFIED`，可关闭。** 独立重放上一轮原路径：通知仍直接消费 `const config`，其初始化用 `&&` 连接图标存在的对象与原缺图对象。语法退出 0，C04 在通知位置明确报 `expected a standalone Notification config literal`，其余三条历史诊断未变。另确认实际选项使用字面计算键、同时存在无关 UI 图标时仍报原通知缺图。[读取器](../../../dev/checks/check-project.mjs#L81-L120)拒绝组合与额外使用，保留项目现有独立初始化写法。 |
| R-004 / P2 | **`VERIFIED`，无回归。** 改锁顶层身份并删除 `node_modules/express` 解析记录时，相对基线精确新增三条锁诊断。范围仍是顶层、根字段与必需直接记录，不推断完整依赖解析或安装。 |
| R-005 / P2 | **`VERIFIED`，无回归。** `textarea` 的图片标签样例没有新增诊断，直接图片 Meta 角色中的数字字符引用仍保留缺图诊断；命名引用与编码路径也由原合成自测覆盖。 |

## 适用性、未验证项与下一步

工程验收证据已齐备：Git/授权和恢复指针相符（AC-001），[开发说明](../../development.md#L10-L17)与实际检查范围一致（AC-002），离线门禁及修复按当前静态契约核实（AC-003），原[恢复演练](TEST-001.md#L16-L28)及真实候选重绑定的记录仍适用（AC-004），独立实施和审查证据已按候选绑定（AC-005），可另出正式验收记录。本卷不保证任意未来 JS 变体、间接引用或完整语言解析。

[只读 CI](../../../.github/workflows/engineering-checks.yml)与早轮字节一致：普通 PR / 分支推送、只读权限、无持久凭证、固定 Actions 和 Node、超时、同两条命令，无标签、产物上传或发布。托管执行未验证。[实施时缺离线缓存](TEST-001.md#L13)仍记为 `vary@1.1.2`，本轮未重新安装；未联网、启动应用或提交。HTTP/WS、浏览器/PWA、传输、容器、外网和托管 CI 均未验证，未合并、未发布。

下一步由任务维护者按本卷在台账记录关闭、推进独立的正式验收；不修改历史资产、忽略红灯或擅自触发集成发布。

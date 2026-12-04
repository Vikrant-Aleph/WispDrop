# IMPLEMENTATION-001｜工程基础候选交付

任务：T-0001｜实施者：主开发 Agent｜日期：2026-12-04 Asia/Shanghai｜适用 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)｜首次交付。基准：`372814cf19d13dcc77300b23f4ff9f638458bb42`，`dev-custom`，`D:\project\WispDrop`，未提交。集成/发布：`NOT_MERGED` / `NOT_RELEASED`。

## 实际完成

- 建立 [长期入口](../../../AGENTS.md)、[架构](../../architecture.md)、[开发说明](../../development.md)与[任务协议](../PROTOCOL.md)，通过 [索引](../INDEX.md)原地归档；记录有效需求、方案和批准范围，不移动上一轮审计。
- 在 [包脚本](../../../package.json)增加 `check`、`test:check`，分别调用 [检查器](../../../dev/checks/check-project.mjs)及 [Node 自测](../../../dev/checks/check-project.test.mjs)。不安装依赖；以纯读方式检查实际声明，不执行浏览器脚本，也不静默放过发现。放在已排除于 Docker 构建上下文的 `dev/`，不改 Docker 或发布工作流。[决策](DECISIONS.md)说明取舍。
- 新建 [Engineering checks](../../../.github/workflows/engineering-checks.yml)：普通 PR/分支推送执行相同命令，只读权限、无持久 checkout 凭证、固定检查用 Node 和超时，无发布动作；未运行线上 workflow。没有改运行时支持、业务、公共协议、锁或许可。
- 在隔离的本地双 worktree 使用新的独立 Agent 执行恢复，无正式记录污染；临时 npm 和演练目录已核对并清理。详见 [TEST-001](TEST-001.md)。

## 候选身份 C01

下列唯有 `package.json` 是相对 HEAD 的已跟踪修改（未暂存）；其余均为新增未跟踪候选文件。内容哈希是实际文件字节的 SHA-256。按路径字典序，从表中每行取 `path + TAB + lowercaseSha256 + LF` 拼接后计算 UTF-8 SHA-256，清单指纹为 `47a701cdab52c04d709f59d717f4136fbac78700573015d70a1117321b7db43a`。

| 路径 | SHA-256 |
| --- | --- |
| `.github/workflows/engineering-checks.yml` | `1bd9b41cf3755a23eb28d2044db15e9118a19071d914e219b8238b67e8215d81` |
| `AGENTS.md` | `ab7ea93793c8700121c9d77dfae2eca79274c67c1077fe8a70113d8c6f30cfb3` |
| `dev/checks/check-project.mjs` | `21a05eb44d9f6be79188b8f45d5b9528e557df75c74b0ce9df6b2f404f3689c2` |
| `dev/checks/check-project.test.mjs` | `a68669ba52d3a92fac9639e976d832af9fba142822f9585d8d7f5a5638cb31f4` |
| `docs/architecture.md` | `a31ea49219a7453856d1ea022702e48848b273f2332ef6d859d345d2fc423cf7` |
| `docs/development.md` | `158f7f000b91e28c8ee6b0a781557f76861098310ddea4f1eaace8127069caf3` |
| `docs/tasks/PROTOCOL.md` | `bf94eb7fd59bb75a2291d4b3dab1d93c26a5df275e2727008cfcb75d69a8ec07` |
| `docs/tasks/T-0001-engineering-foundation/DECISIONS.md` | `05cb9bbd86e41d630076bc4bdcd268b7322544c90dd76e049d324b8e48960f51` |
| `docs/tasks/T-0001-engineering-foundation/PLAN-001.md` | `cb5f5120e1a5912071ed2d6ac073bb4de5c080abe32ab01b386a6cdf5d14c96a` |
| `docs/tasks/T-0001-engineering-foundation/SPEC-001.md` | `016701a636dc8971f7a94e67a4af72e10a60b0c11928c559f01f8d3a8ab93d78` |
| `docs/tasks/T-0001-engineering-foundation/TEST-001.md` | `0893801a9a1aa633dcbd6d9a9d22ef38e98c2ea78912cdf7f8b04d0f74c94aa7` |
| `package.json` | `7ace214a4ade305a2235fe922ffe78bfeafca3a151432da48c558dd3e6bdde8d` |

状态索引、`TASK`、`PROGRESS`、本实施报告、审查/修复、验收和快照不纳入静态候选哈希，逐项核对其真实内容与版本指针。原有未跟踪 [审计](../../../AUDIT-001.md)不属于候选，哈希及可访问性见[进度](PROGRESS.md)。不能把 C01 或本报告当成已提交版本；只有当前工作区中能看见以上实际文件。

## 自检与验收适用性

| 标准 | 自检结果 |
| --- | --- |
| AC-001 | 确认分支、HEAD 和暂存区不变；唯一改动的跟踪文件为包脚本；原审计保持原样。无远程操作。 |
| AC-002 | 检查了落盘时的 59 个本地 Markdown 引用；当前入口和 npm 命令一致。 |
| AC-003 | `node --check`（新增检查与测试脚本）通过，`npm run test:check` 五例通过；`npm run check` 真实退出 1，同一检查器对干净 HEAD 的 4 条诊断与候选完全一致。没有现有失败豁免。CI 配置本地人工核对，未在托管环境执行。 |
| AC-004 | [隔离演练](TEST-001.md)包含独立恢复、实际候选和 worktree 可访问性、待批高版本和历史报告的失效场景；错配变体采用文档驱动推演。 |
| AC-005 | 本卷是实施者自检交付，独立审查与验收尚未取得。缺离线包，HTTP/WS/浏览器及容器未测，未用替代程序冒充通过。 |

独立审查关注：候选指纹、失败确属基线、检查器正常/失败测试、只读 CI 边界、恢复协议的停点和 `TASK`/索引的一致性。若需回退，先比对本表与实际差异，按单个授权文件撤销或另案处理；不要触碰原审计和他人改动。

# T-0007｜图标接入、双语 README 与公开发布清理（交接）

2026-12-07（Asia/Shanghai）｜主开发 Agent。状态 `ARCHIVED`（2026-12-10 用户指示除手机 PWA 安装外全部归档；原地归档）：第 1 轮审查（[REVIEW-001](REVIEW-001.md)）的 R-001～R-005 经第 2 轮复审（[REVIEW-002](REVIEW-002.md)）标 `VERIFIED`；第 2 轮新发现 R-006（记录一致性）经第 3 轮复审（[REVIEW-003](REVIEW-003.md)）确认修复，U-008 由负责人记录确认。用户已确认采用微提亮的「纸页＋波纹」图标，并于 2026-12-07 指示“归档吧”及“正式推送”。代码与记录已提交到本地 `master`（`f1394d623e761a4ee4151d75e01b1f619c0eb21f`）并推送到 fork master；未合并上游、未打标签或发布。

- 工作区：`D:\project\WispDrop`，`master`，HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`；相对本地分叉基线 `372814cf19d13dcc77300b23f4ff9f638458bb42` 领先 7 个已提交差异，未推送；无暂存差异；单一 worktree。
- 已提交候选：主提交 `f1394d623e761a4ee4151d75e01b1f619c0eb21f` 包含 **117 个候选路径**（17 删除、86 修改、14 未跟踪）及其记录；[candidate-manifest.json](candidate-manifest.json) 原始字节 SHA-256 见本文件清单复核段。清单排除整个 T-0007 记录目录 `docs/tasks/T-0007-wispdrop-release/`。修复前的 121 路径清单（`7707efcb…`）与修复后、归并前的 123 路径清单（`5939d3a3…`）只代表当时的送审候选。记录归并后路径数少于此前，是因为七个逐轮记录文件现在都位于被排除的记录目录内，不是产品文件被删。
- 候选还包含 `AGENTS.md` 的 +62 行（全文 83 行，HEAD 为 21 行）：这是会话期间由环境/负责人追加的长期工程规则，不是产品改动。**负责人已于 2026-12-07（Asia/Shanghai）明确“AGENTS.md 要随候选提交”**，因此它是本次提交范围的确认部分（REVIEW-002 U-008 已解决）。该确认只涉及提交范围，不授权推送、打标签、发布或部署。
- 记录归并：七个未编号的 `docs/tasks/wispdrop-*` 目录与根级逐轮记录已按“单一任务 ID”归入 T-0007；逐轮笔记原样移入 [history/](history/README.md)（仅文件名改为 ROUND-N），原目录删除。这是记录整理，未改产品代码或审查结论。[REVIEW-001](REVIEW-001.md) 保留原文，其中出现的 `wispdrop-icon-handoff` 与 121 路径等描述是归并前的事实，不是当前路径。
- 有效记录：当前候选实施 [IMPLEMENTATION-002.md](IMPLEMENTATION-002.md)（修复轮，绑定 117 路径）；历史快照 [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)（121 路径、24/34/6 计数属当轮事实，开头已标注适用边界）；审查 [REVIEW-001.md](REVIEW-001.md)、[REVIEW-002.md](REVIEW-002.md) 与 [REVIEW-003.md](REVIEW-003.md)（原文均不改写）；问题台账 [FIXES.md](FIXES.md)（R-001～R-005 由 REVIEW-002 标 `VERIFIED`，R-006 由 REVIEW-003 标 `VERIFIED`；U-008 记录确认）；实时进度 [PROGRESS.md](PROGRESS.md)。
- 任务规模说明：本任务为交接与局部修复，需求来自用户逐轮指令及既有 T-0003/T-0005/T-0006 记录，未另建 `SPEC/PLAN`；实施与审查分别有 001 版记录。

## 审查处理摘要

| ID | 原级别 | 处理 | 证据 |
| --- | --- | --- | --- |
| R-001 | P2 | T-0006 历史测试改读英文版并分别断言双语 fork 身份 | 完整 8/8（原 6/8） |
| R-002 | P2 | 分配 T-0007、登记 INDEX、新增 PROGRESS、更新 TASK | 索引可一步到达本任务 |
| R-003 | P2 | CLI 拦截未显式确认的旧上游 `pairdrop.net` 配置 | 3/3，含旧配置与显式确认 |
| R-004 | P3 | 新增纯 Node 图标资产门禁并纳入 `test:check` | 4/4；三处变异均被捕获 |
| R-005 | P3 | 删除 4 个无引用 symbol；7 个自绘 symbol 仅格式化 | check 0 问题；关于页 8/8 包含历史 6 项 |
| R-006 | P2 | 复审范围 123 → 117；001 标历史边界；新增 002 绑定当前候选 | 清单 117；当前计数 28/35/8/10 一致；REVIEW-003 `VERIFIED` |

## 复审入口与边界

- 复审范围：当前候选全部 **117 路径**；重点 R-006 的记录一致性修正，并确认 R-001～R-005 未被记录改动影响。产品代码在 REVIEW-002 后未变。真实 PWA、远程仓库、Docker/CLI、托管 CI 与完整首发 7 提交仍属未验证（REVIEW-001/002 U-001/U-002/U-004/U-005）。
- `AGENTS.md` +62 行为环境/负责人追加的长期规则，负责人 2026-12-07 已确认**随候选提交**（REVIEW-002 U-008 已解决）；提交时须与 117 路径一起纳入，不得只提交产品改动而漏掉该文件。
- 第 3 轮独立复审已完成：[REVIEW-003](REVIEW-003.md) 通过（R-006 `VERIFIED`）；归档见文末。
- 跨分支/worktree 不自动共享本候选与记录；如需在别处复核，必须带完整快照（含删除与未跟踪文件）再核对清单哈希。

## 清单复核命令（PowerShell，从仓库根运行）

```powershell
@'
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
const folder = 'docs/tasks/T-0007-wispdrop-release/';
const raw = readFileSync(folder + 'candidate-manifest.json');
const sha = value => createHash('sha256').update(value).digest('hex');
assert.equal(sha(raw), '97f67fe8662d77eeaedd0f1989cac36424a1d9cb5557d9356737edf795a07b9b');
const manifest = JSON.parse(raw);
const git = (...args) => execFileSync('git', args, {encoding: 'utf8'});
assert.equal(git('rev-parse', 'HEAD').trim(), manifest.base);
assert.equal(git('branch', '--show-current').trim(), manifest.branch);
const states = new Map(git('status', '--porcelain=v1', '-z', '--untracked-files=all', '--no-renames')
    .split('\0').filter(Boolean).filter(line => !line.slice(3).startsWith(folder))
    .map(line => [line.slice(3), line.slice(0, 2)]));
assert.equal(states.size, manifest.files.length);
for (const file of manifest.files) {
    assert.equal(states.get(file.path), file.status, file.path);
    if (file.status === ' D') assert.equal(existsSync(file.path), false, file.path);
    else assert.equal(sha(readFileSync(file.path)), file.sha256, file.path);
}
console.log(`${manifest.files.length} candidate paths matched`);
'@ | node --input-type=module
```

> **快照边界：** 上述清单绑定提交前 HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7` 的 117 路径候选；主提交 `f1394d623e761a4ee4151d75e01b1f619c0eb21f` 已包含这些内容。提交后当前 HEAD 已移动，不能对当前 HEAD 重跑该命令（已提交路径不再是未提交差异）；清单作为审查快照保留，当前状态以 [INDEX](../INDEX.md)、本 TASK 和 Git 提交为准。

## 归档

- 2026-12-07（Asia/Shanghai），用户以“归档吧”指示原地归档。验收依据：[REVIEW-003](REVIEW-003.md) 通过、R-001～R-006 均 `VERIFIED`、U-008 由负责人记录确认、[FIXES](FIXES.md) 与 [PROGRESS](PROGRESS.md) 已同步；本任务为交接与局部修复，未另建 `REPORT`，本 TASK 即归档记录。
- 归档形态：目录与任务 ID 不变；[INDEX](../INDEX.md) 已将 T-0007 移入历史任务并标记 `ARCHIVED`；主提交 `f1394d623e761a4ee4151d75e01b1f619c0eb21f` 已推送到 `origin/master`（fork `Vikrant-Aleph/WispDrop`），未合并上游、未发布（`MERGED（本地 master 与 fork master；未合并上游） / NOT_RELEASED`）。
- 2026-12-07 用户“正式推送吧”；目标 remote `origin=https://github.com/Vikrant-Aleph/WispDrop.git`，`upstream=https://github.com/schlagmichdoch/PairDrop.git`；push 从 `372814c` 到 `f1394d6` 完成。记录提交随本文件一并推送；本次推送不构成上游合并、打标签或发布授权。
- 保留限制：真实已安装 PWA 升级、远程仓库/FAQ/issue、Docker/CLI/托管 CI、完整首发 7 提交仍未验证（REVIEW-001/002/003 U-001/U-002/U-004/U-005）；R-003 手改变体、R-004 变异实验与 T-0003 历史测试债见 [REVIEW-003](REVIEW-003.md) U-009/U-010/U-011。归档不消除这些限制，也不构成推送、发布或部署授权。
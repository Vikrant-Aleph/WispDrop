# PROGRESS - T-0017 UI/性能/README 优化

- **分支**: `master`
- **基准提交**: `16de2ec`
- **当前候选**: 修复链末端（见下）
- **最近更新**: 2026-12-10（Asia/Singapore）

## 阶段

`IN_REVIEW` — 已按 REVIEW-001 完成可处理项修复，等待独立复审。

## 工作项状态

| 编号 | 工作项 | 状态 | 说明 |
| --- | --- | --- | --- |
| W-001 | 设备卡片边框语义色 | DONE | `styles-deferred.css` |
| W-002 | 雷达核心颜色过渡 | DONE | `styles-main.css` |
| W-003 | 设备卡片移除过渡 | DONE | CSS `[removing]` + `ui.js:_onPeerDisconnected` |
| W-004 | 灰色按钮悬停背景 | DONE | `styles-main.css` |
| W-005 | 深色主题对比度 | DONE | `--muted` #c2cbd6 / `--faint` #b3bcc9 |
| W-006 | 触摸监听 passive | DONE | `touchstart` 保留 passive；`touchend` 移除 |
| W-007 | 品牌 SVG preload | DONE | `index.html` |
| W-008 | README 双语重构 | DONE | 徽章/快速开始/架构图/许可证；删除失效 Docker 徽章；合并重复章节 |
| W-009 | CONTRIBUTING 补全 | DONE | 补回书名、issue 查重、Dependabot、翻译指引 |
| W-010 | 任务索引登记 | DONE | `docs/tasks/INDEX.md` |
| W-011 | SPEC/PLAN 追溯补写 | DONE | R-007 修复 |

## 提交链（逐项推送，符合用户"每改一处推一次"要求）

| 提交 | 内容 |
| --- | --- |
| `d5caf57` | T-0017 初稿（8 文件） |
| `bfc1aba` | R-006 恢复误删注释 |
| `6abcc26` | R-003/R-008 IMPLEMENTATION 候选与验证记录更正 |
| `5f91672` | R-004 接通设备卡片淡出 |
| `a61cd14` | R-009 CONTRIBUTING 补全 |
| `200bea3` | R-005/R-011 README 修复 |

## 验证记录

| 命令 | 环境 | 结果 |
| --- | --- | --- |
| `npm run check` | Windows / Node v24.18.0 | `Checked 32 JS files, 56 JSON files, 170 asset references and 111 i18n bindings; 0 problem(s).` |
| `npm run test:check` | 同上 | `tests 141 / pass 141 / fail 0` |

## 审查问题处理

见 [FIXES.md](FIXES.md)。摘要：

- `FIXED_PENDING_REVIEW`: R-001、R-002、R-003、R-004、R-005、R-006、R-007、R-008、R-009、R-011
- `DEFERRED`: R-010（非本任务引入的未跟踪 HTTPS 制品，由负责人决定归属）
- 无 `VERIFIED`（主开发 Agent 不自行标记）

## 未验证 / 未执行

- 浏览器实机视觉验证（设备卡片边框、淡出、雷达核心过渡）
- 触屏长按真机验证
- Docker 镜像实际构建
- 跨浏览器矩阵

## 阻塞与解除条件

无阻塞。R-010 不属于本任务范围，解除条件为：负责人在任何提交前确认 `server/https-dev.js` 与 `server/certs/*` 的归属（删除或加入 `.gitignore`）。

## 下一步

交独立审查 Agent 复审 R-001～R-009、R-011，抽查 R-010 归属说明与 AC-001～AC-008。

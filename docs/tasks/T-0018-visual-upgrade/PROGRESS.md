# PROGRESS - T-0018

- **分支 / HEAD**: `master` / `724683e`（基准）
- **最近更新**: 2026-12-10（Asia/Singapore）

## 工作项状态

| 编号 | 状态 | 提交 | 备注 |
| --- | --- | --- | --- |
| W-001 | DONE | `ed499f1` | check 0 问题；test:check 143/143 |
| W-002 | DONE | （见提交） | 3 个 i18n 键入 en.json；缺键回退 en（localization.js:254）；check 0 问题，114 绑定；143/143 |
| W-003 | DONE | （见提交） | :where 列表改为 .btn-primary/.btn-danger；10 个对话框按钮换类；check 0 问题；test:check 143/143。注：cli-instance.test.mjs 6 项失败为既有问题（不在 test:check 内，CLI 未配置时退出码 1 与测试期望 0 不符），另行处理 |
| W-004 | DONE | （见提交） | 卡片 hover 抬升+阴影、:active 缩放、focus-visible 边框；[status]/[drop]/[removing] 排除，指针语义不变；check 0 问题；test:check 143/143 |
| W-005 | DONE | （见提交） | notify-user 可选 type（info/success/warning/error，缺省或未知为 info）；toast data-type + 图标切换；颜色由 --teal/--warning/--danger 派生；check 0 问题；test:check 143/143。待补：兼容单测 |
| W-006 | TODO | — | |
| W-007 | TODO | — | |
| W-008 | TODO | — | |

## 验证记录

- 基线 `724683e`（2026-12-10）：`npm run check` 0 问题；`npm run test:check` 143/143 通过。工作区仅 T-0018 记录文件与 `INDEX.md` 改动。

## 外部操作

无。

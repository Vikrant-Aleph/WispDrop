# PLAN-001 - T-0018 整体视觉与交互升级

- **任务 ID**: T-0018
- **版本**: 001
- **日期**: 2026-12-10（Asia/Singapore）
- **状态**: APPROVED（依据同 SPEC-001）
- **绑定 SPEC**: [SPEC-001.md](SPEC-001.md)

## 1. 影响范围

| 模块 | 文件 |
| --- | --- |
| 主题与首屏 | `public/styles/styles-main.css`、`public/index.html` |
| 卡片与对话框 | `public/styles/styles-deferred.css`、`public/index.html` |
| 通知 | `public/scripts/ui.js`（`Toast._onNotify` 及少量调用点）、`public/index.html`（图标 symbol） |
| 文案 | `public/lang/en.json`（新增键）；如有中文包同步补齐 |
| 测试 | `dev/checks/ui-accessibility.test.mjs`、`dev/checks/receive-ui.test.mjs`（按需新增断言） |
| 文档 | `README.md`、`README.en.md` |

不涉及：`server/`、`network.js`、`service-worker.js` 路由逻辑、传输与存储模块。

## 2. 工作项（每项一提交一推送）

| 编号 | 工作项 | 依赖 | 验收 | 回滚 |
| --- | --- | --- | --- | --- |
| W-001 | 视觉基调：阴影/层次/圆角/留白变量与全局按钮微交互 | 无 | AC-001、AC-007 | 回退该提交 |
| W-002 | 首屏特性标签（HTML + i18n + 样式） | W-001 | AC-002 | 回退该提交 |
| W-003 | 主操作显式类，替换 `:where()` 列表 | W-001 | AC-003 | 回退该提交 |
| W-004 | 设备卡片状态与微交互 | W-001 | AC-004、AC-007 | 回退该提交 |
| W-005 | 通知类型（`type` 字段、图标、样式、单测） | W-001 | AC-005 | 回退该提交 |
| W-006 | 对话框结构一致性与进出过渡 | W-003 | AC-006、AC-007 | 回退该提交 |
| W-007 | README 双语重构（截图占位） | 无 | AC-008 | 回退该提交 |
| W-008 | 自检、`IMPLEMENTATION-001.md`、记录同步 | W-001～W-007 | AC-009 | — |

## 3. 关键设计选择

1. 只扩展现有变量，不重建主题体系（第 1 项未授权）。
2. 主操作改为显式类：意图写在标记上，比选择器列表更易维护；保留 id 以兼容脚本。
3. 通知类型为可选字段并默认 `info`，保证所有现有调用无需修改即可工作；仅把明显的错误/成功提示改为带类型。
4. 过渡限定 `opacity`/`transform`/颜色，依赖已有全局 reduced-motion 规则。

## 4. 验证计划

- 每个工作项后：`npm run check`、`npm run test:check`。
- 人工（负责人）：`npm start -- --localhost-only` 双标签页，深浅主题、对话框、toast、卡片状态目视确认。

## 5. 风险

- 对话框按钮改类可能影响 `receive-ui` 等测试的选择器：以测试结果为准，只调整选择器不削弱断言。
- 新文案键在非英文语言中显示英文，属已知回退行为。

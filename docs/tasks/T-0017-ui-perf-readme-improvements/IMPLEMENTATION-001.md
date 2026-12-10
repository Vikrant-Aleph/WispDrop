# IMPLEMENTATION-001 - T-0017 UI/性能/README 优化

- **任务 ID**: T-0017
- **实施者**: 主开发 Agent
- **实施日期**: 2026-12-10（Asia/Singapore）
- **候选**: `master` 修复链末端（`d5caf57` → `bfc1aba` → `6abcc26` → `5f91672` → `a61cd14` → `200bea3` → 记录提交），已推送 `origin/master`
- **基准提交**: `16de2ec8fc74651107c9d0a43e2a30413cdaf29`
- **有效需求/方案**: [SPEC-001.md](SPEC-001.md) / [PLAN-001.md](PLAN-001.md)（追溯补写，见 R-007）
- **历史关系**: 本报告为首版实施记录；R-001～R-011 的修复过程记录在 [FIXES.md](FIXES.md)。因修复均局限在原方案边界内，未生成新版 `IMPLEMENTATION-002.md`。

## 1. 实施目标

对应 [SPEC-001.md](SPEC-001.md) 的 REQ-001～REQ-007。

## 2. 实际变更

### 2.1 样式（`public/styles/`）

| 文件 | 变更 |
| --- | --- |
| `styles-deferred.css` | `x-peer.type-secret` 与 `x-peer.type-public-id` 增加 `border-color` 语义色；`x-peer` 增加 `opacity/transform` 过渡与 `x-peer[removing]` 状态；`x-peer[status]` 关闭过渡 |
| `styles-main.css` | 深色主题 `--muted`→`#c2cbd6`、`--faint`→`#b3bcc9`；`.btn-grey` 悬停增加 `background`；`.radar-core` 增加 `color/background-color` 过渡；恢复被误删的 `.radar-ripple` 设计说明注释（R-006） |

### 2.2 页面逻辑（`public/scripts/ui.js`）

- `_onPeerDisconnected` 改为先设 `removing` 属性触发过渡，`transitionend`（`once: true`）后移除节点，并加 250ms 超时兜底以覆盖 `prefers-reduced-motion` 下过渡被禁用的情形。
- `touchstart`（两个处理器）声明 `{ passive: true }`；`touchend` **不**声明 passive —— 其处理器 `_onTouchEnd` 需要 `preventDefault()`（R-002）。

### 2.3 文档外壳（`public/index.html`）

- 新增 `<link rel="preload" href="images/wispdrop.svg" as="image" type="image/svg+xml">`。

### 2.4 项目文档

| 文件 | 变更 |
| --- | --- |
| `README.md` / `README.en.md` | 增加 Release/License/CI 徽章与快速开始（本地 + 容器）、架构图、独立许可证章节；合并重复的源码运行章节；移除指向不存在镜像的 Docker 徽章与 `wispdrop/wispdrop` 引用（R-005）；双语结构对齐（R-011）；许可证行保留 `` `GPL-3.0-only` `` 字面量以满足既有断言（R-001） |
| `CONTRIBUTING.md` | 保留上游理念并补全 issue 查重、Dependabot 约定、翻译提交路径与结构化贡献流程（R-009） |
| `docs/tasks/INDEX.md` | 登记 T-0017 为活动任务并调整下一个待协调编号 |

### 2.5 未改动

- `public/service-worker.js`：现有按 shell generation 分层的缓存策略已满足版本隔离与私有查询旁路，改动风险高于收益，按 YAGNI 保留。
- `server/`、`public/scripts/network.js`、`stream-writer.js`、语言包：无改动。

## 3. 与 SPEC/PLAN 的差异

| 项 | 说明 |
| --- | --- |
| 雷达波纹透明度 | 按用户明确指示排除，未改动 |
| Service Worker 缓存优化 | PLAN 未纳入；实施中确认无需改动 |
| 事件委托合并 | 原提案项，核实后判定现有结构已足够清晰，未实施 |
| `SPEC-001`/`PLAN-001` | 实施后追溯补写，非事前批准文档（R-007） |

## 4. 兼容性与风险

- 无协议、存储或配置变更；不涉及老 PWA 兼容。
- `[removing]` 过渡依赖 `transitionend`，已加超时兜底，不会残留幽灵卡片。
- README 结构受 `dev/checks/readme-locales.test.mjs` 约束，已在每次改动后回归。

## 5. 自检命令与证据

环境：Windows，Node `v24.18.0`，npm `11.16.0`，`node_modules` 已存在（未重跑 `npm ci`）。

| 命令 | 退出码 | 实际输出 |
| --- | --- | --- |
| `npm run check` | 0 | `Checked 32 JS files, 56 JSON files, 170 asset references and 111 i18n bindings; 0 problem(s).` |
| `npm run test:check` | 0 | `tests 141 / pass 141 / fail 0` |
| `git diff --check` | 0 | 无输出 |

## 6. 未验证项

以下项目**未执行**，不得视为通过：

- 浏览器实机视觉验证：设备卡片边框语义色、卡片淡出过渡、雷达核心颜色过渡、深色模式对比度。
- 触屏设备长按发送文字行为（`touchend` 非 passive 的实际效果）。
- Docker 镜像本地构建与运行。
- 跨浏览器矩阵与移动真机。

人工复验步骤：

1. `npm start -- --localhost-only`，打开 <http://127.0.0.1:3000>。
2. 另开一个标签页访问同一地址，两标签页互相发现后：核对设备卡片边框颜色；关闭一个标签页，观察另一侧卡片淡出；连接配对设备后观察雷达核心颜色过渡。
3. 在深色主题下检查页脚与副文本可读性。
4. 在浏览器设备模拟的触摸模式下长按设备卡片，确认能弹出文字发送入口。

## 7. 后续

审查问题状态见 [FIXES.md](FIXES.md)；剩余未决项 R-010（工作区未跟踪 HTTPS 制品归属）不在本报告范围。

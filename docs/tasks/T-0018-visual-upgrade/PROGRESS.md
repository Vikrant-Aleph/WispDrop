# PROGRESS - T-0018

- **工作区**：`D:\project\WispDrop`，`master`（发布提交 `0c5e4e0`）；基准 `724683e`。
- **最近更新**：2026-12-11（Asia/Singapore）。REVIEW-003 独立复审通过；负责人验收通过并指示归档+push+发新版。代码 `e6e4741`、版本/发布提交 `0c5e4e0`、标签 `v1.12.6` 已推送；GitHub Release 与 GHCR 镜像已回读。未部署。

## 工作项状态

| 编号 | 状态 | 提交 | 备注 |
| --- | --- | --- | --- |
| W-001 | DONE | `ed499f1` | check 0 问题；test:check 143/143 |
| W-002 | DONE | （见提交） | 3 个 i18n 键入 en.json；缺键回退 en（localization.js:254）；check 0 问题，114 绑定；143/143 |
| W-003 | DONE | `1b9fcd0` | 主按钮、危险按钮使用显式样式类 |
| W-004 | DONE | `b594a99` | 卡片增加悬停、按下和聚焦反馈，指针处理保持原样（阴影过渡问题见 W-010） |
| W-005 | DONE | `c5cd937`、`1dfe56d`、`7a5f3b8` | 真实提示接入类型；补兼容单测、色条和动效。后两个提交的标题误用 W-006/W-007，不表示对话框统一或 README 已完成 |
| W-006 | DONE | 本地候选 | 十个模态统一标题、分隔线及操作区；按钮属性及提交行为保持，AC-006 自检通过 |
| W-007 | DONE | 本地候选 | 双语 README 重构；截图依批准方案保留占位，AC-008 自检通过 |
| W-008 | DONE | 本地候选 | 本轮自检和实施报告已落盘；全任务仍待复审及验收 |
| W-009 | DONE | 本地候选 | 滚动毛玻璃、雷达同心、窄屏按钮与语言已自检 |
| W-010 | DONE | 本地候选 | 处理 REVIEW-001 的 R-001～R-005；REVIEW-002 复验 `VERIFIED`，逐项证据见 [FIXES.md](FIXES.md) |
| W-011 | DONE | 本地候选 | 处理 REVIEW-002 的两项 P3 观察：R-006 记录口径、R-007 行为断言进门禁；REVIEW-003 复核 `VERIFIED`（见 [FIXES.md](FIXES.md)） |

## 候选文件范围（基准 `724683e` → 本轮候选，对应 R-003 / R-006）

**口径一：`git diff 724683e --name-status` 共 24 项**（19 个产品、测试、配置及根文档文件，另有 5 个已跟踪任务记录；含已提交 `724683e..7a5f3b8` 与未提交工作区差异）：

| 类别 | 文件 |
| --- | --- |
| 应用壳与缓存 | `public/index.html`、`public/service-worker.js` |
| 样式 | `public/styles/styles-main.css`、`public/styles/styles-deferred.css` |
| 脚本（提示附带类型字段） | `public/scripts/ui.js`、`public/scripts/ui-main.js`、`public/scripts/network.js` |
| 文案 | `public/lang/en.json`、`public/lang/zh-CN.json`、`public/lang/zh-HK.json`、`public/lang/zh-TW.json` |
| 检查与夹具 | `dev/checks/browser-loopback.mjs`、`dev/checks/ui-accessibility.test.mjs`、`dev/checks/icon-assets.test.mjs`、`dev/checks/opfs-download-worker.test.mjs`、`dev/checks/readme-locales.test.mjs` |
| 根文档 | `README.md`、`README.en.md` |
| 仓库配置 | `.gitattributes` |
| 已跟踪记录 | `docs/tasks/INDEX.md`、本任务目录的 `TASK.md`、`SPEC-001.md`、`PLAN-001.md`、`PROGRESS.md` |

**口径二：不在 diff 内的未跟踪记录（5 个，不计入上述 24 项）**

| 文件 | 说明 |
| --- | --- |
| `IMPLEMENTATION-001.md`、`IMPLEMENTATION-002.md`、`REVIEW-001.md`、`REVIEW-002.md` | 实施与审查记录 |
| `FIXES.md` | 本问题台账 |

- 已提交部分：`.gitattributes`、`public/index.html`、`public/lang/en.json`、`public/scripts/{ui,ui-main,network}.js`、`public/styles/{styles-main,styles-deferred}.css`、`dev/checks/ui-accessibility.test.mjs` 及 `docs/tasks/INDEX.md`、`TASK.md`、`SPEC-001.md`、`PLAN-001.md`、`PROGRESS.md`。
- 未提交部分：`README.md`、`README.en.md`、`dev/checks/browser-loopback.mjs`、`dev/checks/{icon-assets,opfs-download-worker,readme-locales,ui-accessibility}.test.mjs`、`public/index.html`、`public/lang/{en,zh-CN,zh-HK,zh-TW}.json`、`public/service-worker.js`、`public/styles/{styles-main,styles-deferred}.css`、`docs/tasks/INDEX.md`、`TASK.md`、`PROGRESS.md`，以及口径二所列文件。
- `PLAN-001` 的影响范围表保留已批准原文（其中“不涉及 `network.js`”与实际实施不符），差异与该修复的处理见 [FIXES.md](FIXES.md) R-003。上表是候选的实际实施范围。

## 验证记录

- 基线 `724683e`（2026-12-10）：`npm run check` 0 问题；`npm run test:check` 143/143 通过。
- 本轮 UI 候选（REVIEW-001 之前）：验证命令、截图入口和边界见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。
- REVIEW-001 修复后（2026-12-11）：
  - `npm run check` → 0 问题（31 JS、56 JSON、170 资源引用、114 i18n 绑定）。
  - `npm run test:check` → 147/147（新增 3 项回归：卡片抬升/移除、打印回退、性能采样收敛）。
  - `node dev/checks/browser-loopback.mjs --ui --browser <Chrome>` → 退出 0；雷达运行期 `0 layout / 1 style recalc`，`0.96 style recalc/s`（修复前 14.4/s，预算 10/s）。
  - `node dev/checks/browser-loopback.mjs --ui --ui-screenshots --browser <Chrome>` → 退出 0；`0 layout / 0 style recalc`。
  - `node --test dev/checks/opfs-download-worker.test.mjs dev/checks/receive-ui.test.mjs` → 27/27。
  - `node dev/checks/pwa-shell-upgrade.mjs --old-ref 724683e --browser <Chrome>` → 退出 0。
  - 强制 `:hover` / `[removing]` / 打印媒体的真实计算样式探测见 [FIXES.md](FIXES.md)；截图在系统临时目录 `%TEMP%\wisp-fix-evidence`，不随 Git 分发。
- REVIEW-002 观察项修复后（2026-12-11）：
  - `npm run check` → 0 问题（31 JS、56 JSON、170 资源引用、114 i18n 绑定）。
  - `npm run test:check` → 147/147。
  - `node dev/checks/browser-loopback.mjs --ui --browser <Chrome>` → 退出 0；新增输出 `PASS: computed styles: card transition "opacity, transform, background-color, border-color" without box-shadow, elevation layer opacity-only; printed title rgb(25, 29, 50) with no background image`；雷达运行期 `0 layout / 1 style recalc`（`0.92 style recalc/s`）。
  - `node dev/checks/browser-loopback.mjs --ui --ui-screenshots --browser <Chrome>` → 退出 0；`0 layout / 0 style recalc`；证据目录由夹具打印。
- AC-006/AC-008 实施后：标准门禁 149/149，双语定向 5/5；Chrome 回环两种模式及 PWA 壳升级均退出 0。当前候选的指纹、验证命令、截图和未验证边界统一见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)。原 `66cd0837…bd01` 为本轮实施前的 UI/测试差异，不含双语 README。
- 负责人验收与发布（2026-12-11）：REVIEW-003 通过，R-001～R-007 全部 `VERIFIED`；代码 `e6e4741`、版本提交 `0c5e4e0`、annotated 标签 `v1.12.6`（对象 `8d43237`）；GitHub Release、Actions、GHCR 与 CLI 资产溯源见 [REPORT-001](REPORT-001.md)。

## 外部操作

已提交并推送 `origin/master`（`e6e4741`、`0c5e4e0`）；已创建并推送 annotated 标签 `v1.12.6`；GitHub Release、Actions 与 GHCR 镜像已创建并回读；CLI 资产 `wispdrop-cli.zip` 已核验 `SOURCE`。未部署、未合并上游、未修改旧标签。本机预览 `http://127.0.0.1:3000/` 保留；临时回环验证实例由测试夹具自行关闭。

## 发布后补充（2026-12-11）

- README 顶部改用负责人提供的浅色桌面图（2560×1440）与浅色手机图（1176×2364），按 2 倍于显示尺寸合成为中英双语并排预览（1766×852，页面按 883×426 显示），左右等高、各自带图注、不使用表格线；合成图输出 WebP，约 76 KB，替代原先约 474 KB 的 PNG。深色截图不再展示，此前的文本占位（见 IMPLEMENTATION-002）已被替代。
- 双语门禁断言各语言预览图路径、WebP 格式、描述性 alt、固定渲染尺寸、位于首个章节之前且不使用带框表格；两张源截图存入 `docs/images/` 供重新合成。`npm run check` 0 问题，`npm run test:check` 149/149，`git diff --check` 无空白错误。
- 只影响 README 与文档测试，未改业务代码、缓存世代或发行产物，未重新发版。

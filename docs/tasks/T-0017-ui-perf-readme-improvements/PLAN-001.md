# PLAN-001 - T-0017 UI/性能/README 优化

- **任务 ID**: T-0017
- **版本**: 001（追溯性记录）
- **日期**: 2026-12-10（Asia/Singapore）
- **状态**: APPROVED（依据同 SPEC-001）
- **绑定 SPEC**: [SPEC-001.md](SPEC-001.md)
- **说明**: 本文件在实施完成后按独立审查 R-007 要求追溯补写，按实际改动整理，不对应事前的逐步排期。

## 1. 影响范围

| 模块 | 文件 | 变更性质 |
| --- | --- | --- |
| 主题与全局样式 | `public/styles/styles-main.css` | 变值（深色 `--muted`/`--faint`）、新增过渡、修复注释 |
| 设备卡片样式 | `public/styles/styles-deferred.css` | 新增边框语义色、新增过渡与 `[removing]` 规则 |
| 页面 UI 逻辑 | `public/scripts/ui.js` | 事件监听选项调整、断开时过渡移除 |
| 文档外壳 | `public/index.html` | 新增 preload link |
| 项目文档 | `README.md`、`README.en.md`、`CONTRIBUTING.md`、`docs/tasks/INDEX.md` | 重写与结构整理 |

不涉及：`server/`、`public/scripts/network.js`、`public/scripts/stream-writer.js`、`public/service-worker.js`、`public/manifest.json`、语言包。

## 2. 工作项

| 编号 | 工作项 | 依赖 | 验收 | 回滚 |
| --- | --- | --- | --- | --- |
| W-001 | 设备卡片边框语义色 | 无 | AC-001 | 删除两处 `border-color` 覆盖 |
| W-002 | 雷达核心颜色过渡 | 无 | AC-002 | 删除 `.radar-core` 的 `transition` 声明 |
| W-003 | 设备卡片移除过渡（CSS + JS） | W-001 同文件 | AC-002 | 删除 `[removing]` 规则与 JS 过渡分支，恢复直接 `remove()` |
| W-004 | 灰色按钮悬停背景 | 无 | AC-002 | 移除该行 `background` 声明 |
| W-005 | 深色主题对比度调整 | 无 | AC-003 | 恢复 `#b7c0d7` / `#a5aec8` |
| W-006 | 触摸监听 passive 调整 | 无 | AC-004 | 移除/恢复 `{ passive: true }` 选项 |
| W-007 | 品牌 SVG preload | 无 | AC-005 | 删除该 `<link>` |
| W-008 | README 双语重构 | 无 | AC-006 | 回退至 `16de2ec` 的 README |
| W-009 | CONTRIBUTING 补全 | 无 | AC-007 | 回退至 `16de2ec` 的 CONTRIBUTING |
| W-010 | 任务索引登记 | W-008 | 索引可见任务 | 移除该行 |
| W-011 | SPEC/PLAN 追溯补写 | 无 | 记录缺口关闭 | 删除两文件 |
| W-012 | SW 预缓存分层（REVIEW-002 后授权） | 无 | AC-009 | 恢复单一 `precachePaths` 与 `addAll(precachePaths)` |
| W-013 | 设备卡片事件委托（REVIEW-002 后授权） | 无 | AC-010 | 恢复 `PeerUI._bindListeners` 的逐卡绑定 |

## 3. 关键设计选择与理由

1. **边框而非仅图标表达房间类型**：图标语义依赖颜色辨识，边框在同一卡片上重复语义，便于弱色觉用户。选用既有 `--teal` / `--warning` 变量，不新增色板。
2. **`touchend` 不设 passive**：`_onTouchEnd` 承担长按判定与默认行为抑制，passive 会使 `preventDefault()` 失效并触发控制台警告；`touchstart` 处理器不调用 `preventDefault()`，保持 passive 以改善滚动响应。
3. **移除过渡带超时兜底**：`prefers-reduced-motion` 全局禁用 transition，若仅依赖 `transitionend`，卡片将永不移除；故以 250ms 超时保证最终一致。
4. **README 不引用未验证产物**：删除 Docker Hub 徽章与不存在的镜像名，改为仓库内 `docker build` 指引，与 `docs/host-your-own.md` 保持一致。
5. **SW 双层但单一清单**（W-012）：`relativePathsToCache` 仍是唯一声明清单，两层都由它派生，避免"分层后忘记登记"这一缺陷类别；`install` 只留应用壳与默认语言包，其余语言改为激活后顺序补入 + 首次取用缓存。选择顺序补入而非并发，是因为首次访问时首屏仍在加载，约 50 个并发请求会与之抢带宽。
6. **事件委托按容器路由**（W-013）：`x-peers` 容器稳定、卡片随发现增删，把冒泡事件绑在容器上可让监听器数量与设备数解耦；沿用原有"普通模式 / 分享模式"的监听集合差异，避免把分享模式的拦截行为扩散到普通模式。

## 4. 验证计划

| 检查 | 命令/方式 | 覆盖 |
| --- | --- | --- |
| 静态门禁 | `npm run check` | 语法、资源引用、i18n 绑定、SW 字面预缓存 |
| 离线测试 | `npm run test:check` | 142 项，含 `readme-locales`、UI 无障碍、事件委托守卫、图标预缓存层 |
| PWA 升级静态门 | `node dev/checks/pwa-shell-upgrade.mjs --static-only` | 分层并集、保留行、世代键 |
| PWA 升级真实浏览器 | `node dev/checks/pwa-shell-upgrade.mjs --browser <chrome>` | 首装、等待升级、离线壳、私有查询、带门控回退（隔离回环） |
| 浏览器视觉 | 本地 `npm start -- --localhost-only` + 双标签页 | AC-001、AC-002、AC-003（人工） |
| 触屏长按 | 浏览器设备模拟/真机 | AC-004、AC-010（人工） |

## 5. 风险与回滚

- 风险：过渡逻辑引入后若节点未移除，会造成幽灵卡片。已用超时兜底，并在复审中要求复验断开场景。
- 风险：README 结构变化可能触发 `readme-locales` 断言失败。已在每次改动后运行 `test:check` 验证。
- 风险（W-012）：全新安装后、且从未联网取用过的语言包，在背景补入完成前不可离线使用。默认语言包留在 `install` 层，因此应用壳与回退语言始终可离线；其余语言在首次取用联网时补齐。**该回退在 R-013 之前只存在于计划描述中，代码并未实现**；R-013 已在 `setTranslation`/`fetchTranslationsFor` 补上失败回退与降级，使“回退语言可离线”成为真实行为（见 FIXES 第四轮）。
- 风险（W-013）：事件委托把卡片监听集中到容器，若路由漏判会导致发送入口整体失效。以 `ui-accessibility.test.mjs` 的委托守卫与人工双标签页复验覆盖；守卫已在旧实现上验证会失败。
- 回滚：各工作项相互独立，均可单独回退；整体可回到基准提交 `16de2ec`。

## 6. 未纳入

- 触屏真机与跨浏览器矩阵验证（无设备，标记为未验证）。
- Docker 镜像实际构建验证（未获授权安装/构建）。
- R-010 涉及的未跟踪 HTTPS 开发文件：负责人 2026-12-10 指示「测试用的，删掉就好」，已删除，不进入计划范围。

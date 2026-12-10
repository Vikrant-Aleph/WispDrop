# PROGRESS - T-0017 UI/性能/README 优化

- **分支**: `master`
- **基准提交**: `16de2ec`
- **当前候选**: 代码 `acf3d22`；复审记录 `680fdca`；归档记录为本次归档提交
- **最近更新**: 2026-12-10（Asia/Singapore，按负责人指示归档并推送）

## 阶段

`ARCHIVED` — 2026-12-10 负责人指示归档；REVIEW-004 通过，R-001～R-013 均 `VERIFIED`。人工触屏/视觉/Docker/CI 与非默认语言离线端到端未执行，保留在 TASK 的「未验证范围」。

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
| W-009 | CONTRIBUTING 补全 | DONE | 本轮修正书名与测试表述，恢复 Priorities 与链接（R-009） |
| W-010 | 任务索引登记 | DONE | `docs/tasks/INDEX.md` |
| W-011 | SPEC/PLAN 追溯补写 | DONE | R-007 记录缺口 |
| W-012 | SW 预缓存分层 | DONE | `service-worker.js`；install 85→35 项（R-007） |
| W-013 | 设备卡片事件委托 | DONE | `ui.js` + 新增回归守卫（R-007） |
| W-014 | 语言包缺失时回退默认语言（R-013） | DONE | `localization.js` + `main.js`；新增回归测试（test:check 143） |

## 提交链（逐项推送，符合用户"每改一处推一次"要求）

| 提交 | 内容 |
| --- | --- |
| `d5caf57` | T-0017 初稿（8 文件） |
| `bfc1aba` | R-006 恢复误删注释 |
| `6abcc26` | R-003/R-008 IMPLEMENTATION 候选与验证记录更正 |
| `5f91672` | R-004 接通设备卡片淡出 |
| `a61cd14` | R-009 首轮 CONTRIBUTING 补全（REVIEW-002 判定书名仍截断） |
| `200bea3` | R-005/R-011 README 修复 |
| `c9c5004` | R-007 追溯补写 SPEC/PLAN，同步记录 |
| `60e60e0` | `.radar-core` 差异最小化 |
| `c0756f9` | FIXES 记录候选与提交链 |
| `0974c3d` | R-009 书名/Priorities/测试表述修复 |
| `abe972a` | R-007 设备卡片事件委托 + 回归守卫 |
| `0eb9f13` | R-007 SW 预缓存分层 + 两道守卫同步 |
| `286ce0e` | R-010/R-012 记录同步、SPEC/PLAN 范围、IMPLEMENTATION-002（记录提交） |
| `acf3d22` | R-013 语言包缺失回退默认语言 + 回归测试 |
| `680fdca` | R-013 记录同步、SPEC REQ-010/AC-011、FIXES 第四轮证据（记录提交） |
| （本次归档记录提交） | 同步 INDEX/TASK/PROGRESS/FIXES 并推送 `origin/master` |

## 验证记录

| 命令 | 环境 | 结果 |
| --- | --- | --- |
| `npm run check` | Windows / Node v24.18.0 | `Checked 31 JS files, 56 JSON files, 170 asset references and 111 i18n bindings; 0 problem(s).` |
| `npm run test:check` | 同上 | `tests 143 / pass 143 / fail 0`（本轮 +1：语言包缺失回退） |
| `node --test dev/checks/icon-assets.test.mjs` | 同上 | 7/7 |
| `node --test dev/checks/ui-accessibility.test.mjs` | 同上 | 19/19 |
| `node --test dev/checks/connectivity-about.test.mjs` | 同上 | 18/18（含新增回退测试） |
| `node dev/checks/pwa-shell-upgrade.mjs --static-only` | 同上 | PASS |
| `node dev/checks/pwa-shell-upgrade.mjs --browser <chrome 158>` | 同上，仅回环 | exit 0，358 次夹具请求，6 阶段 PASS |
| `node dev/checks/browser-loopback.mjs --browser <chrome 158>` | 同上，仅回环 | exit 0，2.8 s，双 peer + 文本 + 65536 B 文件 SHA-256 一致 |

## 审查问题处理

见 [FIXES.md](FIXES.md)。摘要：

- `VERIFIED`（由独立审查给出）：R-001～R-013（R-013 于 REVIEW-004 确认）
- 无 `FIXED_PENDING_REVIEW` 或 `OPEN` 阻断项
- 无由主开发自行标记的 `VERIFIED`

## 未验证 / 未执行

- 触屏真机与设备模拟下的长按发送、拖放（事件委托改造的核心人工复验项）
- 浏览器实机视觉（设备卡片边框、淡出、雷达核心过渡、深色对比度）
- Docker 镜像实际构建
- 跨浏览器矩阵、托管 CI 实际结果
- 真实浏览器中“非默认语言 + 离线 + 该语言包未缓存”启动的端到端夹具（本轮以单元级复现 + 负向对照覆盖）
- 离线在语言选择器切换到未缓存语言时静默回退到默认语言，无用户可见提示（已知 UX 缺口）

## 阻塞与解除条件

无阻塞。R-013 待独立复审确认。

## 下一步

归档完成；无活动项。人工验证项保留在 TASK「未验证范围」，负责人已指示归档，不再作为活动任务阻塞。

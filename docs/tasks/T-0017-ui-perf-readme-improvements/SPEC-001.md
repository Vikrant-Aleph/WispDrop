# SPEC-001 - T-0017 UI/性能/README 优化

- **任务 ID**: T-0017
- **版本**: 001（追溯性记录）
- **日期**: 2026-12-10（Asia/Singapore）
- **状态**: APPROVED（依据：用户在 2026-12-10 会话中明确批准实施，并明确排除雷达波纹透明度调整）
- **替代关系**: 无前版
- **说明**: 本文件在实施完成后按独立审查 R-007 要求追溯补写，内容与已完成的实际实现一致，不是事前批准的设计文档。原始需求来自用户当轮的直接指示。

## 1. 背景

WispDrop 是基于 PairDrop 的浏览器文件/文本互传站点。当前 UI、性能与 README 在多次迭代（T-0009～T-0013）后已具备统一视觉语言，但仍存在可提升项：部分交互状态缺少视觉反馈，触摸事件监听器未声明 passive，README 缺少成熟开源/网页工具项目常见的信息结构。

## 2. 目标

1. 提升当前 UI 的美观性与状态可辨识度，不破坏既有设计语言。
2. 在不改变 UI 设计的前提下降低客户端加载与运行开销。
3. 将 README 整理为成熟的网页工具项目 README。

## 3. 非目标

- **不调整雷达波纹透明度**（用户明确排除）。
- 不引入新的前端框架、构建步骤或第三方依赖。
- 不重构既有模块划分、事件总线或信令协议。
- 不改动业务逻辑、传输协议、持久化数据格式。
- 不改变 SW 的请求路由策略（私有查询旁路、导航回退、OPFS 下载路由）与缓存世代键规则。

> **版本说明（REVIEW-002 后的范围变更）**：首版曾把「Service Worker 缓存策略」列为非目标，理由是实施者判断风险高于收益。独立审查 REVIEW-002 的 R-007 认定这是未经批准的收窄；负责人在 2026-12-10 明确指示「现在就实现，纳入 T-0017」。本轮据此把 SW 预缓存分层（REQ-008）与设备卡片事件委托（REQ-009）纳入正式范围。

## 4. 范围与行为需求

### REQ-001 设备卡片状态可辨识

配对设备（`type-secret`）与公共房间设备（`type-public-id`）的设备卡片边框应使用各自的语义色，与普通局域网设备区分；不得仅靠图标颜色区分。

### REQ-002 悬停与状态过渡反馈

在支持悬停的指针设备上，灰色按钮悬停应有背景变化；雷达核心切换 `data-sharing` 时颜色/背景应平滑过渡，而非瞬变；设备卡片从列表移除时应能表达为过渡而非瞬时消失。

### REQ-003 深色模式文本对比度

深色主题下 `--muted` 与 `--faint` 的文本对比度应提高，避免副文本处于可读性边界。

### REQ-004 触摸事件性能

不处理默认行为的触摸监听器应声明 `{ passive: true }`；任何需要调用 `preventDefault()` 的处理器不得被声明为 passive。

### REQ-005 关键图标预加载

首屏可见的品牌 SVG 应在文档头部声明 preload，避免首屏图标后到。

### REQ-006 README 信息结构

README 应包含：项目定位、快速开始（本地 + 容器）、使用方式、架构概览、与上游差异、参与/反馈入口、许可证与来源。中英双语结构应一致，不得引用不存在的发布产物。

### REQ-007 贡献指南完整性

`CONTRIBUTING.md` 应保留上游项目理念、issue 查重、Dependabot 约定与翻译提交路径，同时提供结构化的贡献流程。

### REQ-008 Service Worker 预缓存分层

预缓存应分两层：`install` 只缓存应用壳与默认语言包（`lang/en.json`），其余已启用语言在激活后补入并在首次取用时缓存。两层合并后必须仍覆盖 `relativePathsToCache` 声明的全部资源，不得因分层而遗漏或重复缓存任一资源；背景补入不得阻塞接管（`clients.claim()`）与旧缓存清理。

### REQ-009 设备卡片事件委托

设备卡片的事件监听应绑定在稳定的 `x-peers` 容器上一次，按事件目标路由到所属卡片，而不是随卡片数量增长在每张卡片上各绑一套。既有交互语义必须保持不变：普通模式下 click/drag/drop/contextmenu/touch 生效，分享模式仅 pointerdown 生效，长按仍需能取消浏览器默认行为。

### REQ-010 语言包不可用时的初始化降级（REVIEW-003 新增）

非默认语言的语言包在离线且未被缓存时，应用初始化不得失败：应回退到已缓存的默认语言包继续初始化；即使默认包也不可用，初始化也必须完成并让缺失的键降级为空字符串，而不是抛穿调用链。该需求由 REVIEW-003 的 R-013 提出，用于补齐 REQ-008 分层后可达的边界。

## 5. 约束

- 保持 `npm run check` 与 `npm run test:check` 全部通过；README 内容受 `dev/checks/readme-locales.test.mjs` 约束（含 `GPL-3.0-only` 反引号字面量、`npm ci` + `npm start -- --localhost-only` 代码块、双语本地链接一致性等）。
- 尊重既有 CSS 变量与命名约定，不引入新色板。
- 动画必须使用合成器友好属性（`opacity`、`transform`），并遵守 `prefers-reduced-motion`。
- 修改 SW 预缓存结构时，必须同步维护 `dev/checks/icon-assets.test.mjs` 与 `dev/checks/pwa-shell-upgrade.mjs` 的既有守卫，使它们仍然拒绝「声明资源未被缓存」这一类缺陷，不得以放宽断言换取通过。

## 6. 验收标准

| 编号 | 验收标准 | 对应需求 |
| --- | --- | --- |
| AC-001 | 配对/公共房间设备卡片边框分别呈 teal/warning 语义色 | REQ-001 |
| AC-002 | 雷达核心在 `data-sharing` 下颜色平滑过渡；设备卡片移除有过渡或明确不使用该规则 | REQ-002 |
| AC-003 | 深色主题 `--muted`/`--faint` 值已提高 | REQ-003 |
| AC-004 | 需要 `preventDefault()` 的触摸处理器未被标记 passive | REQ-004 |
| AC-005 | `index.html` 含品牌 SVG preload | REQ-005 |
| AC-006 | README 双语结构一致，无失效镜像徽章或重复章节，`readme-locales` 测试通过 | REQ-006 |
| AC-007 | `CONTRIBUTING.md` 保留原有有效指引并含结构化流程 | REQ-007 |
| AC-008 | `npm run check` 与 `npm run test:check` 通过 | 全部 |
| AC-009 | install 预缓存不含非默认语言包；install 层 + 背景层并集等于声明清单且无重复；真实浏览器夹具的离线壳与升级路径通过 | REQ-008 |
| AC-010 | 卡片事件仅在 `x-peers` 上绑定一次；普通/分享模式语义不变；回归守卫在旧实现上失败、新实现上通过 | REQ-009 |
| AC-011 | 语言包 fetch 失败（离线）时初始化完成并回退到默认语言；默认包也不可用时初始化仍完成且缺键为空串；回归测试在修复前的实现上失败 | REQ-010 |

## 7. 异常与边界

- `prefers-reduced-motion: reduce` 下过渡被全局禁用：设备卡片移除必须仍有兜底移除路径，不能依赖 `transitionend`。
- SW 背景补入是尽力而为：离线首次安装后，未被使用过的语言包可能尚未进入缓存，需在首次取用联网时补齐。该边界须在实施报告中记录，不得表述为「任意语言在全新安装后立即可离线」。
- 浏览器/触屏实机视觉与长按行为不在本 SPEC 的自动化验证范围内，需人工复验并在实施报告中标注未验证范围。

## 8. 依赖与影响

无新增依赖。影响文件：`public/styles/styles-main.css`、`public/styles/styles-deferred.css`、`public/scripts/ui.js`、`public/service-worker.js`、`public/index.html`、`README.md`、`README.en.md`、`CONTRIBUTING.md`、`docs/architecture.md`、`docs/tasks/INDEX.md`、`dev/checks/icon-assets.test.mjs`、`dev/checks/ui-accessibility.test.mjs`、`dev/checks/pwa-shell-upgrade.mjs`。

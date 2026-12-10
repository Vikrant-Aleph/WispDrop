# T-0017 UI/性能/README 优化

- **任务 ID**: T-0017
- **类型**: UI / 性能 / 文档（标准）
- **角色**: 主开发 Agent；独立审查 Agent
- **阶段**: IN_REVIEW（审查问题修复完成，待独立复审）
- **分支**: `master`
- **创建日期**: 2026-12-10（Asia/Singapore）

## 目标

1. 优化当前 UI 设计的美观性（不破坏原有设计）
2. 优化 UI 性能，在不改变 UI 设计的前提下降低客户端加载性能消耗
3. 优化 README，使其成为一个成熟的网页工具项目 README

## 状态与版本指针

| 项 | 值 |
| --- | --- |
| 基准提交 | `16de2ec` |
| 当前候选 | `master` 上的修复链末端（`d5caf57` → `bfc1aba` → `6abcc26` → `5f91672` → `a61cd14` → `200bea3` → 本文档提交）；已推送 `origin/master` |
| 工作区未提交改动 | 仅本任务目录下的记录文件（`TASK.md`/`FIXES.md`/`SPEC-001.md`/`PLAN-001.md`/`PROGRESS.md`/`IMPLEMENTATION-001.md`）与 `REVIEW-001.md`；不属于候选代码差异 |
| 已知工作区无关制品 | `server/https-dev.js`、`server/certs/*`（未跟踪，非本任务引入，见 R-010） |
| 有效 SPEC | [SPEC-001.md](SPEC-001.md)（追溯补写，APPROVED） |
| 有效 PLAN | [PLAN-001.md](PLAN-001.md)（追溯补写，APPROVED） |
| 有效实施报告 | [IMPLEMENTATION-001.md](IMPLEMENTATION-001.md)（已按 R-003/R-008 更正候选与验证节） |
| 最新独立审查 | [REVIEW-001.md](REVIEW-001.md)（R-001～R-011） |
| 问题台账 | [FIXES.md](FIXES.md)（实时状态） |
| 进度 | [PROGRESS.md](PROGRESS.md) |
| 集成 / 发布 | NOT_MERGED（未合并上游）/ NOT_RELEASED |

## 批准依据

- 需求侧：用户在 2026-12-10 会话中明确批准"除雷达波纹透明度外的全部改进"并随后要求实施与逐项推送。
- 记录侧：`SPEC-001.md` / `PLAN-001.md` 为实施后按 R-007 追溯补写，非事前设计批准。

## 范围

| 类别 | 具体内容 |
|------|---------|
| UI 美观性 | 设备卡片边框增强、按钮悬停状态优化、深色模式色彩对比度增强、雷达核心与卡片移除过渡 |
| UI 性能 | 触摸事件 passive 调整、品牌图标预加载 |
| README / 文档 | 徽章、快速开始、架构图、许可证章节、双语结构一致、CONTRIBUTING 补全 |
| 任务治理 | 任务目录与索引登记、SPEC/PLAN 追溯补写 |

## 非目标

- 不改变雷达波纹透明度（用户明确排除）
- 不引入新的第三方依赖或构建步骤
- 不重构现有代码结构与信令协议
- 不修改 Service Worker 缓存策略（现有分层已合理）
- 不改动业务逻辑、传输协议或持久化格式

## 验收标准

见 [SPEC-001.md](SPEC-001.md) 的 AC-001～AC-008。摘要：

- [x] AC-001 设备卡片边框语义色
- [x] AC-002 过渡反馈接通
- [x] AC-003 深色模式对比度
- [x] AC-004 触摸处理器 passive 正确性
- [x] AC-005 品牌 SVG preload
- [x] AC-006 README 结构与 `readme-locales` 测试
- [x] AC-007 CONTRIBUTING 完整性
- [x] AC-008 `npm run check` 与 `npm run test:check` 通过

## 未验证范围

- 浏览器实机视觉（设备卡片边框、淡出、雷达核心过渡）
- 触屏长按行为真机验证
- Docker 本地构建

## 记录访问边界

本目录记录位于工作区 `D:\project\WispDrop`，与 `master` 工作树共享；未推送到其他分支。复审者需在同一工作区或对应提交上查看。

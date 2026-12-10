# FIXES - T-0017 UI/性能/README 优化

**任务 ID**: T-0017  
**审查报告**: [REVIEW-001.md](REVIEW-001.md)  
**首次建立**: 2026-12-10  
**最近更新**: 2026-12-10（Asia/Singapore）  
**当前候选**: `60e60e0`（已推送至 origin/master）  
**复审状态**: 待独立审查 Agent 复审

---

## 问题台账

| ID | 严重程度 | 状态 | 问题摘要 | 根因 | 修改位置 | 验证证据 |
|----|----------|------|---------|------|----------|----------|
| R-001 | P1 | FIXED_PENDING_REVIEW | README 许可证段落改写导致 `npm run test:check` 回归失败 | 改写时未检索既有检查 | `README.md`, `README.en.md` | `test:check` 141/141 通过 |
| R-002 | P2 | FIXED_PENDING_REVIEW | `touchend` 监听器被标记 `passive`，使 `_onTouchEnd` 的 `preventDefault()` 失效 | 机械套用 passive 未核对处理器 | `public/scripts/ui.js:583`, `:595` | 已核对 `_onTouchEnd:752` 确有 `preventDefault()`；触屏需人工复验 |
| R-003 | P2 | FIXED_PENDING_REVIEW | 实施报告与 TASK 记录的候选状态不实 | 把"未提交工作区"简写成 `HEAD` | `IMPLEMENTATION-001.md`, `TASK.md` | 候选提交链已落盘并推送 |
| R-004 | P2 | FIXED_PENDING_REVIEW | `x-peer[removing]` 淡出效果未接通，属死代码 | CSS 与 JS 生命周期未对齐 | `public/scripts/ui.js:177-190` | 已接通并带超时兜底；浏览器观察待人工复验 |
| R-005 | P2 | FIXED_PENDING_REVIEW | README 新增 Docker 快速开始引用不存在的镜像 | 错误引用 Docker Hub 镜像 | `README.md`, `README.en.md` | 已改为本地 `docker build` 指引；徽章一并移除 |
| R-006 | P2 | FIXED_PENDING_REVIEW | 移动 `.radar-core` 规则时误删注释 | 整块剪切时覆盖了注释行 | `public/styles/styles-main.css` | `git diff` 无删除行 |
| R-007 | P2 | FIXED_PENDING_REVIEW | 标准任务缺少批准态 SPEC/PLAN | 按轻量路径实施未显式变更记录 | `SPEC-001.md`, `PLAN-001.md` | 已追溯补写 |
| R-008 | P3 | FIXED_PENDING_REVIEW | 验证表把未执行的检查写成已通过 | 夸大验证覆盖 | `IMPLEMENTATION-001.md` | 验证节已重写为真实命令输出并列出未验证项 |
| R-009 | P3 | FIXED_PENDING_REVIEW | CONTRIBUTING 改写引入截断链接文案并删掉有效指引 | 删除了有效规则 | `CONTRIBUTING.md` | 已补回书名、issue 查重、Dependabot、翻译指引 |
| R-010 | P2 (非 T-0017) | DEFERRED | 工作区存在未跟踪的 HTTPS 开发脚本与私钥 | 与 T-0017 无关 | `server/https-dev.js`, `server/certs/*` | 由负责人处理 |
| R-011 | P3 | FIXED_PENDING_REVIEW | README 双语结构不一致 | 同一命令出现两次 | `README.md`, `README.en.md` | 已合并重复章节并补双语架构图 |

---

## 处理记录

### R-001（P1）README 许可证段落改写导致回归失败

**首次发现轮次**: REVIEW-001  
**原严重程度**: P1  
**核实结论**: CONFIRMED  
**证据**: `npm run test:check` 失败（`readme-locales.test.mjs` 断言 `GPL-3.0-only` 反引号字面量缺失），基线通过  
**实际优先级**: P0（门禁失败）  
**根因**: 改写 README 时未检索引用该字面量的既有检查  
**修改位置**: `README.md:101`, `README.en.md:85`  
**修复方案**: 许可证语句同时保留链接和反引号包裹的 `GPL-3.0-only` 字面量  
**修复提交**: `d5caf57`  
**验证证据**: 修复后 `npm run test:check` 141/141 通过  
**当前状态**: FIXED_PENDING_REVIEW  
**复审依据**: 运行 `npm run test:check`，检查 `README.md`/`README.en.md` 第 101/85 行许可证表述

### R-002（P2）touchend passive 冲突

**首次发现轮次**: REVIEW-001  
**原严重程度**: P2  
**核实结论**: CONFIRMED  
**证据**: `ui.js:577` 的 `{ passive: true }` 与 `_onTouchEnd` 处理器内 `preventDefault()` 冲突（passive 监听器调用 preventDefault 无效并告警）  
**实际优先级**: P0（触屏长按发送文字的行为回归）  
**根因**: 机械套用 passive 未逐个核对处理器  
**修改位置**: `public/scripts/ui.js:577`, `:589`  
**修复方案**: 移除 `touchend` 的 `passive` 选项（保留 `touchstart` 的 passive，其处理器不调用 preventDefault）  
**修复提交**: `d5caf57`（初稿引入）、`5f91672` 之前修正  
**验证证据**: `npm run test:check` 通过；触屏长按行为需真机/DevTools 触摸模拟人工复验  
**当前状态**: FIXED_PENDING_REVIEW  
**复审依据**: 触摸设备上长按设备卡片应仍能弹出"发送文字"对话框

### R-003（P2）候选状态不实

**首次发现轮次**: REVIEW-001  
**原严重程度**: P2  
**核实结论**: CONFIRMED  
**证据**: 审查时 `git status` 显示 8 个已修改文件未提交，而报告写 `HEAD`  
**实际优先级**: P2  
**根因**: 把"未提交工作区"简写成 `HEAD`  
**修改位置**: `IMPLEMENTATION-001.md`（候选差异说明节）、`TASK.md`  
**修复方案**: 候选已实际提交（`d5caf57`→`bfc1aba`→`6abcc26`→`5f91672`）并推送 origin/master；报告记录基准提交与文件清单  
**验证证据**: `git log` 可见提交链；`git status` 仅余未跟踪任务文档与 HTTPS 制品  
**当前状态**: FIXED_PENDING_REVIEW  
**复审依据**: `git log --oneline -5` 对齐报告记录

### R-004（P2）淡出效果未接通

**首次发现轮次**: REVIEW-001  
**原严重程度**: P2  
**核实结论**: CONFIRMED  
**证据**: 全仓检索 `removing` 仅命中 CSS 选择器，无 JS 写入该属性  
**实际优先级**: P2  
**根因**: CSS 与 JS 生命周期未对齐  
**修改位置**: `public/scripts/ui.js:177-190`（`_onPeerDisconnected`）  
**修复方案**: 设置 `removing` 属性触发 CSS 过渡，`transitionend`（`once: true`）移除节点，250ms 超时兜底（覆盖 reduced-motion 下 transition 被禁用的情况）  
**修复提交**: `5f91672`  
**验证证据**: 代码审查确认属性写入与 CSS 选择器匹配；双标签页断开场景需人工复验淡出效果  
**当前状态**: FIXED_PENDING_REVIEW  
**复审依据**: 两个标签页互传后关闭一个，观察设备卡片淡出而非瞬间消失

### R-005（P2）Docker 快速开始引用不存在镜像

**首次发现轮次**: REVIEW-001  
**原严重程度**: P2  
**核实结论**: CONFIRMED  
**证据**: Docker Hub API 返回 404（`wispdrop/wispdrop` 不存在）  
**实际优先级**: P2  
**根因**: 未核实镜像名即写入 README  
**修改位置**: `README.md` 快速开始节  
**修复方案**: 改为 `docker build -t wispdrop:local .` + `docker run -p 127.0.0.1:3000:3000` 本地构建指引（与 docs/host-your-own.md 一致）  
**验证证据**: 待提交后人工复验；本地 Docker 构建未执行（标记为未验证）  
**当前状态**: FIXED_PENDING_REVIEW  
**复审依据**: 检查 README Docker 节与 `docs/host-your-own.md` 的构建命令一致

### R-006（P2）误删注释

**首次发现轮次**: REVIEW-001  
**原严重程度**: P2  
**核实结论**: CONFIRMED  
**证据**: `git diff` 显示注释行 "ring once at its layout size..." 两行被删  
**实际优先级**: P2  
**根因**: 整块剪切时覆盖了注释行  
**修改位置**: `public/styles/styles-main.css:478-479`  
**修复方案**: 恢复被删的两行注释  
**修复提交**: `bfc1aba`  
**验证证据**: `git diff bfc1aba` 显示 `+2 insertions`，注释完整  
**当前状态**: FIXED_PENDING_REVIEW  
**复审依据**: `git show bfc1aba` 查看恢复的注释行

### R-007（P2）缺少批准态 SPEC/PLAN

**首次发现轮次**: REVIEW-001  
**原严重程度**: P2  
**核实结论**: CONFIRMED  
**证据**: 任务目录仅有 TASK/PROGRESS/IMPLEMENTATION，无 SPEC/PLAN  
**实际优先级**: P2  
**根因**: 按轻量路径实施未显式变更记录  
**修改位置**: `SPEC-001.md`, `PLAN-001.md`  
**修复方案**: 追溯补写 `SPEC-001.md`（REQ-001～REQ-007、AC-001～AC-008）与 `PLAN-001.md`（W-001～W-010、验证计划、风险与回滚），状态标 `APPROVED`，明确批准依据为用户在 2026-12-10 会话中的明确批准，并声明为实施完成后的追溯记录  
**验证证据**: 两文件已落盘；内容与已完成的实际改动一致  
**当前状态**: FIXED_PENDING_REVIEW  
**复审依据**: 核对 `SPEC-001.md`/`PLAN-001.md` 的 REQ/AC/W 与真实代码改动是否一致

### R-008（P3）验证表把未执行检查写成已通过

**首次发现轮次**: REVIEW-001  
**原严重程度**: P3  
**核实结论**: CONFIRMED  
**证据**: 原报告验证表列 "Service Worker 配置 通过" 等未实际执行的检查  
**实际优先级**: P3  
**根因**: 夸大验证覆盖  
**修改位置**: `IMPLEMENTATION-001.md` 验证节  
**修复方案**: 重写验证节，仅列实际执行命令（`npm run check`、`npm run test:check`）及未验证项（浏览器视觉、触屏、Docker 构建）  
**验证证据**: 报告与实际命令输出一致  
**当前状态**: FIXED_PENDING_REVIEW  
**复审依据**: 对照报告验证节与实际命令记录

### R-009（P3）CONTRIBUTING 截断链接并删除指引

**首次发现轮次**: REVIEW-001  
**原严重程度**: P3  
**核实结论**: CONFIRMED  
**证据**: 基线 CONTRIBUTING 含完整书名 "The Obsession that Drives Apple's Success"、issue 查重指引、翻译提交规则；改写后缺失  
**实际优先级**: P3  
**根因**: 改写时删除了有效规则  
**修改位置**: `CONTRIBUTING.md`  
**修复方案**: 补回完整书名 "Insanely Simple"（修正截断文案）、issue/PR 查重、Dependabot 不接受依赖更新 PR、`public/lang/` 翻译提交路径与上游 Weblate 适用范围，保留新增的结构化贡献流程  
**修复提交**: `a61cd14`  
**验证证据**: `git diff 16de2ec -- CONTRIBUTING.md` 显示原有指引均已保留  
**当前状态**: FIXED_PENDING_REVIEW  
**复审依据**: 比对修复版与 `git show 16de2ec:CONTRIBUTING.md`，确认无有效规则丢失

### R-010（P2，非 T-0017 引入）工作区 HTTPS 私钥

**首次发现轮次**: REVIEW-001  
**原严重程度**: P2  
**核实结论**: CONFIRMED（非本任务引入）  
**证据**: `git status` 显示 `server/https-dev.js`、`server/certs/cert.pem`、`server/certs/key.pem` 未跟踪  
**实际优先级**: DEFERRED  
**根因**: 与 T-0017 无关，来源未知（非本任务创建）  
**修改位置**: `server/https-dev.js`, `server/certs/*`  
**修复方案**: 由负责人决定归属；提交任何代码前需删除或加入 `.gitignore`（`server/certs/`）  
**验证证据**: 待负责人处理  
**当前状态**: DEFERRED（负责人处理）  
**复审依据**: R-010

### R-011（P3）README 双语结构不一致

**首次发现轮次**: REVIEW-001  
**原严重程度**: P3  
**核实结论**: CONFIRMED  
**证据**: 中文 README 同一 `npm ci` 命令在"快速开始"和"从源码运行"出现两次；英文 README 缺架构图节  
**实际优先级**: P3  
**根因**: 新增快速开始节未与既有"从源码运行"节合并  
**修改位置**: `README.md`, `README.en.md`  
**修复方案**: 删除重复的"从源码运行"/"Run it from source"章节，其部署指引并入快速开始；为英文版补齐"Architecture"章节，使双语章节序列一致（快速开始 → 使用 → 架构 → 差异 → 参与 → 许可证 → 来源）  
**修复提交**: `200bea3`  
**验证证据**: 双语 `## ` 二级标题序列一致；`npm run test:check` 通过（`readme-locales` 断言含本地链接一致性）  
**当前状态**: FIXED_PENDING_REVIEW  
**复审依据**: 对照两份 README 的二级标题序列与 `readme-locales.test.mjs` 断言

---

## 状态说明

- `OPEN`: 待修复  
- `CONFIRMED`: 已确认问题，待修复  
- `FIXED_PENDING_REVIEW`: 已修复待复审  
- `VERIFIED`: 独立复审通过（主开发 Agent 不可自行标记）  
- `REJECTED`: 误报/不适用  
- `DEFERRED`: 暂缓（需附依据）

---

## 修复提交链（按用户要求逐项推送）

| 提交 | 内容 |
|------|------|
| `d5caf57` | T-0017 初稿（8 文件：CSS/JS/HTML/README/CONTRIBUTING/INDEX）；同时含 R-001、R-002 的修正 |
| `bfc1aba` | R-006 修复：恢复误删注释 |
| `6abcc26` | R-003/R-008 修复：IMPLEMENTATION-001 候选状态与验证记录 |
| `5f91672` | R-004 修复：接通设备卡片淡出效果 |
| `a61cd14` | R-009 修复：CONTRIBUTING 补全书名、issue 查重与翻译指引 |
| `200bea3` | R-005/R-011 修复：README 移除无效 Docker 徽章、合并重复源码节、补齐双语架构图 |
| `c9c5004` | R-007 修复：追溯补写 SPEC-001/PLAN-001，同步 TASK/PROGRESS/FIXES/IMPLEMENTATION |
| `60e60e0` | `.radar-core` 差异最小化（恢复原位置，仅保留 transition）；同步 FIXES 证据 |

## 全量验证

```
$ npm run check
Checked 32 JS files, 56 JSON files, 170 asset references and 111 i18n bindings; 0 problem(s).

$ npm run test:check
ℹ tests 141
ℹ pass 141
ℹ fail 0

$ git diff --check
（无输出）
```

**未验证项**（需人工复验）:
- 浏览器视觉验证（设备卡片边框、淡出、雷达核心过渡、深色主题对比度）
- 触屏长按行为（R-002 相关）
- Docker 本地构建（R-005 相关）

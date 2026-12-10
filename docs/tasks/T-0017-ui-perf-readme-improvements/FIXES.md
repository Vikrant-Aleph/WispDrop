# FIXES - T-0017 UI/性能/README 优化

**任务 ID**: T-0017  
**审查报告**: [REVIEW-001.md](REVIEW-001.md) / [REVIEW-002.md](REVIEW-002.md) / [REVIEW-003.md](REVIEW-003.md) / [REVIEW-004.md](REVIEW-004.md)  
**首次建立**: 2026-12-10  
**最近更新**: 2026-12-10（Asia/Singapore；REVIEW-004 复审）  
**当前候选**: `680fdca`（HEAD；代码候选 `acf3d22`；已推送 origin/master；第四轮提交链见文末）  
**复审状态**: REVIEW-004 通过；任务于 2026-12-10 按负责人指示归档（R-001～R-013 全部 VERIFIED；人工验证项未执行，见 TASK）
**归档**: 2026-12-10 负责人指示「归档+push」；台账冻结，随归档提交推送 origin/master。

---

## 问题台账

| ID | 严重程度 | 状态 | 问题摘要 | 根因 | 修改位置 | 验证证据 |
|----|----------|------|---------|------|----------|----------|
| R-001 | P1 | VERIFIED | README 许可证段落改写导致 `npm run test:check` 回归失败 | 改写时未检索既有检查 | `README.md`, `README.en.md` | `test:check` 141/141 通过 |
| R-002 | P2 | VERIFIED | `touchend` 监听器被标记 `passive`，使 `_onTouchEnd` 的 `preventDefault()` 失效 | 机械套用 passive 未核对处理器 | `public/scripts/ui.js:583`, `:595` | 已核对 `_onTouchEnd:752` 确有 `preventDefault()`；触屏需人工复验 |
| R-003 | P2 | VERIFIED | 实施报告与 TASK 记录的候选状态不实 | 把"未提交工作区"简写成 `HEAD` | `IMPLEMENTATION-001.md`, `TASK.md` | 候选提交链已落盘并推送 |
| R-004 | P2 | VERIFIED | `x-peer[removing]` 淡出效果未接通，属死代码 | CSS 与 JS 生命周期未对齐 | `public/scripts/ui.js:177-190` | 已接通并带超时兜底；浏览器观察待人工复验 |
| R-005 | P2 | VERIFIED | README 新增 Docker 快速开始引用不存在的镜像 | 错误引用 Docker Hub 镜像 | `README.md`, `README.en.md` | 已改为本地 `docker build` 指引；徽章一并移除 |
| R-006 | P2 | VERIFIED | 移动 `.radar-core` 规则时误删注释 | 整块剪切时覆盖了注释行 | `public/styles/styles-main.css` | `git diff` 无删除行 |
| R-007 | P2 | VERIFIED | 标准任务缺少批准态 SPEC/PLAN，且已批准范围被无授权收窄 | 按轻量路径实施未显式变更记录；把两项已批准项自行判为非目标 | `SPEC-001.md`, `PLAN-001.md`, `public/service-worker.js`, `public/scripts/ui.js` | SPEC/PLAN 已补；R-002 轮负责人明确要求两项照做，已实施：SW 分层（install 85→35 项，真实浏览器夹具通过）、事件委托（新增守卫） |
| R-008 | P3 | VERIFIED | 验证表把未执行的检查写成已通过 | 夸大验证覆盖 | `IMPLEMENTATION-001.md` | 验证节已重写为真实命令输出并列出未验证项 |
| R-009 | P3 | VERIFIED | CONTRIBUTING 改写引入截断书名、与仓库不符的测试要求，并丢失上游 Priorities | 删除了有效内容 | `CONTRIBUTING.md` | 书名恢复基线全文；测试要求对齐 `npm run check`/`test:check`；Priorities、issue/PR、Dependabot 链接已恢复 |
| R-010 | P2 (非 T-0017) | VERIFIED | 工作区存在未跟踪的 HTTPS 开发脚本与私钥 | 与 T-0017 无关 | `server/https-dev.js`, `server/certs/*` | 负责人指示「测试用的，删掉就好」，已删除并确认 `git status` 干净（授权已记录） |
| R-011 | P3 | VERIFIED | README 双语结构不一致 | 同一命令出现两次 | `README.md`, `README.en.md` | 已合并重复章节并补双语架构图 |
| R-012 | P3 | VERIFIED | 候选/工作区指针在 FIXES、TASK、PROGRESS、INDEX 间不一致 | 多次记录更新未同步 | `FIXES.md`, `TASK.md`, `PROGRESS.md`, `docs/tasks/INDEX.md` | REVIEW-003 同步后本轮再次出现记录滞后；REVIEW-004 已补 `680fdca`/`acf3d22` 与第四轮链 |
| R-013 | P1 | VERIFIED | SW 分层后，非默认语言离线首次访问可能中断应用初始化；PLAN 声称的默认回退未实现 | 本地化 fetch 失败未捕获，`initialize` 无 catch | `public/scripts/localization.js`, `public/scripts/main.js` | 已实现默认语言回退与失败降级；新增回归测试；`test:check` 143/143，浏览器夹具/loopback 复跑通过（见 REVIEW-004） |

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
**当前状态**: VERIFIED（REVIEW-002）  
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
**当前状态**: VERIFIED（REVIEW-002）  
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
**当前状态**: VERIFIED（REVIEW-002）  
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
**当前状态**: VERIFIED（REVIEW-002）  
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
**当前状态**: VERIFIED（REVIEW-002）  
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
**当前状态**: VERIFIED（REVIEW-002）  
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
**当前状态**: VERIFIED（REVIEW-003；范围已实施，SW 浏览器夹具 35 项/6 阶段通过，事件委托守卫与 loopback 冒烟通过；触屏/拖放/分享模式人工未验证）  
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
**当前状态**: VERIFIED（REVIEW-002）  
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
**当前状态**: VERIFIED（REVIEW-003；书名、测试门槛、Priorities 与链接均已核对）  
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
**当前状态**: VERIFIED（REVIEW-003；制品已删除，授权来自负责人会话记录，仓库内无独立证据；未读取/提交私钥）  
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
**当前状态**: VERIFIED（REVIEW-002）  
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

---

## REVIEW-002 复审结论（2026-12-10）

**结论**：**有条件通过**。复审候选为 `HEAD` `c0756f9`（代码 `60e60e0`），基准 `16de2ec`。验证命令：`npm run check` exit 0、`npm run test:check` 141/141 exit 0；`dev/`、`package*.json`、`public/service-worker.js` 无改动。

| ID | 复审状态 | 复审依据摘要 |
| --- | --- | --- |
| R-001 | VERIFIED | 两份 README 保留反引号 `GPL-3.0-only`；`readme-locales` 通过 |
| R-002 | VERIFIED | `touchend` 不再 passive；`touchstart` 处理器无 `preventDefault()`；真机长按仍属未验证项 |
| R-003 | VERIFIED | 改动已提交并推送；候选/基准可追溯；指针漂移见 R-012 |
| R-004 | VERIFIED | `removing` + `transitionend` + 250ms 兜底已接通；浏览器目视仍属未验证项 |
| R-005 | VERIFIED | README 改为本地 `docker build`/回环运行，与部署文档一致；构建未执行 |
| R-006 | VERIFIED | `.radar-core` 注释完整恢复，diff 仅新增 `transition` |
| R-007 | OPEN | SPEC/PLAN 已追溯补写，但范围收窄（事件委托、Service Worker）缺负责人确认，且与 `TASK.md:34` 批准表述矛盾 |
| R-008 | VERIFIED | 实施报告验证节只列实际命令并列出未验证项 |
| R-009 | OPEN | `CONTRIBUTING.md:7` 书名仍截断（`a61cd14` 未修），`:38` 测试表述与仓库不符；FIXES 原“已补回完整书名”不成立 |
| R-010 | DEFERRED | 未跟踪私钥/证书仍在；缺负责人批准记录；不阻断 T-0017，提交前须处理 |
| R-011 | VERIFIED | 双语 `## ` 章节序列一致，重复源码节已合并 |
| R-012 | OPEN（新增 P3） | FIXES/TASK 已由本复审同步；PROGRESS 提交链与 INDEX 活动任务表述待维护方收尾 |

**关闭条件**：R-007 由负责人确认范围并修正批准表述；R-009 恢复完整书名并统一测试表述（或明确暂缓并更正台账）；R-012 由维护方同步 PROGRESS/INDEX；R-010 在任何进一步提交前由负责人处理。条件完成后可进入最终验收；未满足前不视为验收、合并或发布授权。

**未验证项**：浏览器视觉（边框/淡出/雷达过渡/深色对比度）、触屏长按真机、Docker 构建、跨浏览器矩阵、托管 CI 实际结果。

---

## 第三轮：REVIEW-002 开放项处理（2026-12-10）

负责人决定（本回合明确给出）：

- R-007：**两项都实现，纳入 T-0017**（不采用"确认排除"路线）。
- R-010：**「这些是测试用的，删掉就好」**——授权删除。

因此本轮为实质重交付，实施记录见 [IMPLEMENTATION-002.md](IMPLEMENTATION-002.md)；需求/方案范围已同步到 [SPEC-001.md](SPEC-001.md)（新增 REQ-008/REQ-009、AC-009/AC-010）与 [PLAN-001.md](PLAN-001.md)（新增 W-012/W-013）。

### R-007（P2）已批准范围被无授权收窄

**首次发现轮次**: REVIEW-002（范围问题由 REVIEW-001 的 R-007 引出）
**原严重程度**: P2
**核实结论**: CONFIRMED——首轮把用户已批准的「事件委托合并」「Service Worker 缓存分层」自行判为非目标，且 `TASK.md` 仍声称"全部批准"
**实际优先级**: P1（交付范围与批准范围不一致）
**根因**: 实施者以"收益/风险比不佳"为由单方面收窄范围，未走变更确认
**修改位置**: `public/service-worker.js`、`public/scripts/ui.js`、`SPEC-001.md`、`PLAN-001.md`、`dev/checks/icon-assets.test.mjs`、`dev/checks/pwa-shell-upgrade.mjs`、`dev/checks/ui-accessibility.test.mjs`、`docs/architecture.md`
**修复内容**:
1. SW 预缓存分层：`install` 只缓存应用壳 + 默认语言包；其余语言激活后顺序补入并在首次取用时缓存；两层并集仍等于 `relativePathsToCache` 全量声明。
2. 设备卡片事件委托：冒泡事件集中绑在 `x-peers`，按 `closest('x-peer').ui` 路由；普通/分享模式差异与 `touchend` 非 passive 语义保持不变。
3. 两道既有守卫按新契约改写（仍拒绝"声明资源未被缓存"），并新增委托守卫。
**修复提交**: `abe972a`（事件委托）、`0eb9f13`（SW 分层）、`0974c3d`（R-009）
**验证证据**:
- `npm run check` exit 0：`Checked 31 JS files, 56 JSON files, 170 asset references and 111 i18n bindings; 0 problem(s).`
- `npm run test:check` exit 0：`tests 142 / pass 142 / fail 0`
- `node dev/checks/pwa-shell-upgrade.mjs --static-only` exit 0
- `node dev/checks/pwa-shell-upgrade.mjs --browser <chrome 158>` exit 0，362 次夹具请求，6 阶段全 PASS，含 `35 assets precached for 1.12.4-wispdrop.1`（此前 85 项）、离线壳、私有查询、带门控回退
- 委托守卫负向对照：以 `16de2ec` 的 `_bindListeners` 正文运行同一表达式，9 类事件全部判为"绑在卡片上"，证明守卫在旧实现上失败
**当前状态**: VERIFIED（REVIEW-003；SW 夹具 35 项/6 阶段、委托守卫、loopback contextmenu/传输通过；触屏/拖放/分享模式人工未验证）
**复审依据**: 核对 REQ-008/REQ-009 与真实代码；复跑 `test:check` 与 `pwa-shell-upgrade`；确认 `TASK.md` 批准表述已与实际范围一致

### R-009（P3）书名截断与测试表述不符

**首次发现轮次**: REVIEW-001，REVIEW-002 退回（首轮修复不成立）
**原严重程度**: P3
**核实结论**: CONFIRMED——`git show 16de2ec:CONTRIBUTING.md` 的全文书名与 `docs/development.md:28`（无 Lint/类型检查/业务 `npm test`）均支持该指控
**实际优先级**: P3
**根因**: 首轮改写时截断书名、并按通用开源模板写出仓库并不存在的测试要求；同时丢失上游 `Priorities` 段与 issue/PR、Dependabot 链接
**修改位置**: `CONTRIBUTING.md`
**修复内容**: 书名恢复为 `Insanely Simple: The Obsession that Drives Apple's Success`；测试要求改为 `npm run check` + `npm run test:check` 的仓库真实门禁并指向 `docs/development.md`；恢复 `Priorities` 段、issues/PRs 链接、Dependabot 链接
**修复提交**: `0974c3d`
**验证证据**: `git diff -- 16de2ec CONTRIBUTING.md` 显示上述内容均已存在；`npm run test:check` 通过
**当前状态**: VERIFIED（REVIEW-003；书名、测试门槛、Priorities 与链接核对通过）
**复审依据**: 逐条比对基线与当前 `CONTRIBUTING.md`，确认无有效指引丢失、书名完整

### R-010（P2，非 T-0017 引入）未跟踪 HTTPS 制品

**首次发现轮次**: REVIEW-001，REVIEW-002 维持 DEFERRED
**核实结论**: CONFIRMED（非本任务引入）
**实际优先级**: P2
**负责人决定**: 2026-12-10「这些是测试用的，删掉就好」（授权删除，未授权读取私钥）
**修改位置**: `server/https-dev.js`、`server/certs/cert.pem`、`server/certs/key.pem`、空目录 `server/certs/`
**修复内容**: 删除四个路径；删除前逐个 `Resolve-Path` 校验绝对路径位于 `D:\project\WispDrop\server\` 下；未读取私钥内容
**验证证据**: 删除后 `git status --short --branch --untracked-files=all` 仅显示记录文件；`npm run check` 的 JS 计数由 32 变为 31，与该文件消失一致
**当前状态**: VERIFIED（REVIEW-003；制品已删除，授权来自负责人会话记录，仓库内无独立证据；未读取/提交私钥）
**复审依据**: `git status` 应无 `server/` 未跟踪项

### R-012（P3）记录指针不一致

**首次发现轮次**: REVIEW-002（新增）
**核实结论**: CONFIRMED——PROGRESS 提交链止于 `200bea3`、阶段仍写"等待独立复审"、状态摘要与复审结论相反；`docs/tasks/INDEX.md` 同时写"当前默认活动任务：无"与"T-0017 为最新活动任务"
**实际优先级**: P3
**根因**: 多轮记录更新未同步，且把"历史上无活动任务"与"当前有活动任务"两句叠加
**修改位置**: `PROGRESS.md`、`docs/tasks/INDEX.md`、`TASK.md`、`FIXES.md`
**修复内容**: PROGRESS 补全完整提交链、阶段改为 `IN_REVIEW`、状态摘要与 REVIEW-002 结论对齐；INDEX 去掉自相矛盾的表述；TASK 候选行改为单一可定位值
**验证证据**: 任取一条记录即可唯一定位 `HEAD`；`git status` 描述与实际一致
**当前状态**: VERIFIED（REVIEW-003；代码候选 `0eb9f13` 一致，HEAD `286ce0e` 已记录；IMPLEMENTATION-002 未单列候选字段为轻微记录残余）
**复审依据**: 交叉核对 `FIXES.md` 头、`TASK.md` 候选行、`PROGRESS.md` 提交链、`INDEX.md` 活动任务行与 `git log`

### R-013（P1）非默认语言离线首次访问可中断应用初始化

**首次发现轮次**: REVIEW-003
**严重程度**: P1（用户可见的初始化失败；非默认语言离线边界与 PLAN 的回退承诺冲突）
**核实结论**: CONFIRMED（代码路径）
**位置**: `public/service-worker.js:116-126`（install 只缓存壳层 + `lang/en.json`）、`:230-241`（`fillLanguageCache` 尽力而为）、`:299`（未纳入 `waitUntil`）；`public/scripts/localization.js:57-60`、`:109-122`（语言 fetch 无 catch）；`public/scripts/main.js:266-274`（`initialize()` 无 catch）
**触发条件**: 离线打开已安装 PWA，当前语言非 `en`，且该语言包既不在 install 层、未被后台补入、也未曾被 fetch 处理器在首次使用时缓存（典型为 SW 代际更新激活后补入未完成即离线启动）
**实际结果（代码路径）**: `fetchTranslationsFor` 的 `fetch` reject → `setInitialTranslation`/`initialize` reject → 后续 `showLoading`/`fadeIn`/`hydrate` 不执行；`initialize().then` 无 `.catch`，产生 unhandled rejection；PLAN 声称的默认 `en` 回退未实现
**预期行为**: 语言包不可用时回退默认 `en`（已缓存）并继续初始化，或保证所需语言在离线启动前可用；至少单个语言包缺失不应使应用初始化整体失败
**证据**: 上述代码路径；`PLAN-001.md:64`（“默认语言包留在 install 层，因此应用壳与回退语言始终可离线”）；`SPEC-001.md:82-83`（语言未缓存边界）；现有浏览器夹具与 loopback 使用 `en`/`en-GB`/`en-US`，未覆盖非默认语言离线
**根因**: SW 分层把“语言包未缓存”变为可达边界，本地化初始化仍假设 fetch 一定成功；默认翻译已取到但失败路径未回退
**最小修复建议**: `fetchTranslationsFor` 捕获网络失败返回 `false`，或在 `setInitialTranslation`/`setTranslation` 失败时保留默认 locale 并继续；补回归测试（模拟 fetch reject，或浏览器夹具删除非默认语言缓存后离线启动）
**复验标准**: 离线、非默认 locale、语言包 cache miss 时应用仍完成初始化且使用默认语言（无 unhandled rejection）；`npm run check`、`npm run test:check`、`pwa-shell-upgrade --static-only`/`--browser`、`browser-loopback` 通过；新增回退测试在旧实现上失败、修复后通过
**当前状态**: OPEN（待主开发修复；2026-12-10 REVIEW-003）
**复审依据**: 修复后复跑上述命令并检查离线夹具；不要求重做已 VERIFIED 的 R-001～R-012

---

## 本轮提交链（逐项推送）

| 提交 | 内容 |
| --- | --- |
| `0974c3d` | R-009 CONTRIBUTING 保真修复 |
| `abe972a` | R-007 设备卡片事件委托 + 回归守卫 |
| `0eb9f13` | R-007 SW 预缓存分层 + 两道守卫同步 + 架构文档 |
| `286ce0e` | R-010 删除制品、R-012 记录同步、SPEC/PLAN 范围、IMPLEMENTATION-002（记录提交） |

## 本轮验证汇总

```
npm run check                                    exit 0  (31 JS, 56 JSON, 170 assets, 111 i18n, 0 problems)
npm run test:check                               exit 0  (tests 142 / pass 142 / fail 0)
node --test dev/checks/icon-assets.test.mjs      exit 0  (7/7)
node --test dev/checks/ui-accessibility.test.mjs exit 0  (19/19)
node dev/checks/pwa-shell-upgrade.mjs --static-only        exit 0
node dev/checks/pwa-shell-upgrade.mjs --browser <chrome>   exit 0  (362 fixture requests, 6 phases PASS)
```

**仍未验证**：触屏长按/拖放真机、浏览器实机视觉、Docker 构建、跨浏览器矩阵、托管 CI 实际结果，以及"从未取用过的语言包在全新安装后立即可离线"（按设计属已记录边界）。

---

## REVIEW-003 复审结论（2026-12-10）

**结论**：**未通过**。复审候选 `HEAD` `286ce0e`（代码 `0eb9f13`），基准 `16de2ec`。验证命令均 exit 0：`npm run check`（31 JS/0 问题）、`npm run test:check`（142/142）、`icon-assets`（7/7）、`ui-accessibility`（19/19）、`pwa-shell-upgrade --static-only`、`--browser`（362 次夹具请求、6 阶段、install 35 项）、`browser-loopback`（2.8 s，双 peer、contextmenu 委托文字往返、65536 B 文件 SHA-256 一致）。

| ID | 复审状态 | 复审依据摘要 |
| --- | --- | --- |
| R-001～R-006、R-008、R-011 | VERIFIED | 轮次 2 结论维持；本轮未改相关行为，门禁复跑通过 |
| R-007 | VERIFIED | SW 分层与事件委托均已实施；浏览器夹具与委托守卫/loopback 通过；触屏/拖放/分享模式人工未验证 |
| R-009 | VERIFIED | 书名、真实测试门槛、Priorities、issue/PR、Dependabot、翻译链接核对通过 |
| R-010 | VERIFIED | 制品已删除、工作区干净；授权来自负责人会话记录（仓库内无独立证据）；未读取/提交私钥 |
| R-012 | VERIFIED | 代码候选 `0eb9f13` 一致；HEAD `286ce0e` 已记录；IMPLEMENTATION-002 候选字段缺失为轻微记录残余 |
| R-013 | OPEN（P1） | **非默认语言离线首次访问可中断初始化**：SW 分层 + 语言 fetch 无 catch + `initialize` 无回退；与 PLAN“回退语言始终可离线”不符。修复并补离线夹具前不通过 |

**阻断项**：R-013。修复（`fetchTranslationsFor` 捕获失败并回退默认语言，或等价方案）并补回归测试、复跑门禁/夹具后可复审确认；若负责人明确接受该离线风险，须记录接受范围，但“应用初始化失败”不应作为默认可接受项。其余已验证项无需重做。条件满足前不建议最终验收、合并或发布。

---

## 第四轮：R-013 修复（2026-12-10）

### R-013（P1）非默认语言离线首次访问中断初始化

**首次发现轮次**: REVIEW-003
**原严重程度**: P1
**核实结论**: CONFIRMED（代码路径逐层核对成立）
**证据**:
- `localization.js` 原 `fetchTranslationsFor` 未捕获 `fetch` 拒绝；离线 cache miss 时直接 reject。
- 拒绝沿 `fetchTranslationsFor` → `fetchTranslations` → `setTranslation` → `setInitialTranslation` → `initialize()` 逐层传播，`initialize()` 在第一个 `await` 处中止，后续 `showLoading`/`fadeIn`/`hydrate`（含连接与 UI 初始化）均不执行。
- `main.js` 的 `initialize().then(...)` 无 `.catch`，失败表现为 unhandled rejection。
- PLAN 声称的“回退语言始终可离线”在该路径上并未实现：默认包其实已取到，但缺少使用它的失败分支。
**实际优先级**: P1（用户可见的初始化失败 + 与既有“全部语言随 install 预缓存”行为的兼容性回归）
**根因**: SW 分层把“语言包未缓存”从不可达变为可达边界，而本地化初始化假设语言 fetch 一定成功
**修改位置**: `public/scripts/localization.js`（`fetchTranslationsFor`、`fetchDefaultTranslations`、`setTranslation`）、`public/scripts/main.js`（`initialize` 调用处）
**修复内容**:
1. `fetchTranslationsFor`：`fetch` 与 `response.json()` 各自包 `try/catch`，失败返回 `false`（与既有非 200 分支一致），不再向上抛。
2. `setTranslation`：请求的 locale 未生效时回退到默认包并同步 `lang`/`dir`；连默认包都不可用时把默认 locale 设为当前语言、语言包置为空对象使缺键降级为空串，而不是抛穿初始化。
3. `fetchDefaultTranslations`：把失败结果规范化为 `{}`，避免 `false` 作为翻译对象向下流动。
4. `main.js`：`initialize()` 追加 `.catch` 并 `console.error`，失败可见且不再是 unhandled rejection。
**回归测试**: `dev/checks/connectivity-about.test.mjs` 新增
`a language pack that cannot be fetched falls back to the default locale instead of failing startup`：
- 场景 A（德语浏览器、`de` 包离线缺失、`en` 在缓存）：断言请求序列为 `lang/en.json → lang/de.json → lang/en.json`、初始化完成、`getLocale() === 'en'`、`document lang === 'en'`、`translations.about.summary` 取自默认包、`getTranslation` 走默认包。
- 场景 B（完全无缓存）：断言初始化仍然完成、`getLocale() === 'en'`、缺键返回空串而非抛出。
**负向对照**: 以 `git show 286ce0e:public/scripts/localization.js`（修复前）跑同一场景 A，`setInitialTranslation()` 抛错（`baseline rejects: true`）；修复后 `rejects: false`，请求序列多出默认包回退项。临时对照脚本 `dev/checks/.tmp-localization-control.mjs` 执行后删除，未入库。
**修复提交**: `acf3d22`（修复）、`680fdca`（记录提交）
**验证证据**:
- `npm run check` exit 0（31 JS / 56 JSON / 170 assets / 111 i18n，0 问题）
- `npm run test:check` exit 0（143/143，较上轮 +1）
- `node dev/checks/pwa-shell-upgrade.mjs --browser <chrome>` exit 0（358 次夹具请求，6 阶段 PASS，install 层 35 项，离线壳与私有查询回退通过）
- `node dev/checks/browser-loopback.mjs --browser <chrome>` exit 0（2.8 s；双 peer 互发现、Unicode 文本往返、65536 B 文件 SHA-256 一致、两个 SW 已激活并控制）
**当前状态**: VERIFIED（REVIEW-004；代码/单测/门禁/浏览器夹具与 loopback 复跑通过；真实浏览器非默认语言离线端到端仍属未验证）
**复审依据**: 复跑上述命令；核对两份 `try/catch` 与 `setTranslation` 的三段回退；确认新增测试在 `286ce0e` 的 `localization.js` 上会失败

**仍属未验证的边界**（不得据此宣称已覆盖）:
- 真实浏览器“非默认语言 + 离线 + 该语言包未缓存”启动未做端到端夹具；本轮以单元级复现 + 负向对照 + 既有浏览器夹具回归覆盖。
- 离线状态下在语言选择器中切换到未缓存语言，会静默回退到默认语言（控制台有 `console.warn`），页面不提示用户；`localStorage` 仍保留用户选择，联网后再加载会生效。这是本轮未处理的 UX 缺口。

### 本轮验证汇总

```
npm run check                                              exit 0  (31 JS, 56 JSON, 170 assets, 111 i18n, 0 problems)
npm run test:check                                         exit 0  (tests 143 / pass 143 / fail 0)
node dev/checks/pwa-shell-upgrade.mjs --browser <chrome>   exit 0  (358 fixture requests, 6 phases PASS)
node dev/checks/browser-loopback.mjs --browser <chrome>    exit 0  (2.8 s, discovery + text + 65536 B file)
```

## 第四轮提交链（逐项推送）

| 提交 | 内容 |
| --- | --- |
| `acf3d22` | R-013：语言包不可用时回退默认语言 + 回归测试 |
| `680fdca` | R-013 记录同步、SPEC REQ-010/AC-011、FIXES 第四轮证据（记录提交） |

---

## REVIEW-004 复审结论（2026-12-10）

**结论**：**通过**。复审候选 `HEAD` `680fdca`（代码 `acf3d22`），基准 `16de2ec`。验证：`npm run check` exit 0（31 JS）、`npm run test:check` 143/143、`connectivity-about` 18/18（含新增回退测试）、`pwa-shell-upgrade` 静态/浏览器夹具 PASS（359 次请求、6 阶段、install 35 项）、`browser-loopback` PASS（5.1 s、双 peer、Unicode 文本、65536 B 文件）。

| ID | 复审状态 | 复审依据摘要 |
| --- | --- | --- |
| R-013 | VERIFIED | `fetch`/`json` 捕获、`setTranslation` 三段回退、`initialize().catch`；单测覆盖 de 缺失与全无缓存；旧实现无 catch，同场景会 reject |
| R-001～R-012 | VERIFIED（维持） | 本轮未回退；R-012 本轮记录滞后已由复审同步 `680fdca`/`acf3d22` |

**未验证/剩余**：真实浏览器“非默认语言 + 离线”端到端、触屏长按/拖放/分享模式、实机视觉、Docker、跨浏览器、托管 CI；离线语言选择静默回退属 P3 UX 待办。审查通过不等于验收、归档、合并或发布授权；请负责人按当前候选办理最终验收。

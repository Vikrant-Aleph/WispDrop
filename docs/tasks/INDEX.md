# 任务索引

- 归档策略：稳定路径、原地归档。结束后在索引标为历史，不移动目录，不改变任务 ID。
- 当前默认活动任务：T-0020（SEO 与多语言页面元数据补充；[REVIEW-001](T-0020-seo-metadata/REVIEW-001.md) 有条件通过，R-001～R-003 已修复自检，待独立复审；见 [FIXES](T-0020-seo-metadata/FIXES.md)）。T-0019 于 2026-12-12 发布 `v1.12.7` 并原地归档（见历史任务）。
- 下一个待协调编号：T-0021。由项目负责人或指定索引维护者统一分配，合并前检查重复；不是各 worktree 可自行消耗的计数器。
- 最近更新：2026-12-13（Asia/Singapore）。T-0020 第 1 轮独立审查 [REVIEW-001](T-0020-seo-metadata/REVIEW-001.md) 结论**有条件通过**（无 P0/P1）：REQ-001～REQ-008 全部满足，`check`/`test:check`（161）/SEO 单测（10）/真实入口（3）/VM 组（76）/安全集成（10）/PWA 两道门禁均通过，真实 HTTP 与三种语言 Chrome 复核一致；发现 R-001（P2：实施报告声称的静态 head ↔ `en` 包互等守护不存在）、R-002（P3：标准任务缺 `SPEC`/`PLAN`/`PROGRESS` 与稳定 `AC`）、R-003（P3：`TASK.md` 远端指针过期）。主开发已逐项核实属实：R-001 新增 1 条互等断言（`753f18a`，双向漂移变异验证）、R-002 补事后标注的 [SPEC-001](T-0020-seo-metadata/SPEC-001.md) 与 [PROGRESS](T-0020-seo-metadata/PROGRESS.md)、R-003 改为不随记录过期的指针；全部 `FIXED_PENDING_REVIEW`，记录方式仍需负责人确认，主开发未标 `VERIFIED`。产品代码与 `7044459` 逐字一致（`git diff 7044459..origin/master -- public server package.json` 为空）；复审范围见 REVIEW-001 §9。T-0019 经两轮独立审查后由负责人指示发布 `v1.12.7`（GitHub Release、CLI 资产溯源、GHCR 与 Actions 已回读）并原地归档；CI 接线与 Apache 文档观察 O-001/O-002 归档为 `DEFERRED`。T-0018 于 2026-12-11 验收通过并原地归档，发布 `v1.12.6`。生命周期、集成和发布状态以各任务入口为准；历史候选哈希仅代表任务快照时点。

## 活动任务

| 任务 ID | 名称 | 类型 | 生命周期 | 集成 / 发布 | 入口 | 负责角色 |
| --- | --- | --- | --- | --- | --- | --- |
| T-0020 | SEO 与多语言页面元数据补充 | SEO / i18n（标准：多文件 + HTTP 公共行为，送独立审查） | REVIEW-001 有条件通过（无 P0/P1）；R-001～R-003 已修复自检，**待独立复审**（2026-12-13；见 [FIXES](T-0020-seo-metadata/FIXES.md)；真实爬虫/GSC、真实反代+TLS、`og:image` 相对路径、默认语言选择未验证/待确认） | MERGED（`origin/master`：`f568459`、`41df7b3`、`181a1d6`、`7044459`、`7b10954`、`25defc1`、审查 `6b39d5c`、R-001 修复 `753f18a`；产品代码 HEAD = `7044459`）/ NOT_RELEASED | [任务入口](T-0020-seo-metadata/TASK.md)、[规格](T-0020-seo-metadata/SPEC-001.md)、[实施报告](T-0020-seo-metadata/IMPLEMENTATION-001.md)、[审查](T-0020-seo-metadata/REVIEW-001.md)、[问题台账](T-0020-seo-metadata/FIXES.md) | 主开发 Agent；独立审查 Agent（待指派） |

## 历史任务（原地保留）

| 任务 ID | 名称 | 类型 | 生命周期 | 集成 / 发布 | 入口 | 负责角色 |
| --- | --- | --- | --- | --- | --- | --- |
| T-0019 | 生成的 sitemap.xml 无法被 Google 抓取 | HTTP/SEO 缺陷修复（轻量） | ARCHIVED（2026-12-12 负责人指示推送并发布新版；[REVIEW-001](T-0019-sitemap-discovery/REVIEW-001.md) 有条件通过，[REVIEW-002](T-0019-sitemap-discovery/REVIEW-002.md) 复审 R-001～R-003 全部 `VERIFIED`、无新增发现；负责人 2026-12-12 确认实例侧外部条件已满足，并指出 GSC 症状另有原因、由后续开发计划处理，本任务不构成完整修复；CI 接线与 O-001/O-002 记 `DEFERRED` 不实施；真实 Apache 示例与 Docker 运行时仍未验证） | MERGED（本地与 `origin/master`，修复 `b0f4615`、版本/发布提交 `6c08357`）/ RELEASED（`v1.12.7`，annotated 标签对象 `368966b9…`，GitHub Release、CLI 资产溯源、GHCR 与 Actions 已回读；未部署、未合并上游） | [任务入口](T-0019-sitemap-discovery/TASK.md)、[问题台账](T-0019-sitemap-discovery/FIXES.md) | 主开发 Agent；独立审查 Agent |
| T-0018 | 整体视觉与交互升级 | UI / 文档 | ARCHIVED（2026-12-11 负责人验收通过、归档并发布 `v1.12.6`；[REVIEW-003](T-0018-visual-upgrade/REVIEW-003.md) 通过，R-001～R-007 全部 `VERIFIED`；见 [REPORT-001](T-0018-visual-upgrade/REPORT-001.md)；真机/跨浏览器/AC-001 渲染对比度仍为发布后确认边界） | MERGED（本地与 `origin/master`，代码 `e6e4741`、发布提交 `0c5e4e0`）/ RELEASED（`v1.12.6`，annotated 标签对象 `8d43237`，GitHub Release） | [任务入口](T-0018-visual-upgrade/TASK.md) | 主开发 Agent；独立审查 Agent |
| T-0013 | 手机系统安装卡在「正在安装中」 | PWA 兼容 | ARCHIVED（2026-12-10 Android 16 + Chrome 158 真机验收通过；根因 `launch_handler` 兼容性；见 [REPORT-001](T-0013-mobile-install-stuck/REPORT-001.md)） | MERGED / RELEASED（`v1.12.5`，提交 `2f72c39`） | [任务入口](T-0013-mobile-install-stuck/TASK.md) | 主开发 Agent |
| T-0017 | UI/性能/README 优化 | UI / 性能 / 文档 | ARCHIVED（2026-12-10 用户指示原地归档；[REVIEW-004](T-0017-ui-perf-readme-improvements/REVIEW-004.md) 通过，R-001～R-013 全部 `VERIFIED`；人工触屏/视觉/Docker/CI 与非默认语言离线端到端未验证） | MERGED（本地 `master` 与 `origin/master`，代码 `acf3d22`，归档记录 `680fdca`；未合并上游）/ RELEASED（`v1.12.6` 发布包含其改动） | [任务入口](T-0017-ui-perf-readme-improvements/TASK.md) | 主开发 Agent；独立审查 Agent |

## 历史任务（原地保留）

| 任务 ID | 名称 | 类型 | 生命周期 | 集成 / 发布 | 入口 | 负责角色 |
| --- | --- | --- | --- | --- | --- | --- |
| T-0016 | WispDrop 1.12.4 发布 | 发布（补丁） | ARCHIVED（2026-12-10 发布并原地归档；发布前门禁与 CI/Release 回读见 [RELEASE-001](T-0016-wispdrop-1.12.4-release/RELEASE-001.md)） | RELEASED（`v1.12.4`，标签对象 `586a3a0`；Release、GHCR 与 Actions 已回读） | [任务入口](T-0016-wispdrop-1.12.4-release/TASK.md) | 主开发 Agent |
| T-0015 | 部署站点自动提供 sitemap.xml | HTTP/SEO（轻量） | ARCHIVED（2026-12-10 用户指示原地归档；实施、本地自检及只读独立复审结束，无 P0/P1；未走正式验收） | MERGED（本地与 `origin/master`，候选 `2071d89`） / RELEASED（v1.12.4） | [任务入口](T-0015-sitemap/TASK.md) | 主开发 Agent |
| T-0014 | WispDrop 品牌残留及文档一致性 | 品牌 / 文档 / 分发 | ARCHIVED（2026-12-10 用户指示原地归档；已实施及本地自检） | MERGED（本地与 `origin/master`，`d6cf0e4`） / RELEASED（v1.12.4） | [任务入口](T-0014-brand-guide-cleanup/TASK.md) | 主开发 Agent |
| T-0012 | 首帧共心、全站性能与移动安装深挖 | UI / 性能 / PWA | ARCHIVED（2026-12-09 原地归档；本地复审通过；手机系统安装转 T-0013） | MERGED / RELEASED（v1.12.3，提交 `2924827`） | [任务入口](T-0012-halo-perf-install/TASK.md) | 主开发 Agent；独立审查 Agent |
| T-0011 | 连续背景波纹、服务提示与本地预览 | UI | ARCHIVED（2026-12-09 原地归档；本地复审通过，平台验收未完成） | MERGED / RELEASED（v1.12.2，提交 `055ebfa`） | [任务入口](T-0011-classic-radar-preview/TASK.md) | 主开发 Agent；独立审查 Agent |
| T-0010 | 波纹、仓库入口与移动安装 | UI / PWA 兼容 | ARCHIVED（2026-12-09 原地归档；复审无阻塞，平台未验收；剩余安装问题转 T-0013） | MERGED / RELEASED（v1.12.1，提交 `fd64913`） | [任务入口](T-0010-ui-install-followup/TASK.md) | 主开发 Agent；独立审查 Agent |
| T-0009 | WispDrop UI/UX 现代化 | UI/UX（复杂兼容） | ARCHIVED（2026-12-09 原地归档；本地独立复审通过，移动真机/跨浏览器等平台验收未完成） | MERGED / RELEASED（v1.12.0：Release 与 GHCR 镜像已回读） | [任务入口](T-0009-modern-ui/TASK.md) | 主开发 Agent；独立审查 Agent |
| T-0008 | 信令恢复与关于页本地化 | bugfix（标准） | ARCHIVED（2026-12-08 原地归档；[REVIEW-010](T-0008-connectivity-about/REVIEW-010.md) 通过后发布 `v1.11.5`；其后的徽标中轴修复 `bf65936` 经 [REVIEW-012](T-0008-connectivity-about/REVIEW-012.md) 通过但用户决定不发布新版本；R-001～R-016 全部 `VERIFIED`，R-004 维持 `DEFERRED`；真实跨网实测、深色主题与跨浏览器未验证） | MERGED（master，含未打标签的 `bf65936`） / RELEASED（v1.11.5） | [任务入口](T-0008-connectivity-about/TASK.md) | 主开发 Agent；独立审查 Agent |
| T-0001 | 工程基础与上下文恢复 | governance | ARCHIVED（2026-12-10 用户指示原地归档；C04 工程验收及记录收尾完成） | NOT_MERGED / NOT_RELEASED | [任务入口](T-0001-engineering-foundation/TASK.md) | 主开发 Agent |
| T-0002 | 信令层安全加固（SEC-01–SEC-04） | security | ARCHIVED（2026-12-10 用户指示原地归档；C04 正式验收，托管 CI/真实环境未验证） | NOT_MERGED / NOT_RELEASED | [任务入口](T-0002-signaling-hardening/TASK.md) | 主开发 Agent；独立审查 `security-review` |
| T-0003 | WispDrop 品牌重命名 | brand | ARCHIVED（2026-12-10 用户指示原地归档；C02 正式验收；R-001 缓存风险已接受；视觉与整站浏览器/PWA 未验证） | NOT_MERGED / NOT_RELEASED | [任务入口](T-0003-wispdrop-brand/TASK.md) | 主开发 Agent；独立审查 Agent |
| T-0004 | 运行基线与许可/产物核对 | engineering + license | ARCHIVED（2026-12-10 用户指示原地归档；REVIEW-002 复审通过；分发产物未构建，许可待确认项未关闭，Docker/CI 未验证） | NOT_MERGED / NOT_RELEASED | [任务入口](T-0004-runtime-baseline-and-license/TASK.md) | 主开发 Agent；独立审查 Agent |
| T-0005 | 信令与大文件传输 | security + transfer | ARCHIVED（2026-12-10 用户指示原地归档；REVIEW-004 复审通过；已作为 `da917fc` 提交并本地快进合并到 `master`；限本机 Chrome/Node 回环；跨平台、2 GB/1.5 GB、企业策略、Docker/发行产物未验证） | MERGED（本地 master，未推送） / NOT_RELEASED | [任务入口](T-0005-resilient-transfers/TASK.md) | 主开发 Agent；独立审查 Agent |
| T-0006 | 构建网页原作者个人链接清理 | brand + UI（轻量） | ARCHIVED（REVIEW-002 复审通过；用户 2026-12-06 与 2026-12-10 指示原地归档；R-001/R-002/R-003、U-001～U-005 已 `VERIFIED`，R-004 维持 `DEFERRED`；用户入口视觉确认未单独记录、远程仓库/FAQ 未联网核验、真实 PWA 升级未验证） | NOT_MERGED / NOT_RELEASED | [任务入口](T-0006-about-links/TASK.md) | 主开发 Agent；独立审查 Agent |
| T-0007 | 图标接入、双语 README 与公开发布清理（交接） | brand + release（交接 / 局部修复） | ARCHIVED（2026-12-10 用户指示原地归档；REVIEW-003 复审通过；R-001～R-006 已 `VERIFIED`，U-008 记录确认；已提交并推送 fork master；真实 PWA、远程仓库、Docker/CI、完整首发未验证） | MERGED（本地 master 与 fork master；未合并上游） / NOT_RELEASED | [任务入口](T-0007-wispdrop-release/TASK.md) | 主开发 Agent；独立审查 Agent |

历史证据：[接手审计 AUDIT-001](../../AUDIT-001.md) 保留原路径；现已随 `da917fc` 提交到本地 `master`，不是活动任务或实施授权。其他工作区若缺该文件，应标明可访问性限制；不要重建一份冒充原件。
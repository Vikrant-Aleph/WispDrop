# T-0004 运行基线与许可/产物核对

- 类型：engineering + license（标准任务）；负责：主开发 Agent（本索引唯一写入者）；生命周期：`ARCHIVED`（2026-12-10 用户指示除手机 PWA 安装外全部归档；原 2026-12-05 归档决定不变）；阶段：REVIEW-002 复审通过，负责人 2026-12-05 指示结束审查循环并归档；验收/归档记录 [REPORT-001](REPORT-001.md)。集成 / 发布：`NOT_MERGED` / `NOT_RELEASED`。
- 工作区：`D:\project\WispDrop` / `dev-custom`；基准 `372814cf19d13dcc77300b23f4ff9f638458bb42` 加既有未提交工作。当前候选为未提交工作区，尚未形成可分发提交；其他分支/worktree 不自动共享记录。
- 授权：用户 2026-12-05（Asia/Shanghai）直接要求恢复静态/PWA 门禁、备齐锁定依赖后本地验证 HTTP/WS/双浏览器文本与文件互传，并核对/修复 npm 许可元数据、镜像与 CLI 的许可/通知/源码获取方式；随后指定 [REVIEW-001](REVIEW-001.md) 要求逐项核实并修复真实缺陷；2026-12-05 指示结束审查循环并原地归档。范围以 [SPEC-001](SPEC-001.md) 为准；不提交、推送、合并、发布或部署。
- 有效需求：[SPEC-001](SPEC-001.md)，`APPROVED`（依据上述直接任务）；有效方案：[PLAN-001](PLAN-001.md)，`APPROVED`。无待批准替代版本。
- 实施与审查：初始交付见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)（唯一实施报告，本轮未改）。[REVIEW-001](REVIEW-001.md) 结论为通过（无 P0/P1；R-001 为 P2 待验证，R-002–R-004 为 P3）。审查后修复由 [FIXES](FIXES.md) 记录（修复时为 `FIXED_PENDING_REVIEW`）；属局部修复，未新增 `IMPLEMENTATION`。R-001 修复同时把 `github-image.yml` 规范为 LF（原索引存为 CRLF），变更语义以 `git diff -w` 为准。[REVIEW-002](REVIEW-002.md) 复审通过（R-001–R-004 与 N-001 均 `VERIFIED`；无新 P0/P1/P2；R-001 运行时镜像标签与 R-002 runner 展开列为发布前复验项），审查循环结束；负责人 2026-12-05 指示归档，验收与归档记录见 [REPORT-001](REPORT-001.md)。
- 非目标：不改根 `LICENSE`、原作者版权或上游链接；不替换品牌/图标视觉；不解决 Font Awesome Pro 图标的再分发授权（只如实登记为未确认）；不运行 Docker/Compose（本机未安装 Docker）、不访问生产环境或外网服务；不新增依赖。
- 已存在相关记录：T-0003 的 `C02` 为当前未提交品牌候选；本任务不重写其记录，只在实施报告中引用其现状。

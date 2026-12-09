# T-0010｜WispDrop 波纹、仓库入口与移动安装

- 类型：UI / PWA 兼容修复；协调：`lead`；实施与独立复审使用本会话获准的 Command Code `deepseek/deepseek-v4.1-flash`。
- 状态：`ARCHIVED`（2026-12-09 用户指示除手机安装外全部归档；原地保留，编号与目录不变）。独立复审无阻塞、`v1.12.1` 已发布（提交 `fd64913`）；平台验收未完成。移动安装的剩余问题由 [T-0013](../T-0013-mobile-install-stuck/TASK.md) 跟踪。本任务不改变 [T-0009](../T-0009-modern-ui/TASK.md) 的 v1.12.0 发布及验收历史。
- 基准：`D:\project\WispDrop` 唯一工作树，`master`，基准提交 `a3da8a2`（本地与 `origin/master` 跟踪引用一致），开始时干净。发布前审查候选见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)，版本和缓存代次增量见 [RELEASE-001](RELEASE-001.md)；[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 为历史指纹及证据入口。
- 批准依据：2026-12-09（Asia/Shanghai）发起人要求移除静态同心环、加强并错峰叠加约 4–6 道扩散环、圆形核心、修复关于页 GitHub 图标、在首页增加本仓库链接、排查并修复手机 PWA 安装卡住；尽量分派 Command Code DeepSeek。直接请求授权这些实现及对应本地验证，未授权本轮提交、推送、发版、部署、访问生产或安装依赖；不改变信令、核心传输、存储、安全策略或上游许可。2026-12-09 追加授权：用户指定推送 `1.12.1` 版本，由原标签工作流发布，不部署、不改写旧标签；见 [RELEASE-001](RELEASE-001.md)。
- 生效依据：[SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)；实施与复审证据按轮次记录，[实时进度](PROGRESS.md)。[审查处置](FIXES.md) 记录 R-001。移动真机、具体浏览器、系统安装状态均未提供，不推定为 Android 或 iOS；窄屏入口不可见时由浏览器原生菜单处理，不承诺浏览器弹窗或系统安装完成。

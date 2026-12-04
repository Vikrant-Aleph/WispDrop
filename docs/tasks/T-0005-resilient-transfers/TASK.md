# T-0005｜信令与大文件传输

- 类型：复杂（安全和浏览器/协议兼容）；负责：主开发 Agent；实施自检后交独立审查。
- 生命周期：`IN_REVIEW`（实施自检完成，待独立审查）。工作区 `D:\project\WispDrop` / `dev-custom`，基准 `cb994241f604f199a8244e578c91b9df4b0cb909`。当前候选为阶段 4 `feat: resumable transfer via fingerprint and OPFS` 提交（与首次纳入实施报告的提交相同），包括此前阶段 1–3。其他 worktree 可用该提交取得相同的源码、验证脚本和任务文档。
- 有效实施报告：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)，覆盖阶段 1–4 的源码候选、实际验证与未验证范围；报告列出阶段 4 源码/测试内容指纹。最新进度 [PROGRESS](PROGRESS.md)。尚无独立审查结论或正式验收。
- 有效需求 [SPEC-001](SPEC-001.md)，有效方案 [PLAN-001](PLAN-001.md)，均 `APPROVED`。负责人于 2026-12-05 02:34（Asia/Shanghai）明确回复「分配 T-0005，批准所有请求」，对应前轮规格、方案 D-001–D-006、本地回环验证及第三阶段从官方来源固定版本取源；四次提交由原始任务明确授权。
- 不改根许可证或任何源码顶部原作者版权；不推送、合并、发布、部署，或连接真实环境。前端不引入外部静态资源；每阶段核对 Service Worker 缓存清单并更新缓存版本。
- 集成 / 发布：`NOT_MERGED` / `NOT_RELEASED`。

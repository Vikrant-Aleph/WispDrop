# T-0014｜WispDrop 品牌残留及文档一致性

- 类型：品牌、文档与分发；负责人：主开发 Agent。状态：`ARCHIVED`（2026-12-10 用户指示除手机 PWA 安装外全部归档；实施及本地自检结束，未安排独立审查或另行验收）。集成：本地与 `origin/master`（`d6cf0e4` 等已含于 `v1.12.4`）；`RELEASED`（v1.12.4）。远端状态以 `origin/master` 是否包含下述提交为准。
- 需求：将误用的旧品牌换为 WispDrop，保持上游署名及旧配置兼容；补齐双语指南，统一 FAQ 默认折叠格式。依据为负责人本轮直接指示。后续指示授权补编号并将已验证的改动推送到 WispDrop 的 `origin/master`；不含打标签、发布或部署。
- 基准：`7fb593c05b8b8c226df7f3c55a8418e0fee67dd0`。产品候选：`d6cf0e4f3c26f0a2b9e6def1dd6371ce97f65839`。本次编号补录不回填未发生的规格审批或独立审查，不改变 [T-0013](../T-0013-mobile-install-stuck/TASK.md) 的状态。
- 实际修改、自检与未验证项见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)。未触发或宣布正式版本发布。

# T-0008｜进度

2026-12-07（Asia/Shanghai），`D:\project\WispDrop` / `master`，HEAD `9540077ad15db0ec79df5ba733545ca68f78edf1`，开始时无未提交差异。Node 24.18.0 / npm 11.16.0，现有 Express/ws 依赖及本机 Chrome 可用。无外部访问、安装、提交或发布。

- W-001 `DONE`（本地基线）：`npm run check`（28 JS / 56 JSON / 170 资源，0 问题）与 `npm run test:check`（28/28）退出 0。专项在原业务代码上 1/7，退出 1：误报离线导致首次拨号数为 0、掉线重试数不足；配置前事件触发 TypeError；临时 HTML 响应触发 SyntaxError；前台恢复不拨号；关于页未接入翻译。4008 提示回归基线通过。
- W-002 `DONE`：修复信令恢复、配置启动和关于页三处文案的加载路径；未修改服务端信令或默认 STUN；缓存世代 `.13` → `.14`。首轮专项 7/7；首轮 Chrome 回环通过。新增断线/恢复通知竞态以及重新加入 IP 房的断言后，转综合自检。
- W-003 `DONE`（本地自检）：锁定 19 路径的候选，[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 保存基准失败、修复证据、CLI 环境差异及浏览器复验。未切换分支或工作区，未安装依赖或验证生产。
- W-004 `DONE`（第 1 轮审查后的局部返修、自检）：原候选 `e772…67d8` 经复算与 [REVIEW-001](REVIEW-001.md) 一致。R-001 在定向与 Chrome 回环均先失败、后通过；修复后的 19 路径候选 `fe90…7761`、命令退出状态及既有 CLI 环境差异详见 [FIXES](FIXES.md)，其中 R-001 为 `FIXED_PENDING_REVIEW`。用户授权限现有局部范围；规格、计划及历史报告未改，无外部访问、安装或集成发布操作。
- W-005 `IN_PROGRESS`（beta 测试分发）：`v1.11.5-beta.1` 由独立 beta 分支承载，用于实网复验；GHCR 镜像/Release 由既有标签工作流构建，结果以仓库运行记录为准；`master` 未移动。
- 复审交接：[REVIEW-002](REVIEW-002.md) 已完成独立复审，R-001 为 `VERIFIED`；负责人可据此与 beta 标签做实网测试并决定最终验收。
- 实网待确认：由有权限的实例维护者在实际大陆网络采集一次脱敏的 `/config`、WebSocket 握手/关闭、是否收到 `peers` 及 ICE/数据通道状态；没有这组信息不判定 STUN 为根因。

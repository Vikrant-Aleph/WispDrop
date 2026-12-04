# T-0004 / SPEC-001：恢复绿色门禁与本地运行基线，核对许可与产物

- 日期：2026-12-05（Asia/Shanghai）；`APPROVED`，依据用户本轮直接任务；首版，无替代对象。
- 基准：`dev-custom` @ `372814cf19d13dcc77300b23f4ff9f638458bb42` 加既有未提交工作；候选是未提交工作区。工作区路径 `D:\project\WispDrop`。

| 要求 | 验收 |
| --- | --- |
| REQ-001：修复剩余静态资源与 PWA 预缓存问题，不增加忽略名单、不改检查器退出码或伪造资产。 | AC-001：`npm run check` 输出 0 problem 且退出 0；`npm run test:check` 全通过；`git diff --check` 退出 0。四条既有诊断逐项消除：OG/Twitter 图、通知图标引用现存资产；已启用 `pt` 进入 SW 字面预缓存。 |
| REQ-002：备齐锁定依赖后，在仅回环环境验证 HTTP、WS 握手及两个独立浏览器上下文的发现、文本和文件互传。 | AC-002：记录 `npm ci` 退出码与包数；服务端用隔离临时 `RTC_CONFIG`、`WS_FALLBACK=false`、`SIGNALING_SERVER=false`、`DEBUG_MODE=false`、`--localhost-only` 启动；`GET /` 与 `/config` 成功；原生 WS 收到 `ws-config`/`display-name`、收到 `ping` 并回 `pong`；两个独立 Chrome 实例互相发现，文本可读回，文件内容/大小/哈希一致。未执行或失败项如实列出，不以静态推断替代。 |
| REQ-003：核实根 GPL-3.0 与 npm `ISC`/空作者的不一致，保留原许可证、作者署名和上游溯源。 | AC-003：根 `LICENSE` 字节不变；`package.json` 与 `package-lock.json` 根记录使用与根许可证一致的 SPDX 标识；作者字段恢复为上游作者署名而非虚构本 fork 作者；README/About 保留 PairDrop 链接、GPL 声明和版权注释。 |
| REQ-004：核对拟分发镜像与 CLI 包是否来自指定候选提交，并按适用许可提供许可证、第三方通知和对应源码获取方式。 | AC-004：明确本轮没有实际镜像/ZIP 产物，不能把任何产物声明为来自候选；静态核对 Docker context、Dockerfile、GHCR/本地镜像与 CLI 发布工作流；分发内容包含根许可证、第三方通知和可定位到 commit 的源码说明；工作流不使用浮动 action ref 或未声明的候选。Font Awesome Pro 等未确认项单列，不写成已合规。 |

非目标：品牌/图标视觉替换、依赖升级、Docker/Compose 实际构建、CI 托管执行、合并/发布/部署、对 Font Awesome Pro 或任何第三方权利作法律结论。

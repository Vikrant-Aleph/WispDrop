# T-0008 IMPLEMENTATION-008｜正式版 1.11.5 与文档改版

2026-12-08（Asia/Shanghai）｜主开发 Agent｜用户指示：把当前 beta 转为正式版 1.11.5、删除项目内一切 beta 描述、按新稿替换双语 README（「相比 PairDrop」章节与旧 README 合并）、把中英混杂的 FAQ 统一并酌情补充问题。

- 基准：`beta/v1.11.5-beta.3` 提交 `3e881255f768b1f19fe6dbe79c50d04d83118222`（`v1.11.5-beta.3` 标签）。本报告覆盖其后的正式版改动；[IMPLEMENTATION-006](IMPLEMENTATION-006.md)/[007](IMPLEMENTATION-007.md) 保留为 beta 阶段历史，其 beta 措辞不再代表当前发布状态。
- 授权：用户明确要求把版本**元数据与文档**转为正式版（版本号、默认配置、README/FAQ/文档措辞）；**未**授权推送、打标签、发布镜像或合并上游。`master` 当时保持 `9540077`，beta.1/beta.2/beta.3 标签保持不变。
- 发布口径（2026-12-08 更正，来源 REVIEW-009 R-014）：本报告只表示「正式版元数据已就绪」。截至最后一次核对，不存在 `v1.11.5` 标签、`master` 未推送、无 GHCR 镜像与 Release；「已发布」需另行授权并完成标签/推送/镜像步骤。

## 实际改动

| 范围 | 改动 |
| --- | --- |
| 版本 | `package.json`/`package-lock.json`：`1.11.5-beta.3` → `1.11.5`。 |
| 默认 ICE 配置 | `rtc_config.beta.json` 更名为 [rtc_config.default.json](../../../rtc_config.default.json)（内部内容不变：四个 STUN、无 TURN）。[Dockerfile](../../../Dockerfile) 改为默认 `RTC_CONFIG=/home/node/app/rtc_config.default.json`，删除「test image only」注释，说明运维可覆盖或设 `false`。 |
| 发布标签工具 | `dev/ci/classify-beta-tag.mjs` → [classify-release-tag.mjs](../../../dev/ci/classify-release-tag.mjs)，输出字段改为 `is_prerelease`；GHCR 的 `latest` 抑制与 Release 的预发布标记同步改名；测试 `beta-workflows.test.mjs` → [release-tags.test.mjs](../../../dev/checks/release-tags.test.mjs)。预发布命名规则本身未改，正式 `vX.Y.Z` 标签仍发布 `latest` 与非预发布 Release。 |
| 缓存 | `v1.11.3-wispdrop.20` → [`v1.11.5-wispdrop.21`](../../../public/service-worker.js#L3)；旧世代清除列表扩到 `.20`；图标/OPFS/浏览器断言同步。 |
| 语言包 | en/zh-CN/zh-HK/zh-TW 的失败提示把「本 beta」改为「本次构建/this build」，不再出现 beta 字样。 |
| README | 双语 README 按用户新稿重写；「相比 PairDrop 有哪些改进？」合并旧 README 的多 STUN、网络变化重连、直连失败提示与 NAT 启发式、隐私与缓存等条目，并保留新稿的流式传输、断点续传、完整性校验、信令加固、微信/QQ 提示。修正新稿中不存在的锚点 `turn-server-for-internet-transfer` → `#specify-stunturn-servers`。 |
| 部署文档 | [host-your-own.md](../../host-your-own.md#built-in-stun-list-ice-diagnostics-and-nat-heuristic) 的 beta.3 小节改为通用的内置 STUN、ICE 诊断、NAT 启发式说明，回滚说明改为 `RTC_CONFIG=false` 或替换镜像标签，不再限定测试镜像。 |
| 开发文档 | [development.md](../../development.md) 去掉 beta.3 措辞，脚本名改为 `ice-config`/`release-tags`，并明确正式标签与预发布标签的差异。 |
| FAQ | [docs/faq.md](../../faq.md) 统一为中文，按「传输文件 / 找不到设备或连不上 / 安装与浏览器 / 使用技巧 / 隐私与安全 / 项目与贡献」分组；保留原有全部问答并新增 6 条（支持哪些浏览器、内置浏览器为何只显示提示、局域网看不到对方、跨网配对成功但无卡片、NAT 徽标含义、配对/房间链接是否会被记录）。 |

未改：服务端、信令协议、发现/配对/房间语义、STUN 列表内容、存储契约、许可与版权声明。

## 验证

Windows / Node 24.18.0 / npm 11.16.0 / Chrome 158.0.8127.108；沿用现有依赖副本；HTTP/WS/CDP 仅回环，STUN 为 `.invalid` 或被夹具清空。

| 命令 | 结果 |
| --- | --- |
| `npm run check` | 退出 0：30 JS、56 JSON、172 资源引用，0 问题。 |
| `npm run test:check` | 退出 0：83/83。 |
| `npm run test:security` | 退出 0：10/10。 |
| `node --test 'dev/checks/*.test.mjs'` | 172/175，退出 1；失败仅为未改动的 CLI 三项（Windows 检出 CRLF）。隔离 LF 原件 + Git Bash 复跑 3/3。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | 退出 0（85.5 s），含缓存 `.21`、页脚徽标、ICE/NAT 诊断、连接变化阶段与隐私断言。 |
| README/FAQ 链接检查 | 双语 README 与 FAQ 的本地链接、跨文档锚点全部可解析；README 断言不含 beta。 |
| 全仓 beta 扫描 | 产品、文档、工作流与语言包中仅剩预发布命名规则（`beta/vX.Y.Z-beta.N` 分支与标签匹配）与测试数据，均属发布机制而非「本版本是 beta」。 |

## 剩余风险

- 真实两张 Wi-Fi 的 NAT/直连结果、跨浏览器/移动端仍未验证。
- 正式版镜像与 Release 的实际构建结果以 GitHub Actions 记录为准。
- 仓库根目录 `rtc_config.default.json` 现在是分发默认配置；运维若曾依赖旧文件名 `rtc_config.beta.json`，需改用新名字或自定义配置。

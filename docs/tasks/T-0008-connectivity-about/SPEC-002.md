# T-0008 SPEC-002｜公共 STUN 多候选并发与跨网络 ICE 诊断（beta 补充）

2026-12-07（Asia/Shanghai），首版；同日第二版（用户指示：取消上一版的应用层轮换/轮询，改为浏览器同时向配置中的所有 STUN 发送请求）。

- 请求人：用户（2026-12-07 会话指示：编写本需求交主开发；可替换 beta 镜像标签；不建立 TURN 或 WS 中继；浏览器向配置中的所有第三方公共 STUN 同时发送请求，以适应不同网络环境）。
- 关系：[SPEC-001](SPEC-001.md) 的补充版。SPEC-001 的 REQ-001～REQ-003 继续有效；SPEC-001 非目标中的“不新增默认公网 STUN”**仅在本 beta 测试范围**由本版取代；“不自行轮询”继续遵守——本版不做应用层轮询，只做浏览器对全部候选的并发请求。生产默认保持冻结，不得随本版自动改变。
- 状态：`APPROVED`（2026-12-07，Asia/Shanghai）。用户明确要求将 Google 加入 beta.2 的完整候选列表并批准实施。本版与 [PLAN-002](PLAN-002.md) 在 [TASK.md](TASK.md) 登记，仅授权独立 beta 候选、本地实施与自检；不构成提交、合并、推送、发布或部署授权。
- 上下文：基准 HEAD `9540077ad15db0ec79df5ba733545ca68f78edf1`（v1.11.4）；已发布测试镜像 `v1.11.5-beta.1`（提交 `fc372f31516577409e4ea69e4aa1b875034c5976`）；已复审候选 `fe90…7761`，R-001 为 `VERIFIED`（[REVIEW-002](REVIEW-002.md)）。

## 1. 已确认事实与问题

- 同一局域网内设备可见、可传输；不同 Wi-Fi 下使用六位配对码或公共房间后，双方进入同一信令房，但设备卡片不出现。
- 公共房间加入后对话框会自动关闭：服务端只向“其他 peer”发送 `peer-joined`/`peers`，因此可判定信令同房成立；卡片仍为空说明阻塞在 WebRTC DataChannel/ICE。
- 设备卡片只在 DataChannel 打开后渲染（[network.js](../../../public/scripts/network.js#L1090-L1101) → [ui.js](../../../public/scripts/ui.js#L114-L123)），不能把“同房”当作“已连接”。
- beta.1 未设置 `RTC_CONFIG` 时下发默认 `stun:stun.l.google.com:19302`，没有 TURN（[server/index.js](../../../server/index.js#L42-L50)）。用户拒绝 TURN/WS 中继，且不能挂载/重启改 `rtc_config.json`，但可以替换镜像标签。
- 本机 UDP STUN 探测（不代表用户网络）：`stun.miwifi.com:3478`、`stun.chat.bilibili.com:3478`、`stun.cloudflare.com:3478` 有响应；`stun.qq.com:3478` 超时；Google STUN 在本机走代理 fake-IP，不能作为大陆可达性证据。
- “配对成功”Toast 只可能在输入六位码的一侧、且消息顺序匹配时出现（[ui.js](../../../public/scripts/ui.js#L1685-L1717)），**不得**作为同房判据。

## 2. 目标

1. 在不引入 TURN、不引入 WS 中继的前提下，尽量提高跨网络直连成功率。
2. 通过多个公共 STUN 的**全量并发配置**（一次把全部候选交给浏览器，由其 ICE 实现调度 Binding 请求），适应不同 Wi-Fi、运营商 NAT 与网络切换。应用不承诺请求在同一时刻发出。
3. 提供不依赖浏览器控制台、可在手机直接打开的 ICE 诊断证据。
4. 以可替换的 `v1.11.5-beta.2` 测试镜像交付；`master` 不移动；生产默认不变。

## 3. 非目标

- 不实现 TURN、不实现 WS 文件中继/降级，不改变配对、IP 房、信令协议、存储契约或公共 API。
- 不承诺所有 NAT 可连；对称 NAT/CGNAT 或 UDP 被封锁时，STUN 无法保证成功。
- 不把任何第三方公共 STUN 变成应用的正式默认值；本版只在 beta 镜像内配置。
- 不采集或上传文件内容、用户身份、完整公网 IP、TURN 凭据或隐藏遥测。
- 不把用户输入的任意 STUN URL 传入运行时（避免 SSRF/隐私/滥用）。

## 4. 需求与验收

| ID | 需求 | 验收标准 |
| --- | --- | --- |
| REQ-004 | 公共 STUN 候选池：支持一组 STUN URL（首批至少 3 个），无凭据，可由 beta 配置文件/环境覆盖；不得只使用第一个 URL。 | AC-004：配置含 3 个以上 STUN URL 时，所有 URL 都进入 `RTCPeerConnection.iceServers`；现有 `RTC_CONFIG` 文件和多 URL 行为保持兼容；不出现 TURN 凭据。 |
| REQ-005 | 全量并发：配置中的所有 STUN URL 必须同时进入 `RTCPeerConnection.iceServers`，由浏览器向全部候选并发发送请求；不得在应用层只选一个、筛选子集或轮换。 | AC-005：配置含 N 个 STUN URL 时，`ws-config`/`iceServers` 中 N 个全部存在；没有应用层 STUN 选择/轮换代码或定时器；网络变化后新建连接仍使用全部候选；定向测试断言配置完整性与无轮换状态机；`/ice-probe.html` 对每个候选分别显示结果。 |
| REQ-006 | 免控制台诊断页：新增静态 `/ice-probe.html`，手机可直接打开；同源读取 `ws-config`，逐个候选显示 `host`/`srflx`/`relay` 数量、结论与可复制摘要。 | AC-006：两端手机打开页面即可看到每个 STUN URL 的候选类型；不显示凭据/完整 IP；页面不加入房间、不保留 WS/PeerConnection，可重复运行。 |
| REQ-007 | beta.2 交付：独立 beta 分支/标签，镜像内通过 Dockerfile `ENV RTC_CONFIG`（或等价的镜像内配置）指向内置 `rtc_config.beta.json`；仅 beta 镜像生效；`master` 不变；`WS_FALLBACK=false`；无 TURN、无中继。 | AC-007：`v1.11.5-beta.2` 的 GHCR 镜像可拉取；替换镜像标签即生效，无需挂载文件或设置环境变量；`master` 仍为 `9540077`；Release 标为 pre-release；现有 CI 成功。 |
| REQ-008 | 安全与隐私：STUN 只做地址发现；固定候选列表，不接受任意用户 URL；不记录凭据或完整 IP；文档披露第三方依赖与无 SLA。 | AC-008：`rtc_config.beta.json` 不含 TURN/管理凭据；应用/测试日志不含凭据或完整公网 IP；页面只展示候选类型与 STUN URL（可含主机名）；无新增外部文件/数据上传。 |
| REQ-009 | 证据与回归：自动测试不访问公网；门禁全部通过；本版预期只新增镜像内配置和静态诊断页，不改 app JS；若因其他原因改 app JS，按既有规则递增静态缓存世代并更新测试。 | AC-009：`npm run check`、`npm run test:check`、`npm run test:security` 退出 0；CI 中无公网 STUN 请求；若改 app JS，SW 世代与相关测试同步；真实跨网证据见下。 |
| REQ-010 | 文档与回滚：说明 beta 配置、第三方 STUN 风险、诊断页用法和回滚到 beta.1/关闭内置配置的方法；不得写成生产默认。 | AC-010：`docs/host-your-own.md` 或 `docs/development.md` 含 beta-only 说明；回滚仅需替换回旧镜像标签；无数据迁移。 |

## 5. 全量并发语义（关键约束）

候选列表（首批，待两端实测确认；均为第三方公共 STUN，无 SLA）：

1. `stun:stun.miwifi.com:3478`
2. `stun:stun.chat.bilibili.com:3478`
3. `stun:stun.cloudflare.com:3478`
4. `stun:stun.l.google.com:19302`（用户确认一并加入；和其他候选同时下发，不作轮换或最后回退）

实现必须满足以下边界，避免引入应用层轮询或选择：

- **全部下发**：一次连接把全部候选放进 `RTCPeerConnection.iceServers`，由浏览器处理调度、独立失败与去重，不要求应用筛选。不保证不可解析、不可达或受本机策略限制的端点都发出报文，也不保证线上的发包时间相同。
- **禁止应用层轮换/轮询**：不实现“只取一个/取子集”、不按会话轮转、不设 STUN 切换定时器、不在 ICE 失败后自行切换列表。网络变化后，如现有机制创建或重建连接，仍使用全部候选；不主动重置原连接。
- **可接受的代价**：某个候选不可达可能让 gathering 稍慢或产生无用请求；这是“所有候选同时请求”的预期代价。以诊断页逐项结果定位，不用应用层超时/轮换来掩盖。
- **诊断页**：对每个候选单独测试属于可观测性，不改变正式连接“全部下发”的行为。
- 若未来需要健康检查/轮换，必须另立需求并明确收益、边界和隐私；本版不做。
- 验收看 `iceServers` 是否完整、浏览器是否对全部候选发请求、诊断页逐项结果，不以“存在定时器/轮换”作为证明。

## 6. beta.2 交付约束

- 新分支（建议 `beta/v1.11.5-beta.2`，基于 `beta/v1.11.5-beta.1` 或等价候选），标签 `v1.11.5-beta.2`；`master` 不移动。
- 新增 `rtc_config.beta.json`；beta 分支的 Dockerfile 增加 `ENV RTC_CONFIG=/home/node/app/rtc_config.beta.json` 并注明“仅测试镜像”，正式镜像不得采用该默认。
- 新增 `public/ice-probe.html`（静态、无构建步骤）；本版预期不改 app JS，静态诊断页与镜像内配置不需要递增 SW 缓存世代；若因其他原因改 app JS，按 `.15` → `.16` 规则递增缓存世代并更新图标/OPFS 测试。
- 版本号改为 `1.11.5-beta.2`（`package.json` 与 `package-lock.json` 同步）；沿用现有 GHCR/Release 工作流，Release 标为 pre-release。
- 不启用 `WS_FALLBACK`，不包含 TURN 条目，不引入服务端 STUN 监听端口。

## 7. 证据与验收矩阵（真实网络）

本轮验收必须由用户在两台不同 Wi-Fi 设备上完成并回传脱敏结果：

1. 两端分别打开 `/ice-probe.html`，记录每个 STUN 的 `host/srflx` 数量与结论（不贴完整 IP）。
2. 使用六位码或公共房重试跨网连接；记录配对/房间对话框状态（公共房自动关闭、主列表是否出现卡片），以及是否出现 DataChannel。
3. 结论分支：
   - 两端都有 `srflx` 且出现卡片/传输 → beta.2 达标；
   - 任一端无 `srflx` → 该次未采到服务端反射候选，可能是 DNS、UDP、端点、浏览器策略或采集时间等因素；不据此认定端点被封锁，不自动换候选。
   - 两端都有 `srflx` 但仍无卡片 → 候选收集成功不代表 ICE 建链成功，对称 NAT/CGNAT 等仅是可能因素；TURN/WS 中继/VPN 的决策不在本 SPEC。
4. 自动测试不得访问上述公网 STUN；CI 只验证配置完整性、无应用层轮换/定时器、静态页面与清理，不把公网可达性当作 CI 通过条件。

## 8. 待确认与风险

- **公共 STUN 列表**：用户批准 miwifi / bilibili / Cloudflare / Google 四个第三方端点同时下发。第三方能看见客户端 IP/端口，但不会收到文件内容；实际可达性仍未核验。
- **生产默认**：本版只改 beta 镜像；是否把候选池纳入正式默认，留待正式验收后单独决定。
- **全量并发实现**：主开发不得以应用层轮换替代全量下发；如认为全量候选导致 gathering 明显变慢，应先记录证据（诊断页/计时），另立需求评估，不在本版增加轮换。
- **STUN 的边界**：本版不保证在对称 NAT、CGNAT 或 UDP 封锁时建立直连；不得宣称“国内一定可用”。中继或网络层方案超出本 SPEC。
- **现有 PWA/缓存**：若改 app JS，必须遵守既有缓存世代与测试；仅新增静态诊断页和镜像内配置不应强制刷新。
- **公共 STUN 长期风险**：第三方可能变更/下线/限速；正式方案应由运维选择可信端点，或以自建 STUN（非中继）替代。

## 9. 批准与生效

- 批准人：用户，在 `PLAN-002` 的待确认方案后明确指示「加入Google，然后批准」。批准范围见 [TASK](TASK.md)。
- 执行顺序：实现和本地自检 → 独立审查 → 另行批准 beta 提交/标签/镜像 → 用户替换镜像并回传探针及连接结果 → 再进入正式验收。
- 本文件不授权移动 `master`、合并、推送正式版本、部署公网服务或加入 TURN/WS 中继。
# T-0006 / FIXES：审查发现项修复台账

- 任务：T-0006｜轮次：审查修复 1（对应 [REVIEW-001](REVIEW-001.md)）+ 用户追加范围（2026-12-06）｜独立复审：[REVIEW-002](REVIEW-002.md)（2026-12-06）｜日期：2026-12-06（Asia/Shanghai）｜维护者：主开发 Agent；复审状态由独立审查 Agent 同步。
- 基准：`D:\project\WispDrop` / `master`；HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`（领先 `origin/master` 7 个提交）加本轮未提交差异；无暂存。原始审查报告 [REVIEW-001](REVIEW-001.md) 保持只读未改。
- 有效依据：[TASK](TASK.md) 的授权、`REQ-001`～`REQ-005`、`AC-001`～`AC-005`；[PROTOCOL](../PROTOCOL.md)；独立复审 [REVIEW-002](REVIEW-002.md)。本轮是轻量任务内的局部修复与用户追加范围，未生成新版 `IMPLEMENTATION`；无 `SPEC`/`PLAN`，不把编号更大的记录当作新依据。
- 候选代码/文档/测试指纹：见 [candidate-manifest.txt](evidence/candidate-manifest.txt)（66 个路径，排除 `TASK`/`INDEX`/`FIXES`/`PROGRESS`/`REVIEW`/证据说明），聚合 SHA-256 为 `a6715ac77dc5a47a174a8485ffd5ac61368e0c0eb70f8356530660268469a79f`。
- 状态说明：本表只能由独立复审者将 `FIXED_PENDING_REVIEW` 改为 `VERIFIED`；主开发不自行标记通过。

## 处理矩阵

| ID | 原级别 | 首见轮次 | 核实结论 | 实际优先级 | 当前状态 | 根因 / 修复位置 | 复审依据 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| R-001 | P2 | REVIEW-001 / 第 1 轮 | **确认真实**：旧缓存 `ui.js` 对新 `/config` 缺失字段调用 `Object.keys(undefined)` 抛出 `TypeError`，custom/privacy 配置不生效 | P2（升级兼容） | `VERIFIED（REVIEW-002）` | `/config` 直接删除旧字段而旧客户端假定字段存在；在 [server/index.js](../../../server/index.js#L86-L91) 保留四个空对象占位，在 [ui.js](../../../public/scripts/ui.js#L2647-L2649) 增加缺配置防御 | 旧 HEAD `ui.js` + 新配置探针；专项测试 8/8（最终）；`/config` 实响应；复审见 [evidence/legacy-config-probe.mjs](evidence/legacy-config-probe.mjs) |
| R-002 | P2 | REVIEW-001 / 第 1 轮 | **确认真实**：`cacheVersion` 未变，已安装 PWA 仍用旧缓存和旧上游链接；用户 2026-12-06 明确授权递增并验证 | P2（发布路径） | `VERIFIED（REVIEW-002）` | [service-worker.js](../../../public/service-worker.js#L3) 从 `v1.11.3-wispdrop.7` 递增到 `.8`，追加语言包范围后再升至 `.9`，使新 SW 安装、旧缓存清理；同步 [opfs-download-worker.test.mjs](../../../dev/checks/opfs-download-worker.test.mjs#L207) 的缓存名断言 | 同 profile `.7` → `.8`、已缓存 `.8` → `.9`；旧缓存被删除；刷新后仅新链接、GitHub tooltip 为 WispDrop；见 [evidence/sw-upgrade-verification.md](evidence/sw-upgrade-verification.md) |
| R-003 | P3 | REVIEW-001 / 第 1 轮 | **确认真实**：INDEX 把待用户确认的 T-0006 写成 `DONE`，与 TASK 的待确认状态及协议状态门不符 | P3（记录治理） | `VERIFIED（REVIEW-002）` | [INDEX.md](../INDEX.md) 将 T-0006 移入活动任务并标 `IN_REVIEW`，[TASK.md](TASK.md) 同步；未制造正式验收记录 | 复核 INDEX/TASK 状态一致，且确认/验收记录尚未伪造 |
| R-004 | P3 | REVIEW-001 / 第 1 轮 | **确认真实但属可选工程改进**：专项测试未接入 `npm run test:check`/CI，未来回退不会被门禁发现 | P3（测试工程） | `DEFERRED（REVIEW-002 维持）` | 任务测试仍是任务证据且 [TASK](TASK.md) 已明确不提供常设回归保护；本轮未获门禁/CI 变更授权，按任务协议 P3 可留后续 Issue | 若负责人要求，另列门禁改造；本轮不以改 CI 作为验收条件 |

## 用户追加范围（2026-12-06，非 REVIEW-001 编号）

| 项 | 状态 | 实际修改与验证 |
| --- | --- | --- |
| `U-001` | `VERIFIED（REVIEW-002）` | 49 个语言包的 `about.github_title` 由 PairDrop 改为 WispDrop；专项测试遍历全部 JSON，断言标题含 WispDrop、不含 PairDrop；浏览器 tooltip 实显 `WispDrop 在 GitHub 上开源`。 |
| `U-002` | `VERIFIED（REVIEW-002）` | `docs/faq.md` 删除 `Buy me a coffee` 捐赠条目；专项测试断言 FAQ 无 `buymeacoffee`。 |
| `U-003` | `VERIFIED（REVIEW-002）` | 当前 README/CONTRIBUTING/FAQ/上游文档中的上游仓库统一为 `https://github.com/schlagmichdoch/PairDrop`；README/THIRD-PARTY-NOTICES/Dockerfile 的本仓库旧标识校正为 `https://github.com/Vikrant-Aleph/WispDrop`；专项测试扫描当前文档并断言无小写上游 URL、FAQ 无捐赠、本仓库 URL 正确。历史任务/审查/证据中的旧 URL 保留为历史快照。 |
| `U-004` | `VERIFIED（REVIEW-002）` | 删除 README Support 捐赠徽章/第一人称求助段落与 `.github/FUNDING.yml`；专项测试断言 README 无 `## Support`/`buymeacoffee`、FUNDING 文件不存在。 |
| `U-005` | `VERIFIED（REVIEW-002）` | README 顶部改为 WispDrop/本仓库 Logo、报告与功能请求；明确“基于 PairDrop 二次开发”，删除 “Fork of Snapdrop” 误述；CONTRIBUTING 指本仓库；FAQ 安装/支持/服务器表述改为 WispDrop；issue template 区分上游 PairDrop 与自托管 WispDrop；继承的 host-your-own/how-to/technical 文档加上游标注并修正本仓库克隆/自建部署指引。专项测试 8/8。 |

## R-001 实际修改与验证

- **修改**：[server/index.js](../../../server/index.js#L86-L91) 在 `conf.buttons` 保留 `donation_button`、`twitter_button`、`mastodon_button`、`bluesky_button` 为 `{}`，不再读取对应环境变量；[public/scripts/ui.js](../../../public/scripts/ui.js#L2647-L2649) 将 `Object.keys(config)` 前的条件改为 `!config || !Object.keys(config).length`。新页面不渲染四个旧按钮；旧客户端遇到空对象会在既有早退分支返回。
- **回归证据**：
  - `node docs/tasks/T-0006-about-links/evidence/legacy-config-probe.mjs` → `PASS: old HEAD ui.js + new empty-placeholder config; no rejection; custom/privacy applied`。该探针固定校验 HEAD 为 `172f18d…`，用 `git show HEAD:public/scripts/ui.js` 载入真实旧 JS，喂入带四个空字段及 custom/privacy 配置；断言无拒绝、custom 的 link/title 生效、privacy 隐藏。
  - 专项测试新增“missing config fields are ignored instead of rejecting”，并改为断言服务端存在四个空占位、无对应环境变量：`node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs` → 8/8（最终；其中含用户追加的语言包/文档覆盖）。
  - 实际回环 `/config`（端口 31876）返回：
    ```json
    {"signalingServer":false,"buttons":{"donation_button":{},"twitter_button":{},"mastodon_button":{},"bluesky_button":{},"custom_button":{},"privacypolicy_button":{}}}
    ```
  - 旧客户端在真实旧缓存 profile 下是否完全无 console 错误未采集；代码级探针已覆盖拒绝路径。真实旧 PWA profile 的完整升级验证见 R-002（同 profile 旧缓存 + 新服务）而非本次 R-001 的最小探针。

## R-002 实际修改与验证

- **授权**：用户在本轮问答中明确选择“递增 cacheVersion 并验证（推荐）”；这是对 T-0003 既有“未改缓存版本”状态的单独授权，不把它自动扩大为发布/部署授权。用户随后追加语言包/FAQ 范围，同一未发布候选再升至 `.9`，以覆盖已缓存 `.8` 的本地 profile。
- **修改**：[public/service-worker.js](../../../public/service-worker.js#L3) `cacheVersion = 'v1.11.3-wispdrop.9'`；[dev/checks/opfs-download-worker.test.mjs](../../../dev/checks/opfs-download-worker.test.mjs#L207) 的期望缓存名同步为 `.9`（该测试不属于 `npm run test:check`，但属受影响的现有测试，已实跑 12/12）。
- **证据**：临时旧 `public/` 快照（`git archive HEAD public`）+ 同一 `127.0.0.1:31880`、临时 Chrome profile；CDP 结果见 [evidence/sw-upgrade-verification.md](evidence/sw-upgrade-verification.md)：
  - `.7` 旧状态：`keys=["pairdrop-cache-v1.11.3-wispdrop.7"]`、旧关于页含上游链接和 donation 按钮；升级后 `afterKeys=.8`、`fetchedNew=true`、`fetchedOld=false`、`fetchedDonation=false`；
  - 追加语言包后，已缓存 `.8` 的 profile：`beforeKeys` 含 `.8`/`.9`，`afterKeys=.9`，`langGitHubTitle="WispDrop 在 GitHub 上开源"`；
  - 刷新后：`keys=.9`、关于区 links 恰为指定仓库与 FAQ、`oldButtons=[]`、GitHub tooltip 为 WispDrop。
- **边界**：最终候选为 `.9`；`.7` → `.8` 与 `.8` → `.9` 两段已实测，未直接重跑 `.7` → `.9` 单跳（升级路径相同）。首次已加载的旧页面仍需一次刷新或下次访问才会渲染新 DOM；本次未新增自动强制刷新，避免打断传输。真实已安装 PWA 的浏览器更新提示/升级未验证。

## R-003 实际记录修复

- [docs/tasks/INDEX.md](../INDEX.md) 的 T-0006 从历史表移到活动任务表，生命周期为 `IN_REVIEW`（R-001/R-002/R-003 修复完成，待独立复审；用户入口确认待办）；[TASK.md](TASK.md) 状态同步为 `IN_REVIEW`，保留 `NOT_MERGED / NOT_RELEASED`。
- 未生成 `REPORT`/正式验收记录，未把审查通过写成完成；用户入口视觉确认仍待用户或负责人实际确认。

## R-004 暂缓依据

- 该问题不造成当前功能失败，属于可选门禁增强；任务协议允许 P3 留作后续 Issue，且本轮用户授权是修复既有缺陷，不是改 CI/常设门禁。
- 专项测试已明确“不注册进 npm 脚本、CI 或检查器”，所以不会伪装成门禁证据。若后续决定把“关于区只保留指定 GitHub/FAQ”作为长期规则，应另建检查器并单独验证，不在本任务内顺带修改门禁。

## 非编号观察（不判缺陷 / 待确认）

- **语言包 tooltip**：用户追加要求后已改 49 个 `about.github_title` 为 WispDrop；专项测试与浏览器 tooltip 均通过。无待确认残留。
- **README/FUNDING 捐赠**：已按本轮要求删除 README Support 段与 `.github/FUNDING.yml`；专项测试覆盖。无待确认残留。
- **FAQ/继承文档**：FAQ 已按 WispDrop 叙事改写，仅保留必要的上游协议/issue/谱系参考；`docs/host-your-own.md`、`docs/how-to.md`、`docs/technical-documentation.md` 保留真实上游术语、CLI/镜像名，并加“继承自上游 PairDrop”标注，未机械替换内部资源名。
- **历史旧 URL**：历史任务记录、`REVIEW-001`、T-0003 历史测试与证据中的旧 URL 保留为历史快照；当前文档/代码已按要求统一，不把历史改写当作本轮完成。
- **远程仓库/FAQ 路径**：用户指定的 `https://github.com/Vikrant-Aleph/WispDrop` 仍未联网核验，`origin` 仍为 `Vikrant-Aleph/PairDrop.git`；不把本地推定写成远程可达事实。
- **历史 T-0003 专项测试**：未改写；它断言旧链接/X 分享/旧 `github_title`，直接运行会失败，属历史证据，不是当前门禁。

## 本轮全量验证

| 命令 / 入口 | 结果 |
| --- | --- |
| `node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs` | 8/8 通过（含语言包、当前文档 URL、身份/支持声明与 FUNDING 移除覆盖） |
| `node docs/tasks/T-0006-about-links/evidence/legacy-config-probe.mjs` | 通过；旧 HEAD `ui.js` + 新空占位配置无拒绝，custom/privacy 生效 |
| `node --test dev/checks/opfs-download-worker.test.mjs` | 12/12 通过（缓存名随 `.9` 更新） |
| `npm run check` | 通过；`Checked 29 JS files, 56 JSON files and 177 asset references; 0 problem(s).` |
| `npm run test:check` | 24/24 通过 |
| `node --test dev/checks/loopback-start.test.mjs` | 1/1 通过（HTTP、`/config`、WS 心跳） |
| `git diff --check` | 无输出，无空白错误 |
| 回环 `/config` | 见 R-001；四个旧字段为空占位，custom/privacy 保留 |
| 新鲜 Chrome 关于页 | `/#about` 外部链接仅 `https://github.com/Vikrant-Aleph/WispDrop` 与 `.../docs/faq.md`；GitHub tooltip 为 WispDrop；旧仓库、donation、X、Mastodon、Bluesky 均不存在 |
| 当前文档扫描 | 专项测试断言 README/CONTRIBUTING/FAQ/上游文档/THIRD-PARTY-NOTICES/Dockerfile 无小写上游 URL、FAQ 无 `buymeacoffee`、README 无 `## Support`/捐赠、FUNDING 不存在、本仓库 URL 正确、继承文档有上游标注 |
| 旧 profile 升级 | 见 R-002；`.7` → `.8`、已缓存 `.8` → `.9`，旧缓存清理，刷新后新链接与 WispDrop tooltip |

## 复审判定所需

- 复核 [REVIEW-001](REVIEW-001.md) 原问题 ID 与本表映射，并单独复核用户追加的 `U-001`～`U-005`；不修改原审查结论。
- 重跑上述命令；若要复验 R-001，运行固定基线探针；若要复验 R-002，使用旧 profile + 同一 origin 的旧/新服务序列（当前候选 `.9`）。
- R-002 用户授权记录在本轮问答中；记录只写“用户 2026-12-06 授权递增并验证”，不复制对话原文。
- 未决/风险与非编号观察见上；`U-001`～`U-005` 与全部原待复审项已由独立复审 [REVIEW-002](REVIEW-002.md) 复核并标 `VERIFIED`；`VERIFIED` 只能由独立复审者写入，主开发不自行标记通过。

## 候选逐文件清单

逐文件 SHA-256 与路径见 [candidate-manifest.txt](evidence/candidate-manifest.txt)（66 条，按路径排序；排除记录、原始审查和证据说明，删除文件以 `DELETED` 行表示）。对清单文件字节取 SHA-256 得到聚合值 `a6715ac77dc5a47a174a8485ffd5ac61368e0c0eb70f8356530660268469a79f`。清单含 49 个语言包、README/CONTRIBUTING/FAQ/上游文档、Dockerfile、代码、issue template、专项测试与旧客户端探针；不把本记录文件计入自身指纹。

## REVIEW-002 独立复审（2026-12-06）

- 审查者：独立审查 Agent｜候选：HEAD `172f18d…` + 66 个候选路径（清单聚合 `a6715ac…8469a79f`）｜报告：[REVIEW-002](REVIEW-002.md)。
- R-001：**VERIFIED**。旧 HEAD `ui.js` + 新空占位配置探针通过；实际 `/config` 含四个空占位；旧客户端不再因缺失字段拒绝，custom/privacy 仍生效。
- R-002：**VERIFIED**。`cacheVersion` `.9`；`opfs-download-worker.test.mjs` 12/12；本轮直接复现旧 `.7` profile → 最终 `.9`，旧缓存被清理，刷新后仅新 GitHub/FAQ 链接、tooltip WispDrop、无旧按钮。首次打开旧页面仍需刷新，已记录。
- R-003：**VERIFIED**。复审时 INDEX/TASK 均为 `IN_REVIEW`，未生成伪造 `REPORT`/正式验收；用户入口确认未单独记录。随后用户 2026-12-06 以“归档吧”指示归档，INDEX/TASK 已转为历史/`DONE`。
- R-004：**DEFERRED（维持）**。P3 可选门禁改进；专项测试仍为任务证据且未接入 npm/CI；未获门禁/CI 改动授权，不阻断。
- U-001～U-005：**VERIFIED**。49 个语言包仅 `about.github_title` 变更；FAQ 无捐赠；当前文档上游/本仓库 URL 扫描通过；FUNDING/README Support 移除；README/CONTRIBUTING/FAQ/issue template/继承文档身份与标注通过。
- 新问题：未发现新的 P0/P1/P2 实际缺陷。记录注记：本轮将早期 `7/7` 计数按最终 `8/8` 更正；`INDEX`/`PROGRESS` 的“待独立复审”父状态已在 2026-12-06 归档时同步；候选清单 `DELETED` 行多一个空格，不影响哈希匹配。
- 剩余边界：用户入口确认、远程仓库/FAQ 可达性、真实已安装 PWA 的浏览器升级提示、其他浏览器/Docker/CI 未验证；R-004 暂缓。审查通过不等于正式验收、合并或发布。

## 归档（2026-12-06）

- 用户以“归档吧”指示归档。依据 [REVIEW-002](REVIEW-002.md) 通过、本表状态与 TASK 验证记录，办理轻量任务的原地归档；未另建 `REPORT`，TASK 即正式验收/归档记录。
- [INDEX](../INDEX.md) 已将 T-0006 移入历史任务；TASK 状态 `DONE`；目录/任务 ID 不变；未提交、未合并、未发布（`NOT_MERGED` / `NOT_RELEASED`）。
- 保留限制：用户入口视觉确认未单独记录；远程 `Vikrant-Aleph/WispDrop`/FAQ 未联网核验；真实已安装 PWA 升级提示、其他浏览器、Docker/CI/发布产物未验证；R-004 维持 `DEFERRED`。归档不消除这些限制，后续如需处理另列任务/Issue。
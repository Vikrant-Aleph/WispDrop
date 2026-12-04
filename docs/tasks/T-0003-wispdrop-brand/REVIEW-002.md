# T-0003 / REVIEW-002：WispDrop 品牌重命名复审

- 日期：2026-12-05（Asia/Shanghai）；审查轮次 2；审查者：独立审查 Agent（只读，未参与实施与修复）。
- 关联有效版本：[SPEC-001](SPEC-001.md)（`APPROVED`）、[PLAN-001](PLAN-001.md)（`APPROVED`）；实施证据：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)（C01）+ [FIXES](FIXES.md)（C02 单行差异与验证）；上一轮审查：[REVIEW-001](REVIEW-001.md)。
- 基准：`dev-custom` @ `372814cf19d13dcc77300b23f4ff9f638458bb42`；唯一工作树 `D:\project\WispDrop`；HEAD 未变、暂存区为空。
- 复审对象：未提交候选 `C02`。相对 C01 的唯一产品差异是 [关于署名段落](../../../public/index.html#L740) 的 `dir="ltr"`；另新增专项测试 [brand-review.test.mjs](tests/brand-review.test.mjs)、[FIXES](FIXES.md)、`PROGRESS`/`TASK`/索引记录。复审写入本报告前工作区状态 123 条（64 ` M`、59 `??`），写入后 `??` 为 60。
- 结论：**通过**。R-002～R-004 全部 `VERIFIED`，R-001 维持 `DEFERRED`（P2，负责人已接受风险）；无新增缺陷。审查循环可结束，建议负责人办理最终验收。

## 1. 候选识别与历史证据

- 本轮从 [TASK](TASK.md)（`IN_REVIEW`，指向 `C02`）、[FIXES](FIXES.md) 逐条待复审 ID、[REVIEW-001](REVIEW-001.md) 全部发现项、[SPEC](SPEC-001.md)/[PLAN](PLAN-001.md)（仍为唯一 `APPROVED` 版本，无替代）恢复。
- 核对 Git 现场：`dev-custom` @ `372814c`，唯一 worktree，暂存区空；相对 C01 没有新增的被跟踪文件，`public/` 仍为 55 条 ` M`，既有 9 条工程/信令修改未变；59 条既有记录除另一任务追加的 T-0002 归档附注外未变（见 §1.1 注）。
- 历史报告未被改写：[REVIEW-001](REVIEW-001.md)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)、`SPEC`、`PLAN` 中未出现 C02、`dir="ltr"`、`VERIFIED` 或补记内容；R-002 的补记只落在 [FIXES](FIXES.md#L16)。
- 未发现把更大编号未批准草案或失效报告当作依据的情况。

### 1.1 指纹复算（独立重算，非引用台账）

| 集合 | C01（原值） | C02（本轮实测） | 结论 |
| --- | --- | --- | --- |
| 55 条公开路径 | `bd8d21ca…aedc6e2` | `93834bfb…9bd7f6` | 与台账一致 |
| `public/index.html` SHA-256 | `d10a7921…a28db4b` | `e933c0d4…08dcc4` | 与台账一致 |
| 51 条语言包 | `dbd9eb5d…2a1d113` | 相同 | 未改 |
| 59 条既有状态记录 | `d8dc8f04…5b90ceb9` | `1eaa54ae…0cfb639` | 仅集合内 T-0002 归档附注变动，非本任务（见下注） |
| [专项测试](tests/brand-review.test.mjs) | — | `e45de0cb…aaec8599` | 与台账一致 |

**59 条既有记录的差异说明**：当前工作区重算为 `1eaa54ae…`，差额只来自 `docs/tasks/T-0002-signaling-hardening/PROGRESS.md` 在 2026-12-05 00:30 追加的"归档确认"段（另一任务的归档动作，非 T-0003 修复）。把该段从文件字节中移除后重算，精确回到 `d8dc8f04…`，证明 T-0003 的修复没有改动既有记录，台账声明在编写时成立。该集合包含其他任务的可变文档，因此不是稳定的长期复算点；复审只把它作为"未夹带改动"的证据。

**只改动一行的证明**：在工作区字节上仅把 `<p dir="ltr">` 还原为 `<p>` 后重算，HTML SHA 精确回到 C01 的 `d10a7921…`，55 条公开路径指纹精确回到 `bd8d21ca…`。这说明其余 54 个公开文件与 C01 逐字节相同，没有夹带其他改动。

## 2. 逐项复验

| ID | 台账状态 | 复审独立结论 | 证据 |
| --- | --- | --- | --- |
| R-001 | `DEFERRED` | 维持 `DEFERRED`（P2，风险已接受，未修复） | 见 §2.1 |
| R-002 | `FIXED_PENDING_REVIEW` | `VERIFIED` | 见 §2.2 |
| R-003 | `FIXED_PENDING_REVIEW` | `VERIFIED` | 见 §2.3 |
| R-004 | `FIXED_PENDING_REVIEW` | `VERIFIED` | 见 §2.4 |

### 2.1 R-001（P2）缓存风险：维持 DEFERRED

- 实际行为复核：[service-worker.js:1](../../../public/service-worker.js#L1) `cacheVersion` 仍为 `v1.11.3`，[165–205](../../../public/service-worker.js#L165-L205) 仍是命中缓存即返回、不后台更新；文件无 diff。
- 接受记录：[FIXES](FIXES.md#L8) 与 [TASK](TASK.md#L5)、[PROGRESS](PROGRESS.md#L15) 一致记为 2026-12-05 负责人以"服务尚未上线"接受该风险，不授权改缓存或门禁。
- 复审判断：R-001 是 P2，不是阻断项；接受理由与记录一致，`DEFERRED` 成立。但该接受只针对本次上线前状态——若正式上线后仍有需要保留的受控客户端，需重新评估。台账已明确"不视为已修复或已完成升级验收"，表述准确。
- 限制：接受决定由实施记录转述，本轮无法独立核验负责人原始消息；对 P2 结论无影响。

### 2.2 R-002（P3）实施记录遗漏：VERIFIED

- 台账补记与实际 diff 逐条对应：[index.html:25](../../../public/index.html#L25) 的 `twitter:title`（新增显式卡片标题）、[index.html:27](../../../public/index.html#L27) 的 `og:description` 由 `name` 改为 `property`；`og:url` 删除已在原报告记录。
- 复核了台账"只补记、不改元数据代码"的说法：两处属性值在 C01 的 diff 中已存在，C02 未触及；历史实施报告未被追加或重写，符合"不篡改历史"。
- 记录位置选择在 `FIXES` 而非重写 `IMPLEMENTATION-001`，符合协作约定中"审查后的局部修复进 FIXES"，且 `TASK` 已把 C02 证据指向台账。原记录的缺口在任务层面已闭合。

### 2.3 R-003（P3）RTL 方向：VERIFIED（含独立重现）

- 修复：`<p dir="ltr">`（[index.html:740](../../../public/index.html#L740)），未改署名文字、语言显隐规则或其他区域。
- 独立重现原场景（不改工作区）：把当前 `public/` 与专项测试复制到独立临时目录，仅把该 `dir` 还原为 C01 状态（复算 HTML SHA 精确等于 C01 的 `d10a7921…`），用本机 Chrome `158.0.8127.108` 运行专项测试：**4 通过、2 失败**，失败恰为 R-003 两项；Chromium 实测 `ar`/`he`/`fa` 的 `direction` 为 `rtl`、句点 `periodAtRight=false`（落在首字母左侧），证明原缺陷真实存在，不是推测。
- C02 实测：同一测试 **6/6 通过**；Chromium 中三种 RTL locale 的 `direction=ltr`、`periodAtRight=true`，`en`/`zh-CN` 显隐仍正确（`zh-CN` 只显示中文署名）。
- 回归面：`dir` 只影响该段落的内联排版，不改变 CSS 选择器、语言逻辑或全页 RTL；语言显隐仍由 [styles-main.css:740–743](../../../public/styles/styles-main.css#L740-L743) 控制。

### 2.4 R-004（P3）回归保护：VERIFIED

- [专项测试](tests/brand-review.test.mjs) 已落盘，覆盖：社交元数据属性与品牌、52 个语言包的旧名例外（仅 `about.github_title`，且只对实际包含该键的语言包生效）、manifest、真实 `ui.js` 的接收/消息标题与关闭还原、`AboutUI` 分享的 origin 编码与配置覆盖、R-003 的静态标记与可选 Chromium 排版。
- **不会被真实缺陷绕过**：在独立临时副本中把 `en.json` 的 `install_title` 改回 `Install PairDrop`、把 `ui.js` 的 ` - WispDrop` 改回 ` - PairDrop` 后运行，测试精确失败 2 项（均为 R-004 对应断言），其余 4 项通过。说明该测试能在回归出现时失败，而非只做形式检查。
- 未接入门禁符合本轮授权边界：`package.json` 脚本未变，`.github/workflows` 与 `dev/checks` 无引用；[check-project.mjs](../../../dev/checks/check-project.mjs) 仍检查 23 个 JS（不含该 `.mjs` 测试）。这是台账声明的"未执行、不假定加入 CI"，与我的检查一致。
- 测试自身的安全性：只用本地 `data:` 页面、临时独立 Chrome 配置、`--host-resolver-rules`/本地代理屏蔽网络，结束后按前缀校验并删除临时 profile；不接触运行中的应用、SW 或外部资源。资源清理路径有目录校验，可接受。

## 3. 新增回归审查

- 产品 diff 只有一处 HTML 属性，未触及 JS、JSON、CSS、服务端、存储、协议、依赖、配置、CLI 或部署文件；页面其余部分行为与 C01 相同（指纹已证）。
- 新增文件只有任务记录与专项测试；不在 `public/`、`server/` 或打包路径内，不影响运行时、Service Worker 预缓存或 Docker 上下文。
- 未发现新的安全、并发、资源泄漏或错误传播问题：`dir` 属性无输入面；测试无网络、无凭据、无生产数据。
- 无新增架构复杂度：未引入模块、抽象或门禁规则。

## 4. 独立测试与门禁结果

环境：Windows；Node `v24.18.0`、npm `11.16.0`、Chrome `158.0.8127.108`。

| 验证 | 结果 |
| --- | --- |
| 专项测试（C02，指定 Chrome） | 退出 `0`，6/6 通过；Chromium 布局 `direction=ltr`、`periodAtRight=true` |
| 专项测试（C01 临时副本） | 退出 `1`，4 通过、2 失败，失败均为 R-003 |
| 专项测试（回归注入副本） | 退出 `1`，4 通过、2 失败，失败均为 R-004 对应断言 |
| 专项测试（C02，无 Chrome） | 退出 `0`，5 通过、1 跳过 |
| `npm run test:check` | 退出 `0`，24/24 |
| `npm run check` | 退出 `1`，23 JS / 56 JSON / 165 资产引用，仍恰为四条既有诊断（葡语未预缓存、两张缺失社交图、通知图标缺失），无新增 |
| `git diff --check` | 退出 `0`（仅既有 `server/ws-server.js` LF/CRLF 提示） |
| `git diff --cached --name-only` | 0 行，暂存区为空 |

复现命令（仓库根目录；C01 与回归注入副本在独立临时目录，未改工作区）：

```powershell
$env:WISPDROP_CHROME = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
node --test docs/tasks/T-0003-wispdrop-brand/tests/brand-review.test.mjs
npm run test:check
npm run check
git diff --check
```

## 5. 新发现

无。未发现新的实际缺陷，也未发现需要重开的旧问题。

## 6. 未验证事项与剩余风险

1. **整站浏览器行为**：首屏、关于区在真实应用中的布局、语言切换、通知/传输路径未做整站浏览器验收（专项测试只隔离渲染署名段落）。
2. **已安装 PWA 升级**：仍未实测；缓存版本未变，R-001 风险仍真实存在，只是被负责人接受。
3. **视觉身份**：REQ-004 的图标/截图素材仍未批准，属需求内挂起项。
4. **社交抓取与真实分享**：未访问抓取器或 X，`og:url` 移除后的规范地址依赖后续站点配置。
5. **历史文档字节一致性**：台账称原审查/实施/规格/方案 SHA 与开工快照相同，但既往记录未保存这些哈希，无法独立复算；内容核对未发现改写痕迹，作为记录证据的限制保留。
6. **跨任务记录变动**：59 条既有记录集合含其他任务的文档，T-0002 的归档附注在复审窗口内更新，使汇总指纹从 `d8dc8f04…` 变为 `1eaa54ae…`；已证明差异只来自该附注，不影响本任务候选。后续若要长期引用该指纹，应改为排除其他任务文档或在记录中固定时点。
7. **索引同步**：`docs/tasks/INDEX.md` 仍记 `IN_REVIEW`，需由索引维护者按本轮结论同步（本审查不擅自改共享索引）。
8. `npm run test:security` 未运行：需锁定依赖安装，且本次改动不涉服务端，不在本次范围内。

## 7. 结论

**通过。**

- 原审查三项待修复问题均已在真实代码上核实解决：R-002 记录闭合、R-003 缺陷经独立重现（C01 失败）与修复验证（C02 通过）、R-004 回归测试可运行且能捕获真实回退。
- 唯一未修复项 R-001 为 P2，负责人已明确接受并记录，属允许的剩余风险，不阻断审查结论。
- 关键门禁全部通过，候选相对 C01 无未声明改动，历史报告未被篡改，无新增缺陷。

**审查循环到此结束。** 可以进入最终验收：建议负责人按 `C02` 的源码、本报告、[FIXES](FIXES.md) 和台账办理，并在验收结论中同时记录 R-001 的风险接受与"整站浏览器/PWA 升级/视觉素材"仍属未验证范围。本复审不授权合并、发布或需求变更；候选仍为 `NOT_MERGED` / `NOT_RELEASED`。

本轮未修改业务源码或历史报告：只新增本报告，并在 [FIXES](FIXES.md) 标记录复审结论、在 [TASK](TASK.md) 更新审查指针与状态描述。

**若后续再改代码**：任何产品改动（包括缓存版本）都需重算 55/51 指纹并重跑专项测试与三项门禁；只改记录则只需复核对应条目与本报告 delta。

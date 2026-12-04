# T-0003 / FIXES：审查问题台账

- 轮次：2026-12-05（Asia/Shanghai），主开发处理 [REVIEW-001](REVIEW-001.md#L89-L146)；有效 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)。本轮用户指定审查报告并授权修复原范围内的问题，不授权缓存或门禁修改。
- 恢复：`D:\project\WispDrop` / `dev-custom` @ `372814cf19d13dcc77300b23f4ff9f638458bb42`，唯一工作树，暂存区空。开工 C01 的公开代码 55 条、语言包 51 条、既有改动 59 条指纹均与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md#L3-L5) 一致。C02 及相对差异见下。主开发自检不等于独立复审。

| ID | 首次轮次 / 原级别 | 实际优先级、核实与处置 | 当前状态 |
| --- | --- | --- | --- |
| R-001 | 1 / P2 | P2，缓存命中仍可能显示旧品牌。2026-12-05（Asia/Shanghai），负责人明确接受本次风险，理由是服务尚未上线；不改缓存版本或策略。 | `DEFERRED`（风险已接受，未修复） |
| R-002 | 1 / P3 | P3，确认记录遗漏。补齐两处 HTML 元数据结构改动及原因，保留原报告。 | `VERIFIED`（[REVIEW-002](REVIEW-002.md)） |
| R-003 | 1 / P3 | P3，隔离 Chromium 实测复现。只为署名段落指定从左到右方向，未改变其他区域或语言选择。 | `VERIFIED`（[REVIEW-002](REVIEW-002.md)） |
| R-004 | 1 / P3（可选） | P3，确认专项测试未落盘；本轮补齐可重跑测试。修改既有门禁并非验收要求，本轮不实施。 | `VERIFIED`（证据与专项回归；[REVIEW-002](REVIEW-002.md)） |

## 核实、修复与复验点

- **R-001：** [Service Worker](../../../public/service-worker.js#L165-L205) 对同源、未排除的 GET 命中缓存即返回，不后台更新；[预缓存和版本](../../../public/service-worker.js#L1-L15)仍为原值，文件无 diff。用 `node -` + `vm.runInNewContext` 执行实际 SW，注册实际 `fetch` 监听器，使用本地假 CacheStorage 和 `fetch`；对根入口、HTML、manifest、UI 脚本及英文翻译各触发一次同源 GET。命中组 5/5 返回旧响应、0 次假 `fetch`；未命中组 5/5 返回新响应（含原缓存更新路径共 10 次假 `fetch`）。未接触实际浏览器缓存。缓存仍可能让已受控/安装客户端在普通刷新后显示旧名；不修改工作树中的 SW、不清缓存，不用本结果推断实际升级时间。2026-12-05（Asia/Shanghai）负责人明确接受 C02 的该项风险，依据是服务尚未上线。这不代表既有测试客户端不会看到旧品牌，也不代表已完成安装升级验收；若确认正式上线前已有需要保留的受控客户端，再重评是否需要另行授权升级和验证。此决定不授权发布或修改缓存。
- **R-002：** `git diff -- public/index.html` 与 [原实施摘要](IMPLEMENTATION-001.md#L11) 对照确认两处原有结构改动被概括略过：[HTML 第 25 行](../../../public/index.html#L25)补 `name="twitter:title"`，让原有 X/Twitter 卡片具有显式 WispDrop 标题；[第 27 行](../../../public/index.html#L27)将 `og:description` 从 `name` 改为 OG 使用的 `property`。两处均已存在于 C01，本轮只在此补记，不改元数据代码或重写历史。专项测试检查这两处及静态品牌；复审对照真实 diff 与本条。
- **R-003：** [语言逻辑](../../../public/scripts/localization.js#L62-L75)给 `ar`、`he`、`fa` 设置根 `dir="rtl"`；[CSS](../../../public/styles/styles-main.css#L740-L743)令这些 locale 使用英文署名。C01 署名继承 RTL，Chromium 的 `Range.getBoundingClientRect()` 显示英文句点实际落在首字母左侧。修复为 [署名段落](../../../public/index.html#L740-L743)的 `<p dir="ltr">`，保留全页 RTL、署名原文和语言显隐规则。专项测试使用实际标记与显隐规则，通过隔离 Chromium HTML 样本验证三种 RTL locale 的段落方向为 LTR、句点位于右侧；英文和简中显隐仍正确。复审可重跑命令核对实际排版指标；不将局部样本当作完整应用浏览器验收。
- **R-004：** [项目检查器](../../../dev/checks/check-project.mjs#L187-L205)解析公开 JSON，现有门禁不比对品牌或语言包占位符；此前的占位符结论来自独立对照，不是门禁行为。旧临时 VM 替身没有留存。现已保存 [专项测试](tests/brand-review.test.mjs)（不注册进 npm 脚本、CI 或检查器），覆盖品牌元数据、所有语言包保留旧名的例外、简中/英文文案、manifest、真实 UI 接收标题恢复和分享配置覆盖，以及 R-003 的静态标记和可选 Chromium 排版。后续若要改为强制检查，需另获门禁修改授权；当前未执行、不假定会加入 CI。

## 候选与验证

- 未提交 `C02`：沿用上文 HEAD 与 55 条 ` M public/` 路径。相对 C01 的**唯一产品差异**是 [关于署名的 `dir`](../../../public/index.html#L740)；另有未跟踪专项测试、台账、进度和索引/入口更新。指纹算法见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md#L5)，仍排除索引和 T-0003 的全部记录/测试；测试单独列 SHA-256。下列结果来自工作区原始字节。

| 集合 | C01 | C02 |
| --- | --- | --- |
| 55 条公开路径 | `bd8d21cab0e2da6d2411c2bb44b9fb8d5718ec8e4f37f159ab33fd346aedc6e2` | `93834bfb4b7960c1465748c2e031776e12d4621552b370c83c1004f3779bd7f6` |
| [HTML](../../../public/index.html) 文件 SHA-256 | `d10a79216f262fe61d6961c60bdb74e6905302a73d16fb6543fae62a6a28db4b` | `e933c0d465e1dc695492ce6085e4ddec490c5641d08a2a62521597e4ad08dcc4` |
| 51 条语言包 | `dbd9eb5d3173a80d8b04cef3b49280188a243e37cd607c40997d75c2f2a1d113` | 相同 |
| 59 条既有状态记录 | `d8dc8f045ade12a688728e3eddd3dd26cb229095fdd0e9791043deed5b90ceb9` | 相同 |
| [专项测试](tests/brand-review.test.mjs) 文件 SHA-256 | 非 C01 的组成部分；同一脚本用来重跑基线 | `e45de0cb6693aa65a0692ca27a5ff7780c5a340af5102c716e8a5766aaec8599` |

在内存撤销署名段落上唯一的 `dir="ltr"`，原样重算 HTML 及 55 条公开路径，两项完全复得 C01 指纹。原审查、实施报告、规格与方案的文件 SHA-256 与开工快照相同；暂存区为空。此修复不改变需求、架构和公共契约，不新增实施报告。[IMPLEMENTATION-001](IMPLEMENTATION-001.md) 仍是 C01 的原始证据，未改变的范围可沿用；C02 新增方向及其验证以本台账为准。

Windows；Node `v24.18.0`、npm `11.16.0`、Chrome `158.0.8127.108`。在仓库根目录执行：

```powershell
$env:WISPDROP_CHROME = "$env:ProgramFiles\Google\Chrome\Application\chrome.exe"
node --test docs/tasks/T-0003-wispdrop-brand/tests/brand-review.test.mjs
npm run test:check
npm run check
git diff --check
```

| 验证 | 真实结果 |
| --- | --- |
| 专项测试 | 指定本机 Chrome：C01 退出 `1`，4 通过、2 失败，失败均为 R-003（静态方向、Chromium 中三个 RTL locale 句点反向）；C02 退出 `0`，6/6 通过。未指定 Chrome 的 C02 也实测退出 `0`，5 通过、1 跳过。浏览器仅加载本地数据 URL + 临时独立配置，无运行中的应用、SW 或外部资源。 |
| `npm run test:check` | C02 退出 `0`，24/24 通过；检查器与安全单测目录未改。 |
| `npm run check` | C02 退出 `1`，23 JS、56 JSON、165 资产引用；仍恰为四条既有诊断：葡语 `lang/pt.json` 未预缓存、Twitter/OG 图片缺失各一条、通知图标缺失。无新增，不改门禁。 |
| `git diff --check` | C02 退出 `0`，仅既有 `server/ws-server.js` LF/CRLF 提示。 |

没有单独前端构建脚本；本轮不安装依赖、不执行容器构建或打包（会使用外部构建输入，且不属这次标记修正），不做服务端安全集成、真实浏览器整站、已安装 PWA 升级或社交抓取验收。视觉素材仍待批准。未提交、推送、合并或发布。

**复审交接：** 从本机同一 `D:\project\WispDrop` 工作树读取 C02 和本台账；未提交的文件不会自动出现在其他分支或 worktree。请独立复核 R-002 补记、R-003 的 C01/C02 排版证据与单行差异、R-004 的可重跑测试及未接入门禁。R-001 只需核对负责人接受风险的记录，不视为已修复或已验证升级。

## 2026-12-05（Asia/Shanghai）｜独立复审（[REVIEW-002](REVIEW-002.md)）

- 复审对象：同一工作区未提交 `C02`；恢复时 HEAD `372814c`、唯一 worktree、暂存区空，状态 123 条。独立重算确认 55 条公开路径 `93834bfb…9bd7f6`、HTML `e933c0d4…08dcc4`、51 条语言包不变、专项测试 `e45de0cb…aaec8599`，与本台账一致；在字节上仅还原 `dir` 即精确回到 C01 的 `bd8d21ca…` / `d10a7921…`，确认无未声明差异。59 条既有记录在当前工作区为 `1eaa54ae…`，差额仅是 T-0002 于 00:30 追加的归档附注；剔除该附注后精确回到 `d8dc8f…`，说明 T-0003 修复未改既有记录，但该集合含其他任务文档，不宜作为长期稳定复算点。
- R-002 `VERIFIED`：补记与实际 diff 逐条一致，历史实施报告未被改写，记录缺口在任务层面闭合。
- R-003 `VERIFIED`：独立临时副本还原 C01 后，Chrome `158.0.8127.108` 实测 4 通过、2 失败（`ar`/`he`/`fa` `direction=rtl`、句点落在左侧）；C02 同一测试 6/6 通过（`direction=ltr`、句点在右），语言显隐正确。
- R-004 `VERIFIED`：注入 `Install PairDrop` 与 `- PairDrop` 回退后测试精确失败 2 项，证明能捕获真实回归；未接入 npm 脚本、CI 或检查器，与授权边界一致。
- R-001 维持 `DEFERRED`：P2，负责人接受记录一致；该接受只针对上线前状态，若上线后仍需保留受控客户端则需重评。
- 门禁：`test:check` 24/24、`check` 仍恰为四条既有诊断、`git diff --check` 通过；无新增问题。审查循环结束，待负责人最终验收；本复审未修改产品代码或历史报告。

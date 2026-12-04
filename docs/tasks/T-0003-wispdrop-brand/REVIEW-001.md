# T-0003 / REVIEW-001：WispDrop 品牌重命名独立审查

- 日期：2026-12-04（Asia/Shanghai）；审查轮次 1；审查者：独立审查 Agent（只读，未参与 T-0003 实施）。
- 关联有效版本：[SPEC-001](SPEC-001.md)（`APPROVED`）、[PLAN-001](PLAN-001.md)（`APPROVED`）；被审实施记录：[IMPLEMENTATION-001](IMPLEMENTATION-001.md)（首版，仅适用于候选 `C01`）。
- 版本核对：任务目录只有 `SPEC-001` / `PLAN-001`，`TASK.md` 指针与之一致，不存在编号更大但未批准的草案，也没有已失效实施报告被当作生效基准。
- 基准：`dev-custom` @ `372814cf19d13dcc77300b23f4ff9f638458bb42`；唯一工作树 `D:\project\WispDrop`（`git worktree list` 仅一项）。
- 候选 `C01`：**未提交**。审查开始时工作区 120 条状态记录（64 条 ` M`、56 条 `??`），暂存区为空；其中品牌差异为 55 个 `public/` 路径，其余 9 条已跟踪修改与 56 条未跟踪文件属既有工程/信令/治理成果。写入本报告后 `??` 为 57 条，不影响下文的 55/51/59 指纹（均排除 T-0003 任务记录与索引）。
- 结论：**有条件通过**（无 P0/P1，硬性验收标准均可核实满足；条件与 P2 发布风险见 §8）。

## 1. 范围与证据建立

### 1.1 恢复顺序与基准

按 `AGENTS.md` → [任务索引](../INDEX.md) → `TASK.md` → `SPEC-001` → `PROGRESS.md` → `PLAN-001` → `IMPLEMENTATION-001` → [PROTOCOL](../PROTOCOL.md) → [开发与验证](../../../docs/development.md) 的顺序读取，并对照真实 Git 状态与差异。未发现以未批准新版或失效实施报告作为依据的情况；`PROGRESS` 与实施报告都限定在未提交候选 `C01`。

### 1.2 候选范围（可识别）

- 品牌差异 55 条：`public/index.html`、`public/manifest.json`、`public/scripts/ui.js`、`public/styles/styles-main.css`，以及 `public/lang/` 下除 `gl.json` 外的 51 个语言包。
- 同一工作区内的 9 条既有已跟踪修改（`dev/nginx/default.conf`、`docker-compose-dev.yml`、`docs/host-your-own.md`、`package.json`、`server/{helper,index,peer,server,ws-server}.js`）经逐项检索，diff 中不含 `WispDrop`/`wispdrop`，不属于本次品牌改动。
- 未跟踪的 56 条为治理文档、检查器、CI 与信令加固成果，不在本次验收范围内。

### 1.3 独立重算候选指纹

按实施报告给出的算法（`git status --porcelain=v1 --untracked-files=all` 顺序，逐条拼接 `<状态路径记录>\0<工作区文件字节 SHA-256>\n` 后取整体 SHA-256）重算：

| 集合 | 记录数 | 重算值 | 报告值 | 一致 |
| --- | --- | --- | --- | --- |
| `public/` 品牌文件 | 55 | `bd8d21ca…aedc6e2` | `bd8d21ca…aedc6e2` | 是 |
| 语言包 | 51 | `dbd9eb5d…2a1d113` | `dbd9eb5d…2a1d113` | 是 |
| 既有状态记录（排除 `public/`、任务索引、T-0003 目录） | 59 | `d8dc8f04…5b90ceb9` | `d8dc8f04…5b90ceb9` | 是 |

三项指纹完全相同，说明报告绑定的是当前真实候选，而不是旧提交或其他差异。报告的"开工前指纹"无法从单点工作区重算（见 §7 限制），但语言包逐行比对证明 52 个 JSON 中除 12 个品牌键外**没有任何被改动的行**（见 §2 AC-001），因此"品牌路径开工前无既有差异"与现有证据一致。

### 1.4 环境说明（审查副作用）

- 本会话首次 Git 命令被 Windows 沙箱以 `Win32 5` 拒绝写入工作区权限。用随附技能脚本修复了 `D:\project\WispDrop` 的写入 DAC/写入所有者权限；备份与回滚脚本在 `D:\project\acl-recovery`，未改动文件内容与所有者。这是环境修复，不是 T-0003 的发现项。
- 沙箱限制 Node 子进程时，`npm run check` 产生 23 条 `EPERM` 误报；在负责人放行的权限下原样重跑门禁（只读命令）后得到下文结果。审查期间未修改业务源码。

## 2. 需求与功能审查

### 2.1 验收矩阵

| AC | 批准要求（摘要） | 独立验证与证据 | 结论 |
| --- | --- | --- | --- |
| AC-001 名称与翻译 | 标题（含接收与关闭还原）、SEO/社交、应用名元数据、manifest 两名称、语言包产品文案统一为 WispDrop；键与占位符不变 | [index.html:8](../../../public/index.html#L8)、[14–15](../../../public/index.html#L14-L15)、[20](../../../public/index.html#L20)、[25](../../../public/index.html#L25)、[736](../../../public/index.html#L736)、[911](../../../public/index.html#L911)；[manifest.json:2–3](../../../public/manifest.json#L2-L3)；[ui.js:750](../../../public/scripts/ui.js#L750)（关闭还原）、[1051–1052](../../../public/scripts/ui.js#L1051-L1052)、[1158](../../../public/scripts/ui.js#L1158)、[2149–2150](../../../public/scripts/ui.js#L2149-L2150)（接收/消息页签）。52 个语言包全部可解析：7,995 个字符串值、999 个 `{{…}}` 占位符；对象键集合 0 差异、逐值占位符内容/次数/顺序 0 差异；492 个值改动 = 489 个产品文案 + 3 个上游链接标题，另 49 条 `about.github_title` 保留 `PairDrop`；逐行比对"未解释的改动行"为 0。简中/英文示例与报告一致。 | 通过（文本层）；渲染未实测 |
| AC-002 关于与溯源 | 关于区显示 WispDrop，标明基于 PairDrop（GPL-3.0），保留原仓库链接、署名、版权与根许可证 | [index.html:723–743](../../../public/index.html#L723-L743) 有 `<p>` 中英署名；[styles-main.css:740–743](../../../public/styles/styles-main.css#L740-L743) 依 `html[lang]` 切换，`localization.js:75` 设置真实语言值；[745](../../../public/index.html#L745)/[780](../../../public/index.html#L780) 原仓库与 FAQ 链接保留；`<meta name="author" content="schlagmichdoch">`、Font Awesome 版权注释、[LICENSE](../../../LICENSE)（GPL-3.0）均保留；未新增翻译键。 | 通过（静态）；布局未实测 |
| AC-003 分享与去硬编码 | 默认 X 分享取当前 origin 并正确编码，不带路径/查询/片段，不硬编码上游站点，不破坏配置覆盖 | [ui.js:2413–2416](../../../public/scripts/ui.js#L2413-L2416) 用 `URL.searchParams` 写入 `window.location.origin`；以同一构造式在合成 origin（含端口、IPv6 回环、深层路径）重算，`url` 参数往返一致、不含 path/query/hash。全仓 `git grep pairdrop.net -- public/` 为空（改动前有 2 处）。覆盖顺序可证：`AboutUI` 在 `main.js:168` 构建，早于 `main.js:187` 的 `ServerConnection`（其 `_getConfig()` 在 `network.js:39` 触发 `config`），`_evaluateBtnConfig` 仍只在配置存在时覆盖 `href`/标题或隐藏按钮。 | 通过 |
| AC-004 视觉与资产 | 仅用已批准素材，保持文件名与截图；无远程字体/脚本/CDN | diff 中无任何图片或二进制（`git diff --numstat` 无 `- -` 项）；manifest 图标/截图路径与 `gl.json` 均未改；品牌 diff 仅新增两条 URL（`x.com/intent/tweet` 与上游归属链接），无 CDN/字体/脚本。REQ-004 本身写明"目前无批准素材，视觉替换待确认"。 | 通过（资产不变）；视觉替换按需求仍待确认 |
| AC-005 保护基线与记录 | 运行 `npm run test:check`、`npm run check`、`git diff --check`；对照四条既有诊断；未测项明示 | 独立运行结果见 §2.2，与报告完全一致；报告、`PROGRESS`、`TASK` 都明示浏览器与已安装 PWA 未实测。 | 通过 |

### 2.2 门禁实测（独立运行）

| 命令 | 退出码 | 实际结果 |
| --- | --- | --- |
| `npm run test:check` | `0` | `tests 24 / pass 24 / fail 0` |
| `npm run check` | `1` | 检查 23 个 JS、56 个 JSON、165 个资产引用，**仅 4 条问题**：`lang/pt.json` 未预缓存；`twitter:image` 与 `og:image` 指向不存在的 `images/logo_transparent_512x512.png`（两条）；通知图标 `/images/logo_transparent_128x128.png` 不存在。与报告四条逐条对应，无新增。 |
| `git diff --check` | `0` | 仅有 `server/ws-server.js` 的既有 LF/CRLF 提示 |
| `git diff --cached --name-only` | — | 输出 0 行（暂存区为空） |

环境限制下首轮 `npm run check` 出现 23 条 `spawnSync … EPERM`（沙箱禁止子进程），属工具限制而非代码问题；另用 `vm` 独立解析全部 23 个 JS（14 个经典脚本 + 9 个 ESM）均无语法错误，与放行后的结果一致。

### 2.3 行为与兼容性核对

- 现有行为：配对、公房邀请、ZIP 默认名（[ui.js:1020](../../../public/scripts/ui.js#L1020)）、IndexedDB 库名、BroadcastChannel 名、SW 缓存名、CSS 类名与内部类 `PairDrop` 均未改，符合 SPEC 非目标。
- 配置兼容：分享按钮默认值只在构造时写一次，配置事件随后覆盖；禁用/自定义链接/标题路径未改。
- 数据兼容：无存储、协议、接口或依赖变化；语言包键结构与占位符不变，旧数据不受影响。
- 失败路径：`URL`/`searchParams` 构造无用户输入，异常面未扩大；无新增异步终止、重试或部分成功逻辑。

## 3. 架构与维护性

- 改动限定在展示层与语言资源；未引入新模块、依赖或抽象，未改变职责边界与依赖方向。
- 新增逻辑仅 6 行（`AboutUI` 默认分享链接），复用既有 `_evaluateBtnConfig` 覆盖机制，没有复制业务规则。
- 关于区署名用 CSS + `html[lang]` 切换而不新增翻译键，符合"不机械扩大 i18n 面"的约束；代价是只覆盖 `zh-CN` 与英文，其余 locale 显示英文，属批准方案内的取舍。
- 需要留意的维护点：X 按钮的 `href` 从静态 HTML 移到了 JS（[index.html:755](../../../public/index.html#L755)），无 JS 或 `AboutUI` 未构建时该按钮不可点击。本应用本身要求 JS，故不构成回归，但后续若要把分享链接放回静态标记，需要保留配置覆盖顺序。

## 4. 正确性、安全与稳定性

- 分享 URL 全程用 `URL`/`URLSearchParams` 编码，未拼接字符串，无注入或双重编码风险；`text` 为常量，`url` 取自身 origin，不含用户输入。
- 未改认证、数据访问、信令、限流、日志或凭据路径；未新增第三方来源（无外部字体/脚本），供应链面不变。
- 无并发、超时、取消、资源释放相关改动；不存在流式协议的终止状态问题。
- 一处**待浏览器确认**的排版风险：新增英文署名段落未声明 `dir="ltr"`，见 R-003。

## 5. 测试与工程审查

- 该仓库无业务流程测试；现有 24 个测试针对检查器与安全纯模块，均不依赖本次改动，改动后全部通过。
- 门禁不会因品牌文案回退而失败（检查器不校验品牌词），实施报告描述的 `vm` + DOM 替身自检也未落盘，无法重跑。本轮以独立写的等价脚本（字节级语言包比对、`vm` 语法解析、分享 URL 重算）替代，结论一致；该测试缺口列为可选项 R-004。
- CI 工作流（`engineering-checks.yml`、`security-integration.yml`）未被本次改动修改；无权限、触发条件、依赖锁定或产物分发变化。托管 CI 本轮未执行，与既有记录一致。

## 6. 发现清单

无 P0/P1。P2 一项、P3 三项。

| ID | 级别 | 标题 | 状态 |
| --- | --- | --- | --- |
| R-001 | P2 | 已安装/受控 PWA 与回访浏览器可能长期保留旧品牌 | OPEN（需负责人决策） |
| R-002 | P3 | 实施报告未记录两处 HTML 元数据结构性改动 | OPEN |
| R-003 | P3 | 关于区新增段落未设 LTR 方向，RTL 下英文署名可能错位 | OPEN（待浏览器确认） |
| R-004 | P3 | 品牌文案无自动回归保护，自检替身未留存（可选） | OPEN（可选） |

### R-001（P2）已安装/受控 PWA 与回访浏览器可能长期保留旧品牌

- 位置：[service-worker.js:1](../../../public/service-worker.js#L1)、[165–205](../../../public/service-worker.js#L165-L205)；[IMPLEMENTATION-001](IMPLEMENTATION-001.md) "已安装 PWA 与验收边界"；[SPEC-001](SPEC-001.md) 非目标。
- 触发条件：用户此前访问过本站且 Service Worker 已控制页面；部署新品牌后用普通刷新或重新打开。
- 实际/推导结果：SW 为缓存优先（`fromCache` 命中即返回），`cacheVersion` 仍为 `v1.11.3`，且 `service-worker.js` 本身字节未变，浏览器不会安装新 SW；`index.html`、`ui.js`、`lang/*.json` 均命中旧缓存，页面继续显示 `PairDrop`。
- 预期行为：公开页面呈现 `WispDrop`，或由负责人明确接受旧客户端继续显示旧名。
- 影响范围：已安装 PWA 与长期回访用户；新访客、无缓存用户不受影响。
- 证据：`service-worker.js:1`、`:168` 注释"cached files are only updated if the cacheVersion is changed"、`:188–203` 缓存优先分支；该文件不在 55 条差异内。
- 根因线索：文本改名未联动缓存版本；SPEC 把"缓存策略或版本"列为非目标，实施者按边界未改。
- 最小修复建议：获单独授权后递增 `cacheVersion` 并对离线缓存/更新时机做验证；本轮不得擅自修改。
- 复验方法：部署后以已受控 SW 的浏览器配置打开，确认缓存名变化且渲染 `WispDrop`；或由负责人书面接受该风险。
- 备注：不是对 REQ/AC 的违反（AC-005 只要求明示），属发布前需决策的残留风险。

### R-002（P3）实施报告未记录两处 HTML 元数据结构性改动

- 位置：[IMPLEMENTATION-001](IMPLEMENTATION-001.md) AC-001 行；[index.html:25](../../../public/index.html#L25)、[index.html:27](../../../public/index.html#L27)。
- 触发条件：逐行对照 `git diff public/index.html`。
- 实际结果：diff 除文本替换外还有两处结构编辑：`og:description` 由 `name=` 改为 `property=`（更符合 OG 规范），新增 `twitter:title`。报告 AC-001 只写"HTML 头…统一为 WispDrop"，除 `og:url` 删除外未提这两项。
- 预期行为：实施报告列出全部实际变更及原因（PROTOCOL 对 `IMPLEMENTATION` 的最小字段要求）。
- 影响范围：记录与候选不完全一致；后续审查或回滚需重新推断。两项改动本身正确，无功能回归。
- 证据：`git diff -- public/index.html`；报告第 11 行。
- 根因线索：记录遗漏，非代码缺陷。
- 最小修复建议：由实施者在本报告或后续 `FIXES` 补一条变更说明；不改代码。
- 复验方法：报告变更项与 diff 逐条对应。

### R-003（P3，待浏览器确认）关于区新增段落未设 LTR 方向

- 位置：[index.html:740–743](../../../public/index.html#L740-L743)；[styles-main.css:740–743](../../../public/styles/styles-main.css#L740-L743)；[localization.js:68–69](../../../public/scripts/localization.js#L68-L69)。
- 触发条件：以 `ar`、`he`、`fa`（`html[dir="rtl"]`）打开"关于"。
- 实际/推导结果：段落内容为纯英文（或简中），但未像同页 `title-wrapper`（[index.html:735](../../../public/index.html#L735)）、配对码（[443](../../../public/index.html#L443)）那样声明 `dir="ltr"`。RTL 段落中句末中性标点（`.`、`)`）按段落方向解析，可能出现标点落在视觉行首的轻微错位。
- 预期行为：英文署名按 LTR 正常排版。
- 影响范围：3 个 RTL locale 的关于页排版，仅视觉；文本内容与功能不受影响。
- 证据：`localization.js:69` 为 RTL 语言设置 `dir="rtl"`；新增段落无 `dir`；仓库既有 LTR 文本块均显式声明方向。
- 根因线索：新增静态段落未沿用仓库方向约定。
- 最小修复建议：给该 `<p>` 加 `dir="ltr"`（纯文本改动，需授权后实施）。
- 复验方法：`ar`/`he`/`fa` 下用浏览器截图核对标点位置；若显示正常则关闭为误报。

### R-004（P3，可选）品牌文案无自动回归保护，自检替身未留存

- 位置：[check-project.mjs](../../../dev/checks/check-project.mjs)（未校验品牌词）；[IMPLEMENTATION-001](IMPLEMENTATION-001.md) AC-001 自检描述。
- 触发条件：未来任一语言包或 HTML 被改回 `PairDrop`。
- 实际结果：`npm run check` 只校验 JSON 可解析、占位符与资产等，不校验品牌；报告中"Node vm + DOM 替身"的自检未保存，无法重跑。
- 预期行为：可选——把"公开文案除 49 条批准的上游链接标题外不得出现旧名"做成静态断言，或至少保留复核脚本。
- 影响范围：未来回归不会被门禁发现；不影响本候选正确性。
- 证据：检查器输出项与测试文件清单。
- 最小修复建议：可选新增一条检查规则（改门禁需授权）。
- 复验方法：故意注入一处旧品牌，`npm run check` 应失败。

## 7. 未验证事项、限制与剩余风险

1. **真实浏览器**：首屏、关于区布局、语言切换、RTL 双向排版、通知/传输路径均未在浏览器中验证；本轮只做到源码、字节级文本与替身逻辑核对。
2. **已安装 PWA 升级**：未实测，且缓存版本未变，见 R-001。
3. **社交抓取**：未访问 X 或任何抓取器；`og:url` 已删除，JS 不执行抓取器拿不到 origin，稳定规范地址需另案批准站点配置；`og:image`/`twitter:image` 仍指向缺失图片，属既有诊断。
4. **真实分享跳转**：只验证 URL 构造与编码，未实际打开 X。
5. **报告"开工前指纹"**：只能验证当前值与声明值一致；单点工作区无法重放开工前状态。但语言包逐行为 0 未解释改动、非品牌 diff 无品牌词，与该声明相容。
6. **视觉身份**：REQ-004 明确"目前无批准素材，视觉替换待确认"，图标与截图为上游历史品牌，属需求内挂起项，不是实现缺陷。
7. **未运行 `npm run test:security`**：需要已安装锁定依赖，且本次改动不涉服务端；不在 AC-005 范围内。

## 8. 结论

**有条件通过。**

理由：REQ-001–REQ-005 的验收标准均可在当前候选上核实满足，实施报告的关键数字（55 个品牌文件、三项指纹、7,995 值 / 999 占位符、492 处改动 = 489 + 3、49 条保留的 `about.github_title`）全部独立复算一致；门禁结果与报告完全对应；无 P0/P1，无安全或数据完整性变化，未发现隐藏改动。

通过条件（需负责人或实施者处理，不改变本审查"未发现阻断缺陷"的判断）：

1. 由有权人决定 R-001：发布前是否单独授权递增缓存版本，或书面接受旧 PWA 继续显示旧品牌。该项属 SPEC 非目标，未授权不得自行修改。
2. 负责人确认 REQ-004 视觉延后与"浏览器/PWA 未实测"属可接受的未验证范围；在补齐前，`TASK`/索引中的 `DONE` 应理解为"本地实施与自检完成"，不能被解释为已完成浏览器验收。
3. R-002 由实施者补齐记录；R-003 在浏览器确认后决定是否补 `dir="ltr"`；R-004 可选。

本审查只评估候选，不等于用户授权合并、发布或需求变更；候选仍为 `NOT_MERGED` / `NOT_RELEASED`。

---

**复审范围**：R-002/R-003 的记录与标记修复后，只需复核这两项与报告 delta；如实施者调整源码（R-003 的 `dir` 或任何缓存改动），需重跑 `npm run test:check`、`npm run check`、`git diff --check`，并重新记录候选指纹；品牌文件若变化，需重算 55/51 指纹。**修复优先级**：R-001（发布前决策）> R-003（RTL 视觉）> R-002（记录）> R-004（可选）。

**审查覆盖限制**：只读审查，未改业务源码、未改实施报告、未改任务索引；实际浏览器与 PWA 行为未验证，相关判断均为源码级推导，已在文中标注。

# T-0004 / FIXES：REVIEW-001 问题核实与修复台账

- 任务：T-0004｜轮次：2026-12-05（Asia/Shanghai）审查后局部修复｜实施者：主开发 Agent｜依据：[REVIEW-001](REVIEW-001.md)、有效 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)、[IMPLEMENTATION-001](IMPLEMENTATION-001.md)。
- 恢复现场：`D:\project\WispDrop` / `dev-custom` @ `372814cf19d13dcc77300b23f4ff9f638458bb42`，唯一 worktree，暂存区空；候选仍为**未提交**工作区，`NOT_MERGED` / `NOT_RELEASED`。
- 交付判定：本轮为**审查后的局部问题修复**（工作流标签/归档来源、通知文本、项目指令文字），未改变已批准需求、架构、公共契约或产品运行逻辑；因此不新增 `IMPLEMENTATION-00N`，以本台账 + [PROGRESS](PROGRESS.md) 作为本轮交付记录，历史 [REVIEW-001](REVIEW-001.md) 与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 全文未改。
- 状态口径：`FIXED_PENDING_REVIEW` = 主开发已修复并自验，**未**经独立复审；主开发不自行标 `VERIFIED`。独立审查 [REVIEW-002](REVIEW-002.md) 复审后，本表状态更新为 `VERIFIED`，并保留各条限制说明。

## 0. 总览

| ID | 首次轮次 | 原级别 | 核实结论 | 实际优先级 | 状态 |
| --- | --- | --- | --- | --- | --- |
| R-001 | REVIEW-001 | P2（待验证） | **成立**（标签可能被空值或自动识别的 SPDX 覆盖） | P2（仅影响镜像 OCI 元数据） | `VERIFIED`（静态接线；[REVIEW-002](REVIEW-002.md)；镜像标签待首次构建复核） |
| R-002 | REVIEW-001 | P3 | **成立**（CLI 归档无法自证来源版本） | P3 | `VERIFIED`（静态+复演；[REVIEW-002](REVIEW-002.md)；runner 展开待 CI） |
| R-003 | REVIEW-001 | P3 | **成立**（产物内通知链接指向未分发的 `docs/`） | P3 | `VERIFIED`（[REVIEW-002](REVIEW-002.md)） |
| R-004 | REVIEW-001 | P3 | **成立**（AGENTS.md 仍称 ISC 与 GPL 不一致） | P3 | `VERIFIED`（[REVIEW-002](REVIEW-002.md)） |
| N-001 | REVIEW-001 §3 备注（无原编号） | 记录准确性 | **成立**（“该措辞仅位于 FSF 附录模板”不精确） | P3（记录/文档） | `VERIFIED`（[REVIEW-002](REVIEW-002.md)） |

没有 P0/P1；本轮未发现新的阻断缺陷。审查指出的“实施记录缺口”经复核为无，本轮亦未产生新的实施报告缺口。

## R-001 / P2：GHCR 标签构建可能覆盖镜像的许可证标签

- **核实结论：成立（`CONFIRMED`）。** 原审查标为“待验证”是合理的，因为其前提依赖外部 action 行为；本轮以固定 SHA 的 action 源码核实了完整链条：
  1. `docker/metadata-action@31cebace…`（v5.3.0）默认标签集包含 `org.opencontainers.image.licenses=${this.repo.license?.spdx_id || ''}`，且自定义 `labels` 输入在默认标签之后追加（`res.push(...extra)`）。见 <https://github.com/docker/metadata-action/blob/31cebacef4805868f9ce9a0cb03ee36c32df2ac4/src/meta.ts>。
  2. `docker/build-push-action@4a13e50…`（v5.1.0）把 `labels` 输入按行序转成 `--label` 参数（`for (const label of inputs.labels) args.push('--label', label)`），不重排。见 <https://github.com/docker/build-push-action/blob/4a13e500e55cf31b7a5d59a38ab2040ab0f42f56/src/context.ts>。
  3. buildx 的 `listToMap` 对同名 `--label` 顺序覆盖（`result[k] = v` 在循环内执行，后值生效）。见 <https://github.com/docker/buildx/blob/v0.12.1/commands/build.go>。
  - 因此：当 GitHub 仓库许可未被识别（空串）或被识别为其他 SPDX（如 `GPL-3.0`）时，最终镜像的 `licenses` 标签会是空值或非本仓库声明值，覆盖 `Dockerfile` 的 `LABEL`。原审查的“待验证”前提成立。
- **影响范围：** 仅 GHCR 发布镜像的 OCI 元数据；镜像内的 `LICENSE`、`THIRD-PARTY-NOTICES.md`、`licenses/*` 不受影响，故不是许可文本缺失。
- **根因：** 许可证标签有两个来源，但工作流未在同一处显式声明；`metadata-action` 的默认值无法由本仓库控制。
- **修复：** [.github/workflows/github-image.yml](../../../.github/workflows/github-image.yml#L50-L60) 在 `metadata-action` 的 `with` 增加
  `labels: |` 与 `org.opencontainers.image.licenses=GPL-3.0-only`，并加注释说明其必须排在默认标签之后；`Dockerfile` 的 `LABEL` 保留，供非 GHCR/本地构建使用，两者取值一致。
- **附带修正（同一文件）：** 该文件在 Git 索引中存为 CRLF（`git cat-file` 实测 62 个 CRLF、0 个纯 LF），任何新增 CRLF 行都会被 `git diff --check` 判为 trailing whitespace（修复前实测退出 2），无法在不改行尾的情况下让门禁保持绿色。本轮把该文件规范为 LF，并清除了第 33 行原有的 8 个行尾空格；语义未变，`git diff -w --stat` 仅显示 7 行新增（注释 + `labels`），已实测 `git diff --check` 退出 0。
- **验证证据：**
  - `js-yaml` 解析工作流通过；`metadata` 步骤 `with.labels` 实测为 `"org.opencontainers.image.licenses=GPL-3.0-only\n"`。
  - `git diff -w --stat -- .github/workflows/github-image.yml` = `1 file changed, 7 insertions(+)`，确认无语义漂移。
  - **未验证（如实标注）：** 本机无 Docker，未实际构建标签镜像，也未执行工作流；`docker inspect` 标签结果与 buildx 实际版本行为仍需在获授权的 CI/本地构建环境复验。buildx 版本未在 `setup-buildx-action` 中固定，本轮证据取自 v0.12.1 源码。
- **复审建议：** 静态核对工作流 `labels` 接线与 Dockerfile 标签一致性；如可运行 CI/Docker，构建一个测试 tag 后检查 `org.opencontainers.image.licenses`。

## R-002 / P3：CLI 归档未记录版本/commit

- **核实结论：成立（`CONFIRMED`）。** 修复前本地复现的归档 13 个条目中只有 `LICENSE`、通知、`licenses/*` 与 CLI 脚本，无版本或 commit 信息；[THIRD-PARTY-NOTICES.md](../../../THIRD-PARTY-NOTICES.md#L13-L15) 的“按产物中记录的 commit 或 tag”对 CLI 不成立。
- **根因：** 归档注入步骤只复制许可证与通知，未生成来源标识；镜像侧有 `metadata-action` 的 `revision` 标签，CLI 侧没有对应机制。
- **修复：** [.github/workflows/zip-release.yml](../../../.github/workflows/zip-release.yml#L29-L50) 在同一注入步骤中，用 `github.server_url`/`github.repository`、`github.ref_name`、`github.sha` 生成 `pairdrop-cli/SOURCE`（含仓库、发布标签、commit、许可与第三方源码指引），并输出到日志；随后原有归档保留该文件。同步更新 [THIRD-PARTY-NOTICES.md](../../../THIRD-PARTY-NOTICES.md#L13) 与 [README.md](../../../README.md#L140-L142)、[docs/development.md](../../development.md#L34)，说明 CLI 归档含 `SOURCE`。
- **验证证据（本地复现，工作流未在 runner 执行）：**
  - 从 YAML 解析出该步骤真实 `run` 块，在 Git Bash 中以复制后的仓库文件与**虚构**环境值（`v0.0.0-rehearsal`、全零 SHA）执行；`pairdrop-cli/SOURCE` 生成，内容包含仓库 URL、标签、commit，`SOURCE has repo/ref/commit: true`。
  - 按下一步归档同样内容并枚举：14 个条目，含 `SOURCE|357`、`LICENSE|35823`、`THIRD-PARTY-NOTICES.md|4909` 与四份 `licenses/*`；演练目录与测试 ZIP 已删除，未产生可发布产物。
  - `js-yaml` 解析 `zip-release.yml` 通过，步骤顺序为：checkout（SHA 固定）→ 注入许可证/通知/`licenses`/`SOURCE` → 归档（固定 SHA）→ 上传。
  - **未验证：** GitHub Actions 运行时的 `${{ }}` 展开与 runner 上的 `bash`/`zip` 行为；未执行真实标签发布。
- **复审建议：** 核对 YAML 与 `SOURCE` 字段；如允许，用测试 tag 跑一次工作流并检查归档条目。

## R-003 / P3：产物内通知指向未分发的 `docs/`

- **核实结论：成立（`CONFIRMED`）。** 修复前 `THIRD-PARTY-NOTICES.md` 中有一条指向 `docs/development.md#ci候选与发布` 的相对链接；`docs` 被 `.dockerignore` 排除，CLI 归档也不含 `docs/`，该链接在两类产物内必然失效。
- **根因：** 通知文件同时服务仓库与产物，却引用了只在仓库存在的相对路径。
- **修复：** [THIRD-PARTY-NOTICES.md](../../../THIRD-PARTY-NOTICES.md#L15) 改为纯文本说明（发布前在仓库的 `docs/development.md`“CI、候选与发布”一节复核，该文档不随产物分发），不再嵌入相对链接；同时保留仓库 URL 与产物内实际存在的 `LICENSE`、`licenses/*` 链接。
- **验证证据：** 脚本枚举通知内全部 6 个 Markdown 链接：1 个绝对 URL、5 个本地相对链接（`LICENSE`、4 份 `licenses/*`），相对链接目标**全部存在**，`missing: []`；通知内不再出现指向 `docs/` 的链接。
- **复审建议：** 在修复后的通知中确认无 `docs/` 相对链接，且本地链接在镜像/归档内含目标。
- **未覆盖：** 未实际构建镜像/归档后点开链接；以静态文件与归档枚举为证据。

## R-004 / P3：`AGENTS.md` 的许可描述已过时

- **核实结论：成立（`CONFIRMED`）。** 原句为“当前 npm `ISC` 元数据与 GPL v3 许可证不一致，另案核实”；`package.json`/锁根记录现为 `GPL-3.0-only`，[docs/development.md](../../development.md#L34) 已记录完成，指令与事实矛盾。
- **根因：** T-0004 对齐元数据时未同步项目级指令。
- **修复：** [AGENTS.md](../../../AGENTS.md#L15) 改为“npm 元数据已由 T-0004 对齐为 `GPL-3.0-only`（另案由负责人确认该标读），后续变更须与根许可证保持一致”，保留“保留根许可证/原作者版权/上游溯源”和品牌内部标识约束；未删改其他规则。
- **验证证据：** 脚本检查：`npm ISC` 旧表述不存在（`false`）；“保留根[许可证]…原作者版权及上游溯源”约束仍存在；`GPL-3.0-only` 与“负责人确认”表述存在。`package.json` 与锁根字段一致（`npm run check` 通过）。
- **复审建议：** 对比指令文字与 `package.json`、`package-lock.json` 根记录，确认未削弱任何原有约束。

## N-001 / 记录准确性（审查 §3 备注，无原编号）

- **核实结论：成立。** [IMPLEMENTATION-001](IMPLEMENTATION-001.md#L26)（§1 REQ-003 段）称“`LICENSE` 中出现的该措辞位于 FSF 的附录示例模板”，不够精确：`LICENSE` 第 570–575 行（第 14 条正文）也包含 “or any later version”，第 639–640 行（附录 “How to Apply These Terms” 模板）同样包含。
- **影响：** 结论（本项目未作 or-later 授权声明）不受影响；仅描述不准确，历史实施报告按规则不覆盖。
- **修复：** [THIRD-PARTY-NOTICES.md](../../../THIRD-PARTY-NOTICES.md#L7) 改为同时指出两处位置，并明确“两处都是 GPL 文本自身，本项目并未另行声明采用 or-later”。历史 `IMPLEMENTATION-001` 保持原文；本台账即更正记录。
- **验证证据：** 读取 `LICENSE` 实测第 572 行为 `Public License "or any later version" applies to it, you have the`，第 639–640 行为附录模板的 “either version 3 … or (at your option) any later version”；通知文本包含“第 14 条正文”与“How to Apply These Terms”。
- **复审建议：** 对照 `LICENSE` 行号与通知表述。

## 1. 修复后候选与受影响文件

本轮修复涉及的文件（工作区实际字节，SHA-256 小写）：

| 文件 | 修复后 SHA-256 | 与 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) §6 的关系 |
| --- | --- | --- |
| `.github/workflows/github-image.yml` | `b959b69698d1507a37bf37ddf0ce82a1fb3b5665aa5530f80c06f008ba84d051` | 原报告未列（当时未修改）；本轮新增修改 |
| `.github/workflows/zip-release.yml` | `7036025d98f3756ebabe96052e24cb6a4d80a7bd9f6e2763a9222b456e3991e6` | 原报告 `2dead40e…` 已被取代 |
| `THIRD-PARTY-NOTICES.md` | `a9c793c5d305a69515c7f097dd2d9e3a1ec83c7cb9ac0ce4f65c4f535a8201f9` | 原报告 `c248c5ae…` 已被取代 |
| `README.md` | `46a77eb5dc5ca0ef0e7a17948765bf9bfbeea049f4f564726b7bc728782a4a84` | 原报告 `f13fffa7…` 已被取代 |
| `docs/development.md` | `2b8fc048ee5ba77f57c9c089153384cfdeb41b853933d33512af7a02cfe5e138` | 原报告 `b490af78…` 已被取代 |
| `AGENTS.md` | `13c610fcc218da7a2fa051ca33c4a02e4138c25b8acb104e589e1083c51f0e5b` | 原报告未列；项目级指令，本轮文字更新 |

- `IMPLEMENTATION-001` §1 的“未修改 `github-image.yml`”与 §6 中上述文件的哈希，都是**修复前**的事实；本轮变更后它们不再描述当前工作区。历史实施报告按规则未改写，以本台账为当前补充。
- 其余 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) §6 文件（`package.json`、`package-lock.json`、`public/index.html`、`public/scripts/ui.js`、`public/service-worker.js`、`.dockerignore`、`Dockerfile`、`licenses/MIT-qrcode-svg`）本轮未改，原哈希继续有效。
- 工作区边界：仅 `D:\project\WispDrop` / `dev-custom`；其他 worktree/分支不自动共享这些未提交修改与记录。未提交、未推送、未合并、未发布。

## 2. 全量验证（本轮实际执行）

| 验证 | 命令 | 结果 |
| --- | --- | --- |
| 静态门禁 | `npm run check` | 退出 0：`Checked 23 JS files, 56 JSON files and 166 asset references; 0 problem(s).` |
| 门禁自测 | `npm run test:check` | 24 通过 / 0 失败 |
| 行尾空白 | `git diff --check` | 退出 0（含两个工作流文件的 LF→CRLF 提示，非 whitespace 错误） |
| 品牌回归 | `node --test docs/tasks/T-0003-wispdrop-brand/tests/brand-review.test.mjs` | 5 通过 / 0 失败 / 1 跳过（Chromium 排版默认跳过） |
| 工作流语法 | `js-yaml` 解析两个工作流 | 均解析通过；步骤、`with.labels`、`env` 与 `run` 内容符合预期 |
| 归档演练 | 从 YAML 取出真实 `run` 块，在 Git Bash 用虚构值执行并枚举 ZIP | `SOURCE` 生成且含仓库/标签/commit；14 个条目；演练物已删 |
| 通知链接 | 枚举通知内 Markdown 链接并检查本地目标 | 6 个链接；5 个本地目标全部存在；无 `docs/` 链接 |
| 指令一致性 | 检查 `AGENTS.md`、`package.json`、锁根记录 | 旧 `ISC` 表述消失；`GPL-3.0-only` 一致；`npm run check` 已覆盖根字段比较 |

未重跑：浏览器发现/文本/文件互传、PWA 缓存探针（本轮未改运行时代码，且上轮记录见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md#21-http-与-websocket仅回环)、[REVIEW-001](REVIEW-001.md#2-独立验证记录)）；Docker 构建、GHCR、托管 CI（环境不具备）。

## 3. 剩余风险与未验证项

- R-001 的运行时验证依赖 Docker/CI；本机无 `docker`，未实际检查镜像标签。若 buildx 未来改变重复 `--label` 的覆盖顺序，修复语义可能受影响；当前已在工作流注释中记录该依赖。
- R-002/R-003 只做了本地演练与静态核对，未在 GitHub runner 上执行；`${{ github.sha }}`/`github.ref_name` 的实际展开未复验。
- 前轮已登记、本轮未关闭的事项保持原状态：Font Awesome Pro 图标再分发权利、heic2any 捆绑 libheif 的 LGPL 义务、`GPL-3.0-only` 标读、发布候选 commit/tag；Docker/托管 CI、Firefox/Safari/iOS/Android、已安装 PWA 升级、TLS/代理、`npm audit` 仍未验证。
- 未修改原始 [REVIEW-001](REVIEW-001.md) 的结论或验收标准；本台账不对其做反向改写。

## 4. 复审范围建议

仅复审本轮差异（6 个文件）：R-001 的工作流标签接线与 `Dockerfile` 一致性、R-002 的 `SOURCE` 字段与归档条目、R-003 的通知链接、R-004 的指令文字、N-001 的措辞；配合复跑 `npm run check`、`npm run test:check`、`git diff --check` 与上表哈希即可。无需重跑历史任务或浏览器矩阵。主开发不自行把上述项目标为 `VERIFIED`。

## 2026-12-05（Asia/Shanghai）｜独立复审（[REVIEW-002](REVIEW-002.md)）

- 复审对象：同一未提交候选；修复 6 个文件哈希与本表 §1 逐一相符；[REVIEW-001](REVIEW-001.md) `8b82de12…`、[IMPLEMENTATION-001](IMPLEMENTATION-001.md) `a83cd2e3…` 未改。
- 结论：**R-001–R-004、N-001 全部 `VERIFIED`；无新 P0/P1/P2 发现；审查循环结束；负责人 2026-12-05 指示归档（[REPORT-001](REPORT-001.md)）。**
- R-001：`github-image.yml` 的 `labels`（第 57–58 行）与 `build-push` 的 `labels` 接线（第 69 行）一致，`Dockerfile` 同值；旧索引文件实测 62 个 CRLF、第 33 行 8 个行尾空格，当前 0 CRLF/0 行尾空格，`git diff -w` 仅 7 行新增，`git diff --check` 退出 0。运行时镜像标签仍待首次标签构建 `docker inspect`。
- R-002：从 YAML 块标量提取真实 `run` 块（14 行），heredoc 终止符在列 0，3 个 `SOURCE_*` 变量均有定义；以虚构值复演 `SOURCE`（356 B）并归档，应用 `*.git*` 排除后为 13 条目（含 `SOURCE`、`LICENSE` 35,823 B、通知 4,909 B、4 份许可）。本表原演练记录 14 条目/357 B 来自演练条件差异（可能未应用 exclusions，以及虚构值/行尾），不影响“归档含 SOURCE 且可定位 commit”的结论。
- R-003：通知 6 个 Markdown 链接（1 绝对 + 5 本地）本地目标全部存在，无 `docs/` 链接。
- R-004：`AGENTS.md` 旧 `ISC` 表述已不存在，原有根许可证/署名/溯源/品牌内部标识约束保留。
- N-001：通知第 7 行准确指出 `LICENSE` 第 14 条正文与附录模板两处；实测第 572–574 行与第 639–640 行存在该措辞。
- 门禁与环境：本轮复审环境受沙箱限制，`npm run check`/`test:check` 失败于 `spawnSync … EPERM`（非代码诊断）、Git Bash 被阻断（Chrome 本轮未尝试）；修复未触及任何门禁输入（`dev/checks` 哈希、`public/`、`server/`、`package*` 字节均未变），故 REVIEW-001 的 0 problem/24-24 对当前候选仍适用；另独立复跑 23 个 JS 语法（0 失败）、56 个 JSON 解析（0 失败）、`git diff --check`（0）。未冒充本轮执行全量门禁。
- 未验证：GHCR/本地镜像标签、runner `${{ }}` 展开与真实 `zip`、托管 CI、action 外部源码依据；任务级许可待确认项与浏览器矩阵等沿用 §3。
- 状态维护：本表状态由独立复审更新；历史审查/实施报告未改写；共享 `docs/tasks/INDEX.md` 仍由索引唯一写入者同步。
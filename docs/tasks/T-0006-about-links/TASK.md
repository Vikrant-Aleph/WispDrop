# T-0006 构建网页原作者个人链接清理

- 类型：brand / UI（轻量任务）；负责人：主开发 Agent（本工作区记录与索引维护者）。状态：`ARCHIVED`（2026-12-10 用户指示除手机 PWA 安装外全部归档；原地归档）——REVIEW-002 独立复审通过：R-001～R-003 与 U-001～U-005 均 `VERIFIED`，R-004 维持 `DEFERRED`；用户 2026-12-06 以“归档吧”指示归档；未提交、未推送、未发布。
- 工作区：`D:\project\WispDrop` / `master`；基准 `172f18dae66921d2c7f04580fba3ae79c24034c7`（本地 `master`，领先 `origin/master` 7 个提交）加本次未提交差异。当前候选包含跟踪文件修改与 TASK/FIXES/PROGRESS/测试/证据等未跟踪记录；候选代码/文档/测试指纹以 [candidate-manifest.txt](evidence/candidate-manifest.txt) 聚合，SHA-256 为 `a6715ac77dc5a47a174a8485ffd5ac61368e0c0eb70f8356530660268469a79f`（66 个路径，排除记录、原始审查与证据说明）。记录不跨分支/worktree 自动共享。
- 授权依据：用户 2026-12-06（Asia/Shanghai）明确要求：构建网页中所有原作者个人链接，GitHub 换成 `https://github.com/Vikrant-Aleph/WispDrop`，其他链接及对应按钮去掉。范围限于项目实际提供/构建的网页（`public/` 页面及其运行时配置）。同日在本轮审查修复中，用户单独授权递增 Service Worker `cacheVersion` 并验证旧缓存升级；随后追加要求：语言包也改、`docs/faq.md` 删除捐赠链接、当前文档/元数据中的上游仓库统一为 `https://github.com/schlagmichdoch/PairDrop`，并同步把本仓库旧标识校正为 `https://github.com/Vikrant-Aleph/WispDrop`。最后追加：删除 README 的 Support 捐赠徽章与 `.github/FUNDING.yml`，并改正所有与“本仓库是基于 PairDrop 的二次开发”这一事实不符的身份/支持/贡献声明。历史任务、原始审查和证据中的旧 URL/旧文本作为历史快照保留，不改写。
- 有效记录：原始审查 [REVIEW-001](REVIEW-001.md)（只读保留）；修复台账 [FIXES](FIXES.md)；独立复审 [REVIEW-002](REVIEW-002.md)（通过）；实时进度 [PROGRESS](PROGRESS.md)；归档指示与限制见文末「验收与归档」。本任务为轻量规模，没有独立 `SPEC`/`PLAN`/`IMPLEMENTATION`/`REPORT`；不把编号更大的记录当作新依据。

## 需求与验收

- `REQ-001`：关于页及页面元数据中的原作者 GitHub 链接改为用户指定仓库；`REQ-002`：移除原作者的其他个人/社交/捐赠链接及其交互按钮；`REQ-003`：保留基于 PairDrop (GPL-3.0) 的署名、版权注释、根许可证与上游文档溯源，不改写历史记录。
- `AC-001`：静态页面与运行时 DOM 中仅保留用户 GitHub 仓库和指向其 `docs/faq.md` 的 GitHub 链接；不再出现 `schlagmichdoch` 的 GitHub/社交/捐赠链接或对应按钮。`AC-002`：`npm run check`、`npm run test:check`、本任务专项测试通过；回环浏览器入口可看到 GitHub 与 FAQ 两个按钮，捐赠/X/Mastodon/Bluesky 按钮不存在。`AC-003`：关于页中英署名段落、`meta name="author"`、Font Awesome 版权注释、`LICENSE` 和 `docs/faq.md` 本地内容保留。
- `REQ-004`：语言包 GitHub 按钮文案改为 WispDrop；`docs/faq.md` 删除捐赠链接；当前项目文档/元数据中的上游仓库引用统一为 `https://github.com/schlagmichdoch/PairDrop`；旧本仓库引用校正为 `https://github.com/Vikrant-Aleph/WispDrop`。`AC-004`：专项测试与浏览器检查覆盖语言包、FAQ 和当前文档 URL；历史任务/审查/证据中的旧 URL 不改写。
- `REQ-005`：删除 README 的 Support 捐赠徽章与 `.github/FUNDING.yml`；改正当前用户文档中把本仓库表述为上游 PairDrop、把问题/贡献指向上游、或保留上游专属支持承诺的地方；继承自上游的技术/部署文档明确标注为上游内容，保留必要的上游链接与内部命令/镜像名。`AC-005`：专项测试断言 README 无 Support/捐赠、FUNDING 文件不存在、README/CONTRIBUTING/FAQ/issue template 正确区分 WispDrop 与上游、继承文档有上游标注；不改写历史记录与内部标识。
- 与 T-0003 的关系：用户本次要求局部取代 T-0003 `REQ-002` 中“保留原仓库链接”和 `REQ-003` 中 X 分享默认值的范围；T-0003 的历史 `SPEC`/`REVIEW`/`REPORT`/测试及其文件哈希不改写，不因此重开 T-0003。

## 审查修复

| ID | 原级别 | 当前状态 | 修复与证据摘要 |
| --- | --- | --- | --- |
| R-001 | P2 | `VERIFIED（REVIEW-002）` | `/config` 为四个旧按钮字段保留空对象占位，新 `ui.js` 对缺失配置早退；旧 `HEAD` `ui.js` + 新配置探针通过。详见 [FIXES](FIXES.md) |
| R-002 | P2 | `VERIFIED（REVIEW-002）` | 用户授权后 `cacheVersion` 从 `.7` 升至 `.8`，语言包追加范围后再升至 `.9`；同 profile 旧缓存升级与语言文案更新验证通过；`opfs-download-worker.test.mjs` 期望缓存名同步。详见 [FIXES](FIXES.md) |
| R-003 | P3 | `VERIFIED（REVIEW-002）` | 索引活动任务与 TASK 状态同步为 `IN_REVIEW`；未生成伪造的正式验收。详见 [FIXES](FIXES.md) |
| R-004 | P3 | `DEFERRED（REVIEW-002 维持）` | 可选门禁改进；任务测试明确不提供常设回归保护，未获门禁/CI 修改授权，按协议留后续 Issue。详见 [FIXES](FIXES.md) |

## 用户追加范围（2026-12-06）

| 项 | 状态 | 修改与证据 |
| --- | --- | --- |
| `U-001` | `VERIFIED（REVIEW-002）` | 49 个语言包的 `about.github_title` 由 PairDrop 改为 WispDrop；专项测试遍历语言包并断言无 PairDrop 残留。 |
| `U-002` | `VERIFIED（REVIEW-002）` | `docs/faq.md` 删除 Buy Me A Coffee 捐赠条目；专项测试断言 FAQ 无 `buymeacoffee`。 |
| `U-003` | `VERIFIED（REVIEW-002）` | README/CONTRIBUTING/FAQ/上游文档/THIRD-PARTY-NOTICES 中的上游仓库统一为 `https://github.com/schlagmichdoch/PairDrop`；README/THIRD-PARTY-NOTICES/Dockerfile 的本仓库旧标识校正为 `https://github.com/Vikrant-Aleph/WispDrop`；当前文档扫描测试覆盖。 |
| `U-004` | `VERIFIED（REVIEW-002）` | 删除 README 的 Support 捐赠徽章/第一人称求助段落与 `.github/FUNDING.yml`；专项测试断言 README 无 Support/`buymeacoffee`、FUNDING 文件不存在。 |
| `U-005` | `VERIFIED（REVIEW-002）` | README 顶部改为 WispDrop、Logo/报告/功能请求指向本仓库；明确“基于 PairDrop 二次开发”，移除“Fork of Snapdrop”表述；Contributing 指向本仓库；FAQ 的安装/支持/服务器表述改为 WispDrop 并保留上游出处链接；issue template 区分上游 PairDrop 与自托管 WispDrop；继承的 host-your-own/how-to/technical 文档加“上游继承”标注。专项测试覆盖 8 项。 |

## 实际修改及影响

| 文件 | 修改 |
| --- | --- |
| `public/index.html` | `og:author` 改为指定仓库；删除 `twitter:author` 原作者句柄；关于区 GitHub 按钮改为指定仓库；FAQ 改为指定仓库 `blob/master/docs/faq.md`；删除 donation、X/Twitter、Mastodon、Bluesky 四个 `<a>` 按钮；保留隐藏的 custom、privacy policy 按钮。 |
| `public/scripts/ui.js` | `AboutUI` 删除上述四个按钮的 DOM 引用、X 分享 URL 构造与上游 GitHub 分享文案，以及对应配置应用；保留 custom、privacy policy 的原有配置应用逻辑；`_evaluateBtnConfig` 对缺失配置早退，避免混合版本抛错。 |
| `server/index.js` | `/config` 的 `buttons` 不再读取四个旧按钮环境变量；为已缓存旧客户端保留四个空对象占位；保留 `custom_button`、`privacypolicy_button`。 |
| `public/service-worker.js` | `cacheVersion` 从 `v1.11.3-wispdrop.7` 递增到 `.8`，用户追加语言包/FAQ 范围后再升至 `v1.11.3-wispdrop.9`；触发新 SW 安装与旧缓存清理。 |
| `dev/checks/opfs-download-worker.test.mjs` | 缓存名断言同步为 `.9`，保持既有测试与 SW 版本一致。 |
| `docs/host-your-own.md` | 更新 About 按钮配置说明：默认只有 GitHub 与 FAQ；移除已删除的四个环境变量，保留 custom/privacy policy。 |
| `public/lang/*.json` | 49 个语言包的 `about.github_title` 由 PairDrop 改为 WispDrop，保留各语言其余文本与格式。 |
| `README.md` / `CONTRIBUTING.md` / `docs/faq.md` / `docs/host-your-own.md` / `docs/how-to.md` | 当前上游仓库 URL 统一为 `https://github.com/schlagmichdoch/PairDrop`；README 删除 Support 捐赠段、顶部改为 WispDrop/本仓库链接、明确二次开发关系；CONTRIBUTING 改指本仓库；FAQ 删除捐赠条目并把安装/支持/服务器表述改为 WispDrop；继承文档加“上游继承”标注并提供本仓库部署/构建指引。 |
| `.github/FUNDING.yml` | 删除上游 GitHub Sponsors 与 Buy Me A Coffee 捐赠配置。 |
| `.github/ISSUE_TEMPLATE/bug-report.md` | 区分“上游 PairDrop 实例”与“自托管 WispDrop 实例”，不再称本仓库为 official PairDrop。 |
| `THIRD-PARTY-NOTICES.md` / `Dockerfile` | 本仓库旧标识 `Vikrant-Aleph/PairDrop` 校正为 `Vikrant-Aleph/WispDrop`；上游仍为 `schlagmichdoch/PairDrop`。 |
| `docs/technical-documentation.md` | 加“继承自上游 PairDrop”标注，保留共享谱系说明。 |
| `docs/tasks/T-0006-about-links/tests/about-links.test.mjs` | 专项静态与运行时验证（8 项）；不注册进 npm 脚本、CI 或检查器。 |
| `docs/tasks/T-0006-about-links/evidence/` | 保存旧客户端配置探针、缓存升级验证与候选清单。 |

影响：默认网页关于区从四个可见入口（GitHub、BuyMeACoffee、X、FAQ）变为 GitHub 与 FAQ；已配置 `DONATION_BUTTON_*`、`TWITTER_BUTTON_*`、`MASTODON_BUTTON_*`、`BLUESKY_BUTTON_*` 的部署将不再渲染这些按钮，旧环境变量被忽略。关于区 GitHub tooltip 随语言包改为 WispDrop。`docs/faq.md` 不再含捐赠链接；README/FUNDING 不再含上游捐赠入口；当前用户文档明确 WispDrop 是基于上游 PairDrop 的二次开发，问题/贡献入口指向本仓库；继承的部署/CLI/技术文档标注上游来源并保留必要内部命令/镜像名。旧缓存客户端在新 SW 激活后刷新/下次访问会取得新页面；首次已加载页面仍需一次刷新才更新 DOM。未改动翻译键、SVG 符号库、内部产品名/包名/容器名、历史任务/审查/证据中的旧 URL 或 Git 远程。

## 验证结果

| 命令/入口 | 结果 |
| --- | --- |
| `node --test docs/tasks/T-0006-about-links/tests/about-links.test.mjs` | 通过，8/8；覆盖页面链接、元数据、语言包文案、当前文档 URL、身份/支持声明、FUNDING 移除、服务端空占位与运行时移除项及 custom/privacy 配置行为。 |
| `node docs/tasks/T-0006-about-links/evidence/legacy-config-probe.mjs` | 通过；旧 `HEAD` `ui.js` + 新空占位配置无拒绝，custom/privacy 生效。 |
| `node --test dev/checks/opfs-download-worker.test.mjs` | 通过，12/12；缓存名 `.9` 与 SW 一致。 |
| `npm run check` | 通过；`Checked 29 JS files, 56 JSON files and 177 asset references; 0 problem(s).` |
| `npm run test:check` | 通过，24/24。 |
| `node --test dev/checks/loopback-start.test.mjs` | 通过，1/1（HTTP、`/config`、WS 心跳）。 |
| `git diff --check` | 无输出，无空白错误。 |
| 实际回环 `/config` | 端口 31876；`{"signalingServer":false,"buttons":{"donation_button":{},"twitter_button":{},"mastodon_button":{},"bluesky_button":{},"custom_button":{},"privacypolicy_button":{}}}`。 |
| 回环浏览器入口 | 全新 Chrome profile、1280×900 下的 `/#about` 外部链接恰为新 GitHub 与 FAQ；GitHub tooltip 为“WispDrop 在 GitHub 上开源”；旧仓库、donation、X、Mastodon、Bluesky 均不存在。 |
| 旧 profile 升级 | 同 profile 旧 `.7` 缓存 → `.8`，已缓存 `.8` 语言包的 profile → 最终 `.9`；旧缓存清理，刷新后仅新 GitHub/FAQ 链接，FAQ/GitHub 文案更新为 WispDrop；详见 [evidence/sw-upgrade-verification.md](evidence/sw-upgrade-verification.md)。 |
| 当前文档扫描 | 当前 README/CONTRIBUTING/FAQ/上游文档/THIRD-PARTY-NOTICES/Dockerfile 不含小写 `schlagmichdoch/pairdrop`；FAQ 无 `buymeacoffee`；README 无 Support/捐赠，FUNDING 文件不存在；README/CONTRIBUTING/FAQ/issue template 正确区分 WispDrop 与上游；继承文档有上游标注。 |
| 候选指纹 | [candidate-manifest.txt](evidence/candidate-manifest.txt)，66 个路径的聚合 SHA-256 为 `a6715ac77dc5a47a174a8485ffd5ac61368e0c0eb70f8356530660268469a79f`。 |
| 独立复审 | [REVIEW-002](REVIEW-002.md)（2026-12-06）：通过；专项 8/8、旧客户端探针、OPFS 12/12、`check`、`test:check` 24/24、安全集成 10/10、启动 1/1；旧 `.7` profile 直接升级 `.9` 并清理旧缓存。R-001～R-003、U-001～U-005 标 `VERIFIED`；R-004 维持 `DEFERRED`。 |

## 未解决/风险与边界

- 用户指定的 `https://github.com/Vikrant-Aleph/WispDrop` 未联网核验；本机 `origin` 仍为 `https://github.com/Vikrant-Aleph/PairDrop.git`，FAQ 目标按本地 `docs/faq.md` 路径推定。若远程仓库名/分支或 FAQ 路径不同，链接会 404，需另行确认。
- 继承自上游的 `docs/host-your-own.md`、`docs/how-to.md`、`docs/technical-documentation.md` 仍保留上游 PairDrop 术语、CLI/镜像名和上游链接；已加“继承自上游”标注，并明确上游镜像不包含本仓库修改。未把它们机械改成 WispDrop，以免改变真实上游资源/内部标识。
- `docs/faq.md` 仅保留必要的上游参考（PairDrop 协议、上游 issue/plan、谱系说明）；历史任务记录、`REVIEW-001`、T-0003 历史测试与证据中的旧 URL/旧文本作为历史快照未改写。Dockerfile 的本仓库 source 标签已校正，但本轮未运行 Docker 构建。
- T-0003 的 `tests/brand-review.test.mjs` 是带文件 SHA-256 的历史专项证据，仍断言旧上游链接和 X 分享，未改写；它不是 npm/CI 门禁，直接运行会因本次需求取代其断言而失败，保留为历史证据。
- R-004 为可选门禁改进，当前 `DEFERRED`；专项测试不提供常设回归保护。
- 未验证真实已安装 PWA 的升级提示、远程社交抓取、真实点击外链、其他浏览器、Docker/发布产物；未提交、未推送、未合并、未发布。
- 首次加载的旧页面在 Service Worker 激活后仍需刷新或下次访问才显示新 DOM；未新增强制刷新，以免打断传输。真实旧 PWA profile 的浏览器 UI 升级提示未验证。

## 验收与归档

- 2026-12-06（Asia/Shanghai），用户以“归档吧”指示归档。验收依据：[REVIEW-002](REVIEW-002.md) 通过、[FIXES](FIXES.md) 中 R-001～R-003 与 U-001～U-005 `VERIFIED`、R-004 `DEFERRED`、本 TASK 的验证记录及用户指示；本任务为轻量规模，未另建 `REPORT`，本 TASK 即正式验收/归档记录。
- 归档形态：目录与任务 ID 不变；[INDEX](../INDEX.md) 已将 T-0006 移入历史任务；TASK 状态 `ARCHIVED`；未提交、未合并、未发布（`NOT_MERGED` / `NOT_RELEASED`）。
- 保留限制：用户入口视觉确认未单独记录为已完成；远程 `https://github.com/Vikrant-Aleph/WispDrop`、默认分支与 FAQ 路径未联网核验；真实已安装 PWA 的浏览器升级提示、其他浏览器、Docker/CI/发布产物未验证；R-004 暂缓；T-0003 历史测试仍会因旧断言失败且不是门禁。归档不消除这些限制。
- 后续：R-004 如需常设门禁，另列后续任务/Issue；不自动合并、发布或归档到远程。
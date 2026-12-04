# T-0003 / IMPLEMENTATION-001：WispDrop 品牌改名与本地自检

- 日期：2026-12-04（Asia/Shanghai）；实施者：主开发 Agent；关联 [SPEC-001](SPEC-001.md) / [PLAN-001](PLAN-001.md)；首版。
- 候选 `C01`：`D:\project\WispDrop` / `dev-custom` @ `372814cf19d13dcc77300b23f4ff9f638458bb42`，未提交。品牌代码差异为 55 个 ` M` 路径：公开 HTML、manifest、UI 脚本、主样式及 `public/lang/` 下除 `gl.json` 外的全部 51 个语言文件。品牌路径开工前无既有差异。候选代码指纹排除索引和 T-0003 任务记录，这些是本轮文档改动；也排除开工前已有的 59 条状态记录（不含单独维护的索引）。
- 可重算指纹：取 `git status --porcelain=v1 -z --untracked-files=all` 的输出顺序，筛选对应路径。对每条记录拼接 `<原始状态路径记录>\0<工作区原始字节 SHA-256 小写十六进制>\n`，以 UTF-8 计算整体 SHA-256。55 条 `public/` 记录为 `bd8d21cab0e2da6d2411c2bb44b9fb8d5718ec8e4f37f159ab33fd346aedc6e2`，其中 51 条语言文件为 `dbd9eb5d3173a80d8b04cef3b49280188a243e37cd607c40997d75c2f2a1d113`。开工前和复核时的 59 条既有状态记录均为 `d8dc8f045ade12a688728e3eddd3dd26cb229095fdd0e9791043deed5b90ceb9`（筛除 `public/`、任务索引和新任务目录）；暂存区仍空。

## 实施与验证

| 验收 | 实际改动和证据 |
| --- | --- |
| AC-001：名称与翻译 | [HTML 头及无 JS 提示](../../../public/index.html)、[PWA 清单](../../../public/manifest.json)和[接收页签文案](../../../public/scripts/ui.js)统一为 `WispDrop`；清单仅改 `name`、`short_name`。核对全部 52 个 JSON（7,995 个字符串值、999 个 `{{…}}` 占位符），对象键、逐值占位符内容/次数/顺序和字符串值之外的 JSON 源文本不变（比较时归一化行尾）。489 个产品字符串改为 WispDrop，3 个上游链接标题将音译规范为 `PairDrop`；49 个 `about.github_title` 是语言包中全部保留的上游旧名。非标准拼法覆盖 `ar`、`be`、`fa`、`fi`、`gu`、`he`、`hi`、`ml`、`ta`，保留语言语法所需的词尾。简中首屏“在其他设备上打开 WispDrop 来发送文件”，英文 “Open WispDrop on other devices to send files”；安装和关于两语同改。以 Node `vm` 载入真实 UI、翻译脚本和语言包，用 DOM 等替身验证中英文件/图片请求、单/多文件、单/多消息接收页签和关闭后恢复首屏标题。首轮替身缺 `document.createElement`，补齐后通过，未为测试修改产品代码。 |
| AC-002：关于及署名 | [关于区](../../../public/index.html#L731-L749)显示 WispDrop，简中显示“基于开源项目 PairDrop (GPL-3.0) 二次开发”，其余 locale 默认用英文署名；[样式](../../../public/styles/styles-main.css#L740-L743)按已有根语言值切换，不加翻译键。原仓库链接、作者 Meta、内联图标版权、[根 LICENSE](../../../LICENSE)均保留。HTML 静态核对署名文本、语言选择器与仓库链接，未验证浏览器渲染。 |
| AC-003：分享 | [AboutUI](../../../public/scripts/ui.js#L2404-L2427)默认 X 分享以 `window.location.origin` 为 `url`，用 `URL.searchParams` 编码；`text` 标注品牌并保留上游作者归属。Node 替身验证带端口与 IPv6 回环的合成 origin、编码往返、不会混入路径/查询/片段，且默认、配置覆盖链接/标题、禁用按钮保持有效。现有配对和公共房邀请未修改；扫描 `public/` 的 HTML、JS、JSON、CSS、SVG、XML、TXT，未发现硬编码上游站点。未访问 X 或运行真实分享。 |
| AC-004：视觉 | 无批准图标素材，视觉替换**待确认**。保留全部图标、截图、原文件名、图片引用和内联图形；未添加 CDN、远程字体或脚本。 |
| AC-005：保护基线 | 指定门禁与四条诊断对照见下。没有改门禁、信令、存储、协议、依赖、CLI、部署、缓存策略或历史任务。没有安装依赖、启动应用、提交、推送、合并、部署或发布。 |

### 门禁对照

Windows；Node `v24.18.0`、npm `11.16.0`。

| 命令 | 结果 |
| --- | --- |
| `npm run test:check` | 退出 `0`；24/24 通过。 |
| `npm run check` | 改名前、后均退出 `1`；均检查 23 个 JS、56 个 JSON、165 个资产引用，仅下列四条，无新增。 |
| `git diff --check` | 改名前、后均退出 `0`；既有 `server/ws-server.js` LF/CRLF 提示不变，不是问题新增。 |

1. [SW 预缓存](../../../public/service-worker.js)：已启用的 `lang/pt.json` 缺少预缓存。
2. [HTML `twitter:image`](../../../public/index.html#L35)：`images/logo_transparent_512x512.png` 不存在。
3. [HTML `og:image`](../../../public/index.html#L36)：同一个图片路径不存在，单独一条诊断。
4. [通知图标](../../../public/scripts/ui.js#L2513-L2517)：`/images/logo_transparent_128x128.png` 不存在。

### 有意保留的 PairDrop 引用

| 引用 | 原因 |
| --- | --- |
| 关于区 GPL-3.0 声明、原 GitHub 仓库与 FAQ、原捐助入口、49 条 GitHub 链接翻译、分享预填文字内的 PairDrop 和原作者 | 真实署名和上游资源，不标为 WispDrop。 |
| [入口类/实例](../../../public/scripts/main.js)、[广播频道](../../../public/scripts/browser-tabs-connector.js)、[IndexedDB](../../../public/scripts/persistent-storage.js)、[SW 缓存名和变量](../../../public/service-worker.js)、内部注释及 [Android 上游兼容说明](../../../public/scripts/network.js#L653-L671) | 内部标识、存储和兼容性不改。 |
| [默认 ZIP 名](../../../public/scripts/ui.js#L1020)、[清单中的原截图路径](../../../public/manifest.json#L32-L72)、截图中的历史品牌或站点、原视觉资产 | 文件名不改；视觉待批准，未更新图像内容。 |
| [上游 Weblate 诊断提示](../../../public/scripts/localization.js#L221-L232)、[包元数据](../../../package.json)、[CLI 默认目标](../../../pairdrop-cli/pairdrop)、[上游 README](../../../README.md)、部署示例、发行及历史记录 | 分发、运维和历史用途，不属于公开 Web 品牌文案；不改目标、配置或历史。 |

### OG 限制（未实测抓取器）

删除原站 `og:url`，不以浏览器 JavaScript 回填、不写生产域名或 IP。静态 HTML 提供 WispDrop 的标题和描述，但不执行 JS 的抓取器只能看到响应里的静态字段，拿不到浏览器 origin；是否采用请求 URL、是否可生成完整的 OG 预览取决于客户端，不能承诺正确的规范地址。若以后需要稳定的 `og:url`，需单独批准使用可信站点配置，在生成或响应阶段输出绝对地址。两条已知社交图片缺失不在本轮修复范围。

### 已安装 PWA 与验收边界

[Service Worker](../../../public/service-worker.js#L1-L15)缓存了应用壳、清单、样式、翻译和 UI 脚本；[缓存优先策略](../../../public/service-worker.js#L165-L205)配合未变的缓存版本，已有受控页面可能在普通刷新后继续显示旧品牌。安装器或系统也可能保留旧应用名。没有更改缓存策略、版本或站点数据。未做真实浏览器首屏、关于布局、通知/传输、社交抓取或已安装 PWA 升级实测；不把源码检查和替身验证当成这些验收结果。独立 Agent 仅盘点语言变体，不是最终候选独立验收。集成 `NOT_MERGED`，发布 `NOT_RELEASED`。

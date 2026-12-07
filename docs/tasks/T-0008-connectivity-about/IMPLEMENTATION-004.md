# T-0008 IMPLEMENTATION-004｜beta.2 第 4 轮 P3 残余修复

2026-12-07（Asia/Shanghai）｜主开发 Agent｜[SPEC-002](SPEC-002.md) / [PLAN-002](PLAN-002.md) 下的局部返修。本报告覆盖 [REVIEW-004](REVIEW-004.md) 有条件通过后按其 §5 与 §6 列出的 P3 残余所做的修复；[IMPLEMENTATION-002](IMPLEMENTATION-002.md)（23 路径）与 [IMPLEMENTATION-003](IMPLEMENTATION-003.md)（28 路径）保留为历史证据，不改写。以下仅为本地实施与自检，不是独立复审、最终验收、发布或部署结论。

## 候选

- `D:\project\WispDrop-beta.2` / `beta/v1.11.5-beta.2`，基准仍为 beta.1 提交 `fc372f31516577409e4ea69e4aa1b875034c5976`。写入前复核 [REVIEW-004](REVIEW-004.md) 的 28 路径 `5b391256aadd7e7056710e3d0d1a1e22b766174708a797e8c67b4af7591c801e`，与 [IMPLEMENTATION-003](IMPLEMENTATION-003.md#当前候选) 一致。
- 返修后 33 个非任务目录路径（23 已跟踪修改、10 未跟踪），按[既有指纹算法](IMPLEMENTATION-001.md#L35)复算 SHA-256 `7b7ad18ad433401f800aac6da850f29238cbd0596e46262e8f16915a2d0e89fd`。`master` 仍为 `9540077ad15db0ec79df5ba733545ca68f78edf1`；无暂存、提交、beta.2 标签或远程推送。
- 新增路径为 [beta 标签分类器](../../../dev/ci/classify-beta-tag.mjs)、[beta 工作流测试](../../../dev/checks/beta-workflows.test.mjs)、[身份日志测试](../../../dev/checks/peer-log-privacy.test.mjs)；其余为对既有实施差异与任务的修改。

## 三轮残余的处理

| 项 | 实际修改与理由 |
| --- | --- |
| R-004：工作流只认 beta.2 | 两项检查门禁改为在 `beta/vX.Y.Z-beta.N` push 时也运行（`[0-9]+` 数字通配加两条前导零排除）；新增[分类器](../../../dev/ci/classify-beta-tag.mjs)，仅当 `GITHUB_REF_NAME` 精确匹配 `vX.Y.Z-beta.N`（无前导零，`0` 允许）时输出固定布尔值。GHCR 与 Release 改读该输出：只有 beta 标签抑制 `latest` 别名并标预发布，稳定标签、RC 和仅含 beta 片段的名称维持原行为。运行器只把标签名当数据读取，输出固定布尔值，不把外部字符串拼进脚本。未改触发事件、权限、发布动作或任何其他发布规则。 |
| R-002 缓存键残余 | Service Worker 对同源、带 `pair_key`/`room_id`/`base64text`/`base64zip`/`share_target` 的请求按原 URL 取网，不读也不写运行期缓存；仅当应用壳（部署路径根或 `index.html`、`mode: navigate`）取网失败时，才回退读取**精确无查询串**的预缓存页面，不把带参链接写入缓存，也不跨资源回退。匹配仍使用完整请求键，未启用 `ignoreSearch`；非敏感查询的既有缓存行为不变。保留原有拒绝跟随重定向的防护，用内部类型区分，重定向不会被误当作离线而替换外壳。缓存世代 `.17` → `.18`，旧世代仍由既有激活逻辑删除。 |
| R-005 身份日志残余 | 移除广播消息原文、`peer-left` 的 peer ID、RTC 通道打开/关闭时的 peer ID 日志；本地身份定向测试在旧代码 0/2、修复后 2/2，广播仍传递改名事件、RTC 仍派发 `peer-connected`/`peer-disconnected`、`peer-left` 仍断开对应房间。 |
| 文档 | [架构](../../architecture.md#L18)记录敏感链接不进入运行期缓存与外壳回退边界；[开发说明](../../development.md#环境与命令)补充 beta 分支/标签规则与 `--sw-log-privacy` 覆盖；[部署说明](../../host-your-own.md#wispdrop-beta2-built-in-stun-list-and-ice-diagnostics)说明缓存边界与浏览器历史/服务端日志仍可能保留 URL。 |

兼容性：未改 WebSocket 协议、发现/配对、STUN 列表、镜像默认、存储模型或公共接口。缓存键行为只对上述应用参数收紧；其他资源仍按原键缓存。可回滚：撤回本轮差异即可；已发布前无数据迁移，`.18` 与旧缓存按既有世代清理。

## 自检

环境：Windows；Node 24.18.0 / npm 11.16.0；Chrome 158.0.8127.108；沿用现有依赖副本，无安装、registry 或公网 STUN/TURN 访问。HTTP/WS/CDP 仅回环，合成参数，不接触真实用户数据。

| 检查 | 结果 |
| --- | --- |
| 修复前复现 | 身份日志定向在旧代码 0/2 失败（`Broadcast:` 原文与 peer ID 出现在日志）。隔离目录把当前回归跑在 beta.1 源码/工作流上：隐私与缓存用例 25 项失败（旧缓存路径写入敏感 URL、旧日志输出 URL），beta 工作流用例 5 项失败（旧文件只精确匹配 beta.2）。失败输出不打印合成标记值。 |
| `npm run check` | 退出 0：29 JS、56 JSON、170 资源引用，0 问题。 |
| `npm run test:check` | 退出 0：66/66，含隐私 15（新增重定向不回退）、身份 2、beta 工作流 3。 |
| `npm run test:security` | 退出 0：10/10。 |
| `node --test 'dev/checks/*.test.mjs'` | 155/158，退出 1；仅未改动的 CLI 三项因 Windows 检出 CRLF 失败。隔离导出 HEAD 的 LF 原件并以 Git Bash 复跑：3/3、退出 0。 |
| `node dev/checks/browser-loopback.mjs --network-recovery --guard --stream --integrity --resume --ice-probe --sw-log-privacy` | 退出 0（83.7 s）。正常发现/transfers、断线恢复、语言、UA 守护、OPFS/ZIP、完整性、500 MiB 续传、四端点诊断通过。隐私阶段用真实同源 fetch 复核缓存未命中/更新成功/206 写入失败/网络失败四条固定日志；敏感链接仍由网络提供、未新增任何 Cache Storage 项、`caches.match` 未命中、无合成参数进入页面或 Worker 控制台；无查询串外壳仍在缓存中。 |
| `git diff --check` | 退出 0。 |

## 未验证与剩余风险

- **AC-007 未变**：未推送分支、未打 `v1.11.5-beta.2` 标签、未运行托管 CI、未构建或拉取 GHCR 镜像、无 Release。工作流的分支通配语义只在离线模型和本地测试中校验，GitHub 托管行为未验证；标签分类器已在本地按环境变量执行。
- **跨网络**：四个公网 STUN 的可达性、两张实际 Wi-Fi 下的 `srflx` 与 DataChannel 结果仍待用户实测；本轮所有 STUN 均被夹具屏蔽或为 `.invalid`。
- **缓存边界**：只覆盖同源应用参数；浏览器历史、服务端访问日志、反向代理、浏览器原生网络面板仍可能保留 URL。Safari/Firefox、移动端窄屏、已安装旧 PWA 的现场升级未验证。
- **剩余非阻断项**：`persistent-storage.js` 仍打印数字型 IndexedDB 记录键、`localization.js` 仍打印翻译键与语言代码，均非凭据、IP 或对端身份，本轮未改；如需全站日志白名单，应另立需求。

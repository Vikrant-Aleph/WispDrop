# T-0014 / IMPLEMENTATION-001｜WispDrop 品牌残留及文档一致性

- 工作区：`D:\project\WispDrop`，`master`；基准 `7fb593c05b8b8c226df7f3c55a8418e0fee67dd0`，开工时工作区干净。实施候选为 `d6cf0e4f3c26f0a2b9e6def1dd6371ce97f65839`。本报告由原轻量记录迁入，保留原有验证结果，编号补录未更改产品内容。状态及授权见 [任务入口](TASK.md)。

## 目标及实际改动

- 清理误作 WispDrop 品牌的旧名，保留真实上游归属和已使用的兼容标识。[发布工作流](../../../.github/workflows/zip-release.yml)为未来标签构建 `wispdrop-cli.zip`，新入口 [wispdrop](../../../pairdrop-cli/wispdrop) 和旧入口 [pairdrop](../../../pairdrop-cli/pairdrop) 共用原 `.pairdrop-cli-config`；不迁移、不改写已有配置。现有 Windows/Linux 包装脚本保留；新 Windows「发送到」快捷方式只改显示文件名，仍需设置本地目标。CLI 发目录时的内层压缩包改用 `_wispdrop.zip`，网页多文件下载统一为 `WispDrop_files_YYYYMMDD_HHMM.zip`，普通单文件保留发送方文件名。
- [静态页面](../../../public/index.html)与 [Service Worker](../../../public/service-worker.js)同步提升应用壳代号至 `1.12.3-wispdrop.2`，让现有更新机制取到新脚本；缓存前缀、清理策略、存储名、PWA 身份、传输和信令协议不改。翻译缺项时区分 WispDrop 贡献入口与上游 Weblate 参考，不改回退、翻译键或隐私处理。
- [npm 包元数据](../../../package.json)和[锁文件](../../../package-lock.json)的根包名改为 `wispdrop`；作者、许可、版本、依赖树和命令入口不变。Docker 构建检查的本地 tag、可读调试标题、开发证书展示字段及 TURN 示例展示名使用 WispDrop；Compose 服务/容器名、Nginx、证书路径和参数保留。未改 GHCR 镜像地址。
- [简中使用指南](../../how-to.md)和[英文使用指南](../../how-to.en.md)互链，README 直达对应语言，保留旧指南章节入口。[FAQ](../../faq.md)的八个原本展开的问题采用现有默认折叠格式。同步说明新旧 CLI 用法、实际 Node/Docker STUN 默认值及部署文档入口；问题模板不再预填旧版本。FAQ 仍为简体中文，英语入口注明语言。

## 验证

在 Windows、Node 24.18.0、npm 11.16.0 上执行：

| 命令／入口 | 实际结果 |
| --- | --- |
| `npm run check` | 退出 0；30 JS、56 JSON、169 资源引用、111 i18n 绑定，0 问题。 |
| `npm run test:check` | 退出 0，134/134；含 4 项双语入口、指南旧锚与 FAQ 折叠检查、发布归档名称及缓存代号回归。改前基线 129/129。 |
| `node --test dev/checks/receive-ui.test.mjs dev/checks/opfs-download-worker.test.mjs dev/checks/loopback-start.test.mjs` | 退出 0，30/30；检查多文件 ZIP 名、原始单文件名和本机服务的 HTTP/WS 启动及 RTC 配置。 |
| `npm run test:security` | 退出 0，10/10（本机合成回环）。 |
| `node --test dev/checks/cli-instance.test.mjs dev/checks/release-tags.test.mjs`（`WISPDROP_BASH` 指向 Git Bash） | 退出 0，10/10；新旧命令共用配置、仍拦截未确认的旧上游默认值，目录归档命名和发布配置匹配。 |
| 离线 CLI 打包（临时目录，`tar -a -cf wispdrop-cli.zip ...`） | 退出 0；核对 ZIP 的根级新旧命令、改名快捷方式、许可与 `SOURCE`，解包后两条 `--help` 均退出 0。用 bsdtar 替身生成可检查的目录发送 ZIP，解包验证内层 `_wispdrop.zip` 及内容。验证二进制快捷方式改名前后 Git 内容哈希一致。 |
| 使用指南与 FAQ 本地链接核对 | 从 HEAD 提取原指南的标题锚，逐个验证新简中指南保留；三份文档的相对链接和锚点可解析，24 个 FAQ 答案默认折叠。 |
| Git for Windows OpenSSL（临时目录，`openssl req` / `x509` / `verify`）；镜像与 Compose 默认值静态核对 | `openssl verify` 通过；组织为 WispDrop、开发 CA 为 `wispdrop-CA`，SAN 仍为 `DNS:localhost`，未安装信任。镜像四端点、标准与开发 Compose 覆盖为单 STUN、coturn Compose 显式配置的路径与说明一致。 |
| `node dev/checks/browser-loopback.mjs --stream` | 退出 0；Chrome 158 同机互传文字、单文件和 51 MiB 批次；浏览器实际 ZIP 建议文件名符合新格式，ZIP 条目及 SHA-256 核对通过。 |
| `node dev/checks/pwa-shell-upgrade.mjs --old-ref v1.12.2` | 退出 0；Chrome 中旧页等待、激活、85 项新预缓存、离线和门控回退通过。测试工具要求新旧之间有样式改动，因此使用可适用的 `v1.12.2`；对 `.1` 的旧缓存清理另由静态/VM 用例覆盖。 |
| `node dev/checks/browser-loopback.mjs --sw-log-privacy` | 退出 0；真实浏览器检查新缓存代号和敏感链接不落 Cache Storage。 |

另对照已归档 [T-0006 测试](../T-0006-about-links/tests/about-links.test.mjs)：其历史断言不属于现行门禁；对 HEAD 临时导出运行退出 1（4/8），候选退出 1（5/8），逐项比对没有新增失败，已知陈旧断言不改写。Git 工作区与 HEAD 对照核实根许可、依赖解析、部署和存储契约未改。

## 保留与待确认

- 历史正式发行的版本级 `pairdrop-cli.zip` 链接、署名、第三方说明和历史证据保持原样。未来新标签使用新资产名；仓库未发现旧 `releases/latest/download/pairdrop-cli.zip` 使用者，无法确认外部自动化是否引用该浮动地址。此类引用须改用新名，或固定到已有旧标签。
- 旧 `pairdrop` 命令/脚本、CLI 配置文件、已有存储和 Compose 标识保留。未改业务默认值；仓库内无 npm 发布命令，外部同名包或自建发布不在核验范围。
- 本轮不发布 GitHub 资产、不构建/部署真实 Docker 镜像，也不验证 Windows Explorer、Nautilus、移动安装或 GitHub Markdown 在线渲染。离线归档不是 Ubuntu 上实际 Action 运行结果；它的精确压缩字节和排除规则仍待托管验证。

## 候选核对

提交前 `git diff --check` 及提交时 `git diff --cached --check` 均退出 0（Git for Windows 提示部分 LF 换行转换）。以下为编号补录前的原工作区快照，不作为提交后的复算命令：原轻量记录以外共 36 路径：32 修改、1 删除、3 新增（快捷方式在未暂存列表中显示为删除与新增）。内容指纹为 `51d66b21ed467ba93a8a8a4a33d3eeda1cacd8c1cfacc4c61c82ca543fa2e21f`：取 `git status --porcelain=v1 -z --untracked-files=all --no-renames` 的非空记录，排除此任务文件，将原始记录按字节排序；依次写入每条原始记录和 NUL、非删除项另接对应工作区文件的原始字节 SHA-256（二进制 32 字节），最后对拼接结果取 SHA-256。不同 Git 换行设置下需比较内容而不直接沿用此工作区指纹。

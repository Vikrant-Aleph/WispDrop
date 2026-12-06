# 文件信号图标预览与对外身份核对

2026-12-06（Asia/Shanghai）｜主开发 Agent。本轮目标：另给一款图标，沿用用户先确认再接入的要求；纠正现行入口里把 WispDrop 当成上游 PairDrop，或混淆自托管与正式公网发布的内容。自检已完成；图标待确认。未提交、合并、推送、打标签或部署。

## 本轮修改

- [文件信号 SVG](wispdrop-file-signal.svg)与 [256 px 预览](wispdrop-file-signal.png)仅在任务目录。以折角纸页代表文件，以右上的两道弧线代表无线发送，与[上一版广播预览](../wispdrop-broadcast-icon/wispdrop-broadcast.svg)区分。现用主 SVG 和 8 个 PNG 变体与前轮指纹一致；网站、PWA 和通知仍用原图。
- [README](../../../README.md#project-status)明确独立维护、继承来源和公网服务尚未正式推出，`pairdrop.net` 只是上游。更新 [FAQ](../../faq.md)、[操作说明](../../how-to.md)、[部署说明](../../host-your-own.md)与[技术文档](../../technical-documentation.md)，撤下 FAQ 中显示 `Publisher: pairdrop.net` 的旧安装图引用，把继承的快捷方式、下载示例、外部信令或中继与 WispDrop 已提供的入口分开；公开部署不应照用本机调试、证书或隐私保证。旧文档截图只留作历史素材，不用于当前安装说明或站点静态入口。
- [CLI](../../../pairdrop-cli/pairdrop)读现有 `DOMAIN` 并保留 `-d`、旧命令名、包装脚本和传输参数。未配置时，无参或发送命令会在打开浏览器、处理文件或剪贴板前退出；帮助不写配置。[示例配置](../../../pairdrop-cli/.pairdrop-cli-config.example)用回环作为示例，不假定公网域名。旧 `.pairdrop-cli-config` 不自动覆盖；若之前隐式生成的是上游地址，用户须显式改设。CLI 帮助中的 `v1.10.4` 明确为上游基线。
- [标准 Compose](../../../docker-compose.yml)与 [coturn Compose](../../../docker-compose-coturn.yml)构建本工作区的 WispDrop，不再拉 LinuxServer 的 PairDrop。它们及[开发 Compose](../../../docker-compose-dev.yml)不再宣称 `PUID/PGID` 生效（本镜像没有这种入口）。保留 Service 名 `pairdrop`、Web 回环映射、代理设置以及 coturn 的端口、挂载和镜像。重新运行原来用上游镜像的 Compose 项目会使用本源码镜像，未执行切换或容器启动。
- [网页](../../../public/index.html#L726-L737)把关于页 `1.11.3` 标成 PairDrop 基线，保留原作者；简中／港繁 GitHub 提示只描述链接，不为未核验的仓库可见性背书。启动日志和信令 URL 示例调整为 WispDrop 或示例域名，未改变信令默认同站点和路由。缓存代 `.11` → `.12`。保留上游 Weblate 归属、根许可证、内部 npm／缓存／命令标识和发布触发器。

## 验证

| 命令／入口 | 实际结果 |
| --- | --- |
| `npm run check`；`npm run test:check` | 通过，28 JS、56 JSON、170 条资源引用、0 问题；24/24 单测。 |
| Git Bash `bash -n ./pairdrop-cli/pairdrop`；`node --test dev/checks/cli-instance.test.mjs dev/checks/opfs-download-worker.test.mjs docs/tasks/T-0006-about-links/tests/about-links.test.mjs dev/checks/loopback-start.test.mjs`，Windows 设置 `WISPDROP_BASH` 为本机 Git Bash | 通过，23/23。用临时目录和替身浏览器复现旧版在 `--help` 时创建上游地址（新专项基线 1/2），修复后验证无配置拦截、已配置地址不迁移、无效 `-d` 不覆盖，文本仍走原协议参数；没有打开真实站点。定稿后再次运行文档身份专项为 8/8。 |
| 临时 CDP 探针 `node node_modules/.wispdrop-identity-browser.mjs`（不入库） | Chrome 158、本机 Express 与 WS，隔离 profile、仅回环。以 `.11` 夹具模拟旧关于页与语言，确认 `.12` 替换缓存后加载 PairDrop 基线和两种中文新提示；原作者元数据和网页 Logo 保留，`/config` 仍默认本站信令。预览 PNG 也经 Chrome 从 SVG 渲染后独立查看。 |
| Compose、链接与 Git 自检 | 通过：3 份 Compose 对照 Git HEAD 逐项比对，除预期的镜像来源、无效 UID/GID 注释项和相关文档指针外，端口/挂载等不变；核对 69 条仓库内文档链接；核对 9 个现用图标指纹；`git diff --check` 通过（仅 LF/CRLF 提示）。测试环境无 Docker CLI，仅文本比对，未运行 `docker compose config`、构建、启动或发版。 |

## 仍需确认的事项

- 新图标需要用户确认后再接入。现有多文件下载默认名 `PairDrop_files_…` 是用户可见的兼容输出，不能只按内部名字处理；此次未改名，若改需确认是否允许改变下载文件名。已有用户配置和历史任务不做批量迁移。
- README／发布元数据指向预期的 WispDrop 仓库，本地 Git `origin` 仍记录为维护方旧仓库名。未联网确认重定向、公开可见性、FAQ 分支、正式域名或部署；未改 Git 远程。匹配标签实际触发镜像/CLI 发布，不等同于网站上线。正式候选、许可与对应源码入口、代理/TLS/隐私告知及运营产物须按[公网发布步骤](../../development.md#公开网站发布前核对)另行核验。两位只读 Agent 协助核对现行入口与发布路径，未实施或给出正式验收。

## 工作区和候选

`D:\project\WispDrop` / `master`，HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`。保留 T-0006 和前两轮的未提交差异；以下为本轮触及路径的 `git hash-object`，共享文件含进入本轮时的差异，不含本记录。其他 worktree/分支不会自动取得本候选。

```text
5e27d52b4241f27cc36f13943f565b4243599edc  README.md
64db8854be658ddb400b04ef110ce5eaf94b83e0  dev/checks/opfs-download-worker.test.mjs
d64f9f14f2e24ff271a64ce87d39d71e801b11e4  dev/checks/cli-instance.test.mjs
5150455ed21ee721245a8de5adf0ad707258366a  docker-compose.yml
d8b49d2f441d8e92d77890f0c9d0d113a9c6138c  docker-compose-coturn.yml
defc2f33de00058af08582a6e6704fb60f382e80  docker-compose-dev.yml
ef609efcd63d1b1862b2b5148c1eb261907d8f8c  docs/development.md
4ffb3cd98f0b1fc497360d143d1d9c49f1e809a6  docs/faq.md
674f18bacd6594762f9ca09976abd20fdc9be384  docs/host-your-own.md
6c6b40d16dcc9c8edcb91ef763b39caa444c449d  docs/how-to.md
cd5241c74e47f78113ca8ead307a7b90cc5e1901  docs/technical-documentation.md
78b6cdb6f8083cdaaa17cf9ec06146db891b37a4  pairdrop-cli/.pairdrop-cli-config.example
536a61f6d6548557eac29ce9c5d9930f65529553  pairdrop-cli/pairdrop
3a530030bd7246cb019e1d740cc3229e6be3b9b5  public/index.html
4373b92f9d7793fac48baf89f5d37e02136fbd76  public/lang/zh-CN.json
6cc6eca3eec954d8726c139402554813c2413b53  public/lang/zh-HK.json
0f9efab09fd4360382feefc6dfae6d59cc1ca039  public/scripts/localization.js
b9106b807182e50eb0b045b2827e674a81d6320a  public/service-worker.js
e8aad4e8dc48c78bd603f8950efb73e5ae5c075b  server/index.js
2f12689a6afb13a4002810f3e96ead67bec4dda8  docs/tasks/wispdrop-public-identity/wispdrop-file-signal.png
620e7d1ec1b11e702b2b3a0d4a6c6bfbe4a5dfed  docs/tasks/wispdrop-public-identity/wispdrop-file-signal.svg
```

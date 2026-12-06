# 第三方声明与对应源码获取

本文件随 WispDrop 的分发产物（容器镜像与 `pairdrop-cli` 压缩包）提供，作为许可证与第三方组件通知的入口。本文不是法律意见；发布前由发布负责人复核。

## 项目许可与上游溯源

- WispDrop 是 [PairDrop](https://github.com/schlagmichdoch/PairDrop) 的二次开发分支，整体按 **GNU General Public License v3.0**（SPDX：`GPL-3.0-only`）发布；根 [`LICENSE`](LICENSE) 为上游原文，未做任何修改。`GPL-3.0-only` 是对现有许可证文本的保守标读：`LICENSE` 中的 “or any later version” 同时出现在第 14 条正文与附录 “How to Apply These Terms” 模板中，两处都是 GPL 文本自身，本项目并未另行声明采用 or-later。
- 保留原作者与贡献者署名、上游仓库溯源，以及仍分发组件的版权和许可声明。见 [网页入口](public/index.html)、[服务端署名](server/helper.js)与 [README](README.md)。已替换或移除素材的原有声明仍可在 Git 历史中查阅。
- 本仓库：<https://github.com/Vikrant-Aleph/WispDrop>。上游：<https://github.com/schlagmichdoch/PairDrop>。

## 对应源码的获取

- 容器镜像与 CLI 压缩包必须由已发布到上述本仓库的 **commit/tag** 构建；镜像带 `org.opencontainers.image.source` 与 `org.opencontainers.image.revision` 标签（后者由 `docker/metadata-action` 在标签构建时生成），CLI 压缩包内附本文件、根 `LICENSE` 以及记录仓库、标签和 commit 的 `SOURCE` 文件。
- 获取方式：按产物中记录的 commit 或 tag，在本仓库检出同源代码；GPL 要求的“对应源码”为本项目在该 commit 的完整源码，包含构建镜像与 CLI 所需的全部脚本。第三方运行时依赖的源码见下节各自的许可与上游地址。
- 源码候选与实际网站、镜像及 CLI 产物分别核验；任何未绑定 commit/tag 的构建物都不得声称对应已验证候选。公开网站也会把 JS 与素材交付给访客。部署时须让访客能从站点找到该版本的许可、第三方声明及对应源码；从未登录窗口验证链接，并确认源码可还原实际发布版本，不要只链接上游或浮动分支。

## 随 `public/` 分发的内置组件

| 组件 | 许可 | 许可文本 / 声明位置 | 版权与上游 |
| --- | --- | --- | --- |
| Open Sans | SIL OFL 1.1 | `public/fonts/OpenSans/OFL.txt`（已随镜像分发） | The Open Sans Project Authors，<https://github.com/googlefonts/opensans> |
| zip.js | BSD-3-Clause | [`licenses/BSD_3-Clause-zip-js`](licenses/BSD_3-Clause-zip-js) | Gildas Lormeau，<https://gildas-lormeau.github.io/zip.js/> |
| js-sha256 v0.11.1 | MIT | [随浏览器脚本分发的许可](public/scripts/vendor/sha256.LICENSE.txt) | Chen, Yi-Cyuan；[固定版本原始源码](https://github.com/emn178/js-sha256/blob/v0.11.1/src/sha256.js) |
| NoSleep.js | MIT | [`licenses/MIT-NoSleep`](licenses/MIT-NoSleep) | Rich Tibbett，<https://github.com/richtr/NoSleep.js> |
| qrcode-svg | MIT | [`licenses/MIT-qrcode-svg`](licenses/MIT-qrcode-svg) | papnkukn，<https://github.com/papnkukn/qrcode-svg> |
| cyrb53 | Public domain（保留署名注释） | [服务端署名](server/helper.js) | bryc，<https://github.com/bryc/code> |
| Font Awesome Free 图标 | SVG 图标 CC BY 4.0 | 版权注释保留在[网页入口](public/index.html)各对应 `<symbol>` | Fonticons, Inc.，<https://fontawesome.com/license/free> |

**旧版素材：** 标为 Font Awesome Pro 的 6 个 SVG 和许可注释有歧义的语言图标已换成本分支绘制的图形，原图的授权没有被推定为有效。发布候选也不再提供上游安装截图及闲置旧标志文件。HEIC/HEIF 缩略图转换此前已停用；本分支移除了仍在分发的 heic2any/libheif 捆绑文件，不影响原文件发送。[heic2any 的 MIT 文本](licenses/MIT-heic2any)由仓库保留作溯源。不要将这些变更理解为旧提交、旧镜像或其他继承素材已完成授权核验。

## 运行时依赖（镜像内 `npm ci` 安装）

镜像在构建阶段安装锁定依赖，各包目录内的 `LICENSE` 文件随镜像保留。当前锁定版本（见 `package-lock.json`）：

| 包 | 锁定版本 | 许可 |
| --- | --- | --- |
| express | 4.22.3 | MIT |
| express-rate-limit | 7.5.1 | MIT |
| ua-parser-js | 1.0.41 | MIT |
| unique-names-generator | 4.7.1 | MIT |
| ws | 8.23.0 | MIT |

其间接依赖同样以 MIT/ISC/BSD/Apache-2.0 等宽松许可发布；版本与解析结果以 `package-lock.json` 为准。若后续新增或升级依赖，须重新核对本表。
# 第三方声明与对应源码获取

本文件随 WispDrop 的分发产物（容器镜像与 `pairdrop-cli` 压缩包）提供，作为许可证与第三方组件通知的入口。本文不是法律意见；发布前由发布负责人复核。

## 项目许可与上游溯源

- WispDrop 是 [PairDrop](https://github.com/schlagmichdoch/PairDrop) 的二次开发分支，整体按 **GNU General Public License v3.0**（SPDX：`GPL-3.0-only`）发布；根 [`LICENSE`](LICENSE) 为上游原文，未做任何修改。`GPL-3.0-only` 是对现有许可证文本的保守标读：`LICENSE` 中的 “or any later version” 同时出现在第 14 条正文与附录 “How to Apply These Terms” 模板中，两处都是 GPL 文本自身，本项目并未另行声明采用 or-later。
- 原作者与贡献者署名、版权注释、上游仓库链接与内联图标版权声明全部保留，详见 `public/index.html`、`server/helper.js` 和 `README.md`。修改记录来自本分支，不覆盖上游署名。
- 本仓库：<https://github.com/Vikrant-Aleph/PairDrop>。上游：<https://github.com/schlagmichdoch/PairDrop>。

## 对应源码的获取

- 容器镜像与 CLI 压缩包必须由已发布到上述本仓库的 **commit/tag** 构建；镜像带 `org.opencontainers.image.source` 与 `org.opencontainers.image.revision` 标签（后者由 `docker/metadata-action` 在标签构建时生成），CLI 压缩包内附本文件、根 `LICENSE` 以及记录仓库、标签和 commit 的 `SOURCE` 文件。
- 获取方式：按产物中记录的 commit 或 tag，在本仓库检出同源代码；GPL 要求的“对应源码”为本项目在该 commit 的完整源码，包含构建镜像与 CLI 所需的全部脚本。第三方运行时依赖的源码见下节各自的许可与上游地址。
- 截至本文件编写时，本分支尚未提交、未打标签，也没有实际镜像或 CLI 产物；任何未绑定 commit/tag 的构建物都不得声称为候选版本。发布前须由发布负责人在本仓库的 `docs/development.md`（“CI、候选与发布”一节）重新核对；该文档不随镜像或 CLI 归档分发，因此本文件不链接产物内不存在的路径。

## 随 `public/` 分发的内置组件

| 组件 | 许可 | 许可文本 / 声明位置 | 版权与上游 |
| --- | --- | --- | --- |
| Open Sans | SIL OFL 1.1 | `public/fonts/OpenSans/OFL.txt`（已随镜像分发） | The Open Sans Project Authors，<https://github.com/googlefonts/opensans> |
| zip.js | BSD-3-Clause | [`licenses/BSD_3-Clause-zip-js`](licenses/BSD_3-Clause-zip-js) | Gildas Lormeau，<https://gildas-lormeau.github.io/zip.js/> |
| js-sha256 v0.11.1 | MIT | [随浏览器脚本分发的许可](public/scripts/vendor/sha256.LICENSE.txt) | Chen, Yi-Cyuan；[固定版本原始源码](https://github.com/emn178/js-sha256/blob/v0.11.1/src/sha256.js) |
| NoSleep.js | MIT | [`licenses/MIT-NoSleep`](licenses/MIT-NoSleep) | Rich Tibbett，<https://github.com/richtr/NoSleep.js> |
| heic2any | MIT | [`licenses/MIT-heic2any`](licenses/MIT-heic2any) | Alex Corvi，<https://github.com/alexcorvi/heic2any> |
| qrcode-svg | MIT | [`licenses/MIT-qrcode-svg`](licenses/MIT-qrcode-svg) | papnkukn，<https://github.com/papnkukn/qrcode-svg> |
| cyrb53 | Public domain（保留署名注释） | `server/helper.js` 顶部注释 | bryc，<https://github.com/bryc/code> |
| Font Awesome Free 图标 | 图标 CC BY 4.0；字体 SIL OFL 1.1 | 版权注释保留在 `public/index.html` 各 `<symbol>` | Fonticons, Inc.，<https://fontawesome.com/license/free> |
| Font Awesome **Pro** 图标 | 商业许可，**未核实** | 版权注释保留在 `public/index.html`；仓库未附授权证明 | Fonticons, Inc.，<https://fontawesome.com/license> — **待确认** |

**待确认（发布阻断项）：** `icon-theme-auto`、`icon-theme-light`、`edit-pair-devices-icon`、`edit-pen-icon`、`public-room-icon`、`pair-device-icon` 标注为 Font Awesome Pro 6.x。GPL 项目公开分发这些图形需要可证明的 Pro 授权，或改用 Font Awesome Free 图标/自有素材。本仓库当前没有可核实的授权记录，因此不得以“已合规”声明发布。

**待确认（对应源码）：** `public/scripts/libs/heic2any.min.js` 内含 `libheif` 解码器（包内可见 `libheif` 符号）。上游 heic2any 以 MIT 发布，但其捆绑的 libheif 采用 LGPL-3.0；本仓库未附该许可文本或源码获取说明。公开分发前须补充该许可与源码提供方式，或移除 HEIC 转换能力。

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
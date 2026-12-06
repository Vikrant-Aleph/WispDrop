# WispDrop 图标、README 与上线许可初查

2026-12-06（Asia/Shanghai）｜轻量自检完成，未提交、未集成、未发布。目标：替换运行入口的旧 Wi-Fi 图标，说明 WispDrop 相对分叉基线的改动，查清目前能从仓库确认的上线权利风险。

## 修改和范围

- [SVG 源图](../../public/images/wispdrop.svg)用两条反向弧形箭头表现设备之间互传，不沿用旧图案路径，也不引入外部素材。网页[页脚和关于页](../../public/index.html)与 [README](../../README.md)直接使用 SVG；现有标签页、通知、PWA、Apple 触屏、Windows 磁贴和社交预览继续使用各自原有路径、尺寸和 PNG 格式。8 张 PNG 从同一 SVG 渲染，maskable 与 Apple 触屏图使用满底色版本，通知版保留提示点。移除了旧 Logo 专用的内联图形和渐变样式。
- [Service Worker](../../public/service-worker.js)在保留原策略的前提下加入 SVG 预缓存，缓存代从工作区已有 `.9` 升至 `.10`，避免已缓存页面长期沿用旧图。没有改动通知行为、清单、传输、配置或用户数据。PWA 截图和其他历史素材未替换；例如[安装预览截图](../../public/images/pairdrop_screenshot_mobile_1.png)仍显示旧图案。
- README 以本地 Git 所见 PairDrop 1.11.3 分叉点 `372814cf19d13dcc77300b23f4ff9f638458bb42` 为比较对象，区分继承功能与本分支的流式收发、增量校验、续传／保存重试、信令约束和内嵌浏览器提示，保留对应源码、上游谱系和署名。不以最新上游或生产部署为比较依据。

## 验证

| 命令／入口 | 实际结果 |
| --- | --- |
| `npm run check` | 最终通过，29 JS、56 JSON、180 条资源引用，0 问题。初跑在原 Windows 沙箱下因子进程管道 `EPERM` 无法完成；会话切换权限后原命令通过，没有修改门禁或跳过检查。 |
| `npm run test:check` | 最终通过，24/24。原沙箱中带尾部 `--test-isolation=none` 的一次试跑未生效，启动两个测试文件时 `EPERM`；最终使用原命令。 |
| `node --test dev/checks/opfs-download-worker.test.mjs docs/tasks/T-0006-about-links/tests/about-links.test.mjs dev/checks/loopback-start.test.mjs` | 通过，21/21。覆盖新增的 SVG 预缓存断言、原有 OPFS 路由与下载单测、关于页和 README 身份约束、实际 Node 启动和回环 WS 心跳。 |
| 临时 CDP 探针 `node node_modules/.wispdrop-brand-check.mjs`（另以 `--generate` 渲染 PNG，`--upgrade` 测升级；临时脚本不进仓库） | Chrome 158.0.8127.108 通过。仅回环、临时 profile、无外部 ICE；实际 HTTP 校验 SVG MIME、4 个清单图标的规格、8 张 PNG 的响应与重渲染字节。页脚和关于页以 80/96 px 加载 SVG，切换普通／通知 favicon 后可还原，断网刷新仍加载 SVG。用前一缓存名 `.9` 配上 Git 基线旧页面与旧 favicon 做夹具，确认旧图已缓存、`.10` 接管并清除旧缓存，刷新显示新图；不是实际已安装 PWA 升级验证。初次渲染探针直接导航 SVG 等待超时，改用应用页面生成后通过。 |
| `git diff --check`；`git diff --exit-code 372814c -- LICENSE`；README 本地路径及第三方标记检查 | 通过。README 在 Git 的 LF/CRLF 策略下有换行提示，无空白错误。根许可证与分叉点一致，清单和包元数据未变；本地文档与图片目标存在，页面仍有 6 条 Font Awesome Pro 版权注释，HEIC 包仍有 `libheif` 标识。 |

本轮未验证 Safari/iOS、Android 桌面或已安装 PWA 的系统级图标刷新，也未运行 Docker/CLI 构建、远程 OG 抓取或生产验证。本项目无独立前端构建，回环服务提供的就是实际静态入口。

## 上线权利判断（非法律意见）

- **GPL 二次开发本身并不当然侵权。** [GPL v3 第 4–6 条](../../LICENSE#L195-L286)允许在其条件下修改和分发；保留版权与许可通知、标明修改和相关日期，并按产物与分发方式提供对应源码。仅让用户通过网络使用服务、未交付服务器程序副本，与向浏览器发送前端代码、发布镜像或 CLI 并不相同。公开网页仍在交付前端 JS/资源；应核对部署版本的前端通知和源码获取方式，不能用历史上游链接替代部署版本的对应源码。镜像与 CLI 应绑定实际的公开 commit/tag 并具备可用的对应源码入口。当前未核对正式候选、产物和许可发布方式；`GPL-3.0-only` 仍沿用仓库的保守标注，未作最终权利判断。
- **上线前仍有两项已知阻断。** [第三方声明](../../THIRD-PARTY-NOTICES.md#L17-L33)列出仍内联在公开页面的 6 个 Font Awesome Pro 图标，仓库没有可核实的适用授权；需证实允许计划中的发布方式，或换掉。HEIC 转换包内的 libheif 不因外层 heic2any 标注 MIT 就免除自身 LGPL 义务；实际捆绑版本、适用文本、对应源码及具体义务未核实，需确认并履行或从发布候选中移除。以上均未在本次图标任务中处理，不能据此断言已经侵权，也不能宣称发布已合规。
- **商标及旧资产另核。** 新图未复制旧主标，但未作 `WispDrop` 名称或新图在目标地区／类别的商标检索。GPL 不等同于商标授权；PairDrop／Snapdrop 的引用应保持溯源用途，不暗示背书。仍随站点提供的旧截图和遗留图稿的来源与使用条件待确认，未作全仓授权审计。拟发布仓库 URL 来自此前用户指定值；本机 `origin` 仍为旧仓库名，本轮未联网核验。

## 工作区和候选

`D:\project\WispDrop`，`master`，HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`。保留进入任务时已有的未提交改动（含 T-0006）；共享的 README、页面和 Worker 相关文件按当前工作区做增量修改，不重写已归档的历史证据。以下为 `git hash-object -- <path>` 对本轮更改路径的有效候选指纹（共享文件含既有差异，不含本记录），不能从其他分支或 worktree 自动取得。

```text
393d4628729ae11d369770a2c32af395c9121720  dev/checks/opfs-download-worker.test.mjs
5d9371547c35b56f984efc90ccdbb0d60320e5f7  public/images/android-chrome-192x192.png
ea984ad925adaf500dae41f9a4d9b067b372b6bf  public/images/android-chrome-192x192-maskable.png
e9e5ec8ba9b2ec59ee8dc99785789ed646fd4122  public/images/android-chrome-512x512.png
1fa81108c13d233e9d2d85cbb4aa26b1727a75c6  public/images/android-chrome-512x512-maskable.png
599577a7fcb7543f439957a13177dfa6415fd184  public/images/apple-touch-icon.png
7f7809e3b93ed25b0a4b0fac16567d0248fbb70d  public/images/favicon-96x96.png
79f230b20517de71d7978709f48acd170ecc38c0  public/images/favicon-96x96-notification.png
86dee012e8ac1b724bd1a7a3de01bd8b39fb7a13  public/images/mstile-150x150.png
fc13159ba3330f03442f027ef2d013e0046188b4  public/images/wispdrop.svg
3766b1f91a25fa11b964d19209cdb293f9a6495d  public/index.html
e74d1e6bdfa3d4d26496b400931797214f820e88  public/service-worker.js
b560ef20bfe6479f778026c4a1d91a7b13378130  public/styles/styles-main.css
ca6f8cb4756ee8027c1dc85774d2d23e16e9a775  README.md
```

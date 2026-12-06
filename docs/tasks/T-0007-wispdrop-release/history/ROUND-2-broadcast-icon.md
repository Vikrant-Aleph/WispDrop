# 广播图标预览与公开分发清理

2026-12-06（Asia/Shanghai）｜主开发 Agent。授权范围：先给出广播语义的新图标供确认，确认前不接入；另处理[前轮记录](../TASK-wispdrop-icon-readme.md)中的公开分发问题。本轮只处理静态素材、未使用的解码包及必要缓存更新，未改传输、信令、数据或发布配置。清理已本地自检；新主图标待确认；未提交、未发布。

## 实际修改

- [广播图标 SVG](wispdrop-broadcast.svg)与 [PNG 预览](wispdrop-broadcast.png)仅位于任务目录，未用作任何产品图标。蓝底、水滴发射源和左右两层弧形波纹保留广播语义，未复用 PairDrop 路径。[现用主图标](../../../public/images/wispdrop.svg)及 8 个 PNG 变体的 Git 指纹与前轮一致。
- [页面 SVG 库](../../../public/index.html)里的 6 个 Font Awesome Pro 图形，及标为 Free 但注释又写商业许可的语言图标，换成自行绘制的几何图形。保留 `<symbol>` ID、使用位置和交互；保留仍分发素材的原版权声明。旧图及旧声明仍在 Git 历史中。
- [PWA 清单](../../../public/manifest.json)仅去掉可选 `screenshots`，从公开静态目录撤下 8 张旧安装截图、2 个闲置旧标志 PNG、旧 Safari 图标与 Sketch 文件。影响：部分浏览器安装时不再显示旧截图；清单名称、四个图标、入口、显示模式和系统分享参数不变。未删除历史文档或改写 Git 历史。
- heic2any/libheif 解码包原由 [启动脚本](../../../public/scripts/main.js)加载并被 [Service Worker](../../../public/service-worker.js)预缓存；[缩略图分支](../../../public/scripts/util.js)在调用前已拒绝 HEIC/HEIF 转换。Git `86d1aa3` 只证明继承了相同捆绑文件，不能证明解码器版本及对应源码。本轮移除包、动态加载和预缓存项，删除已注释的调用，保留缩略图回退和原文件收发。缓存代从 `.10` 升至 `.11`，沿用旧缓存清理机制。[原许可文本](../../../licenses/MIT-heic2any)保留作溯源。
- 更新[第三方声明](../../../THIRD-PARTY-NOTICES.md)、[README](../../../README.md)和[公开网站发布核对](../../development.md#公开网站发布前核对)；未修改根许可证及包许可字段。

## 验证

| 命令／入口 | 实际结果 |
| --- | --- |
| Chrome 158 无头渲染 SVG | 已检查完整 256×256 PNG。首次直接导航 SVG 截图因视口最小宽度被裁切，第二次本地临时 HTML 导航未成功；最后通过固定尺寸 HTML 嵌入 SVG 后渲染并读取 PNG，预览完整。 |
| `npm run check`；`npm run test:check` | 最终通过：28 JS、56 JSON、170 条资源引用，0 问题；24/24 单测。中途门禁发现解码包残留于预缓存，删掉该引用后通过。 |
| `node --test dev/checks/transfer-flow.test.mjs dev/checks/opfs-download-worker.test.mjs docs/tasks/T-0006-about-links/tests/about-links.test.mjs dev/checks/loopback-start.test.mjs` | 最终 38/38；此前遗漏预缓存声明时 37/38。新增 HEIC/HEIF 回归先在移除解码包前通过，移除后复验缩略图拒绝、文件名／MIME 保留和发送字节相同。README 定稿后重跑 T-0006 专项，8/8。 |
| 临时 CDP 探针 `node node_modules/.wispdrop-release-check.mjs`（不进仓库） | 实际 Express/Chrome 158 本机回环，隔离 profile 和 ICE。`.10` 夹具确实缓存了旧解码包和旧截图；`.11` 激活后删除旧缓存，刷新不加载解码包。旧素材和预览 SVG 的探测 URL 未直接提供文件（默认回根 301）；7 个替换按钮仍指向原来的符号 ID。Chrome 安装性检查无错误，离线刷新正常。第一次探针的 CSS 选择器转义失败，调整探针后通过。未实测手机安装体验。 |
| `git diff --check`；`git diff --exit-code 372814c -- LICENSE`；清单和图标指纹校验 | 通过（Git 的 README LF/CRLF 提示没有造成空白错误）；清单只删除截图项，9 个现用主图标文件字节未改，根许可证一致。 |

## 未决与发布边界

- 请用户确认是否采用上述广播图标；批准后才改产品入口、生成对应 PNG 和重新验证 PWA，必要时补自制安装截图。
- 已从这份候选撤除已知高风险的静态组件，不能据此宣称项目整体或旧发布已合规。目标地区/服务类别及商标检索、最终域名和发布版本、实际站点可访问的许可和对应源码入口、Docker/CLI 产物及历史缓存/CDN 尚未在真实发布环境核验。文档里的历史素材、已分发版本与完整 Git 历史不是本次清理对象。实际发版前按发布核对执行；这不授权部署、推送或清理远程。

## 工作区及候选

`D:\project\WispDrop` / `master`，HEAD `172f18dae66921d2c7f04580fba3ae79c24034c7`。保留前序未提交差异，无跨 worktree 自动共享。下列为本轮重写/新增路径的 `git hash-object`，不含本记录。已删除路径是 `public/images/` 下的 `pairdrop_screenshot_mobile_1.png` 至 `_8.png`、`logo_blue_512x512.png`、`logo_transparent_white_512x512.png`、`safari-pinned-tab.svg`、`snapdrop-graphics.sketch`，以及 `public/scripts/libs/heic2any.min.js`；移除前各文件与上述 HEAD 一致。

```text
3f7014307f3c7b21e2bbd8473150d9fdb12daf4d  README.md
235004503371159423879decb6835140b6a3c3b1  THIRD-PARTY-NOTICES.md
a8048d4c14f00f42707bb7e80aa01b139b4e89f1  docs/development.md
73a17c3735252659f17468d7ecfa15eff3db91af  dev/checks/opfs-download-worker.test.mjs
4aec2ebadd10402f10217223126c5e67eda64b17  dev/checks/transfer-flow.test.mjs
ebf5a59203f4939c069c0a3dae47332c95a009e8  public/index.html
663bf68472fe306b9fd0b7eb77970d4993762ae8  public/manifest.json
49c16aa8d0882e897b846780139831df68945ade  public/scripts/main.js
13b85e29555ead7da9cb0a1884238f0f678976c4  public/scripts/util.js
ad0430a8a77df8c56839e06fe99271f99640b707  public/service-worker.js
a4e6dbbe8951b65df2b6284e59fcd54d301caea6  docs/tasks/wispdrop-broadcast-icon/wispdrop-broadcast.svg
718670d49c59a53187f2e01182205f470b7e6378  docs/tasks/wispdrop-broadcast-icon/wispdrop-broadcast.png
```

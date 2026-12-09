# T-0011｜RELEASE-001：WispDrop 1.12.2

2026-12-09（Asia/Shanghai）｜授权：用户要求「先归档 T-0009，然后发一个新版」。本记录对应把已独立复审通过的 T-0011 候选作为 `1.12.2` 发布；不部署、不改写旧标签。

- 基准 `3a6c4a9b3f0ba92d61b5de998a90f7b27eadacfc`（`origin/master` 与本地一致）。发布前审查的 15 条原始指纹见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)，[REVIEW-001](REVIEW-001.md) 无阻塞放行。
- 版本增量：`package.json` / `package-lock.json` 根记录 `1.12.2`；应用壳缓存 `v1.12.1-wispdrop.2` → `v1.12.2-wispdrop.1`（HTML 标记与七个资源地址、Worker、缓存名断言同步）；旧 `.1`/`.2` 仍列入清理期望。未改依赖、清单、分享目标、传输、信令、持久化和安全策略。
- 发布内容：八道等距匀速持续波纹与圆形核心、R-001 同帧共心修复、紧凑 GitHub 图标、TURN 提示改为服务口径、折叠菜单安装事件保留与窄屏安装帮助。
- 发布前门禁：`npm run check` 0 问题；图标/OPFS/安装定向 37/37；基础 `test:check` 124/124。`pwa-shell-upgrade --old-ref v1.12.1` 349 次回环请求通过（等待升级、85 项预缓存、私有查询、离线、有门控回退）；`--ui` 17.4 秒通过：八环渲染共心（390px 最坏 0.09px、1440px 0.30px）、首设备使核心移动 18.2px 后环仍共心（0.50px）、离线仍动、减少动态静态、折叠菜单接事件并在展开后一次可信点击。均为本机 Chromium 模拟。
- 仍未验证：手机系统/浏览器安装器「正在安装中」不能由本机复现；真机、Safari/Firefox、读屏和非根路径未测。发布不代替平台验收。

提交与远端回读在推送后回写。

## 实际发布

- 发布提交 `055ebfa2e61ebc685629a514354f099d717baede`（`release: WispDrop 1.12.2`），父提交 `3a6c4a9`；annotated 标签 `v1.12.2`（对象 `512058333c7bc14550f1e15f533093f5fa4e24f7`）指向该提交。
- 已原子快进推送 `master` 与标签；`git ls-remote` 回读：`refs/heads/master` = `055ebfa…`，`refs/tags/v1.12.2` peel 后 = `055ebfa…`。
- GitHub Actions 回读：Zip Release、GHCR Image CI、Engineering checks、Security integration checks、Docker Image CI 均 `completed/success`。GitHub Release [`v1.12.2`](https://github.com/Vikrant-Aleph/WispDrop/releases/tag/v1.12.2) 已创建（非草稿、非预发布），含 `pairdrop-cli.zip`（25,687 B）。GHCR 标签因包 API 需鉴权未回读，镜像由成功完成的 GHCR 工作流构建；未拉取镜像。
- 未部署、未改旧标签、未改清单与网络/存储/安全策略。真机与系统安装仍为未验证边界。

# T-0010｜RELEASE-001：WispDrop 1.12.1

2026-12-09（Asia/Shanghai）｜授权：用户明确要求「先推送一个1.12.1吧」。范围：向 `Vikrant-Aleph/WispDrop` 推送 `master` 和新标签 `v1.12.1`，由既有标签工作流发布；不部署或改写旧标签。

基准 `a3da8a2fd14e38cafa256d2e86cd32c7b3dab918`；[实施候选](IMPLEMENTATION-002.md) 及[独立复审](REVIEW-001.md) 的 11 路径原始指纹发布准备前逐条匹配。仅追加 npm 版本与锁根记录 `1.12.1`、应用壳代次 `1.12.1-wispdrop.1`（HTML、Service Worker 与测试同期望）和发布记录。不改变依赖、清单、安装事件实现、传输、信令、持久化或缓存路由。

版本包含五道错峰波纹和圆形核心、修正 GitHub 图标和首页仓库入口、修复网页安装提示重复调用及窄屏事件交接。真实手机系统的「安装中」仍未验证，不能保证这个版本解决系统安装器的问题。

发布前门禁：`npm run check` 0 问题、`npm run test:check` 117/117、OPFS Worker 12/12、`git diff --check` 通过。以真实 `v1.12.0` 为基线的同源换代夹具通过（354 次本地回环请求），覆盖旧窗口等待、85 项预缓存、私有查询、离线和有门控回退；`--ui --sw-log-privacy` 10.5 秒通过。尚未进行手机真机安装测试。

已原子快进推送 `master` 与新注解标签 `v1.12.1`；远端回读确认标签指向 `fd649136e62c20e9f6769dfa9e1dbce0484ae813`，标签对象 `9f4953101d25e80f389351608f23e0e5dc2ff800`。GitHub API 回读确认 [正式 Release](https://github.com/Vikrant-Aleph/WispDrop/releases/tag/v1.12.1)（非草稿、非预发布），Zip Release、GHCR Image CI、Security integration checks、Engineering checks、Docker Image CI 均已成功完成；未另行拉取镜像或部署。

# T-0012｜RELEASE-001：WispDrop 1.12.3

2026-12-09（Asia/Shanghai）｜授权：用户要求「发新版」。发布已独立复审的 T-0012 候选；不部署、不改旧标签。

- 基准 `78efb02`（`v1.12.2`）；候选提交 `658f5e5`（产品）与 `69695e5`、`2924827`（记录/清单单测），见 [IMPLEMENTATION-001](IMPLEMENTATION-001.md) 与 [REVIEW-001](REVIEW-001.md)。
- 发布提交 `2924827e460e900748e33cf51a5089d29c68761a`；annotated 标签 `v1.12.3`（对象 `035bdfeb459f4a3dc04ff378b4929bcf42043e4a`）指向该提交；`master` 与标签已原子推送并回读。
- 版本 `1.12.3`，应用壳 `v1.12.3-wispdrop.1`；未改依赖、传输、信令、存储或安全策略。
- 发布前门禁：`npm run check` 0 问题、`test:check` **128/128**、`--ui --ui-screenshots` 三次通过、清单变更后 `--ui` 通过、`pwa-shell-upgrade --old-ref v1.12.2` 355 次回环通过、`--sw-log-privacy` 通过。
- GitHub Actions 回读：Zip Release、GHCR Image CI、Engineering checks、Security integration checks、Docker Image CI 均 `completed/success`。GitHub Release [`v1.12.3`](https://github.com/Vikrant-Aleph/WispDrop/releases/tag/v1.12.3) 已创建（非草稿、非预发布），含 `pairdrop-cli.zip`（25,687 B）。GHCR 标签未单独回读（包 API 需鉴权）。
- 未验证：真实手机、Android WebAPK/Play 服务、iOS 手动安装、Safari/Firefox、读屏、真实 GPU/显存。手机菜单「正在安装中」未复现、未修复，转 [T-0013](../T-0013-mobile-install-stuck/TASK.md)。

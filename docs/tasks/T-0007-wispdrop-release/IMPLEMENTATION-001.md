# 实施记录 001｜正式图标接入与候选自检（历史快照）

> **适用边界（2026-12-07 补注，正文未改）：** 本文是修复轮之前候选的实施快照。其中的 121 路径、`test:check` 24/24、五个专项 34/34、关于页 6/6 与临时 Chrome 探针均为当轮事实，**不是当前候选结果**。第 1 轮审查修复（R-001～R-005）后的当前候选见 [IMPLEMENTATION-002](IMPLEMENTATION-002.md)、[FIXES](FIXES.md) 与 [PROGRESS](PROGRESS.md)：当前为 117 路径、28/28、35/35、8/8。保留本文以记录原始实施，不覆盖。

主开发 Agent；基准 `172f18dae66921d2c7f04580fba3ae79c24034c7` 加进入本轮时已有的未提交工作。用户本轮确认采用「折角纸页＋无线波纹」微提亮版，并授权清理冗余文件；要求提供独立审查交接方式，未授权提交、推送、发版或部署。本文只记录实际实施与自检；不是独立审查报告。

## 本轮修改

- [正式 SVG](../../../public/images/wispdrop.svg)沿用用户确认的构图和配色。与已确认的预览（Git 指纹 `26b2d6e937eae9fda3f87f169d949820a4af2422`）相比，只将 SVG 内部标题改为 `WispDrop`。网页页脚、关于页和两份 README 沿用同一路径；未改布局或文件引用。
- 同源重渲染现有 8 个 PNG：普通和通知 favicon、192/512 普通与 maskable、Apple 触屏图标、Windows 磁贴。尺寸与 URL 不变；通知版保留提示点，Apple 与 maskable 使用满底，maskable 前景比常规版略缩以留裁剪空间。PWA 清单、动态 favicon 切换和社交预览引用不变。
- [Service Worker](../../../public/service-worker.js)缓存代从 `.12` 升到 `.13`，使相同 URL 的新图标进入预缓存；缓存策略与用户数据不变。[既有 Worker 测试](../../../dev/checks/opfs-download-worker.test.mjs)同步代号并断言普通与通知 favicon 的预缓存。
- 清理了 6 组重复／弃用设计预览（12 个 SVG/PNG，包括已接入版本的重复预览），以及 3 个无当前使用入口的旧文档素材：`docs/pairdrop_screenshot_desktop.png`、`docs/pairdrop_screenshot_mobile.gif`、`docs/pwa-install.png`。前者删除前逐个核对原指纹；后者原件仍在基准提交可查。临时渲染探针也已清理。历史任务记录和审计保留原样，其中指向已撤下的旧预览或截图的路径仅为历史证据，不是现行入口。

## 实际验证

| 命令／入口 | 本轮实际结果 |
| --- | --- |
| `npm run check` | 通过。28 JS、56 JSON、170 个引用，0 问题；清理后再跑仍通过。 |
| `npm run test:check` | 通过，24/24。 |
| `node --test dev/checks/readme-locales.test.mjs dev/checks/transfer-flow.test.mjs dev/checks/opfs-download-worker.test.mjs dev/checks/loopback-start.test.mjs dev/checks/cli-instance.test.mjs`（Windows 的 `WISPDROP_BASH` 指向 Git Bash） | 通过，34/34；包含 CLI 缺省地址、HEIC 原样传输、OPFS、启动及双语 README。清理后再跑双语专项 2/2。 |
| 关于页现行行为的 6 项历史回归（见下方命令） | 通过，6/6。该历史脚本另有两项以默认 README 必须为英文为前提；由双语专项替代，未改历史试验。 |
| 临时 Chrome / CDP 生成与验证探针 `node node_modules/.wispdrop-final-icon.mjs`（用完删除） | 通过。Chrome 158、本机 Express/WS、仅回环和隔离 profile。生成 SVG 对应 8 个 PNG，逐一验证实际响应、尺寸、透明角／满底及提示色。模拟 `.12` 已缓存旧 SVG 与 favicon 后更新至 `.13`，核实旧代缓存清除，新 SVG 在页脚和关于页可加载、普通与通知 favicon 可切换，断网后刷新仍可见图标。 |
| Git 校验 | `git diff --check` 通过（仅换行提示），根许可证与 HEAD 一致，无暂存差异；删除只针对核实路径和指纹的冗余素材。 |

关于页选择性回归的精确命令：

```powershell
node --test --test-name-pattern='about page exposes|page metadata keeps|language packs name|runtime has no|remaining configured|missing config' docs/tasks/T-0006-about-links/tests/about-links.test.mjs
```

未验证 Android/iOS 桌面上的已安装图标更新、实际社交抓取、Docker/CLI 发售产物、托管 CI 或生产 HTTPS/TURN。公网发布、对应源码可达性及商标等事项仍需按实际产物核对，不以本机测试结果代替。

## 供合并前审查的累计范围

[候选清单](candidate-manifest.json)覆盖本工作区相对当前 HEAD 的未提交差异，不只包含本轮图标。对全候选审查时，请同时检查这些已有更改：

- [T-0006](../T-0006-about-links/TASK.md)关于页链接、语言包和旧配置兼容。该任务的旧指纹与缓存号只对应当时的快照。
- [公开分发清理](history/ROUND-2-broadcast-icon.md)：替换 Pro/来源存疑素材，撤下旧截图与已停用的解码包，保留 HEIC 原文件传输。以[当前第三方声明](../../../THIRD-PARTY-NOTICES.md)和产品实物为准，不由本文推断发布整体合规。
- [项目身份与默认路径](history/ROUND-3-public-identity.md)：Compose 构建本源码，CLI 不再在未配置时默认打开上游；旧 CLI 配置不迁移，已存在 `pairdrop.net` 的旧配置需使用者主动改设。GitHub 为正式项目入口的最终文案见[双语 README](../../../README.md#project-status)，语言切换见[拆分记录](history/ROUND-5-bilingual-and-orbit.md)。
- 首次公开发布若要复核本地领先的 7 个已提交修改，审查面须从本地已知分叉基线 `372814cf19d13dcc77300b23f4ff9f638458bb42` 到本候选；不要把仅审未提交 diff 与审完整首发树混同。尚未联网核实远程重定向、发布仓库或实际部署。

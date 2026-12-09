# T-0011｜REVIEW-001：持续波纹、安装入口与预览的独立复审

2026-12-09（Asia/Shanghai）｜审查者 `preview-final-review`（获准的 Command Code `deepseek/deepseek-v4.1-flash`，未参与实现）｜候选 [IMPLEMENTATION-001](IMPLEMENTATION-001.md)｜需求 [SPEC-001](SPEC-001.md)。主开发归档。

**结论：放行，无阻塞。** 复审独立重算 15 条 `git hash-object`，逐条匹配；工作树只有候选文件、索引与任务记录；未提交、未推送。本结论不等于手机系统安装验收，也不授予集成或发布。

## 复审确认

| 关注点 | 证据 |
| --- | --- |
| 首个设备时共心 | `peer-added` 在节点插入后触发，设备移除的同步监听晚于移除处理，同帧先移除再测量；圆心测 `.radar-core` 而非外框。`watchRadarHaloCenter` 单实例、连续 6 帧稳定或 120 帧上限即停，且由固定 8 个布局目标及 resize/scroll/fonts/load 驱动，没有常驻动画帧轮询。真实渲染夹具容差 2px、稳定判据 1px，并断言核心因设备移动 >5px 后环仍共心。 |
| 相位与持续性 | 8 个环、16 秒线性周期、延迟 `0…−14s`（12.5% 等距），`inline-size` 3%→100% 保持 2px 线宽，半径匀速；`data-paused`/`background-animation` 已移除且测试禁止复活，离线与有设备仍运行；减少动态为 8 个静态低强度环。 |
| 安装入口 | `#install` 仍在 `#site-options`；仅当菜单未渲染且其开启控件也不可用时才丢弃事件；可展开的折叠保留最新事件并在展开后由可信点击消费一次，`preventDefault` 仅在 `_canOffer()` 通过后调用，浏览器菜单未禁用；无事件时给出帮助且不会声称已安装。 |
| 文案与链接 | TURN 仅改 en/zh-CN/zh-HK/zh-TW 三条字符串，键名与 `natType` 到消息的选择逻辑未动；`#repo-link` 的 href/target/rel 未变，`about.github` + `title` 解析到既有 `about.github_title`，About 入口未动。 |

主开发另在 390×800 简中真实同机 WebRTC 对端的回环预览中逐帧取样 339 帧，初始、设备加入和离开时核心与环的圆心误差最大 0.4px；修复前同序列曾出现约 33.3px 偏移。该数字为本机 Chromium 模拟，不代表真机。

## 复审提出的非阻塞项与处置

- `_canOpen` 注释称不测量 rect，实际测量的是开启控件：已改为与实际一致的措辞（仅注释，不改行为），复跑 `npm run check`、19 项安装单测与 `npm run test:check` 124/124 仍全绿。
- 8 个固定环持续动画 `inline-size` 每帧参与布局：当前实测稳定，低端设备长时间帧率未测，保留可回退为 `transform` 的单点决策记录。
- 帮助文案对应 Chrome 菜单与 iPhone Safari 分享路径；Firefox、窄桌面或其他浏览器的措辞精度未验证，属文案边界而非功能缺陷。
- 仅 Chromium + 1× CSS 视口模拟；Safari/Firefox、真实读屏、真机触控与 Android WebAPK/iOS 系统安装未验证，独立复审只对本地候选与既有证据负责。

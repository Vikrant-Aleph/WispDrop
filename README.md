<a href="https://github.com/Vikrant-Aleph/WispDrop">
  <img src="public/images/wispdrop.svg" alt="WispDrop 图标" width="96" height="96">
</a>

# WispDrop

**简体中文** · [English](README.en.md)

WispDrop 让手机和电脑直接在浏览器里互传文件、链接和文字，无需注册或安装专用客户端。两台设备打开同一个 WispDrop 实例，选中对方即可发送；发送文件时，需要对方先接受。

WispDrop 基于 [PairDrop](https://github.com/schlagmichdoch/PairDrop) 二次开发，由本项目独立维护。PairDrop 又源于 [Snapdrop](https://github.com/RobinLinus/snapdrop)。局域网设备发现、通过配对码或二维码保存设备配对关系、临时公共房间和 PWA 安装均来自 PairDrop。

<a name="project-status"></a>

## 项目入口

本 GitHub 仓库是 WispDrop 的正式项目入口，提供源代码、文档和问题反馈。要运行自己的实例，请看[部署指南](docs/host-your-own.md)。`pairdrop.net` 是上游 PairDrop 的服务地址，不是 WispDrop 的实例地址。

## 相比 PairDrop 有哪些改进？

以下比较以本项目分叉时的 [PairDrop 1.11.3](https://github.com/schlagmichdoch/PairDrop/tree/372814cf19d13dcc77300b23f4ff9f638458bb42) 为基线，不代表与上游最新版的比较结果。

| 改进 | 实际作用 |
| --- | --- |
| 大文件流式传输 | 发送端控制 WebRTC 发送队列；在支持的浏览器中，接收端可以分块写入用户选择的磁盘文件，或写入浏览器的源私有文件系统（OPFS），无需在内存中保留完整文件。较大的多文件 ZIP 也可以写入 OPFS。 |
| 文件完整性校验 | 两端均支持时，接收端在传输完成前逐文件进行增量 SHA-256 校验。仍可以接收旧版对端的文件，但会提示未校验。 |
| 断点续传与保存重试 | 两端与浏览器兼容、且仍有 OPFS 断点时，中断后重新选择同一文件，可以从已匹配的数据继续。若传输已完成但保存失败，只要暂存文件仍在，就可以重试保存，无需重传。 |
| 信令加固 | 配对码会过期，且只能使用一次。服务端限制配对尝试，转发信令前检查房间成员资格；只有配置了可信代理跳数才会使用转发的客户端 IP。 |
| 多 STUN 服务器（beta.2 / beta.3 镜像） | [内置四个 STUN 地址](docs/host-your-own.md#wispdrop-beta3-built-in-stun-list-ice-diagnostics-and-nat-heuristic)。如果某个服务器在当地或当前网络不可达，浏览器仍可尝试用其他服务器收集连接候选，减少对单一服务器的依赖，但不保证跨网直连。 |
| 网络变化重连（beta.3 镜像） | Wi-Fi 或网卡切换时先等待服务端心跳，确认静默才重连；保留同一 peerId 和房间，不因网络信息变化主动发送断开。 |
| 直连失败提示与 NAT 启发式（beta.3 镜像） | 页脚显示 `NAT4-like`、`STUN blocked` 或 `unknown`；直连失败时提示可能是对称 NAT/CGNAT、防火墙或网络限制。它是客户端启发式，不显示精确 NAT1～NAT4，也不显示 `cone-like`；没有 TURN 时仍可能不出卡片。 |
| 隐私与缓存 | 带配对、房间或分享参数的链接只按原 URL 取网，不进入运行期缓存；服务端日志与页面日志不打印请求 URL、配对码或分享内容。 |
| 微信与 QQ 内置浏览器提示 | 识别到这些内置浏览器时，会提示用户用设备的默认浏览器打开 WispDrop。 |

文件数据通常通过 WebRTC DataChannel 传输。服务端提供应用页面，并负责设备发现、配对和信令。跨网络时，看到对方不代表一定能传文件：部分网络需要配置 TURN 中继，WebSocket 回退默认关闭。流式传输、续传和安装取决于浏览器支持，不能据此保证所有浏览器都支持或承诺统一的文件大小上限。

## 从源码运行

安装 Node.js 和 npm 后，在项目根目录运行：

```sh
npm ci
npm start -- --localhost-only
```

在运行服务的机器上打开 `http://127.0.0.1:3000`。这只用于本机验证，其他设备无法通过该回环地址访问。如果要在多台设备上使用，请参考[部署指南](docs/host-your-own.md)及[开发说明](docs/development.md)中的 HTTPS、可信代理和 ICE 配置。上游 PairDrop 镜像不包含本项目的改动。

- [使用指南](docs/how-to.md) · [常见问题](docs/faq.md) · [项目架构](docs/architecture.md)
- [报告问题或提出需求](https://github.com/Vikrant-Aleph/WispDrop/issues/new/choose) · [贡献指南](CONTRIBUTING.md)
- 翻译文件继承自 PairDrop。上游翻译通过 [Hosted Weblate](https://hosted.weblate.org/engage/pairdrop/) 维护。

## 许可证与项目来源

本仓库采用 **GNU 通用公共许可证第 3 版**（`GPL-3.0-only`），保留了上游的[许可证原文](LICENSE)。传输、信令和 WispDrop 品牌等修改记录于本分支（2026 年 12 月）。感谢 PairDrop 作者 **schlagmichdoch** 及其贡献者，也感谢 Snapdrop 作者 **Robin Linus** 及其贡献者。源码保留原有版权声明；继承功能的致谢详见[上游 README](https://github.com/schlagmichdoch/PairDrop/blob/372814cf19d13dcc77300b23f4ff9f638458bb42/README.md)。

- 本仓库：<https://github.com/Vikrant-Aleph/WispDrop>
- 上游：<https://github.com/schlagmichdoch/PairDrop>
- [第三方声明与对应源码](THIRD-PARTY-NOTICES.md) · [随附的许可文本](licenses/)

公开发布的产物应从本仓库已公开的提交或标签构建，并标明确切版本。容器产物可查看 OCI 源码与修订标签，CLI 压缩包可查看随附的 `SOURCE` 文件。公开网站应让访客能找到许可证、第三方声明和对应版本的源码，具体见[发布前核对清单](docs/development.md#公开网站发布前核对)。

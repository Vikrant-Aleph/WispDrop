<a href="https://github.com/Vikrant-Aleph/WispDrop">
  <img src="public/images/wispdrop.svg" alt="WispDrop 图标" width="96" height="96">
</a>

<a name="project-status"></a>

# WispDrop

**简体中文** · [English](README.en.md)

[![GitHub release](https://img.shields.io/github/v/release/Vikrant-Aleph/WispDrop)](https://github.com/Vikrant-Aleph/WispDrop/releases)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/Vikrant-Aleph/WispDrop/engineering-checks.yml?branch=master)](https://github.com/Vikrant-Aleph/WispDrop/actions)
[![Docker](https://img.shields.io/docker/pulls/wispdrop/wispdrop)](https://hub.docker.com/r/wispdrop/wispdrop)

WispDrop 是一个跨设备互传文件、链接和文字的网站。局域网和公网都能用，打开浏览器即可发送，无需注册或安装。支持大文件流式传输和断点续传。

**[打开 WispDrop](https://wispdrop.109601.xyz)** · [使用指南](docs/how-to.md) · [常见问题](docs/faq.md)

## 快速开始

### 本地运行

```sh
git clone https://github.com/Vikrant-Aleph/WispDrop.git
cd WispDrop
npm ci
npm start -- --localhost-only
```

打开 <http://127.0.0.1:3000> 试用。

### Docker 运行

```sh
docker run -p 3000:3000 wispdrop/wispdrop:latest
```

## 怎么用

1. 在要互传的设备上打开同一个 WispDrop 网址。
2. **在同一局域网**，通常能自动看到对方。**在不同网络**，可以加入同一个临时公共房间，或者用六位码或二维码配对。
3. 点击或轻触对方的设备卡片选择文件，接收方确认后开始传输。发送链接或文字时，右键点击或长按设备卡片，再粘贴链接或输入文字。

通过公网传输时，浏览器会尝试建立 WebRTC 连接。部分网络需要实例配置 TURN 中继才能传输。部署时可参考 [公网传输设置](docs/host-your-own.md#specify-stunturn-servers)。

## 架构图

```text
浏览器 A ─── HTTPS ──> Express (静态文件)
                         ↓
                    WebSocket (信令)
                         ↓
浏览器 A <── WebRTC ──> 浏览器 B
    (DataChannel)
```

- **浏览器**：PWA 应用，提供 UI 和 WebRTC 数据通道
- **Express**：Node.js 服务器，提供静态文件和配置
- **WebSocket**：设备发现、配对、信令
- **WebRTC**：设备间直传文件/文本（加密）

## 相比 PairDrop 有哪些改进？

以下改进以 WispDrop 分叉时的 [PairDrop 1.11.3](https://github.com/schlagmichdoch/PairDrop/tree/372814cf19d13dcc77300b23f4ff9f638458bb42) 为比较基线，不代表与上游最新版的比较结果。

| 改进 | 实际作用 |
| --- | --- |
| 界面与交互重做 | 首页、设备卡片和配对、房间、传输弹窗换成统一的新版样式，调整了浅色、深色与跟随系统的主题切换，并有适配窄屏的布局。设备卡片和对话框可用键盘操作。首页增加了几乎铺满屏幕的装饰性雷达波纹。 |
| 大文件流式传输 | 发送端限制 WebRTC 发送队列的大小。支持的浏览器可分块写入磁盘或浏览器源私有文件系统（OPFS），较大的多文件 ZIP 也可用 OPFS 暂存，无需在内存中保留完整文件。 |
| 断点续传和保存重试 | 两端兼容且接收端仍保留断点时，发送方重新选择原文件，接收方再次接受，即可接着传。传完后如果保存失败，只要暂存文件仍在，就可以再次保存，无需重传。 |
| 文件完整性校验 | 两端都支持时，接收端会在传输完成前逐文件校验 SHA-256。接收旧版设备的文件时，会提示本次传输未校验。 |
| 镜像默认配置多个 STUN 节点 | 镜像未被部署配置覆盖时使用[四个 STUN 地址](docs/host-your-own.md#built-in-stun-list-ice-diagnostics-and-nat-heuristic)。浏览器可通过可达的节点尝试直连，但不保证成功。直接运行 Node 或使用仓库默认 Compose 配置时，需通过 `RTC_CONFIG` 显式选用这份列表。 |
| 网络变化后重连 | Wi-Fi 或网卡切换时先等待服务端心跳，确认连接静默才重连；保留同一设备标识和房间，不因网络信息变化主动断开。 |
| 直连失败提示与 NAT 判断 | 页脚显示 `NAT4-like`、`STUN blocked` 或 `unknown`；直连失败时提示可能是对称 NAT/CGNAT、防火墙或网络限制。这是客户端启发式判断，不显示精确的 NAT1～NAT4，也不会显示 `cone-like`；没有 TURN 中继时仍可能看不到设备。 |
| 配对和信令加固 | 配对码会过期且只能用一次。服务端限制配对尝试次数，在转发信令前检查房间成员资格，并且仅在配置了可信代理跳数时使用转发的客户端 IP。 |
| 隐私与缓存 | 带配对、房间或分享参数的链接只按原 URL 请求网络，不写入运行期缓存；页面日志不打印请求 URL、配对码或分享内容。 |
| 微信和 QQ 内置浏览器提示 | 检测到这些内置浏览器时，会提示使用设备的默认浏览器打开 WispDrop。 |

浏览器要求和断点保留规则见 [常见问题](docs/faq.md)。

文件和文字通常通过 WebRTC 传输。服务端负责设备发现、配对和信令，WebSocket 数据回退默认关闭。跨网络时，看到对方不代表一定能传文件：部分网络需要配置 TURN 中继。技术细节见 [项目架构](docs/architecture.md)。

## 从源码运行

安装 Node.js 和 npm 后，在项目根目录运行：

```sh
npm ci
npm start -- --localhost-only
```

在运行服务的设备上打开 <http://127.0.0.1:3000>，即可在本机试用。要让其他设备访问自己的实例，请参阅 [部署指南](docs/host-your-own.md) 和 [开发说明](docs/development.md)，其中涵盖 Docker、HTTPS、可信代理和 ICE 配置。上游 PairDrop 镜像不包含本项目的改动。

- [使用指南](docs/how-to.md) · [常见问题](docs/faq.md) · [项目架构](docs/architecture.md)
- [报告问题或提出需求](https://github.com/Vikrant-Aleph/WispDrop/issues/new/choose) · [贡献指南](CONTRIBUTING.md)
- 翻译文件继承自 PairDrop，上游翻译通过 [Hosted Weblate](https://hosted.weblate.org/engage/pairdrop/) 维护。

## 许可证

本项目采用 [GPL-3.0-only](LICENSE) 许可证（`GPL-3.0-only`）。

## 项目来源

WispDrop 基于 PairDrop 开发并独立维护。PairDrop 源于 [Snapdrop](https://github.com/RobinLinus/snapdrop)。局域网发现、设备配对、临时公共房间和 PWA 安装继承自 PairDrop。上游项目地址为 <https://github.com/schlagmichdoch/PairDrop>。

感谢 PairDrop 作者 **schlagmichdoch**、Snapdrop 作者 **Robin Linus** 及两个项目的贡献者。完整致谢见 [上游 README](https://github.com/schlagmichdoch/PairDrop/blob/372814cf19d13dcc77300b23f4ff9f638458bb42/README.md)。

- 本仓库：<https://github.com/Vikrant-Aleph/WispDrop>
- 上游：<https://github.com/schlagmichdoch/PairDrop>
- [第三方声明与对应源码](THIRD-PARTY-NOTICES.md) · [随附的许可文本](licenses/)

公开发行版本应标明对应的公开提交或标签。容器产物可查看 OCI 源码与修订标签，CLI 压缩包可查看随附的 `SOURCE` 文件。公开网站应提供许可证、第三方声明和对应源码。详见 [发布前核对清单](docs/development.md#公开网站发布前核对)。

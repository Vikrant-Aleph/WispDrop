<a href="https://github.com/Vikrant-Aleph/WispDrop">
  <img src="public/images/wispdrop.svg" alt="WispDrop 图标" width="96" height="96">
</a>

<a name="project-status"></a>

# WispDrop

**简体中文** · [English](README.en.md)

[![GitHub release](https://img.shields.io/github/v/release/Vikrant-Aleph/WispDrop)](https://github.com/Vikrant-Aleph/WispDrop/releases)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/Vikrant-Aleph/WispDrop/engineering-checks.yml?branch=master)](https://github.com/Vikrant-Aleph/WispDrop/actions)

WispDrop 用来在设备之间互传文件、链接和文字。打开浏览器就能用，无需注册或安装。

**[打开 WispDrop](https://wispdrop.109601.xyz)** · [使用指南](docs/how-to.md) · [常见问题](docs/faq.md)

| 浅色主题（桌面） | 深色主题（桌面） |
| --- | --- |
| <img src="docs/images/app-desktop-light.png" alt="浅色主题下的 WispDrop 首页，显示标题、雷达和配对入口" width="440"> | <img src="docs/images/app-desktop-dark.png" alt="深色主题下的 WispDrop 首页，显示标题、雷达和配对入口" width="440"> |

<img src="docs/images/app-mobile-dark.png" alt="深色主题下的 WispDrop 手机界面，显示设备卡片和底部身份信息" width="200">

## 特性

- 同一局域网通常能自动发现设备；跨网络可借助配对码、二维码或临时公共房间发起连接，能否传输取决于网络条件。
- 支持大文件流式传输。浏览器及两端设备满足条件时，可断点续传、重试保存并用 SHA-256 校验文件内容。
- 界面适配桌面和手机，支持浅色、深色和跟随系统主题；浏览器支持时可选装为 PWA。

## 快速开始

### 怎么用

1. 在要互传的设备上打开同一个 WispDrop 网址。
2. 同一局域网的设备通常会自动出现。在不同网络时，加入同一个临时公共房间，或用六位码或二维码配对。
3. 点击或轻触对方的设备卡片选择文件，接收方确认后开始传输。发送链接或文字时，右键点击或长按设备卡片，再粘贴链接或输入文字。

配对成功或加入同一房间不等于传输已连通。浏览器需建立可用的 WebRTC 连接；部分网络必须配置 [TURN 中继](docs/host-your-own.md#specify-stunturn-servers)。

## 相比 PairDrop 有哪些改进？

这里比较的是分叉时的 [PairDrop 1.11.3](https://github.com/schlagmichdoch/PairDrop/tree/372814cf19d13dcc77300b23f4ff9f638458bb42)，不是上游最新版。

| 改进 | 实际作用 |
| --- | --- |
| 界面与交互 | 首页、设备卡片和配对、房间、传输对话框统一了样式，也更新了主题切换和窄屏布局。设备卡片和对话框可用键盘操作；首页大范围的雷达波纹仅作装饰。 |
| 大文件传输与校验 | 发送端限制 WebRTC 发送队列大小。接收端可分块写入所选磁盘路径或浏览器的源私有文件系统（OPFS）；较大的多文件 ZIP 也可在 OPFS 暂存，无需把完整文件留在内存中。两端都支持校验时，接收端在完成传输前逐文件做增量 SHA-256 校验；来自旧版设备的文件会标为未校验。 |
| 断点续传与保存重试 | 两端支持续传且接收端的断点仍在时，发送方重新选择原文件，接收方再次接受即可续传。传完后保存失败时，只要暂存文件仍在，就可重试保存而无需重传。 |
| 网络恢复与诊断 | Wi-Fi 或网卡变化时先等服务端心跳，连接静默才用同一设备标识和房间重连。新增镜像多 STUN 默认配置与连接提示；发现和直连仍取决于网络。 |

WispDrop 还加强了配对、信令和敏感链接的处理，详见下方「隐私与安全」。

## 架构图

```mermaid
flowchart LR
    A[浏览器 A]
    B[浏览器 B]
    subgraph Server[WispDrop 实例]
        H[Node.js / Express]
        S[WebSocket 服务]
    end
    A -->|"HTTP(S)：加载页面和配置"| H
    B -->|"HTTP(S)：加载页面和配置"| H
    A <-->|"WS(S)：发现、配对、信令"| S
    B <-->|"WS(S)：发现、配对、信令"| S
    A <-->|"WebRTC DataChannel：加密传输文件和文字"| B
```

图中是默认的数据路径。WebRTC 可直连，也可经实例配置的 TURN 中继转发加密流量；WebSocket 数据回退默认关闭。详见[项目架构](docs/architecture.md)。

## 浏览器支持

- 使用启用了 WebRTC 的现代浏览器。桌面端可先用 Chrome 或 Edge；Firefox、Safari 和移动端的保存、续传和 PWA 安装能力随浏览器和系统而变。现有项目验证以本机 Chromium 为主，没有完整的跨浏览器或手机真机测试矩阵。除浏览器认可的本机地址外，安装 PWA 需要受信任的 HTTPS。
- 大文件接收需要浏览器支持直接写盘或可写的 OPFS；隐私模式、存储权限和剩余空间都可能影响接收。大文件不会自动改用内存保存。在支持续传的 OPFS 路径上，断点最多保留 24 小时，续传需要使用同一浏览器和同一站点。具体规则见[常见问题](docs/faq.md)。
- 检测到微信或 QQ 内置浏览器时，页面只提示用设备的默认浏览器打开。

## 隐私与安全

- 使用 WebRTC 时，文件和文字在传输中加密，信令服务器不转发或保存内容。实例仍会处理连接和信令元数据；配置的 STUN 服务能看到请求的来源 IP 和端口，看不到文件或文字内容。请使用你信任的实例。SHA-256 校验只检查内容是否一致，不能验证发送者身份或文件是否安全。
- 管理员可为不支持 WebRTC 的设备启用 [WebSocket 数据回退](docs/host-your-own.md#websocket-fallback-for-vpn)。它不是 WebRTC 直连失败后的自动兜底；实际使用该路径时，实例可以读取经它转发的内容。
- 配对码会过期且只能使用一次。服务端限制配对尝试，并在转发信令前检查房间成员资格；只有配置了可信代理跳数才会使用转发的客户端 IP。
- 带配对、房间或分享参数的链接按原 URL 请求网络，不写入应用的运行期缓存；页面日志不打印请求 URL、配对码或分享内容。浏览器历史记录、服务器或反向代理的访问日志以及网络面板仍可能包含完整链接。

## 自部署

### 本地运行

克隆仓库，在仓库目录安装锁定的依赖并启动本地实例：

```sh
npm ci
npm start -- --localhost-only
```

在运行服务器的机器上打开 <http://127.0.0.1:3000>。此命令只监听本机回环地址；Node.js 环境及隔离配置见[开发说明](docs/development.md)。

### Docker 运行

从本仓库源码构建镜像。上游 PairDrop 镜像不包含 WispDrop 的改动。

```sh
docker build -t wispdrop:local .
docker run -p 127.0.0.1:3000:3000 wispdrop:local
```

示例只把端口发布到主机的回环地址，供本机试用。

### 对外提供服务

参考[部署指南](docs/host-your-own.md)，使用受信任的 HTTPS/WSS 反向代理，并让 `TRUST_PROXY` 与实际可信跳数一致。默认不配置 TURN；按需通过 [`RTC_CONFIG`](docs/host-your-own.md#specify-stunturn-servers) 配置要提供给浏览器的 STUN/TURN 列表。

本仓库构建的镜像在未覆盖配置时使用[四个 STUN 地址](docs/host-your-own.md#built-in-stun-list-ice-diagnostics-and-nat-heuristic)。直接运行 Node 或使用仓库默认 Compose 配置时只有一个默认 STUN 地址；要使用四节点列表，请通过 `RTC_CONFIG` 显式指定。浏览器可尝试可达节点，但 STUN 不转发文件，也不保证直连。

直连失败时，页面可能提示对称 NAT/CGNAT、防火墙或网络限制；没有 TURN 时，设备卡片也可能不出现。页脚可能显示 `NAT4-like`、`STUN blocked` 或 `unknown`。这些是客户端的排查提示，不是精确的 NAT1～NAT4 分类，也不包含 `cone-like`。

## 参与和反馈

- [使用指南](docs/how-to.md) · [常见问题](docs/faq.md) · [项目架构](docs/architecture.md)
- [报告问题或提出需求](https://github.com/Vikrant-Aleph/WispDrop/issues/new/choose) · [贡献指南](CONTRIBUTING.md)
- 翻译文件继承自 PairDrop，上游翻译通过 [Hosted Weblate](https://hosted.weblate.org/engage/pairdrop/) 维护。

## 许可证

本项目采用 [GPL-3.0-only](LICENSE) 许可证（`GPL-3.0-only`）。

## 项目来源

WispDrop 基于 PairDrop 开发并独立维护。PairDrop 源于 [Snapdrop](https://github.com/RobinLinus/snapdrop)。局域网发现、设备配对、临时公共房间和 PWA 安装继承自 PairDrop。上游项目地址为 <https://github.com/schlagmichdoch/PairDrop>。

感谢 PairDrop 作者 **schlagmichdoch**、Snapdrop 作者 **Robin Linus** 及两个项目的贡献者。完整致谢见[上游 README](https://github.com/schlagmichdoch/PairDrop/blob/372814cf19d13dcc77300b23f4ff9f638458bb42/README.md)。

- 本仓库：<https://github.com/Vikrant-Aleph/WispDrop>
- 上游：<https://github.com/schlagmichdoch/PairDrop>
- [第三方声明与对应源码](THIRD-PARTY-NOTICES.md) · [随附的许可文本](licenses/)

公开发行版本应标明对应的公开提交或标签。容器产物可查看 OCI 源码与修订标签，CLI 压缩包可查看随附的 `SOURCE` 文件。公开网站应提供许可证、第三方声明和对应源码。详见[发布前核对清单](docs/development.md#公开网站发布前核对)。

# 常见问题

WispDrop 是基于 PairDrop 的二次开发项目，由本仓库独立维护。使用前请打开你要访问的 WispDrop 实例地址；源码与问题反馈见 [GitHub 仓库](../README.md#project-status)。

下面按主题分组。

## 传输文件

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    如何接收大文件？
</summary>

<br>

小文件在「接收」后沿用浏览器的下载流程。桌面浏览器支持保存对话框时，单个大于 50 MiB 的文件会在点击「接收」时请你选择目标路径；关闭对话框会取消本次接收。其他浏览器需要可写的浏览器私有存储（OPFS）。文件先写入其中，再交由浏览器下载；多文件仍可打包为 ZIP。若自动流式下载没有开始，或浏览器不支持该方式，可在接收结果中点击「通过普通下载」。如果浏览器也拦截普通下载，请检查站点下载权限。若提示存储不可用或空间不足，释放空间或换用支持写盘的浏览器。大文件不会自动改用内存保存。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    已交给浏览器，是不是表示保存完成？
</summary>

<br>

不是。支持流式下载时，文件写入浏览器私有存储并通过适用的校验后，会自动发起下载；浏览器从暂存中读完数据后，应用才自动清理暂存。关闭结果窗口不影响这次读取。「已交给浏览器」只确认数据已经交付，最终保存结果请在浏览器下载列表查看。下载读取中断时可从结果窗口重试；不支持流式下载的浏览器会保守留存暂存，不在关窗后按固定秒数删除。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    「校验通过」是什么意思？
</summary>

<br>

两端都支持时，接收端会在保存前比对传输内容的 SHA-256。比对失败时不会保存或下载出错的文件，可重新发送。旧版对端能继续传文件，但新版接收方会提示本次未校验。校验只检查文件内容是否一致，不能确认发送者身份或文件是否安全。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    传了一半断开，能接着传吗？
</summary>

<br>

如果接收端正在用支持断点的 OPFS 路径，断开后在同一浏览器、同一站点重新连接，由发送方再次选原文件、接收方再次接受。最近一次写入并确认的断点保留 24 小时；恢复的位置可能比断开前的进度略早。文件不匹配、断点过期或浏览器无法读取断点时会从头发送。直接保存到所选磁盘路径不会保留断点；清除站点数据也会移除断点。想放弃本次传输而不是留到以后续传，请在对应设备卡片选择「取消接收」；一旦开始最终保存，就不能再用此按钮撤销。

<br>

</details>

## 找不到设备或连不上

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    同一局域网看不到对方怎么办？
</summary>

<br>

先确认两台设备打开的是同一个 WispDrop 实例，且页面能正常加载。设备列表按服务端看到的来源 IP 分组，因此代理、VPN 或双网卡可能把两台设备分到不同分组。可以改用六位码配对或临时公共房间，它们不依赖 IP 分组。仍然看不到时，检查是否有防火墙、广告拦截插件或企业策略拦截了 WebSocket。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    跨网络配对成功，但设备卡片不出现？
</summary>

<br>

这通常说明信令已经同房，但 WebRTC 没有建立可用的数据通道。画面只在数据通道打开后才显示设备卡片。常见原因有：双方都在对称 NAT 或 CGNAT 后面、UDP 被网络封锁、VPN 改变了网络路径，或者实例没有配置 TURN 中继。页脚的 `NAT4-like` / `STUN blocked` / `unknown` 只是客户端启发式提示，不是精确的 NAT 类型判断，也代表不了最终结果。可以先用 [ICE 诊断页](host-your-own.md#built-in-stun-list-ice-diagnostics-and-nat-heuristic) 检查 STUN 是否返回反射候选，或按[部署说明](host-your-own.md#specify-stunturn-servers)为实例配置 TURN 中继。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    页脚的 NAT 徽标是什么意思？
</summary>

<br>

`NAT4-like` 表示两个以上 STUN 服务器看到不同的公网映射，可能是对称 NAT 或 CGNAT；`STUN blocked` 表示只收集到本地候选，STUN 可能被防火墙、VPN 或浏览器策略限制；`unknown` 表示证据不足。它不是 RFC 5780 的 NAT1～NAT4 精确分类，也不会显示 `cone-like`。徽标只供排查参考，不代表一定能或不能直连。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    为什么传输速度很慢？
</summary>

<br>

如果流量需要经过 TURN 中继（例如两台设备在不同网络类型的 NAT 后面），速度会下降。可以让两台设备连同一个热点，减少中继需求：

- [在 Windows 上开启热点](https://support.microsoft.com/en-us/windows/use-your-windows-pc-as-a-mobile-hotspot-c89b0fad-72d5-41e8-f7ea-406ad9036b85#WindowsVersion=Windows_11)
- [在 macOS 上共享网络连接](https://support.apple.com/guide/mac-help/share-internet-connection-mac-network-users-mchlp1540/mac)
- [Linux 上的热点工具](https://github.com/lakinduakash/linux-wifi-hotspot)

手机也可以开热点。这样数据会直接在设备之间传输，不消耗移动数据流量。

<br>

</details>

## 安装与浏览器

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    无法安装 PWA 怎么办？
</summary>

<br>

各平台安装 PWA 的方式不同，可参考这份通用说明：\
https://www.cdc.gov/niosh/mining/tools/installpwa.html

**桌面端 Chromium 系浏览器（Chrome、Edge、Vivaldi、Brave 等）** \
打开你的 WispDrop 实例。浏览器支持安装时，可以使用 WispDrop 内的安装按钮或浏览器的安装菜单。请确认提示中的名称是 WispDrop，地址是你自己的实例。

**桌面端 Firefox** \
Firefox 需要通过[浏览器扩展](https://addons.mozilla.org/de/firefox/addon/pwas-for-firefox/)安装 PWA。

**Android** \
只有 Google Chrome 或三星浏览器支持安装 PWA：
1. 打开你的 WispDrop 实例
2. 点击安装弹窗中的「安装」，或使用三点菜单中的「添加到主屏幕」
3. 在弹窗中点击「添加」

**iOS** \
只有 Safari 支持安装 PWA：
1. 打开你的 WispDrop 实例
2. 点击分享图标
3. 点击「添加到主屏幕」
4. 点击右上角的「添加」

**自建实例** \
自建实例除浏览器认可的本机地址外，需要通过受信任的 HTTPS 才能安装 PWA，详见 [PWA 相关测试](host-your-own.md#testing-pwa-related-features)。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    支持哪些浏览器？
</summary>

<br>

桌面端和移动端的主流现代浏览器都可用，但具体能力差别较大：流式写入磁盘、OPFS 暂存和断点续传依赖浏览器支持，不支持时会退回普通下载或内存路径。隐私模式、禁用了存储权限或空间不足都会影响大文件接收。跨网络直传还取决于网络能否建立 WebRTC 连接。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    内置浏览器打开为什么只显示提示？
</summary>

<br>

微信和 QQ 的内置浏览器对 WebRTC 与文件下载的支持不完整。检测到这些浏览器时，WispDrop 只显示一个全屏提示，请点击右上角选择「在默认浏览器中打开」。提示页不会注册 Service Worker、连接信令或读取本地配对数据。

<br>

</details>

## 使用技巧

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    有哪些快捷键？
</summary>

<br>

- 用 `Ctrl + Enter` 发送消息
- 按 `Esc` 关闭「发送」和「配对」对话框
- 用 `Ctrl/⌘ + C` 复制收到的消息
- 按 `Enter` 接受文件传输请求，按 `Esc` 拒绝

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    如何判断连接是直连还是经过了服务器？
</summary>

<br>

WispDrop 页面不会为每次传输实时标出「直连」还是「经 TURN 中转」。可以看两处提示：页脚的 `NAT4-like` / `STUN blocked` / `unknown` 徽标是客户端 NAT 启发式，仅供排查；设备卡片是否出现、传输是否完成反映的是实际连通结果。管理员启用 WebSocket 回退时，页面会提示流量将经由服务器转发（在 WebRTC 不可用时）。

直连、STUN 和 TURN 的区别见[技术说明](technical-documentation.md#encryption-webrtc-stun-and-turn)；连不上时的排查见本页「跨网络配对成功，但设备卡片不出现？」。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    iOS 上怎么把图片直接存到相册？
</summary>

<br>

如果 iOS 分享面板提供「存储图像」或「存储多张图像」，可以直接使用。较早的版本受 [WebKit 问题](https://github.com/WebKit/WebKit/pull/13111) 影响。没有该选项时，先下载文件，再从系统的分享面板保存。上游 PairDrop 提到的旧快捷指令不是 WispDrop 的集成功能。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    可以从系统「共享」或右键菜单直接发送吗？
</summary>

<br>

Android 在浏览器支持 Web Share Target API 时可以使用系统的分享目标。Windows 可用新发行包中的 `send with WispDrop.lnk` 配置「发送到」菜单；旧安装的 `send with PairDrop.lnk` 仍可继续使用。指南中的 iOS 快捷方式属于上游参考，不是 WispDrop 的集成功能。

* [Windows 右键菜单](how-to.md#send-multiple-files-and-directories-directly-from-context-menu-on-windows)
* [iOS 分享](how-to.md#send-directly-from-share-menu-on-ios)
* [Android 分享菜单](how-to.md#send-directly-from-share-menu-on-android)

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    可以用命令行发送文件或文字吗？
</summary>

<br>

可以。从本仓库的 [Releases](https://github.com/Vikrant-Aleph/WispDrop/releases) 下载 `wispdrop-cli.zip`（历史发行版仍为 `pairdrop-cli.zip`），按[使用指南](how-to.md#send-directly-via-command-line-interface)配置好实例后再发送。上游 PairDrop 的同名压缩包不是 WispDrop 发行版。

<br>

</details>

## 隐私与安全

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    连接是设备间直连，还是会经过第三方服务器？
</summary>

<br>

默认路径下，文件和文字通过 WebRTC 在设备之间传输；WispDrop 实例负责发现、配对和信令，也可能按配置提供 TURN 中继。TURN 转发的是加密后的 WebRTC 流量，但流量仍经过该中继。看到对方不代表一定能直连。

如果管理员启用了 [WebSocket 回退](host-your-own.md#websocket-fallback-for-vpn) 且传输实际走该路径，数据会经该 WispDrop 实例转发，服务器此时可以读取内容。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    文件会被保存在服务器上吗？
</summary>

<br>

使用 WebRTC 传输时，信令服务器不保存也不转发文件内容；使用 TURN 中继时，中继转发的是加密后的 WebRTC 流量。实例仍会处理信令和连接元数据。如果管理员启用了 WebSocket 回退且实际被使用，实例可以读取经由它传输的数据。具体以你所用实例的隐私说明为准。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    传输过程加密吗？
</summary>

<br>

WebRTC 在传输过程中加密。这并不免除你信任提供页面并处理信令的 WispDrop 实例，也不适用于另行启用的 WebSocket 回退。[PairDrop issue #180](https://github.com/schlagmichdoch/PairDrop/issues/180) 是上游讨论，不构成 WispDrop 的安全承诺或发布保证。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    配对或房间链接会被记录下来吗？
</summary>

<br>

带配对、房间或分享参数的链接只按原 URL 请求网络，不会被写入应用的运行期缓存；页面日志也不打印请求 URL、配对码或分享内容。不过浏览器历史、服务器访问日志、反向代理日志和浏览器自带的网络面板仍可能包含完整地址，分享截图或日志前请自行检查。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    有第三方 App 吗？
</summary>

<br>

下面这些第三方应用面向 PairDrop/Snapdrop 生态，与本 WispDrop 分支的兼容性未经核验，它们不是 WispDrop 官方应用：

1. [Snapdrop Android App](https://github.com/fm-sys/snapdrop-android)
2. [Snapdrop for Firefox (Addon)](https://github.com/ueen/SnapdropFirefoxAddon)
3. 也欢迎你来做一个 :)

<br>

</details>

## 项目与贡献

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    为什么不实现某个功能？
</summary>

<br>

WispDrop 和上游 PairDrop、Snapdrop 一样追求极简。界面被刻意做得很简单，功能筛选也非常谨慎，因为功能越多，复杂度增长越快，每个功能都可能影响其他功能。我们只聚焦「即时传输文件」这一个场景，不为少数边界情况增加整体复杂度。因此，出于简洁考虑，你的功能请求可能会被拒绝。

如果想进一步了解这种取舍，可以读《Insanely Simple: The Obsession that Drives Apple's Success》和《思考，快与慢》。

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    想支持 WispDrop，可以做什么？
</summary>

<br>

* [报告问题、反馈意见、提交建议](https://github.com/Vikrant-Aleph/WispDrop/issues)
* 在社交媒体上分享 WispDrop
* 修复缺陷并提交 pull request
* 做安全分析并提出改进建议

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    它是怎么工作的？
</summary>

<br>

参见[技术说明](technical-documentation.md)。

<br>

</details>

[< 返回首页](../README.md)

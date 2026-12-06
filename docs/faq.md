# Frequently Asked Questions

This FAQ covers WispDrop, the independently maintained PairDrop fork. Open the address of the WispDrop instance you want to use. For source code and support, see the [official GitHub project](../README.md#project-status).

## 如何接收大文件？

小文件在「接收」后沿用浏览器的下载流程。桌面浏览器支持保存对话框时，单个大于 50 MiB 的文件会在点击「接收」时请你选择目标路径；关闭对话框会取消本次接收。其他浏览器需要可写的浏览器私有存储（OPFS）。文件先写入其中，再交由浏览器下载；多文件仍可打包为 ZIP。若自动流式下载没有开始，或浏览器不支持该方式，可在接收结果中点击「通过普通下载」。如果浏览器也拦截普通下载，请检查站点下载权限。若提示存储不可用或空间不足，释放空间或换用支持写盘的浏览器。大文件不会自动改用内存保存。

### 已交给浏览器，是不是表示保存完成？

不是。支持流式下载时，文件写入浏览器私有存储并通过适用的校验后，会自动发起下载；浏览器从暂存中读完数据后，应用才自动清理暂存。关闭结果窗口不影响这次读取。「已交给浏览器」只确认数据已经交付，最终保存结果请在浏览器下载列表查看。下载读取中断时可从结果窗口重试；不支持流式下载的浏览器会保守留存暂存，不在关窗后按固定秒数删除。

### 「校验通过」是什么意思？

两端都支持时，接收端会在保存前比对传输内容的 SHA-256。比对失败时不会保存或下载出错的文件，可重新发送。旧版对端能继续传文件，但新版接收方会提示本次未校验。校验只检查文件内容是否一致，不能确认发送者身份或文件是否安全。

### 传了一半断开，能接着传吗？

如果接收端正在用支持断点的 OPFS 路径，断开后在同一浏览器、同一站点重新连接，由发送方再次选原文件、接收方再次接受。最近一次写入并确认的断点保留 24 小时；恢复的位置可能比断开前的进度略早。文件不匹配、断点过期或浏览器无法读取断点时会从头发送。直接保存到所选磁盘路径不会保留断点；清除站点数据也会移除断点。想放弃本次传输而不是留到以后续传，请在对应设备卡片选择「取消接收」；一旦开始最终保存，就不能再用此按钮撤销。

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    Help! I can't install the PWA!
</summary>

<br>

Here is a good guide on how to install PWAs on different platforms: \
https://www.cdc.gov/niosh/mining/tools/installpwa.html


**Chromium-based browser on Desktop (Chrome, Edge, Vivaldi, Brave, etc.)** \
Open your WispDrop instance. If the browser offers installation, use the install button in WispDrop or the browser's install menu. Check that the prompt shows WispDrop and the address of your own instance.

**Desktop Firefox** \
On Firefox, PWAs are installable via [this browser extensions](https://addons.mozilla.org/de/firefox/addon/pwas-for-firefox/)

**Android** \
PWAs are installable only by using Google Chrome or Samsung Browser:
1. Visit your WispDrop instance
2. Click _Install_ on the installation pop-up or use the three-dot-menu and click on _Add to Home screen_
3. Click _Add_ on the pop-up

**iOS** \
PWAs are installable only by using Safari:
1. Visit your WispDrop instance
2. Click on the share icon
3. Click _Add to Home Screen_
4. Click _Add_ in the top right corner

<br>

**Self-Hosted Instance?** \
To be able to install the PWA from a self-hosted instance, the connection needs to be [established through HTTPS](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Installable_PWAs).
See [this host your own section](host-your-own.md#testing-pwa-related-features) for more info.

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    Shortcuts?
</summary>

<br>

Available shortcuts:
- Send a message with `CTRL + ENTER`
- Close all "Send" and "Pair" dialogs by pressing `Esc`.
- Copy a received message to the clipboard with `CTRL/⌘ + C`.
- Accept file-transfer requests with `Enter` and decline with `Esc`.
<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    How to save images directly to the gallery on iOS?
</summary>

<br>

Use **Save Image** or **Save Images** if offered by the iOS share sheet. Older versions were affected by a [WebKit issue](https://github.com/WebKit/WebKit/pull/13111). If the option is missing, download the file first and use the system share sheet. The older shortcut mentioned by upstream PairDrop is not a WispDrop integration.

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    Is it possible to send files or text directly from the "Context" or "Share" menu?
</summary>

<br>

Android can use the browser's Share Target feature where supported. Windows can use the inherited CLI shortcut once you configure it for your own instance. The iOS shortcut in the guide is an upstream reference, not a WispDrop integration.

* [Windows context menu](how-to.md#send-multiple-files-and-directories-directly-from-context-menu-on-windows)
* [iOS sharing](how-to.md#send-directly-from-share-menu-on-ios)
* [Android share menu](how-to.md#send-directly-from-share-menu-on-android)

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    Is it possible to send files or text directly via CLI?
</summary>

<br>

Yes. Use the [CLI from this repository](how-to.md#send-directly-via-command-line-interface) and configure a WispDrop instance before sending. An upstream PairDrop archive is not a WispDrop release.

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    Are there any third-party Apps?
</summary>

<br>

These third-party apps target the PairDrop/Snapdrop ecosystem. Compatibility with this WispDrop fork has not been verified; they are not WispDrop apps:

1. [Snapdrop Android App](https://github.com/fm-sys/snapdrop-android)
2. [Snapdrop for Firefox (Addon)](https://github.com/ueen/SnapdropFirefoxAddon)
3. Feel free to make one :)

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    What about the connection? Is it a P2P connection directly from device to device or is there any third-party-server?
</summary>

<br>

By default, file and text transfers use WebRTC. WispDrop's signaling server helps browsers discover one another and establish the connection. A successful connection may be direct or may use a configured TURN relay; seeing a peer does not guarantee either path. See [WebRTC, STUN and TURN](technical-documentation.md#encryption-webrtc-stun-and-turn).

An operator can explicitly enable [WebSocket fallback](host-your-own.md#websocket-fallback-for-vpn) for peers without WebRTC. This sends the payload through that WispDrop instance rather than over WebRTC.

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    What about privacy? Will files be saved on third-party servers?
</summary>

<br>

For WebRTC transfers, WispDrop's signaling server does not store or forward the file payload. A TURN relay, when used, forwards encrypted WebRTC traffic. The instance still handles signaling and connection metadata. If an operator has enabled WebSocket fallback and it is used, the instance can read the relayed payload. Check the privacy notice of the instance you use.

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    What about security? Are my files encrypted while sent between the computers?
</summary>

<br>

WebRTC encrypts in transit. That does not remove the need to trust the WispDrop instance serving the application and handling signaling, and it does not apply to the separately configured WebSocket fallback. [PairDrop issue #180](https://github.com/schlagmichdoch/PairDrop/issues/180) is an upstream discussion, not a WispDrop security claim or release commitment.

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    Transferring many files with paired devices takes too long
</summary>

<br>

Naturally, if traffic needs to be routed through the TURN server
because your devices are behind different NATs, transfer speed decreases.

You can open a hotspot on one of your devices to bridge the connection,
which omits the need of the TURN server.

- [How to open a hotspot on Windows](https://support.microsoft.com/en-us/windows/use-your-windows-pc-as-a-mobile-hotspot-c89b0fad-72d5-41e8-f7ea-406ad9036b85#WindowsVersion=Windows_11)
- [How to open a hotspot on macOS](https://support.apple.com/guide/mac-help/share-internet-connection-mac-network-users-mchlp1540/mac)
- [Library to open a hotspot on Linux](https://github.com/lakinduakash/linux-wifi-hotspot)

You can also use mobile hotspots on phones to do that. 
Then, all data should be sent directly between devices and not use your data plan.

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    Why don't you implement feature xyz?
</summary>

<br>

WispDrop, like upstream PairDrop and Snapdrop, is a study in radical simplicity.
The user interface is insanely simple.
Features are chosen very carefully because complexity grows quadratically
since every feature potentially interferes with each other feature.
We focus very narrowly on a single use case: instant file transfer. 
Not facilitating optimal edge-cases means better flow for average users.
Don't be sad. We may decline your feature request for the sake of simplicity. 

Read *Insanely Simple: The Obsession that Drives Apple's Success*,
and/or *Thinking, Fast and Slow* to learn more.

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    WispDrop is awesome. How can I support it?
</summary>

<br>

* [File bugs, give feedback, submit suggestions](https://github.com/Vikrant-Aleph/WispDrop/issues)
* Share WispDrop on social media.
* Fix bugs and create a pull request.
* Do some security analysis and make suggestions.

<br>

</details>

<details>
<summary style="font-size:1.25em;margin-top: 24px; margin-bottom: 16px; font-weight: var(--base-text-weight-semibold, 600); line-height: 1.25;">
    How does it work?
</summary>

<br>

[See here for info about the technical implementation](/docs/technical-documentation.md)

<br>

</details>

[< Back](/README.md)

<a id="how-to-use-wispdrop"></a>

# WispDrop 使用指南

**简体中文** · [English](how-to.en.md)

> 来源与许可：本指南改写自上游 PairDrop 的文档，按 WispDrop 的实际情况更新。WispDrop 是基于 [PairDrop](https://github.com/schlagmichdoch/PairDrop) 的二次开发分支，保留上游署名，沿用 `GPL-3.0-only` 许可。下文出现的 `pairdrop` 命令、配置文件、脚本和系统集成文件名是从上游继承的内部名称，用于兼容已有安装，并不代表本项目的服务或品牌。

## 开始使用

在要互传的两台设备上打开**同一个** WispDrop 实例：可以是[公开实例](https://wispdrop.109601.xyz)，也可以是你自建或所在组织提供的实例。无需注册或安装。

- **同一局域网：** 两台设备通常会自动出现在彼此的设备列表里。
- **不同网络：** 在「配对设备」中生成六位配对码或二维码，在另一台设备输入或扫描；也可以让两台设备加入同一个「临时公共房间」。配对码 5 分钟内有效，且只能使用一次。
- **发送文件：** 点击或轻触对方的设备卡片，选择一个或多个文件；接收方点击「接收」后开始传输。桌面上也可以把文件拖到设备卡片上。
- **发送链接或文字：** 桌面端右键点击设备卡片，移动端长按卡片，粘贴链接或输入文字后发送。
- **已配对设备：** 配对关系保存在当前浏览器中，之后连接时可以继续互相发现，也可以在「管理已配对的设备」里单独启用「自动接收」。配对不创建账号，也不保证跨网络一定能传输。

跨网络时浏览器会尝试建立 WebRTC 连接。看到对方不代表一定能发送文件：部分网络需要实例配置 TURN 中继，见[部署说明](host-your-own.md#specify-stunturn-servers)。设备卡片一直没有出现或传输失败时，按[常见问题](faq.md)排查。

## 大文件与续传

接收大文件、保存位置、SHA-256 校验和 24 小时断点续传的具体规则与限制见[常见问题](faq.md)中的「传输文件」。

## 安装为 PWA

除浏览器认可的本机地址外，自建实例需要使用受信任的 HTTPS 才能安装。各平台的安装步骤见[常见问题](faq.md)。

<a id="send-directly-from-share-menu-on-ios"></a>
## 从 iOS 分享菜单直接发送

在 iOS 上打开你的 WispDrop 实例，在浏览器中选择文件或输入文字。上游 PairDrop 文档提到的 [iOS 快捷指令](https://routinehub.co/shortcut/13990/) 只是上游参考，不是 WispDrop 的下载项或推荐目标；通过它分享前，请先确认它会打开哪个地址。

<a id="send-directly-from-share-menu-on-android"></a>
## 从 Android 分享菜单直接发送

浏览器支持 [Web Share Target API](https://developer.mozilla.org/en-US/docs/Web/Manifest/share_target) 时，从你自己的实例安装 WispDrop PWA，然后就可以在系统分享菜单里选择 WispDrop。如果分享菜单里没有出现，请在浏览器中打开实例并直接选择文件。

<a id="send-directly-via-command-line-interface"></a>
## 通过命令行发送

[CLI](https://github.com/Vikrant-Aleph/WispDrop/tree/master/pairdrop-cli) 会把你配置的 WispDrop 实例在默认浏览器中打开，再由你选择接收方。它不假定任何公共服务地址，也不实现独立的传输协议。WispDrop 的 CLI 以上游 PairDrop v1.10.4 的脚本为基础，加入了实例配置校验和 WispDrop 措辞；上游 PairDrop 的发行包不包含这些改动。

<a id="usage"></a>
### 用法

在仓库根目录用 Bash（Windows 上为 Git Bash）运行：

```bash
bash ./pairdrop-cli/wispdrop --help
bash ./pairdrop-cli/wispdrop -d 'http://127.0.0.1:3000/'
bash ./pairdrop-cli/wispdrop -t 'Hello'
bash ./pairdrop-cli/wispdrop path/to/file
```

从发行归档解压后（归档没有外层目录），在解压目录中运行 `bash ./wispdrop ...`，参数相同。

`-d` 会把实例地址保存到 CLI 目录下的 `.pairdrop-cli-config`，供后续调用使用。回环地址只是本地实例的示例；远程实例请使用它自己的 HTTPS 地址，并以 `/` 结尾。没有配置地址时，CLI 会在准备载荷或打开浏览器之前停止。升级不会改写已有配置：指向 `pairdrop.net` 的旧配置会被视为上游默认值，CLI 会在发送前停止，直到你用 `-d` 显式设置自己的实例。

旧的 `pairdrop` 入口仍然保留（例如 `bash ./pairdrop-cli/pairdrop ...`），已有脚本和 `.pairdrop-cli-config` 不需要迁移。发送目录时，浏览器收到的压缩包文件名以 `_wispdrop.zip` 结尾。

<a id="setup"></a>
### 安装

#### Linux / Mac

从本仓库的 [Releases](https://github.com/Vikrant-Aleph/WispDrop/releases) 下载 `wispdrop-cli.zip`。归档没有外层目录，解压到你选定的固定位置：

```bash
unzip wispdrop-cli.zip -d ~/wispdrop-cli
cd ~/wispdrop-cli
chmod +x wispdrop pairdrop pairdrop.sh send-with-pairdrop
./wispdrop -d 'https://你的实例.example/'
```

把解压目录加入 `PATH`，或把 `wispdrop` 和 `pairdrop` 都链接到已在 `PATH` 中的目录，之后就能直接运行 `wispdrop`；Nautilus 脚本会用到保留的 `pairdrop` 入口。历史 WispDrop 发行版仍以 `pairdrop-cli.zip` 命名；上游 PairDrop 的同名归档不是 WispDrop 发行版。

#### Windows

使用 [Git Bash](https://gitforwindows.org/) 运行上面的命令。快捷方式还需要 [PowerShell 7](https://github.com/PowerShell/PowerShell)。把解压目录加入 `PATH`，或在调用前进入该目录。缺少 PowerShell 7 时快捷方式无法运行，请改用浏览器发送。

<a id="send-multiple-files-and-directories-directly-from-context-menu-on-windows"></a>
## 在 Windows 上从右键菜单发送多个文件和目录

新发行包中的 `send with WispDrop.lnk` 是一个 Windows「发送到」快捷方式。先安装 CLI 并用 `-d` 设置实例，然后打开「运行」对话框输入 `shell:sendto`，把快捷方式复制到该文件夹。在快捷方式属性中，把目标设为 `"C:\Program Files\PowerShell\7\pwsh.exe" -File "C:\path\to\wispdrop-cli\send-with-pairdrop.ps1"`，并按实际解压位置替换路径。旧包或旧安装中的 `send with PairDrop.lnk` 不受影响，可以继续使用。`send-with-pairdrop.ps1` 等脚本名沿用上游名称，不代表目标服务。

<a id="send-multiple-files-and-directories-directly-from-context-menu-on-ubuntu-using-nautilus"></a>
## 在 Ubuntu 的 Nautilus 中从右键菜单发送多个文件和目录

先安装 CLI，并把解压目录加入 `PATH`；在桌面会话的终端中确认 `command -v pairdrop` 指向本包，而不是旧的 PairDrop 安装。把 `send-with-pairdrop` 复制成菜单里显示的新名称：

```bash
cp ~/wispdrop-cli/send-with-pairdrop "$HOME/.local/share/nautilus/scripts/Send with WispDrop"
chmod +x "$HOME/.local/share/nautilus/scripts/Send with WispDrop"
```

脚本内容没有变化，只是显示名称改为 WispDrop；已经安装的旧脚本名可以保留不改。之后在 Nautilus 中选中文件或目录，从「脚本」菜单运行它。该集成沿用上游的脚本内容；你的桌面环境不提供 Nautilus 脚本菜单时，请改用浏览器。

## File Handling API

上游 PairDrop 移除了 File Handling API 集成，因为它会覆盖一些默认文件关联（[#17](https://github.com/schlagmichdoch/PairDrop/issues/17)、[#116](https://github.com/schlagmichdoch/PairDrop/issues/116)、[#190](https://github.com/schlagmichdoch/PairDrop/issues/190)）。这与 Android 的 Share Target API 是两回事。

[返回 README](../README.md)

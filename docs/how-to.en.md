# WispDrop user guide

[简体中文](how-to.md) · **English**

> Source and license: this guide is inherited from upstream PairDrop and updated for WispDrop. WispDrop is a secondary development fork of [PairDrop](https://github.com/schlagmichdoch/PairDrop), keeps the upstream credits, and uses the `GPL-3.0-only` license. The `pairdrop` command, configuration file, scripts and system-integration filenames below are inherited internal names kept for compatibility with existing installations; they do not name this project or its service.

## Getting started

Open the **same** WispDrop instance on the devices you want to use: the [public instance](https://wispdrop.109601.xyz), or an instance you or your organization runs. No sign-up or installation is required.

- **Same local network:** the devices usually appear in each other's device list automatically.
- **Different networks:** generate a six-digit pairing code or QR code under "Pair devices", then enter or scan it on the other device; alternatively, join the same "Temporary public room" on both devices. Pairing codes expire after 5 minutes and can be used only once.
- **Sending files:** click or tap the other device card and choose one or more files; the transfer starts when the recipient accepts it. On a desktop you can also drop files onto the device card.
- **Sending links or text:** right-click the device card on desktop, or press and hold it on mobile, then paste the link or type a message.
- **Paired devices:** pairing is stored in the current browser, so paired devices can keep discovering each other on later connections, and you can enable "Auto accept" separately for each paired device. Pairing creates no account and does not guarantee that transfers across networks will work.

Across networks the browsers try to establish a WebRTC connection. Seeing a peer does not guarantee a usable transfer path: some networks need a TURN relay configured on the instance (see the [deployment notes](host-your-own.md#specify-stunturn-servers)). If a device card never appears or a transfer fails, follow the [FAQ (Chinese)](faq.md).

## Large files and resume

See the [FAQ (Chinese)](faq.md) section on transfers for the rules and limits that apply to receiving large files, choosing a save location, SHA-256 verification, and resuming within 24 hours.

## Install as a PWA

Except for local addresses the browser treats as trusted, a self-hosted instance must serve the page over trusted HTTPS to be installable. See the [FAQ (Chinese)](faq.md) for installation steps on each platform.

## Send directly from share menu on iOS

Open your WispDrop instance in Safari and select the files or enter the text there. The [iOS shortcut documented by upstream PairDrop](https://routinehub.co/shortcut/13990/) is an upstream reference, not a WispDrop download or an endorsed target. Check where a shortcut opens before sharing anything through it.

## Send directly from share menu on Android

If your browser supports the [Web Share Target API](https://developer.mozilla.org/en-US/docs/Web/Manifest/share_target), install the WispDrop PWA from your own instance and select it from the device's share menu. If WispDrop does not appear, open the instance in the browser and select the file there.

## Send directly via command-line interface

The CLI opens the configured WispDrop instance in the default browser, where you choose the receiver. It does not assume a public service URL and does not implement a separate transfer protocol. WispDrop's CLI is based on the upstream PairDrop CLI from v1.10.4 and adds instance-configuration checks and WispDrop wording; upstream PairDrop releases do not contain those changes.

### Usage

From this checkout in Bash (Git Bash on Windows):

```bash
bash ./pairdrop-cli/wispdrop --help
bash ./pairdrop-cli/wispdrop -d 'http://127.0.0.1:3000/'
bash ./pairdrop-cli/wispdrop -t 'Hello'
bash ./pairdrop-cli/wispdrop path/to/file
```

From a release archive, extract it (the archive has no outer directory) and run `bash ./wispdrop ...` in the extracted directory with the same arguments.

`-d` saves the instance URL in `.pairdrop-cli-config` in the CLI directory for later calls. Loopback is only an example for a local instance; a remote instance needs its own HTTPS URL, including the trailing slash. With no configured URL, the CLI stops before preparing payloads or opening a browser. Upgrading does not rewrite an existing setting: a legacy `pairdrop.net` address is treated as the upstream PairDrop default, and the CLI stops before sending until you set your own instance with `-d`.

The old `pairdrop` entry is still available (for example, `bash ./pairdrop-cli/pairdrop ...`), so existing scripts and `.pairdrop-cli-config` files keep working. When you send a directory, the receiver gets a ZIP archive whose name ends in `_wispdrop.zip`.

### Setup

#### Linux / Mac

Download `wispdrop-cli.zip` from this repository's [Releases](https://github.com/Vikrant-Aleph/WispDrop/releases). The archive has no outer directory; extract it to a fixed location:

```bash
unzip wispdrop-cli.zip -d ~/wispdrop-cli
cd ~/wispdrop-cli
chmod +x wispdrop pairdrop pairdrop.sh send-with-pairdrop
./wispdrop -d 'https://your-instance.example/'
```

Add the extracted directory to `PATH`, or link both `wispdrop` and `pairdrop` into a directory already on `PATH`, and then run `wispdrop` directly; the Nautilus script uses the retained `pairdrop` entry. Historical WispDrop releases still name the archive `pairdrop-cli.zip`; an archive with that name from upstream PairDrop is not a WispDrop release.

#### Windows

Use [Git Bash](https://gitforwindows.org/) to run the commands above. The shortcut also requires [PowerShell 7](https://github.com/PowerShell/PowerShell). Add the extracted directory to `PATH`, or change into it before calling the CLI. Without PowerShell 7 the shortcut cannot run; use the browser instead.

## Send multiple files and directories directly from context menu on Windows

`send with WispDrop.lnk` in the new release archive is a Windows Send To shortcut. Install the CLI and set your instance with `-d` first, then open `shell:sendto` from the Run dialog and copy the shortcut into that folder. In the shortcut's properties, set the target to `"C:\Program Files\PowerShell\7\pwsh.exe" -File "C:\path\to\wispdrop-cli\send-with-pairdrop.ps1"`, replacing the path with where you extracted the archive. The old `send with PairDrop.lnk` from earlier packages or installations is unaffected and keeps working. Script names such as `send-with-pairdrop.ps1` are inherited internal names, not the name of the destination service.

## Send multiple files and directories directly from context menu on Ubuntu using Nautilus

Install the CLI and add the extracted directory to `PATH`; in a terminal started from the desktop session, confirm `command -v pairdrop` resolves to this package rather than an older PairDrop installation. Copy the script under the name shown in the menu:

```bash
cp ~/wispdrop-cli/send-with-pairdrop "$HOME/.local/share/nautilus/scripts/Send with WispDrop"
chmod +x "$HOME/.local/share/nautilus/scripts/Send with WispDrop"
```

The script content is unchanged and only the displayed name becomes WispDrop; an already installed old script name can stay as it is. Then select files or directories in Nautilus and run it from the Scripts menu. The integration keeps the upstream script content; if your desktop does not provide the Nautilus scripts menu, use the browser instead.

## File Handling API

Upstream PairDrop removed its File Handling API integration after it overwrote some default file associations ([#17](https://github.com/schlagmichdoch/PairDrop/issues/17), [#116](https://github.com/schlagmichdoch/PairDrop/issues/116), [#190](https://github.com/schlagmichdoch/PairDrop/issues/190)). This is separate from Android's Share Target API.

[Back to the README](../README.en.md)

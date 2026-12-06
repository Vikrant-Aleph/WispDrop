# How to use WispDrop

> This guide is inherited from upstream PairDrop. WispDrop is a secondary development fork of PairDrop. These instructions use your own WispDrop instance. The inherited command, configuration and integration filenames keep their `pairdrop` names for compatibility.

## Send directly from share menu on iOS

Open your WispDrop instance in a browser and select the files or enter the text there. The [iOS shortcut documented by upstream PairDrop](https://routinehub.co/shortcut/13990/) is an upstream reference, not a WispDrop download or an endorsed target. Check where a shortcut opens before sharing anything through it.

## Send directly from share menu on Android

If your browser supports the [Web Share Target API](https://developer.mozilla.org/en-US/docs/Web/Manifest/share_target), install the WispDrop PWA from your own instance and select it from the device's share menu. If WispDrop does not appear, open the instance in the browser and select the file there.

## Send directly via command-line interface

The CLI opens the configured WispDrop instance in the default browser, where you choose the receiver. It does not assume a public service URL. The upstream PairDrop releases do not contain this fork's CLI changes.

### Usage

From this checkout in Bash (Git Bash on Windows):

```bash
bash ./pairdrop-cli/pairdrop --help
bash ./pairdrop-cli/pairdrop -d 'http://127.0.0.1:3000/'
bash ./pairdrop-cli/pairdrop -t 'Hello'
bash ./pairdrop-cli/pairdrop path/to/file
```

The `-d` command saves the instance URL for subsequent calls. Loopback is an example for a local instance; for a remote instance use its own HTTPS URL, including the trailing slash. With no configured URL, the CLI stops before preparing payloads or opening a browser. Existing settings are not rewritten on upgrade: a legacy `pairdrop.net` address is treated as the upstream PairDrop default, and the CLI stops before sending until you set your own instance with `-d`. Running `-d` against that address records an explicit choice.

### Setup

#### Linux / Mac

Keep the `pairdrop-cli/` directory together. Use the script from this checkout or an archive explicitly identified as a WispDrop artifact and matched to a published revision. Run the CLI with Bash as above, or make the script executable and add it to your `PATH`. Save the address with `pairdrop -d` after installation.

#### Windows

Use [Git Bash](https://gitforwindows.org/) to run the examples. Keep the wrappers next to the `pairdrop` script. Set your instance with `-d` before using the Windows Send To shortcut.

## Send multiple files and directories directly from context menu on Windows

The inherited `send with PairDrop.lnk` is a Windows Send To shortcut. Install the [CLI](#windows) first and verify its configured instance. Open `shell:sendto` from the Run dialog and copy the shortcut into that folder. In the shortcut's properties, point its target to the `send-with-pairdrop.ps1` file from this checkout or matching WispDrop archive. The shortcut requires [PowerShell 7](https://github.com/PowerShell/PowerShell) and Git Bash. The inherited shortcut name is not the name of the destination service.

## Send multiple files and directories directly from context menu on Ubuntu using Nautilus

Install the [CLI](#linux--mac) and configure your instance. Copy `send-with-pairdrop` to `~/.local/share/nautilus/scripts/` and mark it executable. Select the script from the Nautilus Scripts menu. This is an inherited integration; use the browser if it is unavailable on your desktop.

## File Handling API

Upstream PairDrop removed its File Handling API integration after it overwrote some default file associations ([#17](https://github.com/schlagmichdoch/PairDrop/issues/17), [#116](https://github.com/schlagmichdoch/PairDrop/issues/116), [#190](https://github.com/schlagmichdoch/PairDrop/issues/190)). This is separate from Android's Share Target API.

[Back to the README](../README.md)

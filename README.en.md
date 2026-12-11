<a href="https://github.com/Vikrant-Aleph/WispDrop">
  <img src="public/images/wispdrop.svg" alt="WispDrop" width="96" height="96">
</a>

<a name="project-status"></a>

# WispDrop

[简体中文](README.md) · **English**

[![GitHub release](https://img.shields.io/github/v/release/Vikrant-Aleph/WispDrop)](https://github.com/Vikrant-Aleph/WispDrop/releases)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/Vikrant-Aleph/WispDrop/engineering-checks.yml?branch=master)](https://github.com/Vikrant-Aleph/WispDrop/actions)

WispDrop shares files, links, and text between devices in your browser. No sign-up or installation is required.

**[Open WispDrop](https://wispdrop.109601.xyz)** · [User guide](docs/how-to.en.md) · [FAQ (Chinese)](docs/faq.md)

| Light theme (desktop) | Dark theme (desktop) |
| --- | --- |
| <img src="docs/images/app-desktop-light.png" alt="WispDrop home page in the light theme, showing the title, radar and pairing entry" width="440"> | <img src="docs/images/app-desktop-dark.png" alt="WispDrop home page in the dark theme, showing the title, radar and pairing entry" width="440"> |

<img src="docs/images/app-mobile-dark.png" alt="WispDrop on a phone in the dark theme, showing a device card and the footer identity" width="200">

## Features

- Devices on the same local network can usually discover each other. Across networks, use a pairing code, QR code, or temporary public room. Whether the transfer works depends on the network.
- Stream large files. With compatible browsers and peers, you can resume transfers, retry saving, and verify file contents with SHA-256.
- Use the desktop or mobile layout with a light, dark, or system theme. Install WispDrop as a PWA if your browser supports it.

## Quick start

### How to use it

1. Open the same WispDrop URL on the devices you want to use.
2. On the same local network, the other device usually appears automatically. On different networks, join the same temporary public room or pair with a six-digit code or QR code.
3. Click or tap the other device card and select files. The transfer starts when the recipient accepts it. To send a link or text, right-click or press and hold the device card, then paste the link or type a message.

Pairing or joining the same room does not guarantee a usable transfer path. The browsers need a working WebRTC connection; some networks require a configured [TURN relay](docs/host-your-own.md#specify-stunturn-servers).

## What changed from PairDrop?

The comparison uses [PairDrop 1.11.3](https://github.com/schlagmichdoch/PairDrop/tree/372814cf19d13dcc77300b23f4ff9f638458bb42), the version WispDrop forked from, not the latest upstream release.

| Improvement | What changed |
| --- | --- |
| Interface | The home page, device cards, and pairing, room, and transfer dialogs share a consistent style, with updated theme switching and narrow layouts. Device cards and dialogs work with the keyboard. The wide radar ripple on the home page is decorative. |
| Large files and integrity checks | The sender limits its WebRTC send queue. The receiver can write chunks to a chosen disk location or to the origin private file system (OPFS), which can also stage large multi-file ZIPs without holding the full file in memory. When both peers support it, the receiver verifies each file with incremental SHA-256 before completing the transfer. Files from older peers are marked as unverified. |
| Resume and retry saving | If both peers support resume and the receiver still has a checkpoint, the sender reselects the original file and the receiver accepts again. If saving fails after the transfer, the receiver can retry without a new transfer while the staged file is still available. |
| Network recovery and diagnostics | After a Wi-Fi or interface change, the page waits for the server heartbeat. If the socket goes silent, it reconnects with the same device identity and room. The image adds a multi-STUN default and the app adds connection hints. Discovery and direct connections still depend on the network. |

WispDrop also tightens handling of pairing, signaling, and sensitive links; see “Privacy and security” below.

## Architecture

```mermaid
flowchart LR
    A[Browser A]
    B[Browser B]
    subgraph Server[WispDrop instance]
        H[Node.js / Express]
        S[WebSocket server]
    end
    A -->|"HTTP(S): load app and config"| H
    B -->|"HTTP(S): load app and config"| H
    A <-->|"WS(S): discovery, pairing, signaling"| S
    B <-->|"WS(S): discovery, pairing, signaling"| S
    A <-->|"WebRTC DataChannel: encrypted file and text transfers"| B
```

The diagram shows the default data path. WebRTC can connect directly or pass encrypted traffic through a configured TURN relay. WebSocket data fallback is off by default. See the [architecture notes](docs/architecture.md).

## Browser support

- Use a modern browser with WebRTC enabled. On desktop, try Chrome or Edge first. Saving, resume, and PWA installation vary across Firefox, Safari, and mobile browsers. Project testing has focused on local Chromium, with no full test matrix across browsers and mobile devices. PWA installation needs trusted HTTPS except on local addresses the browser treats as secure.
- Receiving large files requires direct disk writes or writable OPFS. Private browsing, storage restrictions, or low disk space can prevent the browser from saving the file. Large files do not automatically fall back to memory. When the OPFS receive path supports resume, checkpoints last up to 24 hours and are only usable in the same browser on the same site. See the [FAQ (Chinese)](docs/faq.md) for details.
- In detected WeChat or QQ in-app browsers, WispDrop only shows a prompt to open the site in the device's default browser.

## Privacy and security

- WebRTC encrypts files and text in transit. The signaling server does not relay or store that content, but it still handles connection and signaling metadata. Configured STUN services can see the source IP and port of requests, not the files or text. Use an instance you trust. SHA-256 checks file contents; it does not authenticate the sender or tell you whether a file is safe.
- Admins can enable [WebSocket data fallback](docs/host-your-own.md#websocket-fallback-for-vpn) for peers without WebRTC. It does not take over when WebRTC peers fail to connect. If a transfer uses it, the instance can read the payload it relays.
- Pairing codes expire and can only be used once. The server limits pairing attempts and checks room membership before relaying signaling messages. It uses forwarded client IPs only when a trusted proxy hop count is configured.
- Links with pairing, room, or share parameters are fetched by their original URL and stay out of the app's runtime cache. The page does not log request URLs, pairing codes, or shared text. Browser history, server or reverse-proxy access logs, and browser network tools may still contain the full URL.

## Self-hosting

### Run locally

Clone the repository, install the locked dependencies, and start a local instance:

```sh
npm ci
npm start -- --localhost-only
```

Open <http://127.0.0.1:3000> on the machine running the server. This command binds to loopback only. See the [development notes](docs/development.md) for Node.js requirements and isolated test settings.

### Run with Docker

Build the image from this checkout. Upstream PairDrop images do not contain WispDrop's changes.

```sh
docker build -t wispdrop:local .
docker run -p 127.0.0.1:3000:3000 wispdrop:local
```

The example publishes the port on host loopback only, for local testing.

### Expose your instance

Follow the [deployment guide](docs/host-your-own.md) to use a trusted HTTPS/WSS reverse proxy and set `TRUST_PROXY` to match the actual number of trusted proxy hops. TURN is not configured by default. Use [`RTC_CONFIG`](docs/host-your-own.md#specify-stunturn-servers) to set the STUN/TURN list sent to browsers.

Unless you override it, the image built from this repository uses [four STUN endpoints](docs/host-your-own.md#built-in-stun-list-ice-diagnostics-and-nat-heuristic). Direct Node runs and the checked-in default Compose setup use one STUN endpoint by default. To use the four-endpoint list in either setup, select it explicitly with `RTC_CONFIG`. Browsers can try reachable endpoints, but STUN does not relay files or guarantee a direct connection.

When a direct connection fails, the page may suggest symmetric NAT/CGNAT, a firewall, or other network restrictions. Without TURN, device cards may not appear. The footer's `NAT4-like`, `STUN blocked`, and `unknown` labels are client-side hints, not an exact NAT1 through NAT4 classification. The heuristic never reports `cone-like`.

## Getting involved

- [How to use it](docs/how-to.en.md) · [FAQ (Chinese)](docs/faq.md) · [Architecture](docs/architecture.md)
- [Report an issue or request a feature](https://github.com/Vikrant-Aleph/WispDrop/issues/new/choose) · [Contributing](CONTRIBUTING.md)
- Translation files originate in PairDrop; upstream translations are managed on [Hosted Weblate](https://hosted.weblate.org/engage/pairdrop/).

## License

WispDrop is licensed under [GPL-3.0-only](LICENSE) (`GPL-3.0-only`).

## Project origins

WispDrop is independently maintained and builds on PairDrop, which grew out of [Snapdrop](https://github.com/RobinLinus/snapdrop). Local discovery, device pairing, temporary public rooms, and PWA installation come from PairDrop. The upstream project is at <https://github.com/schlagmichdoch/PairDrop>.

Thanks to PairDrop author **schlagmichdoch**, Snapdrop author **Robin Linus**, and both projects' contributors. See the [upstream README](https://github.com/schlagmichdoch/PairDrop/blob/372814cf19d13dcc77300b23f4ff9f638458bb42/README.md) for full credits.

- This repository: <https://github.com/Vikrant-Aleph/WispDrop>
- Upstream: <https://github.com/schlagmichdoch/PairDrop>
- [Third-party notices and corresponding source](THIRD-PARTY-NOTICES.md) · [Bundled license texts](licenses/)

Identify the published commit or tag used to build each release. For containers, see the OCI source and revision labels. For CLI archives, see the bundled `SOURCE` file. Public instances should provide access to the license, third-party notices, and matching source. See the [publication checklist](docs/development.md#公开网站发布前核对).

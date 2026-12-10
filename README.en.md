<a href="https://github.com/Vikrant-Aleph/WispDrop">
  <img src="public/images/wispdrop.svg" alt="WispDrop" width="96" height="96">
</a>

<a name="project-status"></a>

# WispDrop

[简体中文](README.md) · **English**

[![GitHub release](https://img.shields.io/github/v/release/Vikrant-Aleph/WispDrop)](https://github.com/Vikrant-Aleph/WispDrop/releases)
[![License: GPL-3.0](https://img.shields.io/badge/License-GPL--3.0-blue.svg)](LICENSE)
[![CI](https://img.shields.io/github/actions/workflow/status/Vikrant-Aleph/WispDrop/engineering-checks.yml?branch=master)](https://github.com/Vikrant-Aleph/WispDrop/actions)

WispDrop is a website for sharing files, links, and text between devices. It works on a local network and over the internet, right in your browser. No sign-up or installation required. It supports large-file streaming and resumable transfers.

**[Open WispDrop](https://wispdrop.109601.xyz)** · [User guide](docs/how-to.en.md) · [FAQ (Chinese)](docs/faq.md)

## Quick Start

### Run Locally

Clone the repository, install the locked dependencies, and start a local instance:

```sh
npm ci
npm start -- --localhost-only
```

Open <http://127.0.0.1:3000> on the machine running the server. To make your instance available to other devices, see the [deployment guide](docs/host-your-own.md) and [development notes](docs/development.md) for HTTPS, trusted proxies, and ICE configuration.

### Run with Docker

Build the image from this checkout; upstream PairDrop images do not contain the changes described here:

```sh
docker build -t wispdrop:local .
docker run -p 127.0.0.1:3000:3000 wispdrop:local
```

The example binds the host port to loopback and is meant for local testing. See the [deployment guide](docs/host-your-own.md) for a public instance.

## How to use it

1. Open the same WispDrop URL on the devices you want to use.
2. **On the same local network**, devices can usually discover each other. **On different networks**, join the same temporary public room or pair the devices with a six-digit code or QR code.
3. Click or tap the other device to select files. The transfer starts once the recipient accepts it. To send a link or text, right-click or press and hold the device card, then paste the link or type a message.

For internet transfers, the browsers try to establish a WebRTC connection. Some networks require the instance to use a TURN relay. See the [internet transfer settings](docs/host-your-own.md#specify-stunturn-servers) if you're running your own instance.

## Architecture

```text
Browser A ─── HTTPS ──> Express (static files)
                          ↓
                     WebSocket (signaling)
                          ↓
Browser A <── WebRTC ──> Browser B
    (DataChannel)
```

- **Browser**: PWA that renders the UI and carries the WebRTC data channel
- **Express**: Node.js server that serves the static shell and runtime config
- **WebSocket**: discovery, pairing, and signaling
- **WebRTC**: encrypted file and text transfer directly between devices

## What changed from PairDrop?

The comparison uses [PairDrop 1.11.3](https://github.com/schlagmichdoch/PairDrop/tree/372814cf19d13dcc77300b23f4ff9f638458bb42), the version WispDrop forked from, not the latest upstream release.

| Improvement | What it means in practice |
| --- | --- |
| Redesigned interface | The home page, device cards, and the pairing, room, and transfer dialogs use a unified new look; the light, dark, and follow-system theme switching has been refined, and layouts adapt to narrow screens. Device cards and dialogs can be used from the keyboard. The home page adds a decorative radar ripple that covers almost the whole screen. |
| Large-file streaming | The sender limits the size of its WebRTC send queue. Supported browsers can write chunks to disk or to browser storage (OPFS), which can also stage large multi-file ZIP archives, so the full file does not stay in memory. |
| Resume and retry saving | If both devices support resume and the receiver still has a checkpoint, select the original file again and accept the transfer on the receiving device. If saving fails after the transfer, you can retry while the staged file is still available, without sending it again. |
| File integrity checks | When both devices support verification, the receiver checks each file with incremental SHA-256 before completing the transfer. Files from older peers can still be received but are marked as unverified. |
| Multiple STUN servers in the image default | The Docker image uses [four STUN endpoints](docs/host-your-own.md#built-in-stun-list-ice-diagnostics-and-nat-heuristic) unless deployment settings override it. Browsers can try the reachable servers, though a direct connection is not guaranteed. In a direct Node run or with the checked-in default Compose settings, explicitly select this list with `RTC_CONFIG`. |
| Reconnect after a network change | After a Wi-Fi or interface change the page waits for the server heartbeat and reconnects only when the socket is silent. It keeps the same device identity and room instead of disconnecting on every network-information change. |
| Direct-failure hint and NAT heuristic | The footer shows `NAT4-like`, `STUN blocked` or `unknown`; a failed direct connection is reported as a possible symmetric NAT/CGNAT, firewall or network limit. This is a client-side heuristic, not an exact NAT1–NAT4 classification, and `cone-like` is never shown. Without a TURN relay, devices may still fail to appear. |
| Pairing and signaling safeguards | Pairing codes expire and can only be used once. The server limits pairing attempts, checks room membership before relaying signals, and uses forwarded client IPs only when a trusted proxy hop count is configured. |
| Privacy and caching | Links carrying pairing, room or share parameters are fetched by their original URL and are not written to the runtime cache; page logs do not print request URLs, pairing codes or shared text. |
| Guidance for WeChat and QQ | When WispDrop detects these in-app browsers, it prompts the user to open the site in the device's default browser. |

See the [FAQ (Chinese)](docs/faq.md) for browser requirements and how long checkpoints are kept.

Files and text normally travel over WebRTC. The server handles discovery, pairing, and signaling, and WebSocket data fallback is off by default. Seeing a peer across networks does not guarantee a usable transfer path: some networks need a configured TURN relay. See the [architecture notes](docs/architecture.md) for details.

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

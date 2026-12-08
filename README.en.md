<a href="https://github.com/Vikrant-Aleph/WispDrop">
  <img src="public/images/wispdrop.svg" alt="WispDrop" width="96" height="96">
</a>

# _Send it_, with [WispDrop](https://github.com/Vikrant-Aleph/WispDrop)

[简体中文](README.md) · **English**

WispDrop sends files, links, and text between browsers without an account or a native app. Open the same WispDrop instance on both devices, select a peer, and send. For files, the receiving device accepts the transfer first.

WispDrop is a secondary development fork of [PairDrop](https://github.com/schlagmichdoch/PairDrop), which builds on [Snapdrop](https://github.com/RobinLinus/snapdrop). WispDrop is maintained independently. Local device discovery, persistent pairing by code or QR, temporary public rooms, and PWA installation are inherited from PairDrop.

## Project status

This GitHub repository is the official home of WispDrop for source code, documentation, and issue reports. To run your own instance, see the [deployment guide](docs/host-your-own.md). `pairdrop.net` is the upstream PairDrop service, not a WispDrop endpoint.

## What changed from PairDrop?

This comparison uses the fork's [PairDrop 1.11.3 baseline](https://github.com/schlagmichdoch/PairDrop/tree/372814cf19d13dcc77300b23f4ff9f638458bb42), not the latest upstream release.

| Change | What it means in practice |
| --- | --- |
| Large-file streaming | The sender throttles its WebRTC queue. On supported browsers the receiver can write chunks to a selected disk file or to browser-managed storage (OPFS), instead of holding the full file in memory. Large multi-file ZIPs can also be staged in OPFS. |
| File verification | When both peers support it, the receiver checks each file with incremental SHA-256 before completing it. Files from older peers can still be received but are marked as unverified. |
| Resume and download retry | With a compatible peer, browser, and OPFS checkpoint, reselecting the same file can resume from matching data after an interruption. If saving a completed transfer fails, a staged file can be retried without resending it while the source is still available. |
| Signaling safeguards | Pairing codes expire and are single-use. The server limits pairing attempts, checks room membership before relaying signals, and only trusts forwarded client IPs when a proxy hop count is configured. |
| Multiple STUN servers (beta.2 / beta.3 images) | The beta images include [four STUN endpoints](docs/host-your-own.md#wispdrop-beta3-built-in-stun-list-ice-diagnostics-and-nat-heuristic). If one is unreachable in a region or on a particular network, the browser can try the others when gathering ICE candidates. This reduces reliance on a single server but does not guarantee a direct connection across networks. |
| Network-change reconnect (beta.3 image) | After a Wi-Fi or interface change the page waits for the server heartbeat and reconnects only when the socket is silent. It keeps the same peerId and room instead of sending a disconnect on every network-information change. |
| Direct-failure hint and NAT heuristic (beta.3 image) | The footer shows `NAT4-like`, `STUN blocked` or `unknown`; a failed direct connection is reported as a possible symmetric NAT/CGNAT, firewall or network limit. This is a client-side heuristic, not an exact NAT1–NAT4 classification, and `cone-like` is never shown. Without TURN, devices may still fail to appear. |
| Privacy and caching | Links carrying pairing, room or share parameters bypass the runtime cache and are fetched by their original URL; server and page logs do not print request URLs, pairing codes or shared text. |
| WeChat and QQ browser guidance | The detected in-app browsers are prompted to open WispDrop in the device's default browser. |

File data normally travels over a WebRTC DataChannel. The server serves the app and handles discovery, pairing, and signaling. Seeing a peer across networks does not guarantee a usable transfer path: some networks need a configured TURN relay, and WebSocket fallback is off by default. Streaming, resume, and installation depend on browser support; these changes are not a universal file-size or browser-compatibility guarantee.

## Run it from source

With Node.js and npm installed, run these commands from the project root:

```sh
npm ci
npm start -- --localhost-only
```

Open `http://127.0.0.1:3000` on that machine. This is a local smoke-test setup, not a way to reach the instance from another device. For multi-device use, see the [deployment notes](docs/host-your-own.md) and [WispDrop development notes](docs/development.md) for HTTPS, trusted proxies, and ICE configuration. Upstream PairDrop images do not include the changes described here.

- [How to use it](docs/how-to.md) · [FAQ](docs/faq.md) · [Architecture](docs/architecture.md)
- [Report an issue or request a feature](https://github.com/Vikrant-Aleph/WispDrop/issues/new/choose) · [Contributing](CONTRIBUTING.md)
- Translation files originate in PairDrop; upstream translations are managed on [Hosted Weblate](https://hosted.weblate.org/engage/pairdrop/).

## License and provenance

This repository carries the **GNU General Public License v3.0** (`GPL-3.0-only`); the upstream [license text](LICENSE) is unchanged. WispDrop's modifications, including the transfer and signaling changes above and the WispDrop branding, are recorded in this fork (December 2026). Thanks to **schlagmichdoch** and the PairDrop contributors, and **Robin Linus** and the Snapdrop contributors. Original copyright notices remain in the source, and the [upstream README](https://github.com/schlagmichdoch/PairDrop/blob/372814cf19d13dcc77300b23f4ff9f638458bb42/README.md) records the inherited feature credits.

- This repository: <https://github.com/Vikrant-Aleph/WispDrop>
- Upstream: <https://github.com/schlagmichdoch/PairDrop>
- [Third-party notices and corresponding source](THIRD-PARTY-NOTICES.md) · [Bundled license texts](licenses/)

Build public releases from a published commit or tag of this repository and identify that exact revision. For containers, check the OCI source and revision labels; for CLI archives, see the bundled `SOURCE` file. A public website needs an accessible way for visitors to find its license, third-party notices, and matching source. See the [publication checklist](docs/development.md#公开网站发布前核对).

# Technical documentation

> This document is inherited from upstream PairDrop. WispDrop is a secondary development fork of PairDrop. The [architecture notes (Chinese)](architecture.md) describe this fork's implementation; upstream references explain its PairDrop/Snapdrop lineage.

## Encryption, WebRTC, STUN and TURN

The instance that serves WispDrop also handles device discovery, pairing and WebRTC signaling by default. Signaling exchanges the information the browsers need to establish a connection. When hosting the app publicly, serve both the page and signaling over HTTPS/WSS.

WebRTC encrypts traffic on its DataChannel. The browsers try usable ICE candidate pairs: a connection may work directly, use STUN to discover a usable address, or relay through a TURN server if one is configured. Sharing a network, being paired, or having IPv6 does not by itself guarantee a direct path. TURN relays the WebRTC traffic; STUN does not carry file data.

The `WS_FALLBACK` option is separate from TURN. It is off by default. When enabled and used because a peer lacks WebRTC, the instance server relays the payload and can read it. It is not an automatic fallback when WebRTC peers fail to establish a usable path. See [the deployment guide](host-your-own.md#specify-stunturn-servers) for configuring ICE servers and [the FAQ (Chinese)](faq.md) for what the transfer path means for privacy.

## Device pairing

Devices exchange a short code through the instance server and store the resulting pairing secrets locally in IndexedDB. On later connections, the server uses shared secrets to make paired devices discoverable. Pairing adds to local discovery; it does not create a user account or guarantee that devices on different networks can transfer files.

This design comes from PairDrop and builds on earlier [Snapdrop discussions](https://github.com/RobinLinus/snapdrop/pull/214). For this fork's code expiry, room membership and proxy behavior, see the [architecture notes (Chinese)](architecture.md).

[Back to the README](../README.en.md)

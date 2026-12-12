# Deployment Notes

> This guide is inherited from upstream PairDrop. WispDrop is a secondary development fork of PairDrop. The project home is the [WispDrop README](../README.en.md#project-status). This guide covers running your own instance; see the public deployment checklist in the [Chinese development guide](development.md#公开网站发布前核对) (Chinese) if you expose it to the internet.

## TURN server for Internet Transfer

Some networks require TURN; others can use a direct WebRTC path. WispDrop does not configure a TURN relay by default. Configure a trusted relay you operate if your intended networks need it. See [Coturn and WispDrop via Docker Compose](#coturn-and-wispdrop-via-docker-compose) and the [ICE settings](#specify-stunturn-servers).

## WispDrop via HTTPS

Use HTTPS/WSS for a public WispDrop instance. Some browser features also require a secure context.
These may include:
- Copying an incoming message via the 'copy' button
- Installing WispDrop as a PWA
- Persistent pairing of devices
- Changing of the display name
- Notifications

Naturally, this is also recommended to increase security.

<br>

## Deployment with Docker

Build WispDrop from this checkout. The LinuxServer and schlagmichdoch PairDrop images are upstream artifacts and do not contain this fork's changes.

### Docker Image self-built

```bash
docker build . -f Dockerfile -t wispdrop:local
docker run -d --name wispdrop -p 127.0.0.1:3000:3000 wispdrop:local
```

This example binds the host port to loopback. It is for testing, not a public deployment. For a public instance, put a trusted HTTPS reverse proxy in front of it, match `TRUST_PROXY` to the proxy topology, and follow the [release checks](development.md#公开网站发布前核对).

### Flags

Set options by using the following flags in the `docker run` command:

#### Port

```bash
-p 127.0.0.1:8080:3000
```

> Specify the port used by the docker image
>
> - 3000 -> `-p 127.0.0.1:3000:3000`
> - 8080 -> `-p 127.0.0.1:8080:3000`

#### Set Environment Variables via Docker

Environment variables go before the image name. For example:

```bash
docker run --rm -p 127.0.0.1:3000:3000 -e WS_FALLBACK=false wispdrop:local
```

See [environment variables](#environment-variables) for the supported settings. The WispDrop Dockerfile does not interpret LinuxServer's `PUID` or `PGID` variables.

## Deployment with Docker Compose

Use [the Compose file](../docker-compose.yml) in this checkout:

```bash
docker compose -f docker-compose.yml up -d --build
```

This builds WispDrop from the local source, publishes port 3000 only on the host loopback, and does not deploy a public endpoint. The inherited service/container identifier is still `pairdrop`. If that Compose project previously ran the LinuxServer image, rebuilding and starting it will replace that service with WispDrop; use a separate environment to compare both.

## Deployment with Node.js

Clone this repository and enter the folder

```bash
git clone https://github.com/Vikrant-Aleph/WispDrop.git && cd WispDrop
```

Install the locked dependencies and start a local instance:

```bash
npm ci
npm start -- --localhost-only
```

The default port is 3000. For public hosting, use the [deployment checks](development.md#公开网站发布前核对); opening the Node port to the internet is not a substitute for HTTPS/WSS and the expected proxy setup.

### Options / Flags

These are some flags only reasonable when deploying via Node.js

#### Port

```bash
PORT=3000
```

> Default: `3000`
> 
> Environment variable to specify the port used by the Node.js server \
> e.g. `PORT=3010 npm start`

#### Local Run

```bash
npm start -- --localhost-only
```

> Listen on loopback only. A local smoke test needs no proxy. If a public HTTPS reverse proxy runs on the same host, loopback prevents direct access to the Node port. Set `TRUST_PROXY` to the actual trusted hop count and see [HTTP server](#http-server) for forwarded headers.

#### Automatic restart on error

```bash
npm start -- --auto-restart
```

> Restarts server automatically on error

#### Production (autostart and rate-limit)

```bash
npm run start:prod
```

> shortcut for rate limiting and auto-restart; set `TRUST_PROXY` separately
> when a reverse proxy is in front.

#### Production (autostart, rate-limit, localhost-only)

```bash
npm run start:prod -- --localhost-only
```

> To prevent connections to the node server from bypassing \
> the proxy server you should always use "--localhost-only" on production.

#### Set Environment Variables via Node.js

To specify environment variables set them in the run command in front of `npm start`.
The syntax is different on Unix and Windows.

On Unix based systems

```bash
PORT=3000 RTC_CONFIG="rtc_config.json" npm start
```

On Windows

```bash
$env:PORT="3000"; $env:RTC_CONFIG="rtc_config.json"; npm start
```

Overview of available Environment Variables are found [here](#environment-variables).

<br>

## Environment Variables

### Debug Mode

```bash
DEBUG_MODE="true"
```

> Default: `false`
>
> Logs the used environment variables for debugging.
>
> Prints debugging information about the connecting peers IP addresses.
> 
> This is quite useful to check whether the [#HTTP-Server](#http-server)
> is configured correctly, so the auto-discovery feature works correctly.
> Otherwise, all clients discover each other mutually, independently of their network status.
>
> Keep `DEBUG_MODE` off on public instances. It prints connection details, including the source address selected by the server. Use it only on a controlled test instance with synthetic traffic, then disable it. The `WispDrop uses:` log label is a human-readable diagnostic field, not the name of a public service.

### Rate limiting requests

```bash
RATE_LIMIT=1
```

> Default: `false`
>
> Limits clients to 1000 requests per 5 min
>
> "If you are behind a proxy/load balancer (usually the case with most hosting services, e.g. Heroku, Bluemix, AWS ELB,
> Render, Nginx, Cloudflare, Akamai, Fastly, Firebase Hosting, Rackspace LB, Riverbed Stingray, etc.), the IP address of
> the request might be the IP of the load balancer/reverse proxy (making the rate limiter effectively a global one and
> blocking all requests once the limit is reached) or undefined."
> (See: https://express-rate-limit.mintlify.app/guides/troubleshooting-proxy-issues)
>
> To find the correct number to use for this setting:
>
> In this fork `RATE_LIMIT` only enables the middleware. Declare the exact
> number of trusted reverse proxies with `TRUST_PROXY` (1–10; `0` disables):
>
> 1. Start WispDrop in a controlled test environment with `DEBUG_MODE=true` and `TRUST_PROXY=1` for a single trusted proxy.
> 2. Request `/ip` on your WispDrop test instance, e.g. `https://wispdrop.example.com/ip`.
> 3. Compare it to the expected source address for the test client.
> 4. If it matches, keep the value. If your chain has more trusted proxies, raise
>    `TRUST_PROXY` only up to the real hop count. Numeric `RATE_LIMIT` values no
>    longer set proxy hops; forwarded headers are ignored while `TRUST_PROXY` is unset.
>
> Do not set `TRUST_PROXY` higher than the actual number of trusted proxies. With
> an append-style proxy, overestimating it can make a client-supplied left value
> the source. Prefer an overwrite-style proxy with `TRUST_PROXY=1`.


<br>

### Trusted proxy hops

```bash
TRUST_PROXY=1
```

> Default: `0` (no forwarded headers are trusted)
>
> Number of trusted reverse proxies in front of WispDrop (0–10). The client IP
> used for discovery and rate limiting is taken from the rightmost
> `X-Forwarded-For` value written by the last trusted proxy. Configure the proxy
> to overwrite the header (for example `proxy_set_header X-Forwarded-For $remote_addr;`).
> For the single nginx hop in [#HTTP-Server](#http-server), set `TRUST_PROXY=1`.
>
> `TRUST_PROXY` must equal the actual number of trusted proxies. Overestimating it
> with an append-style proxy lets a client-supplied left value become the source.
> Prefer overwrite-style proxies and `TRUST_PROXY=1`.
>
> IPv6 rate-limit keys are aggregated to /64 so rotating the host part cannot
> bypass a per-source budget; discovery rooms still use the full address. `/ip`
> returns the full resolved address for manual verification; the rate-limit key
> is normalized separately and is not expected to be the same string for IPv6.
> `CF-Connecting-IP` is not used; let nginx normalize the address if Cloudflare is
> in front.

<br>

### IPv6 Localization

```bash
IPV6_LOCALIZE=4
```

> Default: `false`
>
> To enable Peer Auto-Discovery among IPv6 peers, you can specify a reduced number of segments \
> of the client IPv6 address to be evaluated as the peer's IP. \
> This can be especially useful when using Cloudflare as a proxy.
>
> The flag must be set to an **integer** between `1` and `7`. \
> The number represents the number of IPv6 [hextets](https://en.wikipedia.org/wiki/IPv6#Address_representation) \
> to match the client IP against. The most common value would be `4`, \
> which will group peers within the same `/64` subnet.


<br>

### Websocket Fallback (for VPN)

```bash
WS_FALLBACK=true
```

> Default: `false`
>
> This can relay data through your WispDrop instance for peers without WebRTC. It does not activate when two WebRTC peers fail to find a usable path. When the fallback is used, the instance can read the relayed payload. Decide whether to allow it before publishing the service.

### Specify STUN/TURN Servers

WispDrop only forwards an ICE server list to the browser; it does not operate a relay itself. Which list is in effect depends on how the instance starts:

- The [Dockerfile](../Dockerfile#L24) sets `RTC_CONFIG=/home/node/app/rtc_config.default.json`, so an image built from this checkout starts with the four public STUN endpoints described under [Built-in STUN list, ICE diagnostics, and NAT heuristic](#built-in-stun-list-ice-diagnostics-and-nat-heuristic).
- The checked-in [standard](../docker-compose.yml#L10) and [development](../docker-compose-dev.yml#L11) Compose files set `RTC_CONFIG=false`, which overrides that image default, so those services run on the fallback list below. The [coturn Compose file](../docker-compose-coturn.yml#L12) points `RTC_CONFIG` at a mounted `rtc_config.json` instead.
- A direct `npm start` with `RTC_CONFIG` unset (or set to `false`) uses the same fallback list ([Node entry](../server/index.js#L42-L51)). An explicit `RTC_CONFIG` file path replaces both the image default and the fallback.

For a direct-only deployment, mount your own `rtc_config.json` read-only (for example `./rtc_config.json:/etc/wispdrop/rtc_config.json:ro` in Compose), set `RTC_CONFIG=/etc/wispdrop/rtc_config.json`, and set `WS_FALLBACK=false`. To use more than one STUN server, supply an array of URLs in an `iceServers` entry, for example `{ "iceServers": [{ "urls": ["stun:stun-a.example.com:3478", "stun:stun-b.example.com:3478"] }] }`. Replace the example hosts with operator-approved endpoints reachable from your users’ networks. The browser gathers candidates using that list; WispDrop does not rotate endpoints or guarantee an attempt order. Clients receive this configuration, so do not put private server credentials in the file. STUN does not relay file traffic; some network pairs will not connect without a relay.

If devices do not appear, first check that both browsers can reach the instance’s `/config` and open its signaling WebSocket. Automatic discovery also requires the same server-side IP room: a client proxy or VPN can change the IP that the instance sees. A pairing code or public room can put devices in the same signaling room across different IPs, but cannot bypass ICE: the page only shows a device once its WebRTC data channel opens (unless the configured WebSocket fallback applies).

```bash
RTC_CONFIG="rtc_config.json"
```

> Default: `false` (unset behaves the same in the Node process); the Docker image sets its own default file instead.
>
> Set `RTC_CONFIG` to a JSON file to specify the STUN/TURN servers used by the browser. Use `rtc_config_example.json` as a starting point and point it at infrastructure trusted by the operator.
>
> Fallback configuration used when `RTC_CONFIG` is unset or `false` in the Node process:
>
> ```json
> {
>   "sdpSemantics": "unified-plan",
>   "iceServers": [
>     {
>       "urls": "stun:stun.l.google.com:19302"
>     }
>   ]
> }
> ```

<br>

### Built-in STUN list, ICE diagnostics, and NAT heuristic

A deployment built from this checkout's [Dockerfile](../Dockerfile#L24) and not overriding `RTC_CONFIG` uses the built-in `rtc_config.default.json` (that file is the image default). It sends all four STUN URLs to the browser for the same connection: `stun:stun.miwifi.com:3478`, `stun:stun.chat.bilibili.com:3478`, `stun:stun.cloudflare.com:3478`, and `stun:stun.l.google.com:19302`. WispDrop does not rotate or rank them; the browser controls when it sends requests. `WS_FALLBACK` defaults to `false` and the default list contains no TURN server. Set `RTC_CONFIG` to your own file to use different endpoints.

STUN services learn the source IP address and port of requests, not the files or text you transfer. These public services are independent third parties, have no availability guarantee, and can be blocked on either network. Getting a `srflx` candidate does not guarantee that two devices can establish a direct connection.

The Service Worker does not keep request URLs or responses for links with WispDrop pairing, room, or share parameters in its runtime Cache Storage. If the app's start page cannot be fetched, a navigation can still use the already cached copy of that page without storing the link. Browser history, server access logs, or network traces can still contain the URL.

On **both devices**, open `/ice-probe.html` on the same instance (keep its deployment path prefix), then select **开始诊断** (Start). The page uses the instance's own WebSocket briefly, does not join a room, and shows each supported STUN URL with `host`, `srflx` and `relay` counts. Select **复制摘要** (Copy summary) to share only the endpoint names and ports, counts, and results. Do not share browser network traces, raw signaling messages, or `DEBUG_MODE` logs. If no `srflx` appears, the probe did not observe one; that alone does not prove the endpoint is blocked. Then try a pairing code or a public room and report whether a device appeared and a transfer completed. `relay` stays zero in this STUN-only configuration.

The same page also has a **检查 NAT 行为** (Check NAT behaviour) section. It creates one ICE connection with all configured STUN URLs and compares the mapped endpoints the servers report. Its result is a heuristic: `NAT4-like` means two or more servers saw different mapped endpoints, `STUN blocked` means only host candidates were observed, and `unknown` means the evidence was insufficient. It is not an RFC 5780 NAT1–NAT4 classification, and it never reports `cone-like` because Chromium de-duplicates identical mappings. The app footer shows the same heuristic as `NAT4-like`, `STUN blocked` or `unknown`; before the first peer connection it shows `unknown`. A failed direct connection may also show a one-time notice suggesting symmetric NAT/CGNAT, a firewall or a TURN-capable build. All of these hints are possibilities, not guarantees, and the default configuration has no TURN relay.

After a Wi-Fi or network-interface change, the page waits for the server heartbeat and reconnects only if the socket is silent. It keeps the same peerId and room instead of sending a disconnect on every network-information change, but peers may still see a brief reconnect and an in-progress transfer may be interrupted.

In the image, set `RTC_CONFIG=false` to fall back to the single Google STUN entry above; an explicit trusted RTC config file overrides the built-in list there and in a direct Node run. To return to an earlier release, replace the image tag with the previously tested version and recreate the container the same way you changed its tag. There is no data migration. Do not enable `WS_FALLBACK` with this default if you do not want payloads relayed through the instance, and do not combine it with `SIGNALING_SERVER`: an external signaling service supplies its own ICE configuration, and the diagnostic is intentionally same-origin.

### Specify Signaling Server

Leave `SIGNALING_SERVER` unset or `false` to use the WispDrop instance's own signaling server. If you operate a separate compatible signaling endpoint, configure its hostname without the scheme:

```bash
SIGNALING_SERVER="signaling.example.com"
```

This disables local signaling. The external signaling service supplies the RTC and fallback settings; do not combine it with local `RTC_CONFIG`, `WS_FALLBACK` or `IPV6_LOCALIZE` options. `pairdrop.net` is upstream PairDrop, not the WispDrop service or a default signaling endpoint. Cross-instance interoperability has not been verified.

### Customizable buttons for the About WispDrop page

```bash
CUSTOM_BUTTON_ACTIVE=true
CUSTOM_BUTTON_LINK="https://your-custom-social-network.net/account"
CUSTOM_BUTTON_TITLE="Find me on this custom social network"
PRIVACYPOLICY_BUTTON_ACTIVE=true
PRIVACYPOLICY_BUTTON_LINK="https://link-to-your-privacy-policy.net"
PRIVACYPOLICY_BUTTON_TITLE="Open our privacy policy"
```

> Default: unset
>
> By default, clients show the GitHub and FAQ on GitHub buttons. Both are essential, so they are always shown.
> 
> The custom and privacy policy buttons are natively hidden and can be customized:
>
> * `*_BUTTON_ACTIVE`: set this to `true` to show the button or to `false` to hide it
> * `*_BUTTON_LINK`: set this to any URL to overwrite the href attribute of the button
> * `*_BUTTON_TITLE`: set this to overwrite the hover title of the button. This will prevent the title from being translated.

<br>

## Healthcheck

> The Docker Image hosted on `ghcr.io` and the self-built Docker Image include a healthcheck.
>
> Read more about [Docker Swarm Usage](docker-swarm-usage.md#docker-swarm-usage).

<br>

## HTTP-Server

When running WispDrop behind a proxy, the `X-Forwarded-For` header has to be set by a proxy. \
Otherwise, all clients will be mutually visible.

This fork only reads forwarded headers when `TRUST_PROXY` is set to the number
of trusted proxies. With the single nginx hop below use `TRUST_PROXY=1`, and
make nginx overwrite (not append) the header. Without it, every client appears
as the proxy address. Do not overestimate the number of trusted proxies with an
append-style proxy: a client-supplied left value could become the source.

`GET /sitemap.xml` is generated on each request from the origin the request
reached the app with, because a sitemap needs absolute URLs and this app has no
fixed public domain. Let the proxy pass the public host, and the original scheme
when it terminates TLS; the forwarded scheme is only read while `TRUST_PROXY` is
set:

```
proxy_set_header Host $http_host;
proxy_set_header X-Forwarded-Proto $scheme;
```

The nginx examples below include both lines. Without them the sitemap names the
upstream `host:port` with an `http` scheme.

`GET /robots.txt` is generated the same way and advertises that sitemap with an
absolute `Sitemap:` line, because a crawler only learns about a sitemap through
Search Console, the Search Console API, or this line — robots.txt is the only
one an instance controls by itself. So the same two proxy headers above are what
makes the sitemap discoverable *and* crawlable; if the named origin is not the
public one, crawlers will be sent to a URL they cannot reach. When the `Host`
cannot be resolved the policy is still served with `200`, without the `Sitemap:`
line, so the file never becomes a crawl error.

The app shell follows the same origin. `GET /` and `GET /index.html` rewrite the
canonical link, `og:url` and the JSON-LD `url` in `public/index.html` to the
origin from the request, so a container or another host publishes its own URL
instead of the public default kept in the file. The two proxy headers above
therefore also decide which URL search engines treat as canonical; if the
request origin cannot be resolved, the shell is still served and keeps that
default.

To check if your setup is configured correctly [use the environment variable `DEBUG_MODE="true"`](#debug-mode).

### Using nginx

#### Allow http and https requests

```
server {
    listen       80;

    expires epoch;

    location / {
        proxy_connect_timeout 300;
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Connection "upgrade";
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header X-Forwarded-for $remote_addr;
        proxy_set_header Host $http_host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}

server {
    listen       443 ssl http2;
    ssl_certificate /etc/ssl/certs/pairdrop-dev.crt;
    ssl_certificate_key /etc/ssl/certs/pairdrop-dev.key;

    expires epoch;

    location / {
        proxy_connect_timeout 300;
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Connection "upgrade";
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header X-Forwarded-for $remote_addr;
        proxy_set_header Host $http_host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

#### Automatic http to https redirect:

```
server {
    listen       80;

    expires epoch;

    location / {
        return 301 https://$host:3000$request_uri;
    }
}

server {
    listen       443 ssl http2;
    ssl_certificate /etc/ssl/certs/pairdrop-dev.crt;
    ssl_certificate_key /etc/ssl/certs/pairdrop-dev.key;

    expires epoch;

    location / {
        proxy_connect_timeout 300;
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Connection "upgrade";
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header X-Forwarded-for $remote_addr;
        proxy_set_header Host $http_host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```


<br>

### Using Apache

install modules `proxy`, `proxy_http`, `mod_proxy_wstunnel`

```bash
a2enmod proxy
```

```bash
a2enmod proxy_http
```

<br>

Create a new configuration file under `/etc/apache2/sites-available` (on Debian)

**wispdrop.conf**

#### Allow HTTP and HTTPS requests

```apacheconf
<VirtualHost *:80>
	ProxyPass / http://127.0.0.1:3000/ upgrade=websocket
	# Keep the public Host, or the sitemap names the upstream address.
	ProxyPreserveHost On
</VirtualHost>
<VirtualHost *:443>
	ProxyPass / https://127.0.0.1:3000/ upgrade=websocket
	# Keep the public Host, or the sitemap names the upstream address.
	ProxyPreserveHost On
	# Requires mod_headers; the app reads it only while TRUST_PROXY is set.
	RequestHeader set X-Forwarded-Proto "https"
</VirtualHost>
```

`ProxyPreserveHost` defaults to `Off`, so without it Apache forwards the host
from the `ProxyPass` line. Combined with a missing `X-Forwarded-Proto`, that
makes `GET /sitemap.xml` and `GET /robots.txt` name `http://127.0.0.1:3000/`
instead of your public origin, and crawlers are sent to a URL they cannot
reach. Enable `mod_headers` (`a2enmod headers`) and start the app with
`TRUST_PROXY` set to the number of trusted proxies, as described above.

#### Automatic HTTP to HTTPS redirect:

```apacheconf
<VirtualHost *:80>
	Redirect permanent / https://127.0.0.1:3000/
</VirtualHost>
<VirtualHost *:443>
	ProxyPass / http://127.0.0.1:3000/ upgrade=websocket
	# Keep the public Host, or the sitemap names the upstream address.
	ProxyPreserveHost On
	# Requires mod_headers; the app reads it only while TRUST_PROXY is set.
	RequestHeader set X-Forwarded-Proto "https"
</VirtualHost>
```

Activate the new virtual host and reload Apache:

```bash
a2ensite wispdrop
```

```bash
service apache2 reload
```

<br>

## Coturn and WispDrop via Docker Compose

### Prepare the TURN server
To run coturn and WispDrop using `docker-compose-coturn.yml`, first prepare a trusted TURN server. The Compose file exposes relay ports; it is not a local-only setup.

1. Generate or retrieve certificates for your `<DOMAIN>` (e.g. letsencrypt / certbot)
2. Create `./ssl` folder: `mkdir ssl`
3. Copy your ssl-certificates and the privkey to `./ssl` 
4. Restrict access to `./ssl`: `chown -R nobody:nogroup ./ssl`
5. Create a dh-params file: `openssl dhparam -out ./ssl/dhparams.pem 4096` 
6. Copy `rtc_config_example.json` to `rtc_config.json`
7. Copy `turnserver_example.conf` to `turnserver.conf`
8. In both files set `<DOMAIN>` to the actual TURN hostname used by your clients.
9. Configure TURN authentication. The application sends `rtc_config.json` to clients; do not put server secrets or management credentials in that file.
10. To start the container including coturn run: \
  `docker compose -f docker-compose-coturn.yml up -d --build`

<br>

#### Restart the container
To restart the container including coturn run: \
  `docker compose -f docker-compose-coturn.yml restart`

<br>

#### Stop the container
To stop the container including coturn run: \
  `docker compose -f docker-compose-coturn.yml stop`

<br>

### Firewall
For a public TURN relay, review the firewall and restrict any ports you do not use. The inherited Compose mapping includes:
- 3478 tcp/udp
- 5349 tcp/udp
- 10000:20000 tcp/udp

<br>

## Local Development

### Install

All files needed for developing are available in the folder `./dev`.

For convenience, there is also a docker compose file for developing:

#### Developing with docker compose
First, [Install docker with docker compose.](https://docs.docker.com/compose/install/)

Then, clone the repository and run docker compose:

```bash
git clone https://github.com/Vikrant-Aleph/WispDrop.git && cd WispDrop
```
```bash
docker compose -f docker-compose-dev.yml up --no-deps --build
```

Now point your web browser to `http://localhost:8080`.

- To debug the Node.js server, run `docker logs pairdrop`.
- After changes to the code you have to rerun the `docker compose` command

<br>

#### Testing PWA related features

Use loopback for local smoke tests where the browser supports it. For device-to-device or installation tests use HTTPS with a certificate trusted by the test devices. The development Nginx setup can create short-lived local certificates; use them only in an isolated development environment. On the public service, use a certificate for its actual hostname and do not ask visitors to change certificate trust or browser security settings.

[< Back](/README.md)

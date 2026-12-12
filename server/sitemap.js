// A sitemap must contain absolute URLs, but this app is served from whichever
// host the deployment uses and has no build step or fixed public origin. Build
// the document per request so each deployment answers with its own origin.
// Only the app root is indexable; the diagnostic page is not part of the site.
const sitemapPaths = ["/"];

// The Host header is client-controlled. Accept only characters that can appear
// in a host[:port] or [IPv6]:port so URL parsing cannot fold a slash, comma or
// whitespace into a different authority.
const hostCharacters = /^[A-Za-z0-9._~:[\]-]+$/;

function escapeXml(value) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

// Accept a request host only when it parses as an origin of its own, then emit
// the normalized URL host. The protocol decides which port is the default.
export function parseRequestHost(host, protocol = "http") {
    if (typeof host !== "string" || host.length === 0 || host.length > 259) {
        return null;
    }

    if (!hostCharacters.test(host) || /^\.+$/.test(host)) {
        return null;
    }

    let url;
    try {
        url = new URL(`${protocol}://${host}/`);
    } catch {
        return null;
    }

    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
        return null;
    }

    return url.host;
}

// Match getClientIp: forwarded headers are only read when the deployment
// declares trusted proxies, and the value is taken from the hop the last
// trusted proxy wrote (right to left), not from client-supplied left values.
function requestProtocol(req, trustProxy) {
    if (Number.isInteger(trustProxy) && trustProxy > 0) {
        const header = req.get("x-forwarded-proto");
        if (typeof header === "string" && header.trim()) {
            const protocols = header.split(",").map(proto => proto.trim().toLowerCase());
            if (protocols.length >= trustProxy) {
                const candidate = protocols[protocols.length - trustProxy];
                if (candidate === "https" || candidate === "http") {
                    return candidate;
                }
            }
        }
    }

    return req.protocol === "https" ? "https" : "http";
}

export function resolveSitemapOrigin(req, trustProxy = 0) {
    const protocol = requestProtocol(req, trustProxy);
    const host = parseRequestHost(req.get("host"), protocol);
    if (!host) {
        return null;
    }

    return `${protocol}://${host}`;
}

export function buildSitemap(origin, lastmod = null) {
    const entries = sitemapPaths.map(path => [
        "    <url>",
        `        <loc>${escapeXml(origin + path)}</loc>`,
        ...(lastmod ? [`        <lastmod>${escapeXml(lastmod)}</lastmod>`] : []),
        "    </url>",
    ]);
    return [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
        ...entries,
        "</urlset>",
        "",
    ].flat().join("\n");
}

// A crawler learns about the sitemap through Search Console, the Search Console
// API, or a `Sitemap:` line in robots.txt; robots.txt is the only channel a
// deployment controls on its own. It must name an absolute URL, so it is built
// from the same origin as the sitemap. The crawl policy does not depend on the
// origin: an unusable Host still gets the policy, because answering with an
// error or an empty body would change how the whole site is crawled.
//
// `origin` is the value resolveSitemapOrigin returns (or null), so it cannot
// carry whitespace or a newline into the file.
export function buildRobotsTxt(origin) {
    const lines = ["User-agent: *", "Disallow:"];
    if (origin) {
        lines.push(`Sitemap: ${origin}/sitemap.xml`);
    }
    return [...lines, ""].join("\n");
}

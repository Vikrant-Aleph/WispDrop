// A sitemap must contain absolute URLs, but this app is served from whichever
// host the deployment uses and has no build step or fixed public origin. Build
// the document per request so each deployment answers with its own origin.
// Only the app root is indexable; the diagnostic page is not part of the site.
const sitemapPaths = ["/"];

function escapeXml(value) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&apos;");
}

// The Host header is client-controlled. Accept it only when it parses as an
// origin of its own, then emit the normalized URL host.
export function parseRequestHost(host) {
    if (typeof host !== "string" || host.length === 0 || host.length > 255) {
        return null;
    }

    let url;
    try {
        url = new URL(`http://${host}/`);
    } catch {
        return null;
    }

    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
        return null;
    }

    return url.host;
}

// Match getClientIp: forwarded headers are only read when the deployment
// declares trusted proxies. The first X-Forwarded-Proto value is the scheme the
// client used before the proxy terminated TLS.
function requestProtocol(req, trustProxy) {
    if (trustProxy > 0) {
        const forwardedProto = req.get("x-forwarded-proto");
        const proto = forwardedProto && forwardedProto.split(",")[0].trim().toLowerCase();
        if (proto === "https") {
            return "https";
        }
    }

    return req.protocol === "https" ? "https" : "http";
}

export function resolveSitemapOrigin(req, trustProxy = 0) {
    const host = parseRequestHost(req.get("host"));
    if (!host) {
        return null;
    }

    return `${requestProtocol(req, trustProxy)}://${host}`;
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

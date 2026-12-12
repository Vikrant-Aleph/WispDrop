// The shell names the deployment it is served from in absolute URLs: the canonical link,
// og:url and the JSON-LD url. A container or self-hosted instance must not publish another
// site's address, so the served copy replaces the file's default origin with the origin the
// request resolved — the same value the sitemap and robots.txt already use. The default in
// the file stays in place when no origin resolves, and a host that serves `public/` without
// this app still gets a valid absolute URL.
const canonicalPattern = /<link rel="canonical" href="([^"]+)"/;

// A deployment names itself in three places, so the default is replaced everywhere it
// appears rather than only inside the canonical tag.
export function injectDeploymentOrigin(html, origin) {
    const servedDefault = canonicalPattern.exec(html)?.[1];

    // Without an absolute canonical there is no deployment origin to replace, and an
    // unresolved request origin keeps the default instead of inventing one.
    if (!servedDefault || !/^https?:\/\//.test(servedDefault) || !origin) {
        return html;
    }

    const root = origin.endsWith("/") ? origin : `${origin}/`;
    if (root === servedDefault) {
        return html;
    }

    return html.split(servedDefault).join(root);
}

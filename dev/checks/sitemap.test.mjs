import assert from 'node:assert/strict';
import test from 'node:test';

import {buildRobotsTxt, buildSitemap, parseRequestHost, resolveSitemapOrigin} from '../../server/sitemap.js';

const request = (headers = {}, protocol = 'http') => ({
    protocol,
    get: name => headers[name.toLowerCase()],
});

test('request hosts are normalized to a bare URL host', () => {
    assert.equal(parseRequestHost('wispdrop.example.com'), 'wispdrop.example.com');
    assert.equal(parseRequestHost('Example.COM:8443'), 'example.com:8443');
    assert.equal(parseRequestHost('127.0.0.1:3000'), '127.0.0.1:3000');
    assert.equal(parseRequestHost('[::1]:3000'), '[::1]:3000');
    assert.equal(parseRequestHost('internal_host:3000'), 'internal_host:3000');
    assert.equal(parseRequestHost('my-site.example.com:8443'), 'my-site.example.com:8443');
    assert.equal(parseRequestHost('xn--mnchen-3ya.de'), 'xn--mnchen-3ya.de');
    // The default port to drop depends on the scheme the request used.
    assert.equal(parseRequestHost('example.com:80'), 'example.com');
    assert.equal(parseRequestHost('example.com:443', 'https'), 'example.com');
    assert.equal(parseRequestHost('example.com:80', 'https'), 'example.com:80');
    // 253-character hostname plus the longest port still fits a valid origin.
    const longest = `${'a'.repeat(253)}:65535`;
    assert.equal(parseRequestHost(longest), longest);
});

test('hosts that are not a bare host and port are rejected', () => {
    for (const host of ['', 'bad host', '//evil.example', 'example.com/path', 'user@example.com',
        'evil.example,good.example', 'example.com?x', 'example.com#x', 'example.com:99999',
        '[::1', 'münchen.de', '.', '..', 'x'.repeat(260), undefined, null, 42]) {
        assert.equal(parseRequestHost(host), null, String(host));
    }
});

test('the origin follows the connection scheme by default', () => {
    assert.equal(resolveSitemapOrigin(request({host: 'wispdrop.example.com'}), 0), 'http://wispdrop.example.com');
    assert.equal(resolveSitemapOrigin(request({host: 'wispdrop.example.com'}, 'https'), 0), 'https://wispdrop.example.com');
    assert.equal(resolveSitemapOrigin(request({host: 'wispdrop.example.com'}, 'https'), undefined), 'https://wispdrop.example.com');
});

test('only a declared trusted proxy may report the public https scheme', () => {
    const forwarded = headers => request({host: 'wispdrop.example.com', ...headers});
    assert.equal(resolveSitemapOrigin(forwarded({'x-forwarded-proto': 'https'}), 1), 'https://wispdrop.example.com');
    assert.equal(resolveSitemapOrigin(forwarded({'x-forwarded-proto': 'HTTPS'}), 1), 'https://wispdrop.example.com');
    assert.equal(resolveSitemapOrigin(forwarded({'x-forwarded-proto': 'http'}), 1), 'http://wispdrop.example.com');
    assert.equal(resolveSitemapOrigin(forwarded({'x-forwarded-proto': 'javascript'}), 1), 'http://wispdrop.example.com');

    // Like X-Forwarded-For, the value the last trusted hop wrote wins; a
    // client-supplied left value is not taken as the public scheme.
    assert.equal(resolveSitemapOrigin(forwarded({'x-forwarded-proto': 'https, http'}), 1), 'http://wispdrop.example.com');
    assert.equal(resolveSitemapOrigin(forwarded({'x-forwarded-proto': 'https, http'}), 2), 'https://wispdrop.example.com');
    assert.equal(resolveSitemapOrigin(forwarded({'x-forwarded-proto': 'https'}), 2), 'http://wispdrop.example.com');

    // Without a trusted proxy count, forwarded headers are ignored entirely.
    assert.equal(resolveSitemapOrigin(forwarded({'x-forwarded-proto': 'https'}), 0), 'http://wispdrop.example.com');
    assert.equal(resolveSitemapOrigin(forwarded({'x-forwarded-proto': 'https'}), undefined), 'http://wispdrop.example.com');
    assert.equal(resolveSitemapOrigin(forwarded({'x-forwarded-proto': 'https'}), true), 'http://wispdrop.example.com');
});

test('an unusable Host yields no origin', () => {
    assert.equal(resolveSitemapOrigin(request({}), 0), null);
    assert.equal(resolveSitemapOrigin(request({host: 'bad host'}), 0), null);
});

test('the sitemap lists only the app root and an optional lastmod', () => {
    const xml = buildSitemap('https://wispdrop.example.com', '2026-12-10');
    assert.ok(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n' +
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'));
    assert.ok(xml.endsWith('</urlset>\n'));
    assert.match(xml, /<loc>https:\/\/wispdrop\.example\.com\/<\/loc>/);
    assert.match(xml, /<lastmod>2026-12-10<\/lastmod>/);
    assert.equal((xml.match(/<url>/g) ?? []).length, 1);
    assert.equal((xml.match(/<loc>/g) ?? []).length, 1);

    const withoutLastmod = buildSitemap('http://127.0.0.1:3000');
    assert.match(withoutLastmod, /<loc>http:\/\/127\.0\.0\.1:3000\/<\/loc>/);
    assert.doesNotMatch(withoutLastmod, /<lastmod>/);
});

test('sitemap values are XML-escaped', () => {
    assert.match(buildSitemap('https://example.com/?a=1&b=<2>'),
        /<loc>https:\/\/example\.com\/\?a=1&amp;b=&lt;2&gt;\/<\/loc>/);
});

test('robots.txt advertises the sitemap to crawlers', () => {
    const robots = buildRobotsTxt('https://wispdrop.example.com');
    assert.equal(robots, [
        'User-agent: *',
        'Disallow:',
        'Sitemap: https://wispdrop.example.com/sitemap.xml',
        '',
    ].join('\n'));
    // A relative location is not a valid sitemap reference, so the advertised
    // URL must be the absolute one from the same origin as the sitemap itself.
    const origin = resolveSitemapOrigin(request({host: 'wispdrop.example.com'}, 'https'), 0);
    assert.match(buildRobotsTxt(origin), /^Sitemap: https:\/\/wispdrop\.example\.com\/sitemap\.xml$/m);
    assert.match(buildSitemap(origin), /<loc>https:\/\/wispdrop\.example\.com\/<\/loc>/);
});

test('robots.txt keeps the crawl policy when no origin is usable', () => {
    // robots.txt decides whether the whole site may be crawled, so an unusable
    // Host must not turn it into an error response or drop the policy lines.
    assert.equal(buildRobotsTxt(null), 'User-agent: *\nDisallow:\n');
});

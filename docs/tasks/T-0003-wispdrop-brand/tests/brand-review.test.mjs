import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join } from 'node:path';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

// Standalone task evidence; not registered with either repository gate.
const publicRoot = new URL('../../../../public/', import.meta.url);
const read = path => readFileSync(new URL(path, publicRoot), 'utf8');
const locale = code => JSON.parse(read(`lang/${code}.json`));
const html = read('index.html');
const about = html.match(/<x-about\b[^>]*>[\s\S]*?<\/x-about>/)?.[0];
const attribution = about?.match(/<p\b[^>]*>[\s\S]*?<\/p>/)?.[0];
const pageTitle = html.match(/<title>([^<]+)<\/title>/)?.[1];

function attributionStyles() {
    const css = read('styles/styles-main.css');
    return css.match(/html\[lang="zh-CN"\] #about p \[lang="en"\],\s*html:not\(\[lang="zh-CN"\]\) #about p \[lang="zh-CN"\]\s*\{[^}]*\}/)?.[0];
}

test('R-002: static social metadata uses the correct attributes and brand', () => {
    assert.match(pageTitle, /^WispDrop \|/);
    for (const name of ['apple-mobile-web-app-title', 'application-name', 'twitter:title']) {
        assert.ok(html.includes(`<meta name="${name}" content="WispDrop">`), name);
    }
    assert.match(html, /<meta property="og:description" content="[^"]*WispDrop/);
    assert.match(html, /<meta property="og:title" content="WispDrop">/);
    assert.doesNotMatch(html, /og:url|pairdrop\.net/i);
    assert.match(html, /<noscript>[\s\S]*WispDrop works only with JavaScript/);
});

test('R-003: About explicitly gives both attributions a left-to-right paragraph', () => {
    assert.match(attribution, /^<p dir="ltr">/);
    assert.match(attribution, /lang="en">Based on the open-source PairDrop project \(GPL-3\.0\)\./);
    assert.match(attribution, /lang="zh-CN">基于开源项目 PairDrop \(GPL-3\.0\) 二次开发/);
    assert.match(attributionStyles(), /display:\s*none/);
    assert.match(about, /href="https:\/\/github\.com\/schlagmichdoch\/pairdrop"/);
});

test('R-004: manifest and translated product copy use WispDrop, not the upstream name', () => {
    const manifest = JSON.parse(read('manifest.json'));
    assert.equal(manifest.name, 'WispDrop');
    assert.equal(manifest.short_name, 'WispDrop');
    for (const code of ['en', 'zh-CN']) {
        const { header, instructions } = locale(code);
        for (const value of [header.about_title, header.install_title, instructions['no-peers-title']]) {
            assert.match(value, /WispDrop/, code);
        }
    }

    const legacy = /Pair[ -]?Drop|PaidDrop|بيردروب|پیردراپ|પૈરડ્રોપ|પેરડ્રોપ|पेयरड्रॉप|പെയർഡ്രോപ്പ|இணை டி|இணை ட்/i;
    function walk(value, path) {
        if (typeof value === 'string') {
            if (path.endsWith('.about.github_title')) assert.match(value, /PairDrop/, path);
            else assert.doesNotMatch(value, legacy, path);
        } else if (value && typeof value === 'object') {
            for (const [key, child] of Object.entries(value)) walk(child, `${path}.${key}`);
        }
    }
    for (const file of readdirSync(new URL('lang/', publicRoot)).filter(name => name.endsWith('.json'))) {
        walk(locale(file.slice(0, -5)), file);
    }
});

function uiFixture() {
    const noop = () => {};
    const element = () => ({
        setAttribute(name, value) { this[name] = value; },
        removeAttribute(name) { delete this[name]; },
    });
    const nodes = new Map();
    const context = {
        URL, console: { ...console, log: noop }, setTimeout: noop, changeFavicon: noop,
        document: { title: pageTitle, createElement: () => ({
            get innerHTML() { return this.innerText.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); },
        }) },
        window: { isMobile: true, blop: { play: noop } },
        Events: { on: noop, fire: noop },
        zipper: { createNewZipWriter: noop, addFile: noop, getBlobURL: noop },
        $(id) {
            if (id === 'fixture-peer') return { ui: { _displayName: () => 'Fixture', _badgeClassName: () => 'badge-room-ip' } };
            if (!nodes.has(id)) nodes.set(id, element());
            return nodes.get(id);
        },
    };
    const ui = runInNewContext(`${read('scripts/localization.js')}\n${read('scripts/ui.js')}\n` +
        '({AboutUI, Dialog, ReceiveFileDialog, ReceiveRequestDialog, ReceiveTextDialog, Localization})', context);
    return { ...ui, context, element, noop };
}

test('R-004: the real UI sets WispDrop titles for incoming items in en and zh-CN and restores the initial title', async () => {
    const { context, element, noop, Localization, Dialog, ReceiveFileDialog, ReceiveRequestDialog, ReceiveTextDialog } = uiFixture();
    Localization.defaultLocale = 'en';
    Localization.translationsDefaultLocale = locale('en');
    for (const code of ['en', 'zh-CN']) {
        Localization.locale = code;
        Localization.translations = locale(code);
        const expectTitle = (key, data = {}) => {
            const localized = Localization.getTranslation(`document-titles.${key}`, null, data);
            assert.ok(localized, `${code}:${key}`);
            assert.equal(context.document.title, `${localized} - WispDrop`);
        };
        const request = { _parseFileData: noop, $receiveTitle: {}, $acceptRequestBtn: element(), show: noop };
        for (const imagesOnly of [false, true]) {
            ReceiveRequestDialog.prototype._showRequestDialog.call(request, { imagesOnly }, 'fixture-peer');
            expectTitle(imagesOnly ? 'image-transfer-requested' : 'file-transfer-requested');
        }
        const files = { _parseFileData: noop, $receiveTitle: {}, $downloadBtn: element(), show: noop, createPreviewElement: async () => false };
        const sample = { name: 'fixture.txt', size: 1 };
        for (const count of [1, 2]) {
            await ReceiveFileDialog.prototype._displayFiles.call(files, 'fixture-peer', 'Fixture', '', Array(count).fill(sample), false, count, 'badge-room-ip');
            if (count === 1) expectTitle('file-received');
            else expectTitle('file-received-plural', { count });
        }
        const messages = Object.assign(Object.create(ReceiveTextDialog.prototype), { _receiveTextQueue: [], isShown: () => true });
        messages._onText('fixture', 'fixture-peer');
        expectTitle('message-received');
        messages._onText('fixture', 'fixture-peer');
        expectTitle('message-received-plural', { count: 3 }); // Existing queue counting behavior.
        Dialog.prototype.hide.call({ $el: element() });
        assert.equal(context.document.title, pageTitle);
    }
});

test('R-004: the real AboutUI encodes only the site origin and preserves the configured button', async () => {
    const { AboutUI, context } = uiFixture();
    const empty = Object.fromEntries(['donation', 'twitter', 'mastodon', 'bluesky', 'custom', 'privacypolicy'].map(key => [`${key}_button`, {}]));
    for (const fixture of ['https://wisp.test:8443/deep/path?pair_key=fixture#fragment', 'http://[::1]:8230/sub/?room_id=fixture#fragment']) {
        context.window.location = new URL(fixture);
        const aboutUI = new AboutUI();
        const button = context.$('x-twitter-btn');
        const share = new URL(button.href);
        assert.equal(share.origin + share.pathname, 'https://x.com/intent/tweet');
        assert.deepEqual(Array.from(share.searchParams), [
            ['text', 'WispDrop (based on PairDrop by https://github.com/schlagmichdoch/)'],
            ['url', context.window.location.origin],
        ]);
        assert.match(share.search, /[?&]url=https?%3A%2F%2F/);
        await aboutUI._onConfig(empty);
        assert.equal(button.href, share.href);
        await aboutUI._onConfig({ ...empty, twitter_button: { title: 'Fixture override', link: 'https://example.test/share' } });
        assert.equal(button.href, 'https://example.test/share');
        assert.equal(button.title, 'Fixture override');
        await aboutUI._onConfig({ ...empty, twitter_button: { active: 'false' } });
        assert.equal(button.hidden, true);
    }
});

const chrome = process.env.WISPDROP_CHROME;
test('R-003: isolated Chromium layout keeps the final period on the right in ar, he and fa', { skip: !chrome }, () => {
    assert.ok(attribution && attributionStyles());
    // Only the candidate paragraph and its language visibility CSS; no app scripts, resource URLs, or server.
    const fixture = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'">
        <style>${attributionStyles()}\n#about { text-align: center }</style><div id="about">${attribution}</div><pre id="result"></pre>
        <script>
          const en = document.querySelector('span[lang="en"]');
          const zh = document.querySelector('span[lang="zh-CN"]');
          const position = (node, index) => {
              const range = document.createRange();
              range.setStart(node.firstChild, index);
              range.setEnd(node.firstChild, index + 1);
              return range.getBoundingClientRect().left;
          };
          const cases = ['ar', 'he', 'fa', 'en', 'zh-CN'].map((locale, index) => {
              document.documentElement.lang = locale;
              document.documentElement.dir = index < 3 ? 'rtl' : 'ltr';
              const enVisible = getComputedStyle(en).display !== 'none';
              return { locale, enVisible, zhVisible: getComputedStyle(zh).display !== 'none',
                  direction: getComputedStyle(en.parentElement).direction,
                  periodAtRight: enVisible ? position(en, en.textContent.length - 1) > position(en, 0) : null };
          });
          document.getElementById('result').textContent = JSON.stringify(cases);
        </script>`;
    const tempRoot = realpathSync(tmpdir());
    const prefix = 'wispdrop-brand-test-';
    const profile = mkdtempSync(join(tempRoot, prefix));
    const args = [
        '--headless=new', '--disable-gpu', '--disable-extensions', '--no-first-run', '--no-default-browser-check',
        '--disable-background-networking', '--disable-component-update', '--disable-sync',
        '--host-resolver-rules=MAP * ~NOTFOUND', '--proxy-server=http://127.0.0.1:9',
        `--user-data-dir=${profile}`, '--dump-dom', `data:text/html;charset=utf-8,${encodeURIComponent(fixture)}`,
    ];
    let output;
    try {
        output = execFileSync(chrome, args, { encoding: 'utf8', timeout: 30_000, windowsHide: true });
    } finally {
        if (dirname(profile) === tempRoot && basename(profile).startsWith(prefix)) {
            rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
        }
    }
    const result = output.match(/<pre id="result">([^<]+)<\/pre>/)?.[1];
    assert.ok(result, 'missing layout result');
    const rows = JSON.parse(result);
    console.log('Layout:', result);
    assert.deepEqual(rows, ['ar', 'he', 'fa', 'en', 'zh-CN'].map(code => ({
        locale: code, enVisible: code !== 'zh-CN', zhVisible: code === 'zh-CN',
        direction: 'ltr', periodAtRight: code !== 'zh-CN' ? true : null,
    })));
});

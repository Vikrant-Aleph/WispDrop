import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {createContext, runInContext} from 'node:vm';
import {buildSitemap} from '../../server/sitemap.js';
import {injectDeploymentOrigin} from '../../server/shell.js';

const publicFile = path => readFileSync(new URL(`../../public/${path}`, import.meta.url), 'utf8');
const publicJson = path => JSON.parse(publicFile(path));
const quietConsole = {log() {}, warn() {}, error() {}};

const page = publicFile('index.html');
const head = /<head>([\s\S]*?)<\/head>/.exec(page)?.[1] ?? '';
const body = /<\/head>([\s\S]*)<\/html>/.exec(page)?.[1] ?? '';
const metaContent = (key, html = head) => {
    const attribute = key.startsWith('og:') ? 'property' : 'name';
    return new RegExp(`<meta ${attribute}="${key}" content="([^"]*)">`).exec(html)?.[1];
};

function metadataDocument() {
    const root = new Map();
    const html = {
        setAttribute: (name, value) => root.set(name, value),
        removeAttribute: name => root.delete(name),
    };
    const meta = {content: metaContent('description')};
    return {
        root, meta,
        document: {
            title: /<title>([^<]*)<\/title>/.exec(page)?.[1],
            querySelector: selector => selector === 'html'
                ? html
                : selector === 'meta[name="description"]' ? meta : null,
            querySelectorAll: () => [],
            createElement: () => ({get innerHTML() { return this.innerText; }}),
        },
    };
}

async function startLocalization({languages, packs, console: consoleImpl = quietConsole}) {
    const {root, meta, document} = metadataDocument();
    const context = createContext({
        Events: {fire() {}},
        console: consoleImpl,
        navigator: {languages},
        localStorage: {getItem: () => null},
        document,
        fetch: async request => {
            const locale = /^lang\/(.+)\.json/.exec(request)?.[1];
            if (!packs[locale]) throw new TypeError('Failed to fetch');
            return {status: 200, redirected: false, json: async () => packs[locale]};
        },
    });
    await runInContext(`${publicFile('scripts/localization.js')}\nnew Localization().setInitialTranslation();`, context);
    return {context, root, meta, document};
}

test('the static head declares one default language for lang, title and description', () => {
    // A crawler reads the served markup before any script runs, so the three values it
    // reads as "the page language" must agree. A Chinese description under lang="en"
    // sends search engines a contradictory signal.
    const lang = /<html lang="([^"]+)"/.exec(page)?.[1];
    const title = /<title>([^<]*)<\/title>/.exec(page)?.[1];
    const description = metaContent('description');
    const cjk = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff\uac00-\ud7af]/;

    assert.equal(lang, 'en');
    assert.ok(title && description, 'title and description are served statically');
    assert.doesNotMatch(title, cjk);
    assert.doesNotMatch(description, cjk);
    assert.ok(description.length <= 300, 'the default description stays a meta description');
});

test('the English bundle repeats the served title and description verbatim', () => {
    // These two strings exist twice: in the served head for crawlers, and in the English
    // bundle for the runtime. Without this guard either copy can be edited alone, and a
    // visitor would see one title/description in the tab and another after the bundle
    // loads (or crawlers and readers would see different values).
    const english = publicJson('lang/en.json')['document-titles'];

    assert.equal(/<title>([^<]*)<\/title>/.exec(page)?.[1], english['page-title']);
    assert.equal(metaContent('description'), english['page-description']);
});

test('the served head carries the canonical URL and the basic Open Graph set', () => {
    assert.match(head, /<link rel="canonical" href="https:\/\/wispdrop\.109601\.xyz\/" \/>/);
    assert.equal(metaContent('og:type'), 'website');
    assert.equal(metaContent('og:title'), 'WispDrop');
    assert.equal(metaContent('og:url'), 'https://wispdrop.109601.xyz/');
    assert.equal(metaContent('og:description'), metaContent('description'),
        'the description shared to social crawlers matches the page description');
});

test('the structured data describes the application without adding anything to the page', () => {
    const jsonLd = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(head)[1]);

    assert.equal(jsonLd['@context'], 'https://schema.org');
    assert.equal(jsonLd['@type'], 'WebApplication');
    assert.equal(jsonLd.name, 'WispDrop');
    assert.equal(jsonLd.url, 'https://wispdrop.109601.xyz/');
    assert.equal(jsonLd.applicationCategory, 'UtilitiesApplication');
    assert.deepEqual(jsonLd.sameAs, ['https://github.com/Vikrant-Aleph/WispDrop']);
    for (const feature of [/signup-free/i, /local network/i, /six-digit/i, /public rooms/i, /WebRTC/]) {
        assert.match(jsonLd.description, feature);
    }

    // Nothing may be added to the rendered page for search engines: no text, no element.
    assert.doesNotMatch(body, /application\/ld\+json|rel="canonical"|property="og:/);
});

test('the about summary is in the served markup and there is no separate about route', () => {
    // The About page is an in-document section toggled by the URL hash, so a crawler gets
    // its prose from the served HTML without opening anything, and the sitemap keeps its
    // single site-root entry.
    const about = /<x-about id="about"[\s\S]*?<\/x-about>/.exec(page)?.[0] ?? '';
    assert.match(about, /data-i18n-key="about\.summary" data-i18n-attrs="text">[^<]{40,}</);

    const entries = [...buildSitemap('https://wispdrop.example.com', '2026-12-12').matchAll(/<loc>([^<]*)<\/loc>/g)]
        .map(match => match[1]);
    assert.deepEqual(entries, ['https://wispdrop.example.com/']);
});

test('the page language, title and description follow the bundle that is rendered', async () => {
    const packs = {en: publicJson('lang/en.json'), 'zh-CN': publicJson('lang/zh-CN.json')};
    const {context, root, meta, document} = await startLocalization({languages: ['zh-CN'], packs});

    // A Chinese browser starts on the Chinese bundle, so every piece of page metadata
    // that is visible outside the translated body has to follow it.
    assert.equal(root.get('lang'), 'zh-CN');
    assert.equal(document.title, packs['zh-CN']['document-titles']['page-title']);
    assert.equal(meta.content, packs['zh-CN']['document-titles']['page-description']);

    await runInContext('Localization.setTranslation("en")', context);
    assert.equal(root.get('lang'), 'en');
    assert.equal(document.title, packs.en['document-titles']['page-title']);
    assert.equal(meta.content, packs.en['document-titles']['page-description']);

    // Switching back is not a one-way trip.
    await runInContext('Localization.setTranslation("zh-CN")', context);
    assert.equal(root.get('lang'), 'zh-CN');
    assert.equal(document.title, packs['zh-CN']['document-titles']['page-title']);
    assert.equal(meta.content, packs['zh-CN']['document-titles']['page-description']);
});

test('a bundle without its own page metadata falls back to the served default and stays quiet', async () => {
    // Most bundles do not translate the page metadata. That is an expected miss, so it
    // must reuse the default-language copy without the missing-key warnings that
    // getTranslation() emits for visible strings, and it must not keep the language that
    // was rendered before.
    const packs = {en: publicJson('lang/en.json'), 'zh-CN': publicJson('lang/zh-CN.json'), fr: publicJson('lang/fr.json')};
    const warnings = [];
    const {root, meta, document} = await startLocalization({
        languages: ['fr'],
        packs,
        console: {log() {}, warn: (...args) => warnings.push(args), error() {}},
    });

    assert.equal(root.get('lang'), 'fr');
    assert.equal(document.title, packs.en['document-titles']['page-title'], 'the default title is used');
    assert.equal(meta.content, packs.en['document-titles']['page-description'], 'the default description is used');
    assert.deepEqual(warnings, [], 'page metadata misses are not reported as missing UI translations');
});

test('a served deployment rewrites the absolute URLs that name it', () => {
    const served = injectDeploymentOrigin(page, 'https://files.example.com');

    assert.match(served, /<link rel="canonical" href="https:\/\/files\.example\.com\/" \/>/);
    assert.match(served, /<meta property="og:url" content="https:\/\/files\.example\.com\/">/);
    assert.equal([...served.matchAll(/"url": "https:\/\/files\.example\.com\/"/g)].length, 1);
    assert.doesNotMatch(served, /wispdrop\.109601\.xyz/, 'another deployment must not publish the public origin');
    // Only the deployment origin changes; the rest of the shell is served verbatim.
    assert.equal(served.split('https://files.example.com/').join('https://wispdrop.109601.xyz/'), page);
});

test('an unresolved origin or a non-absolute canonical keeps the served default', () => {
    assert.equal(injectDeploymentOrigin(page, null), page);
    assert.equal(injectDeploymentOrigin(page, ''), page);
    assert.equal(injectDeploymentOrigin(page, 'https://wispdrop.109601.xyz'), page,
        'the default deployment needs no rewrite');
    assert.equal(injectDeploymentOrigin('<link rel="canonical" href="/">', 'https://files.example.com'),
        '<link rel="canonical" href="/">');
    assert.equal(injectDeploymentOrigin('<p>no canonical</p>', 'https://files.example.com'), '<p>no canonical</p>');
});

test('each Chinese bundle names its own page title and description', async () => {
    const en = publicJson('lang/en.json');
    for (const locale of ['zh-CN', 'zh-HK', 'zh-TW']) {
        const pack = publicJson(`lang/${locale}.json`);
        const {root, meta, document} = await startLocalization({languages: [locale], packs: {en, [locale]: pack}});

        assert.equal(root.get('lang'), locale);
        assert.equal(document.title, pack['document-titles']['page-title'], locale);
        assert.equal(meta.content, pack['document-titles']['page-description'], locale);
        assert.doesNotMatch(document.title, /Transfer Files Cross-Platform/, `${locale} must not fall back`);
    }
});

test('closing a dialog restores the localized page title, not a fixed English string', () => {
    const ui = publicFile('scripts/ui.js');
    assert.match(ui, /document\.title = Localization\.getPageTitle\(\);/);
    assert.doesNotMatch(ui, /document\.title = 'WispDrop \|/,
        'a hardcoded title would drop the language the page was rendered in');
});

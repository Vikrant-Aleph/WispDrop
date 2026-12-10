import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import {inflateSync} from 'node:zlib';
import test from 'node:test';

// Standalone asset gate: reads PNG headers and pixels without a browser, and simulates the
// service worker install/activate events. No network or DOM is involved.
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root));
const readText = path => read(path).toString('utf8');

const variants = {
    'favicon-96x96.png': [96, 'regular'],
    'favicon-96x96-notification.png': [96, 'badge'],
    'android-chrome-192x192.png': [192, 'regular'],
    'android-chrome-512x512.png': [512, 'regular'],
    'android-chrome-192x192-maskable.png': [192, 'maskable'],
    'android-chrome-512x512-maskable.png': [512, 'maskable'],
    'apple-touch-icon.png': [180, 'opaque'],
    'mstile-150x150.png': [150, 'regular'],
};
const cacheName = 'pairdrop-cache-v1.12.4-wispdrop.1';
const shellGeneration = '1.12.4-wispdrop.1';

function decodePng(buffer) {
    assert.deepEqual([...buffer.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], 'PNG signature');
    let offset = 8;
    let header;
    const data = [];
    while (offset < buffer.length) {
        const length = buffer.readUInt32BE(offset);
        const type = buffer.toString('ascii', offset + 4, offset + 8);
        const chunk = buffer.subarray(offset + 8, offset + 8 + length);
        offset += 12 + length;
        if (type === 'IHDR') {
            header = {
                width: chunk.readUInt32BE(0), height: chunk.readUInt32BE(4),
                bitDepth: chunk[8], colorType: chunk[9],
                compression: chunk[10], filter: chunk[11], interlace: chunk[12],
            };
        } else if (type === 'IDAT') {
            data.push(chunk);
        } else if (type === 'IEND') {
            break;
        }
    }
    assert.ok(header, 'missing IHDR');
    assert.deepEqual(
        [header.bitDepth, header.colorType, header.compression, header.filter, header.interlace],
        [8, 6, 0, 0, 0],
        'expected 8-bit RGBA, non-interlaced PNG'
    );
    const stride = header.width * 4;
    const raw = inflateSync(Buffer.concat(data));
    assert.equal(raw.length, (stride + 1) * header.height, 'unexpected IDAT size');
    const pixels = Buffer.alloc(stride * header.height);
    for (let y = 0; y < header.height; y++) {
        const filter = raw[y * (stride + 1)];
        const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        const out = pixels.subarray(y * stride, (y + 1) * stride);
        const up = y ? pixels.subarray((y - 1) * stride, y * stride) : null;
        for (let x = 0; x < stride; x++) {
            const left = x >= 4 ? out[x - 4] : 0;
            const above = up ? up[x] : 0;
            const upperLeft = up && x >= 4 ? up[x - 4] : 0;
            let value = line[x];
            if (filter === 1) value += left;
            else if (filter === 2) value += above;
            else if (filter === 3) value += Math.floor((left + above) / 2);
            else if (filter === 4) {
                const p = left + above - upperLeft;
                const pa = Math.abs(p - left);
                const pb = Math.abs(p - above);
                const pc = Math.abs(p - upperLeft);
                value += pa <= pb && pa <= pc ? left : pb <= pc ? above : upperLeft;
            } else assert.equal(filter, 0, `unsupported filter ${filter}`);
            out[x] = value & 255;
        }
    }
    return {width: header.width, height: header.height, pixels};
}

const pixelAt = (image, x, y) => [...image.pixels.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 4)];

test('the manifest share target stays inside its scope on the root and under a subpath', () => {
    const manifest = JSON.parse(readText('public/manifest.json'));
    // The action and scope are document-relative so a reverse proxy prefix keeps the
    // share target inside the installed app. Root deployment resolves to "/" as before.
    assert.equal(manifest.share_target?.action, './');
    assert.equal(manifest.scope, './');
    for (const base of ['https://host/manifest.json', 'https://host/app/manifest.json', 'https://host/app/deep/manifest.json']) {
        const scope = new URL(manifest.scope, base);
        const action = new URL(manifest.share_target.action, base);
        assert.equal(action.origin, scope.origin, `${base}: same origin`);
        assert.equal(scope.pathname, new URL('.', base).pathname, `${base}: scope is the manifest directory`);
        assert.equal(action.pathname, scope.pathname, `${base}: share target inside scope`);
    }
});

test('PWA icons match the manifest, the SVG source, and their alpha mode', () => {
    const svg = readText('public/images/wispdrop.svg');
    assert.match(svg, /viewBox="0 0 64 64"/);
    assert.doesNotMatch(svg, /<script|on\w+\s*=|href="http/i, 'SVG must stay inert and self-contained');
    assert.match(svg, /<title>WispDrop<\/title>/);
    assert.match(svg, /#4d3c75/);

    const manifest = JSON.parse(readText('public/manifest.json'));
    assert.deepEqual(manifest.icons.map(icon => [icon.src, icon.sizes, icon.purpose]), [
        ['images/android-chrome-192x192.png', '192x192', undefined],
        ['images/android-chrome-512x512.png', '512x512', undefined],
        ['images/android-chrome-192x192-maskable.png', '192x192', 'maskable'],
        ['images/android-chrome-512x512-maskable.png', '512x512', 'maskable'],
    ]);
    assert.equal(manifest.screenshots, undefined, 'stale screenshots must stay out of the manifest');

    for (const [name, [size, mode]] of Object.entries(variants)) {
        const image = decodePng(read(`public/images/${name}`));
        assert.deepEqual([image.width, image.height], [size, size], name);
        const opaque = mode === 'maskable' || mode === 'opaque';
        const expected = opaque ? 255 : 0;
        for (const [x, y] of [[0, 0], [image.width - 1, 0], [0, image.height - 1], [image.width - 1, image.height - 1]]) {
            assert.equal(pixelAt(image, x, y)[3], expected, `${name} corner ${x},${y}`);
        }
    }
    const manifestPaths = new Set(manifest.icons.map(icon => icon.src));
    assert.deepEqual(manifestPaths, new Set([
        'images/android-chrome-192x192.png',
        'images/android-chrome-512x512.png',
        'images/android-chrome-192x192-maskable.png',
        'images/android-chrome-512x512-maskable.png',
    ]));
});

test('notification favicon keeps the badge over the regular icon', () => {
    const regular = decodePng(read('public/images/favicon-96x96.png'));
    const badge = decodePng(read('public/images/favicon-96x96-notification.png'));
    const center = pixelAt(badge, 81, 14);
    assert.equal(center[3], 255, 'badge must be opaque');
    assert.ok(center[0] > 200 && center[1] > 140 && center[1] < 220 && center[2] < 160, `badge pixel was ${center}`);
    assert.notDeepEqual(pixelAt(regular, 81, 14), center, 'regular favicon must not carry the badge');
    let changed = 0;
    for (let i = 0; i < regular.pixels.length; i += 4) {
        if (regular.pixels[i] !== badge.pixels[i] || regular.pixels[i + 1] !== badge.pixels[i + 1] || regular.pixels[i + 2] !== badge.pixels[i + 2]) changed++;
    }
    assert.ok(changed > 100, `expected a visible badge, changed pixels: ${changed}`);
});

test('page metadata references existing icon assets', () => {
    const html = readText('public/index.html');
    for (const path of [
        'images/favicon-96x96.png',
        'images/apple-touch-icon.png',
        'images/mstile-150x150.png',
        'images/android-chrome-192x192.png',
        'images/android-chrome-512x512.png',
    ]) {
        assert.ok(html.includes(path), `${path} referenced by the page`);
        assert.ok(existsSync(new URL(`public/${path}`, root)), `${path} exists`);
    }
    assert.match(html, /<meta property="og:image" content="images\/android-chrome-512x512\.png">/);
    assert.match(html, /<meta name="twitter:image" content="images\/android-chrome-512x512\.png">/);
});

test('service worker precaches current icons and only deletes stale caches', async () => {
    const source = readText('public/service-worker.js');
    const staleCaches = ['.13', '.14', '.15', '.16', '.17', '.18', '.19', '.20']
        .map(suffix => `pairdrop-cache-v1.11.3-wispdrop${suffix}`)
        .concat(['pairdrop-cache-v1.11.5-wispdrop.21', 'pairdrop-cache-v1.11.5-wispdrop.22',
            'pairdrop-cache-v1.11.5-wispdrop.23', 'pairdrop-cache-v1.11.5-wispdrop.24',
            'pairdrop-cache-v1.12.0-wispdrop.1', 'pairdrop-cache-v1.12.1-wispdrop.1',
            'pairdrop-cache-v1.12.1-wispdrop.2', 'pairdrop-cache-v1.12.3-wispdrop.1',
            'pairdrop-cache-v1.12.3-wispdrop.2']);
    const calls = {caches: [], deleted: [], claimed: false, skipped: false};
    const listeners = new Map();
    const context = createContext({
        self: {
            addEventListener: (type, callback) => listeners.set(type, callback),
            skipWaiting: () => { calls.skipped = true; },
        },
        location: {href: 'https://wispdrop.test/pairdrop/service-worker.js'},
        URL,
        importScripts: url => assert.equal(url, 'scripts/worker/opfs-download.js'),
        opfsDownload: {register() {}, route() { return false; }},
        console: {log() {}, error() {}, warn() {}},
        clients: {claim: async () => { calls.claimed = true; }},
        caches: {
            async open(name) {
                calls.caches.push(['open', name]);
                return {
                    async addAll(paths) { calls.caches.push(['addAll', [...paths]]); },
                    async match() { return undefined; },
                    async put() {},
                };
            },
            async keys() { return [...staleCaches, cacheName]; },
            async delete(name) { calls.deleted.push(name); return true; },
        },
    });
    runInContext(source, context);
    const dispatch = type => {
        const waits = [];
        listeners.get(type)({waitUntil: promise => waits.push(promise)});
        return Promise.all(waits);
    };
    await dispatch('install');
    assert.ok(calls.caches.some(([kind, name]) => kind === 'open' && name === cacheName), 'install opens the current cache');
    const paths = calls.caches.find(([kind]) => kind === 'addAll')?.[1];
    assert.ok(paths, 'install precaches files');
    for (const path of [
        'images/wispdrop.svg',
        'images/favicon-96x96.png',
        'images/favicon-96x96-notification.png',
        'images/android-chrome-512x512-maskable.png',
    ]) assert.ok(paths.includes(path), `${path} precached`);
    assert.ok(!paths.includes('scripts/libs/heic2any.min.js'), 'removed decoder must not be precached');
    assert.ok(calls.skipped, 'installing worker activates immediately');

    // The declared inventory is what a future release edits; the precached keys must be
    // derived from it with the same generation rule, or an upgrade silently loses a URL.
    // Install caches layer 1 only; the remaining languages are filled after activation and
    // on first use, so both layers together must still cover every declared asset once.
    const declared = [.../const relativePathsToCache = \[([\s\S]*?)\];/.exec(source)[1]
        .matchAll(/'([^']+)'/g)].map(match => match[1]);
    const shared = [.../const unversionedPathPrefixes = \[([\s\S]*?)\];/.exec(source)[1]
        .matchAll(/'([^']+)'/g)].map(match => match[1]);
    const isShared = path => shared.some(prefix => path === prefix || path.startsWith(prefix));
    const keyOf = path => isShared(path) ? path : `${path}?g=${shellGeneration}`;
    const defaultLanguage = /const defaultLanguagePath = '([^']+)';/.exec(source)[1];
    const isLanguage = path => path.startsWith('lang/');
    const expected = declared.filter(path => !isLanguage(path) || path === defaultLanguage).map(keyOf).sort();
    const deferred = declared.filter(path => isLanguage(path) && path !== defaultLanguage).map(keyOf).sort();
    assert.deepEqual([...paths].sort(), expected, 'install precaches the shell layer once per generation');
    assert.deepEqual(deferred.filter(path => !path.startsWith('lang/')), [],
        'only language bundles leave the install layer');
    assert.equal(paths.length + deferred.length, declared.length,
        'the install and background layers cover the declared inventory exactly once');

    await dispatch('activate');
    assert.ok(calls.claimed, 'activate claims clients');
    assert.deepEqual(calls.deleted, staleCaches, 'only stale caches are deleted');
});

test('an update waits for the previous generation instead of taking over its windows', async () => {
    const source = readText('public/service-worker.js');
    const listeners = new Map();
    const calls = {skipped: false, claimed: false};
    const context = createContext({
        self: {
            addEventListener: (type, callback) => listeners.set(type, callback),
            skipWaiting: () => { calls.skipped = true; },
            // A previous worker is still active: this install is an upgrade.
            registration: {scope: 'https://wispdrop.test/pairdrop/', active: {state: 'activated'}},
        },
        location: {href: 'https://wispdrop.test/pairdrop/service-worker.js'},
        URL,
        importScripts: () => {},
        opfsDownload: {register() {}, route() { return false; }},
        console: {log() {}, error() {}, warn() {}},
        clients: {claim: async () => { calls.claimed = true; }},
        caches: {
            async open() {
                return {async addAll() {}, async match() { return undefined; }, async put() {}};
            },
            async keys() { return ['pairdrop-cache-v1.12.0-wispdrop.1', cacheName]; },
            async delete() { return true; },
        },
    });
    runInContext(source, context);
    const dispatch = type => {
        const waits = [];
        listeners.get(type)({waitUntil: promise => waits.push(promise)});
        return Promise.all(waits);
    };
    await dispatch('install');
    assert.equal(calls.skipped, false, 'an upgrade must not activate while old windows are open');
    await dispatch('activate');
    assert.ok(calls.claimed, 'the released generation still claims and cleans up on activation');
});

test('the shell generation is declared once and shared by markup, service worker and preloaded languages', () => {
    const sw = readText('public/service-worker.js');
    const list = /const relativePathsToCache = (\[[\s\S]*?\]);/.exec(sw)[1];
    const paths = [...list.matchAll(/'([^']+)'/g)].map(match => match[1]);
    const html = readText('public/index.html');

    // One token per release, read by the worker from the same cache version.
    assert.match(sw, new RegExp(`const cacheVersion = 'v${shellGeneration.replaceAll('.', '\\.')}';`));
    assert.match(html, new RegExp(`data-shell-generation="${shellGeneration.replaceAll('.', '\\.')}"`));

    // Every UI stylesheet, script and language URL in the markup is versioned, so a
    // document cannot be served with assets cached for another generation.
    const unversioned = new Set(['./', 'index.html', 'manifest.json']);
    const shared = path => unversioned.has(path) || path.startsWith('images/') ||
        path.startsWith('sounds/') || path.startsWith('scripts/worker/');
    const referenced = [...html.matchAll(/(?:src|href)="((?:scripts|styles|lang)\/[^"]+)"/g)].map(match => match[1]);
    assert.ok(referenced.length >= 6, 'markup still loads the shell scripts, styles and default language');
    for (const url of referenced) {
        const path = url.split('?')[0];
        if (shared(path)) {
            assert.ok(!url.includes('?g='), `${url} is shared and must stay unversioned`);
        } else {
            assert.ok(url.endsWith(`?g=${shellGeneration}`), `${url} must carry the shell generation`);
        }
    }

    // The declared inventory that the worker precaches is covered by the same rule, so a
    // future upgrade cannot version the markup while leaving a shell asset unversioned.
    for (const path of paths) {
        if (shared(path)) continue;
        assert.ok(!path.includes('?'), `${path} must be declared without a query and get the generation appended`);
    }
    assert.ok(paths.includes('styles/styles-main.css'));
    assert.ok(paths.includes('styles/styles-deferred.css'));
    assert.ok(paths.includes('lang/en.json'));
});
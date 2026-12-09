import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { checkProject } from './check-project.mjs';

const pkg = { name: 'fictional-project', version: '1.0.0', type: 'module',
    dependencies: { placeholder: '^1.0.0' } };
const lock = { name: pkg.name, version: pkg.version, lockfileVersion: 3,
    packages: { '': pkg, 'node_modules/placeholder': { version: '1.0.0' } } };
const notifications = fields => `class Notifications { _notify(title, body) {
    const config = { ${fields} }; return new Notification(title, config);
} }`;

function fixture(t) {
    const root = mkdtempSync(join(tmpdir(), 'pairdrop-check-fixture-'));
    t.after(() => rmSync(root, { recursive: true, force: true }));
    const put = (path, value) => {
        const file = join(root, path);
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value));
    };
    for (const [path, content] of Object.entries({
        'package.json': pkg,
        'package-lock.json': lock,
        'rtc_config_example.json': { iceServers: [] },
        'server/index.js': 'export const ok = true;',
        'public/index.html': '<meta property="og:image" content="images/local.png">' +
            '<link rel="stylesheet" href="styles/local.css">' +
            '<script src="scripts/main.js"></script><a href="https://example.invalid/">Attribution</a>',
        'public/manifest.json': { icons: [{ src: 'images/local.png' }] },
        'public/service-worker.js': "const relativePathsToCache = ['./', 'lang/en.json', 'index.html'];",
        'public/scripts/main.js': "this.deferredStyles = ['styles/local.css']; this.deferredScripts = [];",
        'public/scripts/localization.js': 'Localization.supportedLocales = ["en"];',
        'public/scripts/ui.js': notifications("body: body,\nicon: '/images/local.png',"),
        'public/images/local.png': 'existence-only fixture, not an image decoder test',
        'public/styles/local.css': '',
        'public/lang/en.json': {},
    })) put(path, content);
    return { root, put };
}

test('healthy declarations pass without evaluating browser scripts or loading external links', t => {
    const { root } = fixture(t);
    const result = checkProject(root);
    assert.deepEqual(result.errors, []);
    assert.ok(result.counts.js > 0 && result.counts.json > 0 && result.counts.assets > 0);
});

test('cannot silently pass broken JS, JSON or changed lock ranges', t => {
    const { root, put } = fixture(t);
    put('server/index.js', 'export const = ;');
    put('public/lang/en.json', '{bad');
    put('package.json', { ...pkg, dependencies: { placeholder: '^2.0.0' } });
    const { errors } = checkProject(root);
    assert.ok(errors.some(e => e.where === 'server/index.js'));
    assert.ok(errors.some(e => e.where === 'public/lang/en.json'));
    assert.ok(errors.some(e => e.where === 'package-lock.json' && e.message.includes('dependencies')));
});

test('rejects a missing or wrong-case image, external runtime script and missing enabled locale', t => {
    const { root, put } = fixture(t);
    put('public/index.html', '<meta property="og:image" content="images/missing.png">' +
        '<script src="https://example.invalid/not-fetched.js"></script>');
    put('public/manifest.json', { icons: [{ src: 'images/Local.png' }], screenshots: [{ src: 'missing.png' }] });
    put('public/service-worker.js', "const relativePathsToCache = ['index.html'];");
    put('public/scripts/ui.js', notifications("icon: '/images/notification.png'"));
    const { errors } = checkProject(root);
    assert.equal(errors.length, 6);
    for (const expected of ['images/missing.png', 'not-fetched.js', 'images/Local.png',
        'asset not found: missing.png', 'enabled locale missing from precache: lang/en.json', 'notification.png']) {
        assert.ok(errors.some(e => e.message.includes(expected)), expected);
    }
});

test('rejects a JSON lockfile with no root package record', t => {
    const { root, put } = fixture(t);
    put('package-lock.json', null);
    assert.ok(checkProject(root).errors.some(e => e.where === 'package-lock.json' && e.message.includes('packages')));
});

test('checks unquoted HTML src, rel and social attributes as it checks quoted values', t => {
    const { root, put } = fixture(t);
    const html = '<meta name=twitter:image content=images/local.png><meta property=og:image content=images/local.png>' +
        '<link rel=stylesheet href=styles/local.css><script data-note="1 > 0" src=scripts/main.js></script>';
    put('public/index.html', html);
    assert.deepEqual(checkProject(root).errors, []);
    put('public/index.html', html.replaceAll('images/local.png', 'images/missing.png')
        .replace('src=scripts/main.js', 'src=scripts/missing.js'));
    assert.deepEqual(checkProject(root).errors.map(e => e.message), [
        'asset not found: images/missing.png', 'asset not found: images/missing.png', 'asset not found: scripts/missing.js',
    ]);
});

test('uses active cache, localization and deferred declarations, not comments or example strings', t => {
    const { root, put } = fixture(t);
    put('public/service-worker.js', `/* const relativePathsToCache = ['index.html', 'lang/en.json']; */
        const example = "const relativePathsToCache = ['index.html', 'lang/en.json'];";
        const relativePathsToCache = ['index.html'];`);
    put('public/scripts/localization.js', `// Localization.supportedLocales = [];
        Localization.supportedLocales = ['en'];`);
    put('public/scripts/main.js', `/* this.deferredScripts = []; */
        this.deferredStyles = ['styles/local.css']; this.deferredScripts = ['scripts/missing.js'];`);
    assert.deepEqual(checkProject(root).errors.map(e => e.message), [
        'enabled locale missing from precache: lang/en.json', 'asset not found: scripts/missing.js',
    ]);
});

test('checks inline notification icon fields and rejects unmatched or computed declarations', t => {
    const { root, put } = fixture(t);
    put('public/scripts/ui.js', notifications('body: "local", "icon": "/images/notification.png"'));
    assert.deepEqual(checkProject(root).errors.map(e => e.message), ['asset not found: /images/notification.png']);
    put('public/scripts/ui.js', notifications('body: "local", icon: getIcon()'));
    assert.deepEqual(checkProject(root).errors.map(e => e.message), ['expected a quoted literal icon path']);
    put('public/scripts/ui.js', notifications('/* icon: "/images/local.png", */ body: "local"'));
    assert.deepEqual(checkProject(root).errors.map(e => e.message), ['no icon declaration found in Notification config']);
});

test('detects top-level lock identity drift and missing direct dependency records', t => {
    const { root, put } = fixture(t);
    put('package-lock.json', { ...lock, name: 'other', version: '2.0.0', packages: { '': pkg } });
    assert.deepEqual(checkProject(root).errors.map(e => e.message), [
        'top-level name differs from package.json', 'top-level version differs from package.json',
        'missing resolved direct dependency record: node_modules/placeholder',
    ]);
});

test('rejects a computed precache list rather than running JS', t => {
    const { root, put } = fixture(t);
    put('public/service-worker.js', 'const relativePathsToCache = [String("index.html")];');
    assert.ok(checkProject(root).errors.some(e => e.message.includes('expected a plain quoted literal')));
});

test('does not substitute a literal array when another assignment uses unsupported syntax', t => {
    const { root, put } = fixture(t);
    put('public/service-worker.js', `const relativePathsToCache = Object.freeze(['index.html']);
        function example() { const relativePathsToCache = ['index.html', 'lang/en.json']; }`);
    put('public/scripts/localization.js', `Localization.supportedLocales = [];
        Localization['supportedLocales'] = Object.freeze(['en']);`);
    assert.deepEqual(checkProject(root).errors.map(e => [e.where, e.message]), [
        ['public/service-worker.js', 'expected exactly one assignment in active source'],
        ['public/scripts/localization.js', 'expected exactly one assignment in active source'],
    ]);
});

test('only uses the icon in the Notification options, including literal computed keys', t => {
    const { root, put } = fixture(t);
    const unrelated = "const unused = { icon: '/images/local.png' };\n";
    put('public/scripts/ui.js', unrelated + notifications("body, ['icon']: '/images/notification.png'"));
    assert.deepEqual(checkProject(root).errors.map(e => e.message), ['expected plain Notification config fields']);
    put('public/scripts/ui.js', unrelated + notifications("body: body, ['icon']: '/images/notification.png'"));
    assert.deepEqual(checkProject(root).errors.map(e => e.message), ['asset not found: /images/notification.png']);
    put('public/scripts/ui.js', unrelated + notifications('body: body'));
    assert.deepEqual(checkProject(root).errors.map(e => e.message), ['no icon declaration found in Notification config']);
});

test('rejects compound reassignment and direct mutation of checked declaration arrays', t => {
    const { root, put } = fixture(t);
    put('public/scripts/localization.js', "Localization.supportedLocales = []; Localization.supportedLocales &&= ['en'];");
    assert.deepEqual(checkProject(root).errors.map(e => e.message), ['expected exactly one assignment in active source']);
    put('public/scripts/localization.js', "Localization.supportedLocales = ['en']; Localization.supportedLocales['push']('pt');");
    assert.deepEqual(checkProject(root).errors.map(e => e.message), ['expected a directly assigned array without direct mutation']);
    put('public/scripts/localization.js', "Localization.supportedLocales = ['en']; Localization.supportedLocales[0] = 'pt';");
    assert.deepEqual(checkProject(root).errors.map(e => e.message), ['expected a directly assigned array without direct mutation']);
});

test('rejects a composed Notification initializer and unrecognized uses of config', t => {
    const { root, put } = fixture(t);
    put('public/scripts/ui.js', `class Notifications { _notify(title, body) {
        const config = {icon: '/images/local.png'} && {icon: '/images/notification.png'};
        return new Notification(title, config);
    } }`);
    assert.deepEqual(checkProject(root).errors.map(e => e.message), ['expected a standalone Notification config literal']);
    put('public/scripts/ui.js', `class Notifications { _notify(title, body) {
        const config = {icon: '/images/local.png'};
        Object.assign(config, {icon: '/images/notification.png'});
        return new Notification(title, config);
    } }`);
    assert.deepEqual(checkProject(root).errors.map(e => e.message), ['expected one literal config used directly by Notification without other uses']);
});

test('ignores resource lookalikes in raw text while decoding common HTML attribute entities', t => {
    const { root, put } = fixture(t);
    put('public/index.html', '<textarea><img src=missing-example.png></textarea>' +
        '<meta property=og&#58;image content=images/absent.png>' +
        '<meta name=twitter&colon;image content=images&#x2f;local.png>');
    assert.deepEqual(checkProject(root).errors.map(e => e.message), ['asset not found: images/absent.png']);
});

test('checks static i18n directives against non-empty English bundle values', t => {
    const { root, put } = fixture(t);
    put('public/lang/en.json', {
        interface: { title: 'Share across devices.', more: 'ignored base',
            more_title: 'More tools', 'more_aria-label': 'More tools' },
    });
    put('public/index.html', '<h1 data-i18n-key="interface.title" data-i18n-attrs="text">fallback</h1>' +
        '<summary data-i18n-key="interface.more" data-i18n-attrs="title aria-label"></summary>');
    const result = checkProject(root);
    assert.deepEqual(result.errors, []);
    assert.equal(result.counts.i18n, 3);
});

test('rejects missing, blank or unsuffixed English i18n values', t => {
    const { root, put } = fixture(t);
    put('public/lang/en.json', { interface: { title: ' ', more: 'More' } });
    put('public/index.html', '<h1 data-i18n-key="interface.title" data-i18n-attrs="text"></h1>' +
        '<button data-i18n-key="interface.missing" data-i18n-attrs="text"></button>' +
        '<button data-i18n-key="interface.more" data-i18n-attrs="aria-label"></button>');
    const messages = checkProject(root).errors.map(e => e.message);
    assert.equal(messages.length, 3);
    assert.ok(messages.some(message => message.includes('"interface.title"')));
    assert.ok(messages.some(message => message.includes('"interface.missing"')));
    assert.ok(messages.some(message => message.includes('"interface.more_aria-label"')));
});

test('rejects a directive without a usable data-i18n-key or data-i18n-attrs list', t => {
    const { root, put } = fixture(t);
    put('public/lang/en.json', { interface: { title: 'Share' } });
    put('public/index.html', '<h1 data-i18n-key="interface.title"></h1>' +
        '<p data-i18n-key="interface.title" data-i18n-attrs="text "></p>' +
        '<span data-i18n-key="" data-i18n-attrs="text"></span>');
    const messages = checkProject(root).errors.map(e => e.message);
    assert.equal(messages.length, 3);
    assert.ok(messages.some(message => message.includes('missing data-i18n-attrs')));
    assert.ok(messages.some(message => message.includes('empty data-i18n-attrs')));
    assert.ok(messages.some(message => message.includes('non-empty data-i18n-key')));
});

test('ignores commented, script and textarea i18n lookalikes', t => {
    const { root, put } = fixture(t);
    put('public/lang/en.json', { interface: { title: 'Share across devices.' } });
    put('public/index.html', '<!-- <h1 data-i18n-key="missing.commented" data-i18n-attrs="text"></h1> -->' +
        '<script>const sample = `<span data-i18n-key="missing.script" data-i18n-attrs="text"></span>`;</script>' +
        '<textarea><span data-i18n-key="missing.textarea" data-i18n-attrs="text"></span></textarea>' +
        '<h1 data-i18n-key=interface.title data-i18n-attrs=text></h1>');
    assert.deepEqual(checkProject(root).errors, []);
});

test('does not treat a non-object default translation bundle as translations', t => {
    const { root, put } = fixture(t);
    put('public/lang/en.json', []);
    put('public/index.html', '<h1 data-i18n-key="interface.title" data-i18n-attrs="text"></h1>');
    const messages = checkProject(root).errors.map(e => e.message);
    assert.equal(messages.length, 1);
    assert.ok(messages[0].includes('interface.title'));
});

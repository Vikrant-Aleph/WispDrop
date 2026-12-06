import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

// Standalone task evidence; not registered with either repository gate.
const root = new URL('../../../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const newRepo = 'https://github.com/Vikrant-Aleph/WispDrop';

const html = read('public/index.html');
const about = html.match(/<x-about\b[^>]*>[\s\S]*?<\/x-about>/)?.[0];
const ui = read('public/scripts/ui.js');
const server = read('server/index.js');
const hosting = read('docs/host-your-own.md');

test('about page exposes only the maintained GitHub repository and FAQ links', () => {
    assert.ok(about, 'missing x-about block');
    assert.equal(about.match(/href="https?:\/\/[^"]+"/g)?.length, 2);
    assert.match(about, new RegExp(`href="${newRepo}"`));
    assert.match(about, new RegExp(`href="${newRepo}/blob/master/docs/faq\\.md"`));
    assert.ok(existsSync(new URL('docs/faq.md', root)), 'local FAQ target exists');
    assert.doesNotMatch(about, /schlagmichdoch|buymeacoffee|x\.com/i);
    assert.doesNotMatch(about, /id="(?:donation-btn|x-twitter-btn|mastodon-btn|bluesky-btn)"/);
    assert.match(about, /id="custom-btn"/);
    assert.match(about, /id="privacypolicy-btn"/);
});

test('page metadata keeps attribution but removes the upstream author links', () => {
    assert.match(html, new RegExp(`<meta property="og:author" content="${newRepo}">`));
    assert.doesNotMatch(html, /<meta name="twitter:author"/);
    assert.doesNotMatch(html, /github\.com\/schlagmichdoch|buymeacoffee|x\.com\/intent/i);
    assert.match(html, /<meta name="author" content="schlagmichdoch">/);
});

test('language packs name the GitHub button after WispDrop only', () => {
    const dir = new URL('public/lang/', root);
    let checked = 0;
    for (const file of readdirSync(dir).filter(name => name.endsWith('.json'))) {
        const locale = JSON.parse(readFileSync(new URL(file, dir), 'utf8'));
        const title = locale?.about?.github_title;
        if (!title) continue;
        checked++;
        assert.match(title, /WispDrop/, file);
        assert.doesNotMatch(title, /PairDrop/, file);
    }
    assert.ok(checked > 0, 'no localized GitHub title found');
});

test('current docs use the canonical upstream repository and drop the FAQ donation', () => {
    const current = [
        'README.md', 'CONTRIBUTING.md', 'docs/faq.md', 'docs/host-your-own.md',
        'docs/how-to.md', 'THIRD-PARTY-NOTICES.md', 'Dockerfile',
    ];
    for (const path of current) {
        assert.doesNotMatch(read(path), /github\.com\/schlagmichdoch\/pairdrop/, path);
    }
    assert.doesNotMatch(read('docs/faq.md'), /buymeacoffee/i);
    // The default README is Chinese since the bilingual split; the canonical upstream line is English.
    assert.match(read('README.en.md'), /Upstream: <https:\/\/github\.com\/schlagmichdoch\/PairDrop>/);
    assert.match(read('THIRD-PARTY-NOTICES.md'), /上游：<https:\/\/github\.com\/schlagmichdoch\/PairDrop>/);
    for (const path of ['README.md', 'THIRD-PARTY-NOTICES.md', 'Dockerfile']) {
        assert.doesNotMatch(read(path), /Vikrant-Aleph\/PairDrop/, path);
        assert.match(read(path), /Vikrant-Aleph\/WispDrop/, path);
    }
});

test('repository identity and support statements describe WispDrop as a fork', () => {
    assert.equal(existsSync(new URL('.github/FUNDING.yml', root)), false, 'upstream funding file removed');
    const readme = read('README.md');
    const readmeEn = read('README.en.md');
    for (const [path, text] of [['README.md', readme], ['README.en.md', readmeEn]]) {
        assert.doesNotMatch(text, /buymeacoffee|## Support|Fork of Snapdrop\./, path);
        assert.doesNotMatch(text, /github\.com\/schlagmichdoch\/PairDrop\/(issues|pulls)/, path);
    }
    // Both languages state the fork identity; only the English edition keeps the inherited English phrasing.
    assert.match(readme, /二次开发/);
    assert.match(readmeEn, /secondary development fork of/);
    assert.match(readme, /<a href="https:\/\/github\.com\/Vikrant-Aleph\/WispDrop">/);
    assert.match(readmeEn, /# _Send it_, with \[WispDrop\]/);

    const contributing = read('CONTRIBUTING.md');
    assert.doesNotMatch(contributing, /github\.com\/schlagmichdoch\/PairDrop\/(issues|pulls)/);
    assert.match(contributing, /github\.com\/Vikrant-Aleph\/WispDrop/);

    const faq = read('docs/faq.md');
    assert.doesNotMatch(faq, /pairdrop\.net|buymeacoffee/);
    assert.match(faq, /WispDrop/);

    const issue = read('.github/ISSUE_TEMPLATE/bug-report.md');
    assert.doesNotMatch(issue, /official PairDrop instance/);
    assert.match(issue, /upstream PairDrop instance/);
    assert.match(issue, /self-hosted WispDrop instance/);

    for (const path of ['docs/host-your-own.md', 'docs/how-to.md', 'docs/technical-documentation.md']) {
        assert.match(read(path), /inherited from upstream PairDrop/, path);
        assert.match(read(path), /WispDrop/, path);
    }
});

test('runtime has no removed button references and server keeps empty legacy slots', () => {
    assert.doesNotMatch(ui, /donation-btn|x-twitter-btn|mastodon-btn|bluesky-btn/);
    assert.doesNotMatch(ui, /x\.com\/intent|github\.com\/schlagmichdoch/);
    assert.match(ui, /\$\('custom-btn'\)/);
    assert.match(ui, /\$\('privacypolicy-btn'\)/);
    for (const key of ['donation_button', 'twitter_button', 'mastodon_button', 'bluesky_button']) {
        assert.match(server, new RegExp(`"${key}":\\s*\\{\\s*\\}`));
    }
    assert.doesNotMatch(server, /DONATION_BUTTON|TWITTER_BUTTON|MASTODON_BUTTON|BLUESKY_BUTTON/);
    assert.match(server, /custom_button|privacypolicy_button/);
    assert.doesNotMatch(hosting, /DONATION_BUTTON|TWITTER_BUTTON|MASTODON_BUTTON|BLUESKY_BUTTON/);
});

function uiFixture() {
    const noop = () => {};
    const element = () => ({
        setAttribute(name, value) { this[name] = value; },
        removeAttribute(name) { delete this[name]; },
    });
    const nodes = new Map();
    const context = {
        URL, console: { ...console, log: noop }, setTimeout: noop,
        document: { title: 'WispDrop', createElement: () => ({ set innerHTML(value) {}, get innerHTML() { return ''; } }) },
        window: { isMobile: true, blop: { play: noop } },
        Events: { on: noop, fire: noop },
        $(id) {
            if (!nodes.has(id)) nodes.set(id, element());
            return nodes.get(id);
        },
    };
    const { AboutUI } = runInNewContext(
        `${read('public/scripts/localization.js')}\n${read('public/scripts/ui.js')}\n({AboutUI})`, context);
    return { AboutUI, context };
}

test('remaining configured buttons still apply their link, title and visibility', async () => {
    const { AboutUI, context } = uiFixture();
    const aboutUI = new AboutUI();
    const custom = context.$('custom-btn');
    await aboutUI._onConfig({
        custom_button: { active: 'true', link: 'https://example.test/account', title: 'Fixture link' },
        privacypolicy_button: { active: 'false' },
    });
    assert.equal(custom.href, 'https://example.test/account');
    assert.equal(custom.title, 'Fixture link');
    assert.equal(custom.hidden, undefined);
    assert.equal(context.$('privacypolicy-btn').hidden, true);
});

test('missing config fields are ignored instead of rejecting', async () => {
    const { AboutUI } = uiFixture();
    await assert.doesNotReject(new AboutUI()._onConfig({}));
});
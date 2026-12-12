import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import test from 'node:test';

// Source-level gate for the T-0009 accessibility and decoration fixes.
// It checks the markup contract, the dialog focus/isolation code and the CSS
// decisions that can regress without a browser. Real focus/Tab behaviour and
// ripple geometry are asserted by the isolated browser check, not here.
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const page = read('public/index.html');
const ui = read('public/scripts/ui.js');
const mainCss = read('public/styles/styles-main.css');
const deferredCss = read('public/styles/styles-deferred.css');

function blockAfter(text, marker) {
    const start = text.indexOf(marker);
    assert.notEqual(start, -1, `missing "${marker}"`);
    const open = text.indexOf('{', start);
    assert.notEqual(open, -1, `missing "{ after "${marker}"`);
    let depth = 0;
    for (let i = open; i < text.length; i++) {
        if (text[i] === '{') depth++;
        else if (text[i] === '}' && --depth === 0) return text.slice(open + 1, i);
    }
    assert.fail(`unterminated block for "${marker}"`);
}

function relativeLuminance(hex) {
    let value = hex.replace('#', '');
    if (value.length === 3) value = value.split('').map(char => char + char).join('');
    const channels = value.match(/.{2}/g).map(pair => parseInt(pair, 16) / 255);
    return channels
        .map(channel => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
        .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index], 0);
}

function contrast(foreground, background) {
    const values = [relativeLuminance(foreground), relativeLuminance(background)].sort((a, b) => b - a);
    return (values[0] + 0.05) / (values[1] + 0.05);
}

function themeTokens(block) {
    const tokens = {};
    for (const match of block.matchAll(/--([\w-]+)\s*:\s*(#[0-9a-fA-F]{3,6})\s*;/g)) {
        let value = match[2].slice(1);
        if (value.length === 3) value = value.split('').map(char => char + char).join('');
        tokens[match[1]] = `#${value}`;
    }
    return tokens;
}

test('every modal panel keeps role, aria-modal and a heading reference', () => {
    const panels = [...page.matchAll(/<x-paper[^>]*role="dialog"[^>]*>/g)].map(match => match[0]);
    assert.equal(panels.length, 10, 'expected the ten migrated dialog panels');
    assert.equal((page.match(/aria-modal="true"/g) || []).length, 10);
    for (const panel of panels) {
        assert.match(panel, /tabindex="-1"/, 'panel must be programmatically focusable');
        const labelledBy = panel.match(/aria-labelledby="([^"]+)"/);
        assert.ok(labelledBy, `missing aria-labelledby in ${panel}`);
        assert.ok(page.includes(`id="${labelledBy[1]}"`), `aria-labelledby points at missing #${labelledBy[1]}`);
    }
});

test('dialogs isolate the page background and restore the opener', () => {
    assert.match(ui, /static _syncBackgroundIsolation\(\)/);
    assert.match(ui, /static _topModal\(\)/);
    // Both mechanisms: inert for interaction, aria-hidden as the AT fallback.
    assert.match(ui, /node\.setAttribute\('inert', ''\)/);
    assert.match(ui, /node\.setAttribute\('aria-hidden', 'true'\)/);
    // The toast stays a live region and never becomes the isolated subtree.
    assert.match(ui, /toast-container/);
    // Opening remembers the focus owner; closing returns it.
    assert.match(ui, /this\.\$returnFocus = active/);
    assert.match(ui, /Dialog\._restoreFocus\(opener\)/);
    assert.match(ui, /this\.\$panel\.focus\(\{preventScroll: true\}\)/);
    // No legacy focus-dropping exit that discards the opener.
    assert.doesNotMatch(ui, /window\.blur\(\)/);
    // A restored text field must not summon the phone keyboard.
    assert.match(ui, /window\.isMobile && Dialog\._isTextEntryElement\(element\)/);
    // Tab containment follows the topmost dialog, not document order.
    assert.match(ui, /Dialog\._topModal\(\)\?\.querySelector\('x-paper'\)/);
    // The overlay lift stays bounded between the shell and the live toasts.
    assert.doesNotMatch(ui, /String\(30 \+/);
});

test('an open dialog paints above the About page and below the toast', () => {
    // #about is a real, hash-driven page at a fixed layer: with an incoming
    // request real-user-visible above it, the dialog must not be painted under
    // the About scrim (it was clickable but nearly invisible).
    const topLayer = Number(ui.match(/topBackground\.style\.zIndex = '(\d+)'/)?.[1]);
    const baseLayer = Number(blockAfter(deferredCss, 'x-dialog[show] x-background {').match(/z-index:\s*(\d+)/)[1]);
    const aboutLayer = Number(blockAfter(mainCss, '\n#about {').match(/z-index:\s*(\d+)/)[1]);
    const toastLayer = Number(blockAfter(mainCss, '\n.toast-container {').match(/z-index:\s*(\d+)/)[1]);

    assert.ok(Number.isInteger(topLayer), 'the top overlay must set a concrete layer');
    assert.ok(baseLayer < aboutLayer, `expected the dialog shell (${baseLayer}) under #about (${aboutLayer})`);
    assert.ok(topLayer > aboutLayer, `expected the open dialog (${topLayer}) above #about (${aboutLayer})`);
    assert.ok(topLayer < toastLayer, `expected the open dialog (${topLayer}) below the toast (${toastLayer})`);
    // Ordinary dialogs must not stack over the About page by default.
    assert.ok(baseLayer < aboutLayer);
});

test('all modal panels share a labelled heading and an action row in reading order', () => {
    const expected = new Map([
        ['language-select-dialog', ['close']],
        ['pair-device-dialog', ['cancel', 'pair']],
        ['edit-paired-devices-dialog', ['close']],
        ['public-room-dialog', ['close', 'leave', 'join']],
        ['receive-request-dialog', ['decline-request', 'accept-request']],
        ['receive-file-dialog', ['close', 'share-btn', 'plain-download-btn', 'download-btn']],
        ['send-text-dialog', ['cancel', 'send']],
        ['receive-text-dialog', ['close', 'copy']],
        ['share-text-dialog', ['approve']],
        ['base64-paste-dialog', ['close', 'base64-paste-btn']],
    ]);
    const modals = [...page.matchAll(/<x-dialog id="([\w-]+)">([\s\S]*?)<\/x-dialog>/g)];
    assert.deepEqual(modals.map(([, id]) => id), [...expected.keys()]);
    for (const [, id, modal] of modals) {
        const panel = /<x-paper\b([^>]*)>([\s\S]*?)<\/x-paper>/.exec(modal);
        assert.ok(panel, id);
        const [, attrs, content] = panel;
        assert.match(attrs, /role="dialog"[^>]*aria-modal="true"/);
        assert.ok(attrs.includes(`aria-labelledby="${id}-title"`), id);
        assert.ok(content.trimStart().startsWith(`<div class="dialog-header">`), id);
        assert.match(content, new RegExp(`<div class="dialog-header">\\s*<h2 id="${id}-title" class="dialog-title"[^>]*></h2>\\s*</div>`));

        const row = /<div class="dialog-actions">([\s\S]*?)<\/div>\s*$/.exec(content);
        assert.ok(row, `${id}: last panel section is the action row`);
        assert.doesNotMatch(row[1], /<div\b/, `${id}: buttons are direct children`);
        const buttons = [...row[1].matchAll(/<button\b([^>]*)>/g)].map(([, attributes]) => attributes);
        const actions = buttons.map(button => /\bid="([\w-]+)"/.exec(button)?.[1]
            ?? /data-i18n-key="dialogs\.([\w-]+)"/.exec(button)?.[1]);
        assert.deepEqual(actions, expected.get(id), id);
        for (const button of buttons.filter(b => /data-i18n-key="dialogs\.(close|cancel)"/.test(b))) {
            assert.match(button, /btn-grey/);
            assert.match(button, /\bclose\s*$|\bid="close"/);
            if (modal.includes('<form')) assert.match(button, /type="button"/, 'closing must not submit');
        }
        const primary = buttons.findIndex(button => /btn-primary/.test(button));
        if (primary !== -1) assert.equal(primary, buttons.length - 1, `${id}: primary action is last`);
        if (['pair-device-dialog', 'public-room-dialog', 'send-text-dialog'].includes(id)) {
            assert.match(modal, /<form action="#">[\s\S]*<x-paper[\s\S]*<\/x-paper>[\s\S]*<\/form>/);
            assert.match(buttons.at(-1), /type="submit"[^>]*\bdisabled\b/);
        }
    }
});

test('language dialog scrolls only its list and keeps the heading in view', () => {
    assert.doesNotMatch(ui, /\.scrollIntoView\(/, 'no viewport-level scrolling from the dialog');
    assert.match(ui, /_revealCurrentLanguage\(\)/);
    assert.match(ui, /list\.scrollTop/, 'list-local scrolling');
    // The overlay still starts at the top on every open.
    assert.match(ui, /this\.\$xBackground\.scrollTop = 0/);
    assert.match(ui, /setAttribute\('aria-current', 'true'\)/);
    assert.match(ui, /removeAttribute\('aria-current'\)/);
});

test('translated labels are never spliced into an HTML attribute', () => {
    assert.doesNotMatch(ui, /aria-label\s*=\s*["'`]\s*\$\{/, 'use DOM assignment for dynamic aria-label');
    assert.match(ui, /setAttribute\('aria-label', autoAcceptString\)/);
    const initDom = blockAfter(ui, 'async _initDOM()');
    assert.doesNotMatch(initDom, /innerHTML/, 'paired-device rows must be built as DOM nodes');
    assert.match(initDom, /textContent = roomSecretsEntry\.display_name/);
    assert.match(initDom, /textContent = roomSecretsEntry\.device_name/);
});

test('control boundaries use the contrast token while separators stay quiet', () => {
    const light = themeTokens(blockAfter(mainCss, ':root {'));
    const dark = themeTokens(blockAfter(mainCss, ':root[data-theme="dark"] {'));
    for (const tokens of [light, dark]) {
        for (const surface of ['surface', 'surface-raised', 'page']) {
            assert.ok(contrast(tokens.edge, tokens[surface]) >= 3,
                `--edge must reach 3:1 on --${surface}`);
        }
        assert.ok(contrast(tokens.edge, tokens.surface) > contrast(tokens.line, tokens.surface),
            '--edge must stay stronger than the decorative --line');
    }

    assert.match(blockAfter(mainCss, '.btn-grey {'), /border-color: var\(--edge\)/);
    assert.match(blockAfter(deferredCss, '.language-buttons > .btn {'), /border: 1px solid var\(--edge\)/);
    assert.match(blockAfter(deferredCss, 'x-peer [data-action="cancel-transfer"] {'), /border: 1px solid var\(--edge\)/);
    // Purely decorative frames keep the quiet separator.
    assert.match(blockAfter(deferredCss, 'x-peer .icon-wrapper {'), /border: 1px solid var\(--line\)/);
    assert.match(blockAfter(deferredCss, 'x-dialog x-paper {'), /border: 1px solid var\(--edge\)/);
});

test('card elevation and removal states stay inside the compositor budget', () => {
    // R-001: REQ-007/AC-007 allow composited properties only. The card still fades
    // its elevation in, but through a pseudo-element's opacity instead of a
    // box-shadow interpolation, which is a paint property.
    const card = /x-peer,\s*x-peer\.center \{([\s\S]*?)\r?\n\}/.exec(deferredCss)?.[1];
    assert.ok(card, 'the device card rule is missing');
    const cardTransition = /transition:\s*([^;]+);/.exec(card)?.[1] ?? '';
    assert.doesNotMatch(cardTransition, /box-shadow/,
        'box-shadow must not be transitioned: it is a paint property');
    for (const property of ['opacity', 'transform', 'background-color', 'border-color']) {
        assert.match(cardTransition, new RegExp(property), `the card transition keeps ${property}`);
    }
    const lift = blockAfter(deferredCss, 'x-peer::before {');
    assert.match(lift, /box-shadow: var\(--shadow-hover\)/, 'the elevation layer paints the hover shadow');
    assert.match(lift, /opacity: 0/, 'the elevation layer starts hidden');
    assert.match(lift, /transition:\s*opacity/, 'only opacity may animate on the elevation layer');
    assert.match(lift, /pointer-events: none/, 'the elevation layer must not take clicks');

    // R-004: a leaving card keeps its exit transform instead of the hover lift.
    const hover = blockAfter(deferredCss, '@media (hover: hover) and (pointer: fine) {');
    assert.match(hover, /x-peer:not\(\[status\]\):not\(\[drop\]\):not\(\[removing\]\):hover\s*\{/,
        'hover must exclude the card that is being removed');
    assert.match(hover, /:hover::before \{\s*opacity: 1;/, 'hover reveals the elevation layer');
    assert.match(deferredCss, /x-peer\[removing\] \{[^}]*transform: scale\(0\.95\)/,
        'the removal transform stays declared');
    assert.match(deferredCss, /x-peer:not\(\[status\]\):not\(\[drop\]\):not\(\[removing\]\):active \{[^}]*scale\(0\.98\)/,
        'the press transform also excludes the leaving card');
});

test('the gradient title degrades to readable text when backgrounds are not painted', () => {
    // R-005: printing drops background images by default, so a clipped gradient
    // would leave the heading transparent. The print fallback restores the ink.
    const print = blockAfter(mainCss, '@media print {');
    const title = /\.hero h1 \{([^}]*)\}/.exec(print)?.[1] ?? '';
    assert.match(title, /background-image:\s*none/, 'printing must drop the gradient');
    assert.match(title, /color:\s*var\(--ink\)/, 'printing must restore the readable ink colour');
});

test('the --ui performance sample waits for a settled page in both screenshot modes', () => {
    // R-002: the cost sampling used to inherit its convergence wait from uiStill,
    // which returns early when screenshots are off. The wait is shared now, so the
    // gate no longer depends on an unrelated switch.
    const check = read('dev/checks/browser-loopback.mjs');
    assert.match(check, /async function uiWaitForQuiescence\(context\) \{/,
        'the convergence wait is a named helper');
    const still = /async function uiStill\(context, name\) \{([\s\S]*?)\n\}/.exec(check)?.[1] ?? '';
    assert.match(still, /await uiWaitForQuiescence\(context\)/, 'screenshots wait through the shared helper');
    assert.match(check, /await uiWaitForQuiescence\(context\);\s*\n\s*await uiRadarLayoutCost\(context\);/,
        'the layout/style sample runs only after the page settled');
    const cost = /async function uiRadarLayoutCost\(context\) \{([\s\S]*?)\n\}/.exec(check)?.[1] ?? '';
    assert.doesNotMatch(cost, /uiScreenshots/, 'the cost sample must not depend on the screenshot switch');
});

test('the repository keeps a compact, accessible home mark and one shared GitHub symbol', () => {
    for (const [selector, label] of [['id="repo-link"', 'home'], ['id="about-github-link"', 'About']]) {
        const anchor = new RegExp(`<a[^>]*${selector}[^>]*>`).exec(page)?.[0];
        assert.ok(anchor, `missing the ${label} repository entry`);
        assert.match(anchor, /href="https:\/\/github\.com\/Vikrant-Aleph\/WispDrop"/,
            `the ${label} entry must point at the repository, not at a copy or an anchor`);
        assert.match(anchor, /target="_blank"/, `the ${label} entry opens outside the app shell`);
        assert.match(anchor, /rel="[^"]*\bnoopener\b/, `the ${label} entry must sever window.opener`);
        assert.match(anchor, /rel="[^"]*\bnoreferrer\b/, `the ${label} entry must not leak the referrer`);
        // The mark is the link, so the accessible name cannot come from the SVG: it needs
        // an explicit label. Only the tooltip is translated through the shipped key.
        assert.match(anchor, /aria-label="GitHub"/, `${label}: the icon-only entry needs an accessible name`);
        assert.match(anchor, /data-i18n-key="about\.github"/, `${label}: the entry reuses the shipped key`);
        assert.match(anchor, /data-i18n-attrs="title"/, `${label}: only the tooltip is localized`);
    }
    // The home entry stays in the footer, reachable without About or the overflow menu,
    // but it is a compact mark rather than the old full-width labelled row.
    const footerStart = page.indexOf('<footer class="site-footer');
    assert.notEqual(footerStart, -1, 'the shell still needs its footer');
    const footer = page.slice(footerStart, page.indexOf('</footer>', footerStart));
    assert.match(footer, /id="repo-link"/, 'the home entry lives in the existing footer');
    const nav = page.slice(page.indexOf('<nav id="site-tools"'), page.indexOf('</nav>'));
    assert.doesNotMatch(nav, /id="repo-link"/, 'the home entry must not hide behind the overflow menu');
    const homeAnchor = /<a[^>]*id="repo-link"[^>]*>([\s\S]*?)<\/a>/.exec(page)[1];
    assert.match(homeAnchor, /href="#github"/, 'the home entry paints the shared GitHub symbol');
    assert.doesNotMatch(homeAnchor, /data-i18n-key="about\.github_title"/,
        'the compact entry must not reintroduce the visible text label');
    assert.equal(homeAnchor.replace(/<svg[\s\S]*?<\/svg>/g, '').trim(), '',
        'the entry is icon-only: a text node would widen the footer identity row');

    // One 24×24 square symbol for both entries, with no clipping.
    const symbol = /<symbol id="github"[^>]*>/.exec(page)?.[0];
    assert.ok(symbol, 'the shared #github symbol is gone');
    assert.match(symbol, /viewBox="0 0 24 24"/, `the GitHub mark needs a square viewBox (${symbol})`);
    for (const [label, marker] of [['home', 'id="repo-link"'], ['About', 'id="about-github-link"']]) {
        const anchor = new RegExp(`<a[^>]*${marker}[^>]*>([\\s\\S]*?)</a>`).exec(page)[1];
        const svg = /<svg class="icon"[^>]*>/.exec(anchor)?.[0];
        assert.ok(svg, `${label}: the entry must paint an <svg class="icon">`);
        assert.match(svg, /aria-hidden="true"/, `${label}: the decorative mark must not be announced twice`);
        assert.match(anchor, /<use href="#github">/, `${label}: the mark must be a same-document <use>`);
        assert.doesNotMatch(anchor, /xlink:href="#github"/, `${label}: use the SVG2 href, not the deprecated xlink form`);
    }
    // The mark is not drawn inline per entry: the path belongs to the symbol only.
    assert.equal((page.match(/id="github"/g) || []).length, 1, 'exactly one GitHub symbol may exist');
});

test('the About page keeps a distinct FAQ entry next to the repository entry', () => {
    const about = page.slice(page.indexOf('<x-about id="about"'), page.indexOf('</x-about>'));
    const faq = /<a[^>]*data-i18n-key="about\.faq"[^>]*>/.exec(about)?.[0];
    assert.ok(faq, 'the About page FAQ entry is gone');
    assert.match(faq, /href="https:\/\/github\.com\/Vikrant-Aleph\/WispDrop\/blob\/master\/docs\/faq\.md"/,
        'the FAQ entry must keep its own target');
    const github = /<a[^>]*id="about-github-link"[^>]*>/.exec(about)?.[0];
    assert.ok(github, 'the About repository entry is missing');
    assert.notEqual(faq.match(/href="([^"]+)"/)[1], github.match(/href="([^"]+)"/)[1],
        'the two About entries must stay distinct targets');
    // Both are real, focusable links: no script-only click handler replaces them.
    assert.doesNotMatch(`${faq}${github}`, /onclick=|role="button"/,
        'the repository entries must be real links, not script-only buttons');
});

test('the compact install fallback is a disclosure, never a second install button', () => {
    const start = page.indexOf('<details id="install-help"');
    assert.notEqual(start, -1, 'the compact install help is missing from the overflow menu');
    const help = page.slice(start, page.indexOf('</details>', start));
    const tag = /<details[^>]*>/.exec(help)[0];
    assert.match(tag, /class="install-help"/);
    // The controller decides when the fallback is offered; a stale shell must not show it.
    assert.match(tag, /hidden/, 'the help starts concealed and is driven by the install controller');

    // The label lives on the inner span. Putting the i18n key on <summary> would replace
    // the disclosure's icon and its open/closed affordance.
    const summary = /<summary[^>]*>([\s\S]*?)<\/summary>/.exec(help);
    assert.ok(summary, 'the fallback needs a summary disclosure');
    assert.doesNotMatch(summary[0].slice(0, summary[0].indexOf('>') + 1), /data-i18n-key=/,
        'the summary itself must not carry the label key');
    assert.match(summary[1], /<span data-i18n-key="interface\.install-help" data-i18n-attrs="text">/);
    assert.match(help, /<p[^>]*data-i18n-key="interface\.install-instructions" data-i18n-attrs="text">/);

    // It shares the overflow menu (behind #expand on narrow screens) and stays before About.
    const options = page.indexOf('<div id="site-options">');
    const about = page.indexOf('<a href="#about"', options);
    assert.ok(options !== -1 && start > options && start < about,
        'the help belongs to the overflow menu, before the About link');
    // The real install control keeps its hidden pre-event contract in the same menu.
    const install = /<button[^>]*id="install"[^>]*>/.exec(page)?.[0];
    assert.ok(install, 'the install button is missing');
    assert.match(install, /hidden/, 'no install event means no install button');
    assert.match(install, /data-i18n-key="header\.install"/);

    // The controller offers the help only in the compact shell with no prompt to hand out,
    // and a pending/accepted prompt is not an installation.
    // The controller offers the help only when it has no prompt to hand out, and a
    // pending/accepted prompt is not an installation. `2ec96b8` widened the trigger to
    // coarse pointers so a landscape phone still has an entry; the mutual exclusion
    // with a live install button is the part that must not change.
    const main = read('public/scripts/main.js');
    assert.match(main, /matchMedia\('\(max-width: 600px\)'\)/, 'the help follows the header breakpoint');
    assert.match(main, /matchMedia\('\(pointer: coarse\)'\)/,
        'coarse pointers keep an entry on a wide landscape phone');
    assert.match(main, /!this\.installed && !this\.pending && !canOffer &&\s*\(this\._isCompact\(\) \|\| this\._isCoarse\(\)\)/,
        'the help never appears next to a live install entry or after installation');
    assert.match(main, /this\.\$help\.removeAttribute\('hidden'\)/);
    assert.match(main, /this\.\$help\?\.setAttribute\('hidden', ''\)/);
    assert.doesNotMatch(help, /data-i18n-key="[^"]*installed/i, 'the fallback must not claim a completed install');

    // Every shipped pack that carries the new strings must keep both keys.
    for (const locale of ['en', 'zh-CN', 'zh-HK', 'zh-TW']) {
        const pack = JSON.parse(read(`public/lang/${locale}.json`));
        assert.equal(typeof pack.interface['install-help'], 'string', `${locale}: interface.install-help is missing`);
        assert.equal(typeof pack.interface['install-instructions'], 'string', `${locale}: interface.install-instructions is missing`);
        assert.doesNotMatch(pack.interface['install-instructions'], /\binstalled\b|已安装|已安裝/,
            `${locale}: the help must describe the browser flow, not report a finished install`);
    }
});

test('eight equal-gap waves keep flowing and never encode discovery state', () => {
    const radar = blockAfter(mainCss, '.radar {');
    assert.match(radar, /--radar-halo-size: 92vmax/);
    assert.match(radar, /--radar-cycle: 16s/, 'one full traverse of the first screen');
    assert.doesNotMatch(radar, /isolation: isolate/, 'negative z-index needs the root stacking context');
    assert.doesNotMatch(blockAfter(mainCss, '\nbody {'), /background:/,
        'the page colour belongs on <html> so the waves paint above the canvas');
    // The decoration is hidden from assistive technology: it is not a discovery readout.
    assert.match(page, /<div class="radar opacity-0" aria-hidden="true">/);

    const ripple = blockAfter(mainCss, '.radar-ripple {');
    assert.match(ripple, /position: fixed/, 'fixed layers are clipped instead of growing the document');
    assert.match(ripple, /z-index: -1/, 'decoration paints behind all content');
    assert.match(ripple, /pointer-events: none/);
    assert.match(ripple, /left: var\(--radar-halo-x, 50%\)/);
    assert.match(ripple, /inline-size: var\(--radar-halo-size\)/);
    // T-0012 lead ruling (B): the animated train may carry the 4px border that
    // compensates for the composited scale shrinking the stroke, but the stroke
    // must still be the dedicated, clearly stronger token.
    assert.match(ripple, /border: 4px solid var\(--radar-wave\)/,
        'the travelling waves use the dedicated, clearly stronger token');
    assert.match(ripple, /border-radius: 50%/);
    assert.match(ripple, /translate: -50% -50%/, 'every ring is concentric with the radar');

    // The animation is unconditional. No peer/offline attribute may pause it, so the
    // decoration cannot double as a live discovery or connectivity indicator.
    assert.match(ripple, /animation-name: radar-ripple/);
    assert.match(ripple, /animation-duration: var\(--radar-cycle\)/);
    assert.match(ripple, /animation-timing-function: linear/,
        'linear timing keeps every ring at the same outward speed');
    assert.match(ripple, /animation-iteration-count: infinite/);
    assert.match(ripple, /animation-delay: var\(--radar-ripple-delay, 0s\)/);
    assert.doesNotMatch(mainCss, /data-paused/, 'nothing may pause the background decoration');

    // Eight rings, each exactly one ring gap (one eighth of the cycle) behind the
    // previous one, so they advance at equal radial spacing like the v1.11.5 canvas.
    const delays = [...mainCss.matchAll(/\.radar-ripple:nth-child\((\d)\) \{ --radar-ripple-delay: (-?[\d.]+s); \}/g)]
        .map(match => [Number(match[1]), match[2]]);
    assert.deepEqual(delays.map(([index]) => index), [1, 2, 3, 4, 5, 6, 7, 8], 'exactly eight rings');
    const cycle = Number(/--radar-cycle: ([\d.]+)s/.exec(radar)[1]);
    const seconds = delays.map(([, delay]) => Number.parseFloat(delay));
    assert.equal(seconds[0], 0, 'the first ring starts the cycle');
    for (const value of seconds) {
        assert.ok(Math.abs(value) < cycle, `delay ${value}s must stay inside one ${cycle}s cycle`);
    }
    const gap = cycle / seconds.length;
    for (let i = 1; i < seconds.length; i++) {
        assert.ok(Math.abs(Math.abs(seconds[0] - seconds[i]) - i * gap) < 1e-9,
            `ring ${i + 1} must trail ring ${i} by exactly ${gap}s (${JSON.stringify(seconds)})`);
    }

    // Diameter grows linearly: only the endpoints define the scale and the timing is
    // linear, so the rings advance at a constant radial speed. T-0012 REQ-003 moved
    // the growth from the layout box (inline-size) to the composited scale, which is
    // T-0012 change, not the pre-T-0012 contract; the endpoints and the linearity are
    // what must not change.
    const rippleKeyframes = blockAfter(mainCss, '@keyframes radar-ripple');
    assert.match(rippleKeyframes, /0% \{ scale: \.03; opacity: \.32; \}/);
    assert.match(rippleKeyframes, /100% \{ scale: 1; opacity: 0; \}/);
    // The ring must not grow its own box any more: a layout property in the
    // keyframes would relayout eight 92vmax rings per frame.
    assert.doesNotMatch(rippleKeyframes, /(?:^|[;{\s])(?:inline-size|width|height|top|left|transform)\s*:/,
        'the keyframes must animate composited properties only');
    assert.equal((rippleKeyframes.match(/scale:/g) ?? []).length, 2,
        'only the endpoints define the diameter; extra frames would break uniform speed');
    assert.equal((rippleKeyframes.match(/opacity:/g) ?? []).length, 2,
        'a single fade slope, so the train dims continuously with distance');

    // Reduced motion keeps a still ring set, not a frozen animation and not a
    // discovery readout: it is the same faint background decoration with or without peers.
    assert.match(mainCss, /@media \(prefers-reduced-motion: reduce\) \{\s*\*, \*::before, \*::after \{ animation: none !important/);
    const reducedRipple = blockAfter(mainCss, '@media \(prefers-reduced-motion: reduce\) {');
    const still = blockAfter(reducedRipple, '.radar-ripple {');
    assert.match(still, /animation: none/, 'reduced motion must not run the train');
    assert.match(still, /opacity: \.14/, 'the still rings stay faint background decoration');
    const stillSizes = [...reducedRipple.matchAll(/\.radar-ripple:nth-child\((\d)\) \{ inline-size: (calc\(var\(--radar-halo-size\) \* ([\d.]+)\)|var\(--radar-halo-size\)); \}/g)]
        .map(match => [Number(match[1]), match[2].startsWith('calc') ? Number(match[3]) : 1]);
    assert.deepEqual(stillSizes.map(([index]) => index), [1, 2, 3, 4, 5, 6, 7, 8], 'eight still rings');
    const stillGaps = stillSizes.slice(1).map(([, size], i) => size - stillSizes[i][1]);
    for (const sizeGap of stillGaps) {
        // The shipped percentages are rounded to three decimals, so allow that precision
        // rather than requiring bit-identical floats.
        assert.ok(Math.abs(sizeGap - stillGaps[0]) < 2e-3,
            `the still rings must keep equal radial gaps (${JSON.stringify(stillSizes)})`);
    }
    assert.ok(stillGaps.every(sizeGap => sizeGap > 0), 'the still set must grow outwards');
    assert.match(reducedRipple, /\.radar-ripple:nth-child\(8\) \{ inline-size: var\(--radar-halo-size\); \}/,
        'the still set reaches the same outer diameter as the animated one');
    assert.doesNotMatch(reducedRipple, /data-paused|x-peer|display: none/,
        'the still set must stay present and independent of peer state');
    // Lead ruling (B): the reduced-motion stills are the pre-T-0012 look and must
    // keep the literal 2px outline, not inherit the animated train's 4px.
    assert.match(still, /border-width: 2px/,
        'the static reduced-motion rings must keep the literal 2px outline');
    assert.match(still, /scale: 1/,
        'the stills cancel the animated scale so the 2px stroke is not shrunk');

    // The core is a real circle at every breakpoint, so it stays concentric
    // with the shared centre of the eight waves.
    const core = blockAfter(mainCss, '\n.radar-core {');
    assert.match(core, /aspect-ratio: 1/);
    assert.match(core, /border-radius: 50%/);
    for (const query of ['@media (max-width: 600px) {', '@media (max-height: 600px) {']) {
        const compact = blockAfter(mainCss, query);
        if (!compact.includes('.radar-core')) continue;
        assert.doesNotMatch(compact, /\.radar-core[^{]*\{[^}]*border-radius/,
            `${query}: a compact viewport must not square off the core`);
    }

    // The stronger token must actually be stronger than the quiet outline.
    const light = themeTokens(blockAfter(mainCss, ':root {'));
    const dark = themeTokens(blockAfter(mainCss, ':root[data-theme="dark"] {'));
    for (const tokens of [light, dark]) {
        assert.ok(contrast(tokens['radar-wave'], tokens.page) >= 3,
            `--radar-wave must reach 3:1 on --page (${contrast(tokens['radar-wave'], tokens.page)})`);
        assert.ok(contrast(tokens['radar-wave'], tokens.page) > contrast(tokens['radar-line'], tokens.page),
            'the waves must stay clearly stronger than the quiet core outline');
    }

    // The radar centre is measured from presentation only, in viewport
    // coordinates (the layer is fixed; adding scroll would double the offset),
    // and it follows the first screen away as the page scrolls.
    assert.match(ui, /function syncRadarHaloCenter\(\)/);
    // The rings must be concentric with the visible core, not with the wrapper
    // box, because the peer list can move the core inside an unchanged radar.
    assert.match(ui, /const core = radar\.querySelector\('\.radar-core'\)/,
        'the anchor must measure the visible core');
    assert.match(ui, /const box = \(core \|\| radar\)\.getBoundingClientRect\(\)/);
    assert.match(ui, /setProperty\('--radar-halo-x'/);
    assert.match(ui, /setProperty\('--radar-halo-y'/);
    assert.doesNotMatch(ui, /Math\.round\(box\.(?:left|top) \+ \(window\.scroll/,
        'fixed coordinates must not add the scroll offset');
    assert.match(ui, /Events\.on\('scroll', syncRadarHaloCenter, \{passive: true\}\)/,
        'a long page must move the decoration out with the first screen');
    // A peer arriving swaps the peer list without resizing #center, so the anchor
    // settles over a bounded run of frames after each layout event and observes the
    // boxes that actually position the core instead of #center's own size.
    assert.match(ui, /function watchRadarHaloCenter\(\)/);
    assert.match(ui, /if \(stable < 6 && frames < 120\)/,
        'the settle must be bounded and stop once the centre holds');
    assert.match(ui, /requestAnimationFrame\(step\)/);
    assert.match(ui, /function observeRadarHaloLayout\(\)/);
    const observed = /\[([^\]]*)\]\s*\.forEach\(selector => \{/.exec(blockAfter(ui, 'function observeRadarHaloLayout()'))?.[1] ?? '';
    for (const selector of ['header', 'footer', '.hero', '.discovery-stage', 'x-peers', 'x-no-peers']) {
        assert.ok(observed.includes(`'${selector}'`), `layout observer must watch ${selector} (${observed})`);
    }
    assert.doesNotMatch(ui, /observe\(center\)/, 'a #center-only observer misses an in-place peer swap');
    // Calls are coalesced so scrolling does not thrash the root custom props.
    assert.match(ui, /syncRadarHaloCenter\._last/);
    // The decoration is never driven by connectivity or peers; share mode only tints the
    // core. The removed pause bus must not come back through another listener either.
    const uiMain = read('public/scripts/ui-main.js');
    assert.doesNotMatch(uiMain, /data-paused/, 'no connectivity/peer state may pause the decoration');
    assert.doesNotMatch(uiMain, /background-animation/, 'the removed pause bus must not return');
    assert.doesNotMatch(uiMain, /x-peer/, 'the decoration must not inspect peer tiles');
    assert.match(uiMain, /Events\.on\('share-mode-changed', e => this\.\$radar\.toggleAttribute\('data-sharing'/,
        'share mode still tints only the core');
    assert.doesNotMatch(read('public/scripts/ui.js'), /background-animation/,
        'no listener may start or stop the background train');
});

// T-0012 item 1 + 3: the decoration must be concentric on every rendered frame,
// including the first one, and must stay centred through state changes. The
// per-frame proof needs a real browser (dev/checks/browser-loopback.mjs); these
// gates pin the source-level preconditions that make it geometrically possible,
// so a source edit cannot quietly reintroduce "correct only after the settle".
const shippedScripts = [
    'public/scripts/main.js', 'public/scripts/ui-main.js', 'public/scripts/ui.js',
    'public/scripts/localization.js', 'public/scripts/persistent-storage.js',
];
const shippedStyles = [
    'public/styles/styles-main.css', 'public/styles/styles-deferred.css',
];
const shippedSources = Object.fromEntries([...shippedScripts, ...shippedStyles, 'public/index.html']
    .map(path => [path, read(path)]));

// Static files run before the decoration exists are not part of the "no JS driver"
// rule; only the files that own the radar may not recompute the anchor per frame.
function radarOwners() {
    return Object.entries(shippedSources)
        .filter(([path]) => path.endsWith('.js') || path.endsWith('.css'))
        .filter(([, source]) => /radar-halo-x|radar-ripple|radar-core|syncRadarHaloCenter/.test(source))
        .map(([path]) => path);
}

test('the radar anchor is written on layout events, never recomputed in a frame loop', () => {
    const owners = radarOwners();
    assert.deepEqual(owners.sort(), ['public/scripts/ui.js', 'public/styles/styles-main.css'],
        `only the UI script and the main stylesheet may own the radar anchor (${JSON.stringify(owners)})`);
    for (const path of owners.filter(path => path.endsWith('.js'))) {
        const source = shippedSources[path];
        // A rAF/interval/timeout loop that sets the anchor would run a layout every
        // frame, reintroduce the "wrong first, corrected later" first screen and
        // undo the compositor-only animation budget.
        for (const driver of ['requestAnimationFrame', 'setInterval', 'setTimeout']) {
            const loops = [...source.matchAll(new RegExp(`\\b${driver}\\s*\\(`, 'g'))];
            for (const match of loops) {
                const body = source.slice(match.index, match.index + 700);
                if (/syncRadarHaloCenter\s*\(/.test(body)) {
                    // The single supported form: a bounded, event-driven settle that
                    // stops on its own and is driven from an already-observed layout.
                    assert.match(source, new RegExp(`function watchRadarHaloCenter\\(\\) \\{[\\s\\S]{0,600}?requestAnimationFrame\\(step\\)`),
                        `${path}: a frame loop may only run through watchRadarHaloCenter's bounded settle`);
                    assert.match(source, /if \(stable < \d+ && frames < \d+\)/,
                        `${path}: the settle must stay bounded in both frames and stability`);
                    assert.match(source, /watchRadarHaloCenter\._running\) return/,
                        `${path}: overlapping settles must be coalesced`);
                }
            }
        }
        // The decoration itself is CSS. Nothing may build, tick or restyle the rings
        // from script (that is what a per-frame JS animation would look like).
        assert.doesNotMatch(source, /\.radar-ripple[\w\s>:-]*\)\.style/,
            `${path}: the rings must be styled by the shipped CSS, not from script`);
        assert.doesNotMatch(source, /style\.(?:width|height|inlineSize|transform|translate)\s*=/,
            `${path}: no script may size or move the rings directly`);
    }

    // Exactly one anchor writer, and it measures the visible core (not the wrapper).
    const ui = shippedSources['public/scripts/ui.js'];
    assert.equal((ui.match(/setProperty\('--radar-halo-x'/g) ?? []).length, 1,
        'one writer owns the radar anchor x');
    assert.equal((ui.match(/setProperty\('--radar-halo-y'/g) ?? []).length, 1,
        'one writer owns the radar anchor y');
    const writer = blockAfter(ui, 'function syncRadarHaloCenter()');
    assert.match(writer, /radar\.querySelector\('\.radar-core'\)/,
        'the anchor is measured from the visible core, so it is already correct wherever the core renders');
    assert.doesNotMatch(writer, /requestAnimationFrame|setInterval|setTimeout/,
        'the writer itself must not schedule a loop');
    // The no-op guard must wrap the writes so an unchanged centre never touches the
    // document (a write per rAF is what turns a decoration into a layout loop).
    const guard = writer.indexOf('syncRadarHaloCenter._last !==');
    const writeIndex = writer.indexOf("setProperty('--radar-halo-x'");
    assert.ok(guard !== -1 && guard < writeIndex,
        'the writer must skip an unchanged anchor before touching the document');
});

test('the first screen is not revealed before the anchor writer has run', () => {
    const uiMain = shippedSources['public/scripts/ui-main.js'];
    const main = shippedSources['public/scripts/main.js'];
    // The shell is hidden behind opacity-0 until initialization fades it in; if the
    // decoration were revealed before any anchor write, the first visible frame
    // would fall back to the viewport centre (the "wrong first, corrected later"
    // defect the per-frame browser check pins down).
    for (const selector of ['.radar', '#center', 'header', 'footer']) {
        assert.doesNotMatch(uiMain, new RegExp(`fadeIn[\\s\\S]{0,200}?\\$\\w+\\.classList\\.add\\('opacity-0'\\)`),
            `${selector}: fading in must only remove the gate`);
    }
    const radarFade = blockAfter(uiMain, 'class BackgroundCanvas');
    assert.match(radarFade, /remove\('opacity-0'\)/);
    assert.doesNotMatch(radarFade, /radar-halo-x|setProperty/,
        'the decoration becomes visible without writing its own anchor');
    assert.match(main, /await this\.backgroundCanvas\.fadeIn\(\)/,
        'the shell still reveals the decoration during initialization');
    // The CSS fallback must keep the rings a real circle at the viewport centre for
    // the single frame before any anchor exists; a missing fallback would paint
    // them at the top-left corner instead of the centre.
    const ripple = blockAfter(shippedSources['public/styles/styles-main.css'], '.radar-ripple {');
    assert.match(ripple, /left: var\(--radar-halo-x, 50%\)/,
        'the fallback centre must be the viewport centre, not the document origin');
    assert.match(ripple, /top: var\(--radar-halo-y, 50%\)/);
    assert.match(ripple, /translate: -50% -50%/,
        'the translate must centre the box on the anchor for every frame, including the fallback');
    assert.match(ripple, /aspect-ratio: 1/,
        'the ring box must stay square so its centre is its anchor under any width');
    // The core itself must be a real, centred circle: concentricity is measured
    // against it, and a rounded-off or offset core would make the rings look wrong.
    const core = blockAfter(shippedSources['public/styles/styles-main.css'], '\n.radar-core {');
    assert.match(core, /aspect-ratio: 1/);
    assert.match(core, /border-radius: 50%/);
});

test('the decoration animates compositor-friendly properties inside a fixed budget', () => {
    const styles = shippedSources['public/styles/styles-main.css'];
    const ripple = blockAfter(styles, '.radar-ripple {');
    const keyframes = blockAfter(styles, '@keyframes radar-ripple');
    // T-0012 REQ-003: the travelling train must animate compositor properties
    // (scale/opacity) so a frame costs no main-thread layout or style work. The
    // older inline-size variant relaid out and repainted eight 92vmax rings per
    // frame; that is the regression this gate exists to catch.
    const animated = [...new Set([...keyframes.matchAll(/([\w-]+)\s*:/g)].map(match => match[1]))].sort();
    assert.deepEqual(animated, ['opacity', 'scale'],
        `only the composited scale and the fade may animate (${JSON.stringify(animated)})`);
    // Layout-affecting properties are exactly what must not be in the keyframes.
    assert.doesNotMatch(keyframes, /(?:^|[;{\s])(?:inline-size|width|height|top|left|margin|padding)\s*:/,
        'the keyframes must not animate a layout property');
    assert.match(ripple, /scale: \.\d+;/, 'the ring starts scaled down inside the core');
    assert.match(ripple, /aspect-ratio: 1/, 'the layout box stays a square at the full diameter');
    // `scale` composes after `translate`, so the anchor stays the transform origin;
    // swapping in `transform: scale()` would drop the -50% -50% centring.
    assert.match(ripple, /translate: -50% -50%/);
    assert.doesNotMatch(ripple, /transform:\s*scale/,
        'centring must stay the translate property, not a composed transform');
    // The animation must be a CSS animation on the fixed-size rings, not a script
    // loop, and must never target the page or the core.
    assert.match(ripple, /animation-name: radar-ripple/);
    assert.match(styles, /@keyframes radar-ripple/);
    assert.doesNotMatch(styles, /\.radar-core[^{]*\{[^}]*animation(-name)?:/,
        'the core must stay still: it is the concentricity reference');
    // Reduced motion must cancel the animated scale and give every still ring the
    // full 2px outline, otherwise the stills would inherit the scaled stroke.
    const reduced = blockAfter(styles, '@media (prefers-reduced-motion: reduce) {');
    assert.match(blockAfter(reduced, '.radar-ripple {'), /scale: 1/,
        'the still rings must cancel the scaled-down stroke');
    // Eight rings, one class, no per-ring scripted geometry.
    const rings = [...shippedSources['public/index.html'].matchAll(/<span class="radar-ripple"><\/span>/g)];
    assert.equal(rings.length, 8, 'exactly the eight decorative rings are shipped');
    assert.match(shippedSources['public/index.html'], /<div class="radar opacity-0" aria-hidden="true">/,
        'the decoration stays decorative and hidden from assistive technology');
});

test('the decoration cannot paint before its anchor has been measured', () => {
    const styles = shippedSources['public/styles/styles-main.css'];
    const ui = shippedSources['public/scripts/ui.js'];
    // W-001's contract: the rings are fixed, but their first paint must already use
    // the measured centre. A CSS gate keyed on the anchor being ready is what keeps
    // the 50% fallback from ever showing an off-centre frame.
    const gate = /\.radar:not\(\[data-halo-ready\]\) \.radar-ripple \{\s*visibility: hidden;\s*\}/.exec(styles);
    assert.ok(gate, 'the unmeasured decoration must be gated before first paint');
    // The gate opens in the same call that writes the anchor, so there is no frame
    // between "positioned" and "visible".
    const writer = blockAfter(ui, 'function syncRadarHaloCenter()');
    assert.match(writer, /setAttribute\('data-halo-ready', ''\)/,
        'the anchor writer must open the gate itself');
    assert.doesNotMatch(writer, /requestAnimationFrame|setTimeout|setInterval/,
        'the gate must open in the same task, not on a later frame');
    assert.ok(writer.indexOf("setProperty('--radar-halo-x'") < writer.indexOf("setAttribute('data-halo-ready", 1),
        'the anchor must be written before the gate opens');
    // The gate must key on the radar, not on a body/shell class that could be set
    // before (or without) a measurement.
    assert.doesNotMatch(styles, /data-halo-ready[\s\S]{0,80}?\.radar-core \{\s*visibility/,
        'the core must never be part of the concealment gate');
});

// A tiny element stub is enough to execute Dialog's modal-layer code without a
// browser: the class only needs attributes, ancestry, visibility and focus.
class FakeElement {
    constructor(tag) {
        this.tagName = tag.toUpperCase();
        this._attributes = new Map();
        // The real NamedNodeMap supports el.attributes["show"]; Dialog.isShown()
        // relies on that, so the stub exposes the same named lookup.
        const attributes = new Proxy({}, {
            get: (_, name) => typeof name === 'string' && this._attributes.has(name)
                ? this._attributes.get(name)
                : undefined,
            has: (_, name) => this._attributes.has(name),
        });
        this.attributes = attributes;
        this.children = [];
        this.parentElement = null;
        this.classList = {names: new Set(), contains: name => this.classList.names.has(name)};
        this.style = {
            zIndex: '',
            setProperty(name, value) { if (name === 'z-index') this.zIndex = value; },
            removeProperty(name) { if (name === 'z-index') this.zIndex = ''; },
        };
        this.visible = true;
        this.isConnected = true;
        this.focusCalls = 0;
        this.blurCalls = 0;
    }

    append(...nodes) {
        for (const node of nodes) {
            node.parentElement = this;
            this.children.push(node);
        }
        return this;
    }

    querySelector(selector) {
        return this.children.find(child => child.tagName === selector.toUpperCase()) || null;
    }

    setAttribute(name, value) { this._attributes.set(name, String(value)); }
    getAttribute(name) { return this._attributes.has(name) ? this._attributes.get(name) : null; }
    hasAttribute(name) { return this._attributes.has(name); }
    removeAttribute(name) { this._attributes.delete(name); }

    contains(node) {
        for (let current = node; current; current = current.parentElement) {
            if (current === this) return true;
        }
        return false;
    }

    closest(selector) {
        for (let node = this; node; node = node.parentElement) {
            if (selector === 'x-dialog' && node.tagName === 'X-DIALOG') return node;
            if (selector === '[inert]' && node.hasAttribute('inert')) return node;
        }
        return null;
    }

    getClientRects() { return this.visible ? [{}] : []; }

    focus() {
        this.focusCalls++;
        this.document.activeElement = this;
    }

    blur() {
        this.blurCalls++;
        if (this.document.activeElement === this) this.document.activeElement = this.document.body;
    }
}

function modalHarness() {
    const body = new FakeElement('body');
    const header = new FakeElement('header');
    // Pre-existing value, including the literal "false", must survive the cycle.
    header.setAttribute('aria-hidden', 'false');
    const main = new FakeElement('main');
    const toast = new FakeElement('div');
    toast.classList.names.add('toast-container');
    body.append(header, main, toast);

    const registry = [];
    const document = {
        body,
        title: '',
        activeElement: body,
        querySelectorAll(selector) {
            if (selector === 'x-dialog x-background') return registry.map(entry => entry.background);
            if (selector !== 'x-dialog[show] x-background') return [];
            return registry.filter(entry => entry.dialog.hasAttribute('show')).map(entry => entry.background);
        },
    };
    for (const node of [body, header, main, toast]) node.document = document;

    const context = createContext({
        window: {isMobile: false},
        HTMLElement: FakeElement,
        document,
        changeFavicon() {},
        // Dialogs restore the page title through Localization, which owns lang/title.
        Localization: {getPageTitle: () => document.title},
    });
    runInContext(ui, context);
    const Dialog = runInContext('Dialog', context);

    function create(id) {
        const instance = Object.create(Dialog.prototype);
        const dialog = new FakeElement('x-dialog');
        dialog.setAttribute('id', id);
        const background = new FakeElement('x-background');
        const panel = new FakeElement('x-paper');
        dialog.append(background);
        background.append(panel);
        body.append(dialog);
        registry.push({dialog, background});
        for (const node of [dialog, background, panel]) node.document = document;
        Object.assign(instance, {
            $el: dialog,
            $xBackground: background,
            $panel: panel,
            $autoFocus: null,
            $returnFocus: null,
        });
        return instance;
    }

    return {Dialog, document, body, header, main, toast, create};
}

test('toast accepts string, {message, persistent} and typed notifications', () => {
    const make = () => {
        const el = {attributes: {}, dataset: {}, innerText: '', textContent: '', events: {},
            setAttribute(name, value) { this.attributes[name] = value; },
            removeAttribute(name) { delete this.attributes[name]; },
            addEventListener(type, callback) { this.events[type] = callback; }};
        return el;
    };
    const toast = make(), text = make(), icon = make(), close = make(), announcement = make();
    const parts = {'.icon-button': close, 'span': text, '.toast-icon use': icon};
    toast.querySelector = selector => parts[selector] ?? null;
    toast.querySelectorAll = () => [];
    const listeners = {};
    const timers = [];
    const context = createContext({
        window: {isMobile: false},
        HTMLElement: class {},
        document: {body: null, activeElement: null},
        changeFavicon() {},
        $: id => ({toast, 'toast-announcement': announcement})[id],
        Events: {
            on(type, handler) { (listeners[type] ??= []).push(handler); },
            fire(type, detail) { for (const handler of listeners[type] ?? []) handler({detail}); },
        },
        setTimeout(run) { timers.push(run); return timers.length; },
        clearTimeout() {},
    });
    runInContext(ui, context);
    const Toast = runInContext('Toast', context);
    new Toast();
    const fire = detail => context.Events.fire('notify-user', detail);

    fire('plain');
    assert.equal(text.innerText, 'plain');
    assert.equal(announcement.textContent, 'plain');
    assert.equal(toast.dataset.type, 'info');
    assert.equal(icon.attributes.href, '#info-outline');
    assert.ok('show' in toast.attributes);
    assert.equal(timers.length, 1, 'string notices auto-hide');

    fire({message: 'sticky', persistent: true});
    assert.equal(text.innerText, 'sticky');
    assert.equal(toast.dataset.type, 'info');
    assert.equal(timers.length, 1, 'persistent notices do not schedule a hide');

    for (const [type, symbol] of [['success', 'check-circle-outline'], ['warning', 'warning-outline'], ['error', 'error-outline']]) {
        fire({message: type, type});
        assert.equal(toast.dataset.type, type);
        assert.equal(icon.attributes.href, `#${symbol}`);
        assert.equal(announcement.textContent, type);
    }

    fire({message: 'odd', type: 'bogus'});
    assert.equal(toast.dataset.type, 'info', 'unknown types fall back to info');
    assert.equal(icon.attributes.href, '#info-outline');

    for (const symbol of ['info-outline', 'check-circle-outline', 'warning-outline', 'error-outline']) {
        assert.match(page, new RegExp(`<symbol id="${symbol}"`), `${symbol} icon is defined`);
    }
});

test('the last opened dialog wins even when it is earlier in the DOM', () => {
    const harness = modalHarness();
    const {Dialog, create} = harness;
    const first = create('dialog-a');   // earlier in the document
    const second = create('dialog-b');  // later in the document

    second.show();                      // opens in reverse DOM order ...
    first.show();                       // ... then the earlier node opens last

    assert.equal(Dialog._topModal(), first.$el, 'top modal follows opening order, not DOM order');
    assert.equal(first.$xBackground.style.zIndex, '36', 'the top overlay is lifted above the About page');
    assert.equal(second.$xBackground.style.zIndex, '', 'the lower overlay keeps the shared level');
});

test('closing the top dialog returns the About page to its own layer', () => {
    const harness = modalHarness();
    const {Dialog, create} = harness;
    const dialog = create('dialog-a');

    dialog.show();
    assert.equal(dialog.$xBackground.style.zIndex, '36', 'a real dialog must paint over an open About page');
    dialog.hide();
    assert.equal(dialog.$xBackground.style.zIndex, '', 'the overlay lift is released on close');
    assert.equal(Dialog._topModal(), null, 'About (outside the dialog layer) is reachable again');
});

test('opening isolates the page background and restores existing attribute values', () => {
    const harness = modalHarness();
    const {document, header, main, toast, create} = harness;
    const dialog = create('dialog-a');

    dialog.show();
    assert.equal(header.getAttribute('aria-hidden'), 'true');
    assert.ok(header.hasAttribute('inert'));
    assert.equal(main.getAttribute('aria-hidden'), 'true');
    assert.ok(main.hasAttribute('inert'));
    assert.equal(toast.getAttribute('aria-hidden'), null, 'the toast live region stays announced');
    assert.ok(!toast.hasAttribute('inert'));

    dialog.hide();
    assert.equal(header.getAttribute('aria-hidden'), 'false', 'the original value is restored verbatim');
    assert.ok(!header.hasAttribute('inert'));
    assert.equal(main.getAttribute('aria-hidden'), null);
    assert.equal(document.activeElement, document.body);
});

test('closing a dialog under another one does not move focus out of the top dialog', () => {
    const harness = modalHarness();
    const {document, header, main, create} = harness;
    const lower = create('dialog-a');
    const top = create('dialog-b');

    lower.show();
    top.show();
    assert.equal(document.activeElement, top.$panel, 'the top panel holds focus');

    top.$returnFocus = main;
    lower.$returnFocus = header;
    const focusBefore = document.activeElement;
    lower.hide();

    assert.equal(document.activeElement, focusBefore, 'focus stays in the open top dialog');
    assert.equal(top.$panel.blurCalls, 0);
    assert.equal(header.focusCalls, 0, 'a hidden lower dialog must not claim focus');
    assert.ok(top.$el.hasAttribute('show'));

    top.hide();
    assert.equal(main.focusCalls, 1, 'closing the real top returns focus to its opener');
    assert.equal(document.activeElement, main);
});

test('device card events are delegated to the peer container, not bound per card', () => {
    const source = read('public/scripts/ui.js');
    const cardTypes = ['click', 'touchstart', 'touchend', 'drop', 'dragover', 'dragleave',
        'dragend', 'contextmenu', 'pointerdown'];

    // Device cards come and go with discovery; one listener set per card made the count
    // follow the peer count. The container is stable and owns the bubbling events.
    const bindListeners = /_bindListeners\(\) \{([\s\S]*?)\n    \}/.exec(source)?.[1];
    assert.ok(bindListeners, 'PeerUI keeps _bindListeners for the per-card payload');
    for (const type of cardTypes) {
        assert.doesNotMatch(bindListeners, new RegExp(`addEventListener\\('${type}'`),
            `${type} must not be bound on every card`);
    }

    const delegated = /_listenForPeerEvents\(\) \{([\s\S]*?)\n    \}/.exec(source)?.[1];
    assert.ok(delegated, 'PeersUI installs the delegated card listeners');
    for (const type of cardTypes) {
        assert.match(delegated, new RegExp(`\\$peers\\.addEventListener\\('${type}'`),
            `${type} is delegated to the container`);
    }

    // A long tap still cancels the browser's own long-press behaviour, which a passive
    // listener cannot do.
    assert.doesNotMatch(delegated, /'touchend'[^;]*passive/, 'touchend stays cancelable');
});

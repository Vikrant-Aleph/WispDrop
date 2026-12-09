import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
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

test('the repository has a home entry and one shared, square GitHub mark', () => {
    for (const [selector, label] of [['id="repo-link"', 'home'], ['id="about-github-link"', 'About']]) {
        const anchor = new RegExp(`<a[^>]*${selector}[^>]*>`).exec(page)?.[0];
        assert.ok(anchor, `missing the ${label} repository entry`);
        assert.match(anchor, /href="https:\/\/github\.com\/Vikrant-Aleph\/WispDrop"/,
            `the ${label} entry must point at the repository, not at a copy or an anchor`);
        assert.match(anchor, /target="_blank"/, `the ${label} entry opens outside the app shell`);
        assert.match(anchor, /rel="[^"]*\bnoopener\b/, `the ${label} entry must sever window.opener`);
        assert.match(anchor, /rel="[^"]*\bnoreferrer\b/, `the ${label} entry must not leak the referrer`);
    }
    // The home entry is reachable from the footer, not only from About or the overflow menu.
    const footerStart = page.indexOf('<footer class="site-footer');
    assert.notEqual(footerStart, -1, 'the shell still needs its footer');
    const footer = page.slice(footerStart, page.indexOf('</footer>', footerStart));
    assert.match(footer, /id="repo-link"/, 'the home entry lives in the existing footer');
    const nav = page.slice(page.indexOf('<nav id="site-tools"'), page.indexOf('</nav>'));
    assert.doesNotMatch(nav, /id="repo-link"/, 'the home entry must not hide behind the overflow menu');
    // The home entry is labelled by visible text from an existing pack, not a new key.
    const homeAnchor = /<a[^>]*id="repo-link"[^>]*>([\s\S]*?)<\/a>/.exec(page)[1];
    assert.match(homeAnchor, /data-i18n-key="about\.github_title"/, 'the home entry reuses the shipped label key');
    assert.match(homeAnchor, /href="#github"/, 'the home entry paints the shared GitHub symbol');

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

test('radar waves are five staggered, stronger rings behind the content', () => {
    const radar = blockAfter(mainCss, '.radar {');
    assert.match(radar, /--radar-halo-size: 92vmax/);
    assert.match(radar, /--radar-cycle: 8s/, 'the five waves share one cycle');
    assert.doesNotMatch(radar, /isolation: isolate/, 'negative z-index needs the root stacking context');
    assert.doesNotMatch(blockAfter(mainCss, '\nbody {'), /background:/,
        'the page colour belongs on <html> so the waves paint above the canvas');

    // Every wave is its own element, not a pseudo-element pair: the decoration
    // needs four to five rings in flight at once.
    const ripple = blockAfter(mainCss, '.radar-ripple {');
    assert.match(ripple, /position: fixed/, 'fixed layers are clipped instead of growing the document');
    assert.match(ripple, /z-index: -1/, 'decoration paints behind all content');
    assert.match(ripple, /pointer-events: none/);
    assert.match(ripple, /left: var\(--radar-halo-x, 50%\)/);
    assert.match(ripple, /inline-size: var\(--radar-halo-size\)/);
    assert.match(ripple, /border: 2px solid var\(--radar-wave\)/,
        'the travelling waves use the dedicated, clearly stronger token');
    assert.match(ripple, /border-radius: 50%/);
    assert.match(ripple, /translate: -50% -50%/, 'every ring is concentric with the radar');

    // Five rings, each one fifth of the cycle behind the previous one.
    const delays = [...mainCss.matchAll(/\.radar-ripple:nth-child\((\d)\) \{ --radar-ripple-delay: (-?[\d.]+s); \}/g)]
        .map(match => [Number(match[1]), match[2]]);
    assert.deepEqual(delays.map(([index]) => index), [1, 2, 3, 4, 5], 'exactly five staggered waves');
    assert.deepEqual(delays.map(([, delay]) => delay), ['-.4s', '-2s', '-3.6s', '-5.2s', '-6.8s']);
    const cycle = Number(/--radar-cycle: ([\d.]+)s/.exec(radar)[1]);
    for (const [, delay] of delays) {
        assert.ok(Math.abs(Number.parseFloat(delay)) < cycle, `delay ${delay} must stay inside one ${cycle}s cycle`);
    }
    const phases = delays.map(([, delay]) => (cycle + Number.parseFloat(delay)) / cycle).sort((a, b) => a - b);
    for (let i = 1; i < phases.length; i++) {
        assert.ok(Math.abs(phases[i] - phases[i - 1] - 1 / 5) < 1e-9,
            `ring ${i + 1} must trail ring ${i} by exactly 20 % of the cycle (${JSON.stringify(phases)})`);
    }

    // Animation exists only while the existing pause rule is not active.
    assert.match(mainCss, /\.radar:not\(\[data-paused\]\) \.radar-ripple \{\s*animation-name: radar-ripple;/);
    assert.match(mainCss, /animation-duration: var\(--radar-cycle\)/);
    assert.match(mainCss, /animation-iteration-count: infinite/);
    assert.match(mainCss, /animation-delay: var\(--radar-ripple-delay, 0s\)/);
    // With a peer or while offline the decoration stops entirely instead of
    // leaving a frozen ring array that would suggest a live discovery.
    assert.match(mainCss, /\.radar\[data-paused\] \.radar-ripple \{ animation: none; opacity: 0; \}/);

    // Near the widest spread (0.9 of 92vmax, ~83 % of the long axis) a ring
    // must still be clearly readable; the old 0.2 wash read as invisible.
    const rippleKeyframes = blockAfter(mainCss, '@keyframes radar-ripple');
    assert.match(rippleKeyframes, /0% \{ transform: scale\(\.04\); opacity: 0; \}/);
    assert.match(rippleKeyframes, /10% \{ opacity: \.58; \}/);
    assert.match(rippleKeyframes, /55% \{ transform: scale\(\.9\); opacity: \.42; \}/,
        'the near-full spread frame keeps a readable opacity');
    assert.match(rippleKeyframes, /85% \{ opacity: \.26; \}/, 'the ring fades out instead of vanishing');
    assert.match(rippleKeyframes, /100% \{ transform: scale\(1\.02\); opacity: 0; \}/);

    // Reduced motion removes the waves completely: frozen concentric circles
    // would read as a static radar array, so no frame is kept.
    assert.match(mainCss, /@media \(prefers-reduced-motion: reduce\) \{\s*\*, \*::before, \*::after \{ animation: none !important/);
    const reducedRipple = blockAfter(mainCss, '@media (prefers-reduced-motion: reduce) {');
    assert.match(reducedRipple, /\.radar-ripple \{ display: none; \}/);
    assert.doesNotMatch(reducedRipple, /\.radar::(?:before|after)/, 'no static concentric frame is kept');
    assert.doesNotMatch(reducedRipple, /opacity:/, 'reduced motion must not paint a static ring');

    // The core is a real circle at every breakpoint, so it stays concentric
    // with the shared centre of the five waves.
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
    assert.match(ui, /setProperty\('--radar-halo-x'/);
    assert.match(ui, /setProperty\('--radar-halo-y'/);
    assert.doesNotMatch(ui, /Math\.round\(box\.(?:left|top) \+ \(window\.scroll/,
        'fixed coordinates must not add the scroll offset');
    assert.match(ui, /Events\.on\('scroll', syncRadarHaloCenter, \{passive: true\}\)/,
        'a long page must move the decoration out with the first screen');
    assert.match(ui, /new ResizeObserver\(syncRadarHaloCenter\)/);
    // Calls are coalesced so scrolling does not thrash the root custom props.
    assert.match(ui, /syncRadarHaloCenter\._last/);
    // The paused state is driven by connectivity and existing peers only.
    const uiMain = read('public/scripts/ui-main.js');
    assert.match(uiMain, /toggleAttribute\('data-paused', !navigator\.onLine \|\| !!\$\$\('x-peer'\)\)/);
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

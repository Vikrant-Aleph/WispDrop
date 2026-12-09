import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext, runInContext} from 'node:vm';
import test from 'node:test';

// PWA install controller contract, without a browser.
//
// public/scripts/main.js is a classic browser script. A tiny guarded bottom (it only
// constructs PairDrop when `window` exists) lets this test evaluate the real source in a
// vm and exercise the real PwaInstall class with a fake button/event target. The fakes
// model the documented BeforeInstallPromptEvent surface: prompt() and userChoice.
const root = new URL('../../', import.meta.url);
const source = readFileSync(new URL('public/scripts/main.js', root), 'utf8');
const context = createContext({console});
runInContext(`${source}\n;globalThis.PwaInstall = PwaInstall;`, context, {filename: 'public/scripts/main.js'});
const PwaInstall = context.PwaInstall;
assert.equal(typeof PwaInstall, 'function', 'main.js must expose PwaInstall to the fixture');

const flush = () => new Promise(resolve => setImmediate(resolve));

function createEvents() {
    const listeners = new Map();
    return {
        on(type, callback) {
            if (!listeners.has(type)) listeners.set(type, []);
            listeners.get(type).push(callback);
        },
        dispatch(type, event) {
            for (const callback of [...(listeners.get(type) ?? [])]) callback(event);
        },
        count(type) {
            return (listeners.get(type) ?? []).length;
        },
    };
}

function createButton() {
    return {
        hidden: true,
        clickListeners: [],
        addEventListener(type, callback) {
            if (type === 'click') this.clickListeners.push(callback);
        },
        removeAttribute(name) {
            if (name === 'hidden') this.hidden = false;
        },
        setAttribute(name) {
            if (name === 'hidden') this.hidden = true;
        },
        click() {
            for (const callback of [...this.clickListeners]) callback();
        },
    };
}

function createWindow({standalone = false, compact = false, coarse = false} = {}) {
    return {
        matchMedia(query) {
            if (query === '(max-width: 600px)') return {matches: compact, media: query, addEventListener() {}};
            if (query === '(pointer: coarse)') return {matches: coarse, media: query, addEventListener() {}};
            return {matches: standalone && query === '(display-mode: standalone)', media: query, addEventListener() {}};
        },
    };
}

// #install sits in #site-options, which the compact shell hides with display:none. The
// collapsed menu therefore has no rects, yet #expand still opens it for the user.
function createMenuButton() {
    const button = createButton();
    const state = {expanded: false};
    const menu = {
        id: 'site-options',
        hidden: false,
        getClientRects: () => state.expanded ? [{}] : [],
    };
    button.closest = selector => selector === '#site-options' ? menu : null;
    button.getClientRects = () => state.expanded ? [{}] : [];
    return {button, menu, state};
}

function createHelp() {
    return {
        hidden: true,
        removeAttribute(name) {
            if (name === 'hidden') this.hidden = false;
        },
        setAttribute(name) {
            if (name === 'hidden') this.hidden = true;
        },
    };
}

// The fake document only answers the lookup the controller uses to prove the collapsed
// menu is reachable: an #expand control that names it with aria-controls.
function createDocument({opener = true} = {}) {
    return {
        querySelector(selector) {
            if (!opener || selector !== '[aria-controls="site-options"]') return null;
            return {id: 'expand', hidden: false, getClientRects: () => [{}]};
        },
    };
}

function createController({button, standalone = false, navigatorStandalone = false, help, compact = false, coarse = false, opener = null} = {}) {
    const events = createEvents();
    const fakeButton = button === undefined ? createButton() : button;
    const fakeHelp = help === undefined ? createHelp() : help;
    // PwaInstall reads the real page globals. Feed its vm realm the fakes here, after the
    // source has run, so the bottom-level PairDrop construction stays skipped.
    context.Events = events;
    context.window = createWindow({standalone, compact, coarse});
    context.navigator = {standalone: navigatorStandalone};
    context.document = createDocument({opener: opener === null ? false : opener});
    const controller = new PwaInstall(fakeButton, fakeHelp);
    return {button: fakeButton, help: fakeHelp, controller, events};
}

function createMenuController({compact = true, ...options} = {}) {
    const {button, menu, state} = createMenuButton();
    return {...createController({button, compact, opener: true, ...options}), menu, state};
}

// `prompt` defaults to the success shape Chrome documents. Passing a function overrides
// it to model rejection, a synchronous throw, or a prompt that never settles.
function createPromptEvent({outcome = 'dismissed', prompt} = {}) {
    let resolveChoice;
    const userChoice = new Promise(resolve => {
        resolveChoice = resolve;
    });
    const event = {
        defaultPrevented: false,
        promptCalls: 0,
        preventDefault() {
            this.defaultPrevented = true;
        },
        prompt() {
            this.promptCalls += 1;
            return prompt ? prompt() : Promise.resolve({outcome, platform: 'web'});
        },
        userChoice,
    };
    return {
        event,
        resolve: value => resolveChoice(value ?? {outcome, platform: 'web'}),
    };
}

test('regression control: the previous per-event listener shape prompts twice', () => {
    // Mirrors the pre-fix handler: one listener per beforeinstallprompt event, none removed.
    const button = createButton();
    const legacy = event => {
        event.preventDefault();
        button.removeAttribute('hidden');
        button.addEventListener('click', () => {
            button.setAttribute('hidden', '');
            // The old handler kept each event in its own closure; a click ran every one.
            event.prompt();
        });
    };

    const first = createPromptEvent();
    legacy(first.event);
    const second = createPromptEvent();
    legacy(second.event);

    button.click();
    assert.equal(first.event.promptCalls, 1, 'the old shape prompts the stale event');
    assert.equal(second.event.promptCalls, 1, 'and the current event');
    assert.equal(button.clickListeners.length, 2, 'the old shape leaves both listeners attached');
});

test('one click listener uses the newest event once and dismisses truthfully', async () => {
    const {button, events} = createController();
    const first = createPromptEvent({outcome: 'dismissed'});
    const second = createPromptEvent({outcome: 'accepted'});

    events.dispatch('beforeinstallprompt', first.event);
    events.dispatch('beforeinstallprompt', second.event);

    assert.equal(button.hidden, false, 'the latest event offers the button');
    assert.equal(first.event.defaultPrevented, true);
    assert.equal(second.event.defaultPrevented, true, 'the app owns the custom affordance');
    assert.equal(events.count('beforeinstallprompt'), 1, 'one global install event listener');
    assert.equal(events.count('appinstalled'), 1, 'one completion listener');
    assert.equal(button.clickListeners.length, 1, 'repeated events must not add click listeners');

    button.click();
    assert.equal(first.event.promptCalls, 0, 'an event replaced before use is never prompted');
    assert.equal(second.event.promptCalls, 1);
    assert.equal(button.hidden, true, 'the button hides as soon as the event is consumed');

    await flush();
    assert.equal(button.hidden, true, 'a dismissed event leaves no dead button');
});

test('accepted is a choice, not completion; appinstalled only closes the entry', async () => {
    const {button, controller, events} = createController();
    const {event} = createPromptEvent({outcome: 'accepted'});
    events.dispatch('beforeinstallprompt', event);

    button.click();
    assert.equal(event.promptCalls, 1, 'prompt() runs synchronously inside the click');
    assert.equal(button.hidden, true, 'the entry hides while the prompt is pending');

    await flush();
    assert.equal(button.hidden, true, 'accepted stops offering the prompt');
    assert.equal(controller.installed, false, 'accepted must not be reported as installed');

    // appinstalled collapses our entry; the report still must not claim that it proves
    // the Android WebAPK is launchable (some Chrome builds fire it at install start).
    events.dispatch('appinstalled');
    assert.equal(controller.installed, true);

    const later = createPromptEvent();
    events.dispatch('beforeinstallprompt', later.event);
    assert.equal(later.event.defaultPrevented, false, 'installed pages leave native UI alone');
    assert.equal(button.hidden, true);
    button.click();
    assert.equal(later.event.promptCalls, 0);
});

test('dismissal leaves no dead button and a new event can retry', async () => {
    const {button, events} = createController();
    const first = createPromptEvent({outcome: 'dismissed'});
    events.dispatch('beforeinstallprompt', first.event);

    button.click();
    assert.equal(button.hidden, true, 'the entry hides immediately');
    await flush();
    assert.equal(button.hidden, true, 'a dismissed event was consumed');
    assert.equal(button.clickListeners.length, 1);

    const second = createPromptEvent({outcome: 'accepted'});
    events.dispatch('beforeinstallprompt', second.event);
    assert.equal(button.hidden, false, 'a fresh event is retryable');
    assert.equal(second.event.defaultPrevented, true);

    button.click();
    assert.equal(second.event.promptCalls, 1);
    assert.equal(button.hidden, true);
    await flush();
    assert.equal(button.hidden, true);
});

test('a failed prompt restores retry only when a new event exists', async () => {
    const {button, controller, events} = createController();
    const rejected = createPromptEvent({prompt: () => Promise.reject(new Error('blocked'))});
    events.dispatch('beforeinstallprompt', rejected.event);

    button.click();
    assert.equal(button.hidden, true, 'the entry hides immediately');
    await flush();
    assert.equal(button.hidden, true, 'no stale button after a rejected prompt');
    assert.equal(controller.installed, false);

    const thrown = createPromptEvent();
    thrown.event.prompt = () => {
        thrown.event.promptCalls += 1;
        throw new Error('no user activation');
    };
    events.dispatch('beforeinstallprompt', thrown.event);
    assert.equal(button.hidden, false);
    button.click();
    assert.equal(thrown.event.promptCalls, 1);
    assert.equal(button.hidden, true, 'a synchronous throw is handled too');

    const retry = createPromptEvent({outcome: 'accepted'});
    events.dispatch('beforeinstallprompt', retry.event);
    assert.equal(button.hidden, false);
    button.click();
    await flush();
    assert.equal(button.hidden, true);
    assert.equal(controller.installed, false);
});

test('concurrent clicks prompt once and queue the newest event for retry', async () => {
    const {button, events} = createController();
    const pending = createPromptEvent({prompt: () => new Promise(() => {})});
    events.dispatch('beforeinstallprompt', pending.event);

    button.click();
    button.click();
    assert.equal(pending.event.promptCalls, 1, 'a second click cannot open a second prompt');
    assert.equal(button.hidden, true, 'no visible dead button while the prompt is open');

    const queued = createPromptEvent({outcome: 'dismissed'});
    events.dispatch('beforeinstallprompt', queued.event);
    assert.equal(queued.event.defaultPrevented, true);
    assert.equal(button.hidden, true, 'a new event waits until the pending choice settles');

    pending.resolve({outcome: 'dismissed', platform: 'web'});
    await flush();
    assert.equal(button.hidden, false, 'the queued event keeps the affordance usable');
    button.click();
    assert.equal(queued.event.promptCalls, 1);
    assert.equal(button.hidden, true);
    await flush();
    assert.equal(button.hidden, true);
});

test('a successful prompt resolving undefined waits for the real userChoice', async () => {
    const {button, controller, events} = createController();
    const {event, resolve} = createPromptEvent({prompt: () => undefined});
    events.dispatch('beforeinstallprompt', event);

    button.click();
    assert.equal(event.promptCalls, 1);
    assert.equal(button.hidden, true);

    // prompt() gave no outcome. The pending state must not be treated as a dismissal
    // before userChoice reports the actual choice.
    resolve({outcome: 'accepted', platform: 'web'});
    await flush();
    assert.equal(button.hidden, true, 'an accepted choice closes the entry');
    assert.equal(controller.installed, false, 'but still is not completion');
});

test('a button the page cannot show leaves the native install flow alone', () => {
    // A shell this file does not know: no #site-options ancestor, and the control itself
    // measures empty. That is the genuine no-entry case and it must keep the browser's
    // own install UI, not hoard the one-shot event.
    const collapsed = createButton();
    collapsed.getClientRects = () => [];
    const {button, controller, events} = createController({button: collapsed});
    const {event} = createPromptEvent();

    events.dispatch('beforeinstallprompt', event);
    assert.equal(event.defaultPrevented, false, 'do not suppress the browser mini-infobar');
    assert.equal(button.hidden, true);
    assert.equal(controller.event, null, 'do not keep an event the page cannot offer');
    button.click();
    assert.equal(event.promptCalls, 0);
    assert.equal(controller.installed, false);
});

test('a collapsed menu whose expand control exists keeps the event for the open menu', async () => {
    // The reported mobile bug: #install is inside #site-options, which is display:none
    // until #expand opens it. The page now owns the event because the user can reach the
    // button in one step, and the click after expanding must prompt exactly once.
    const {button, controller, events, state} = createMenuController();
    const {event} = createPromptEvent({outcome: 'accepted'});

    events.dispatch('beforeinstallprompt', event);
    assert.equal(event.defaultPrevented, true,
        'the page owns the event; the automatic mini-infobar would otherwise consume it first');
    assert.equal(controller.event, event, 'the collapsed menu still holds the newest event');
    assert.equal(button.hidden, false, 'the entry is armed and only the menu itself is collapsed');
    assert.equal(button.getClientRects().length, 0, 'the page is still collapsed at this point');

    // Expanding the menu (the shell's own #expand click) is what makes the armed entry real.
    state.expanded = true;
    assert.equal(button.getClientRects().length, 1, 'the armed button renders once the menu opens');
    button.click();
    assert.equal(event.promptCalls, 1, 'one click after expanding prompts the retained event');
    assert.equal(button.hidden, true, 'the entry hides while the prompt is pending');
    await flush();
    assert.equal(controller.installed, false, 'accepted is still not a completion claim');
});

test('a collapsed menu without any way to open it keeps the native UI', () => {
    // No #expand-like control names the container: a collapsed, unreachable entry must not
    // take the browser's event (R-001: never keep an event no user can act on).
    const {button: entry, controller, events} = createController({...createMenuButton(), compact: true, opener: false});
    const {event} = createPromptEvent();

    events.dispatch('beforeinstallprompt', event);
    assert.equal(event.defaultPrevented, false, 'an unreachable entry leaves native UI alone');
    assert.equal(controller.event, null, 'no unreachable event is retained');
    assert.equal(entry.hidden, true);
    entry.click();
    assert.equal(event.promptCalls, 0);
});

test('a stale wide event is dropped when the known menu becomes unreachable', async () => {
    const {button, controller, events} = createController();
    let rects = 1;
    button.getClientRects = () => rects ? [{}] : [];
    const wide = createPromptEvent();
    events.dispatch('beforeinstallprompt', wide.event);
    assert.equal(wide.event.defaultPrevented, true);
    assert.equal(controller.event, wide.event);
    assert.equal(button.hidden, false);

    // Later the same control is hidden with no known container: the page cannot offer it.
    rects = 0;
    const narrow = createPromptEvent();
    events.dispatch('beforeinstallprompt', narrow.event);
    assert.equal(narrow.event.defaultPrevented, false, 'the unusable page leaves native UI alone');
    assert.equal(controller.event, null, 'the superseded event is dropped');
    assert.equal(button.hidden, true, 'the stale entry is hidden');

    button.click();
    assert.equal(wide.event.promptCalls, 0, 'the stale event must not be prompted');
    assert.equal(narrow.event.promptCalls, 0);
});

test('a collapsed handover does not disturb a pending prompt', async () => {
    const button = createButton();
    let rects = 1;
    button.getClientRects = () => rects ? [{}] : [];
    const {button: entry, controller, events} = createController({button});

    const pending = createPromptEvent({prompt: () => new Promise(() => {})});
    events.dispatch('beforeinstallprompt', pending.event);
    entry.click();
    assert.equal(controller.pending, true);
    assert.equal(entry.hidden, true);

    rects = 0;
    const handover = createPromptEvent();
    events.dispatch('beforeinstallprompt', handover.event);
    assert.equal(handover.event.defaultPrevented, false);
    assert.equal(controller.event, null);
    assert.equal(entry.hidden, true);

    pending.resolve({outcome: 'dismissed', platform: 'web'});
    await flush();
    assert.equal(controller.pending, false, 'the old prompt still settles');
    assert.equal(entry.hidden, true);
    assert.equal(pending.event.promptCalls, 1);
    assert.equal(handover.event.promptCalls, 0);
    entry.click();
    assert.equal(handover.event.promptCalls, 0, 'the handed-over event is not stored');
});

test('without a beforeinstallprompt event the entry is a no-op', () => {
    const {button, controller} = createController();
    assert.equal(button.hidden, true);
    button.click();
    assert.equal(button.hidden, true);
    assert.equal(controller.installed, false);
});

test('standalone and iOS home-screen launches never offer a fake install', () => {
    for (const options of [{standalone: true}, {navigatorStandalone: true}]) {
        const {button, controller, events} = createController(options);
        assert.equal(button.hidden, true, 'standalone starts hidden');
        assert.equal(controller.installed, true);

        const {event} = createPromptEvent();
        events.dispatch('beforeinstallprompt', event);
        assert.equal(event.defaultPrevented, false, 'native UI stays available when not owned');
        assert.equal(button.hidden, true);
        button.click();
        assert.equal(event.promptCalls, 0);
    }
});

test('without a usable button the native install flow is not suppressed', () => {
    const detached = createButton();
    detached.isConnected = false;
    for (const button of [null, detached]) {
        const {controller, events} = createController({button});
        const {event} = createPromptEvent();
        events.dispatch('beforeinstallprompt', event);
        assert.equal(event.defaultPrevented, false);
        assert.equal(controller.installed, false);
    }
});

test('the compact shell offers the manual help only while no prompt is available', () => {
    // iPhone and browsers that do not fire beforeinstallprompt: the menu carries a real
    // explanation of the browser/share menu instead of a dead install button.
    const {button, help, controller, events} = createMenuController();
    assert.equal(help, controller.$help, 'the controller owns the help element');
    assert.equal(button.hidden, true, 'no install entry exists before an event');
    assert.equal(help.hidden, false, 'the narrow shell explains the manual path instead');

    const {event} = createPromptEvent();
    events.dispatch('beforeinstallprompt', event);
    assert.equal(button.hidden, false, 'an event replaces the help with the real entry');
    assert.equal(help.hidden, true, 'the two fallbacks never both appear');

    // A consumed prompt closes the entry; once it settles the help returns because the
    // page has no event left to offer.
    button.click();
    assert.equal(help.hidden, true, 'nothing is offered while a prompt is pending');
    return flush().then(() => {
        assert.equal(help.hidden, false, 'after a consumed event the manual help is offered again');
        assert.equal(controller.installed, false, 'the help is not an installation claim');
    });
});

test('the help never claims installation and never appears on a wide fine-pointer or installed page', () => {
    // Wide viewport with a fine pointer: the toolbar is always visible, so an event or
    // nothing at all is the whole story; the touch-only help stays hidden.
    const wide = createController({compact: false, coarse: false});
    assert.equal(wide.help.hidden, true, 'a wide fine-pointer shell does not need the manual path');

    // A landscape phone is wider than the compact breakpoint but still touch-only: the
    // coarse pointer keeps a real manual entry instead of leaving the page with none.
    const landscape = createController({compact: false, coarse: true});
    assert.equal(landscape.help.hidden, false, 'a coarse-pointer shell keeps the manual help');

    // A standalone launch is already installed, so no help and no install entry.
    const installed = createMenuController({standalone: true});
    assert.equal(installed.help.hidden, true, 'an installed page never offers the help');
    assert.equal(installed.button.hidden, true);

    // Same after a real appinstalled signal, which is the browser-reported completion.
    const later = createMenuController();
    assert.equal(later.help.hidden, false);
    later.events.dispatch('appinstalled');
    assert.equal(later.help.hidden, true, 'appinstalled collapses the help too');
    assert.equal(later.button.hidden, true);
});

test('a wide page keeps the original rects gate for an unknown shell', () => {
    // Without a #site-options ancestor the controller still measures the control: a
    // rendered one takes the event, an unrendered one does not.
    const rendered = createButton();
    rendered.getClientRects = () => [{}];
    const wide = createController({button: rendered});
    const first = createPromptEvent();
    wide.events.dispatch('beforeinstallprompt', first.event);
    assert.equal(first.event.defaultPrevented, true);
    assert.equal(wide.button.hidden, false);

    const unrendered = createButton();
    unrendered.getClientRects = () => [];
    const orphan = createController({button: unrendered});
    const second = createPromptEvent();
    orphan.events.dispatch('beforeinstallprompt', second.event);
    assert.equal(second.event.defaultPrevented, false, 'a truly unrendered entry keeps native UI');
    assert.equal(orphan.button.hidden, true);
});

test('the shipped shell wires the install entry and the manual help', () => {
    // The controller above is only useful if the document actually provides the reachable
    // menu (aria-controls) and the help disclosure. This guards the registration contract
    // without a browser: the real ids, the initial hidden state, and the i18n bindings.
    const page = readFileSync(new URL('public/index.html', root), 'utf8');
    const menuStart = page.indexOf('<div id="site-options">');
    assert.notEqual(menuStart, -1, 'the shell must keep #site-options');
    // Slice to the end of the header nav: the menu itself contains a nested div, so the
    // first closing div would cut the disclosure off before it is checked.
    const menuEnd = page.indexOf('</nav>', menuStart);
    assert.notEqual(menuEnd, -1);
    const menu = page.slice(menuStart, menuEnd);

    assert.match(page, /<button[^>]*id="expand"[^>]*aria-controls="site-options"/,
        '#expand must keep naming the menu; the collapsed-menu gate depends on it');
    assert.match(menu, /<button[^>]*id="install"[^>]*hidden/,
        '#install must stay in the reachable menu and start hidden');
    assert.match(menu, /<details[^>]*id="install-help"[^>]*hidden/,
        'the manual help must live in the same menu and start hidden');
    assert.match(menu, /<span[^>]*data-i18n-key="interface\.install-help"[^>]*data-i18n-attrs="text"/,
        'the disclosure label must be text inside the summary, not an attribute on it');
    assert.match(menu, /<p[^>]*data-i18n-key="interface\.install-instructions"[^>]*data-i18n-attrs="text"/,
        'the disclosure body must be translated text');

    const sourceText = readFileSync(new URL('public/scripts/main.js', root), 'utf8');
    assert.match(sourceText, /\$\('install-help'\)/, 'the page must look the help element up');
    assert.match(sourceText, /new PwaInstall\(this\.\$headerInstallBtn, this\.\$headerInstallHelp\)/,
        'both entries must be registered with one controller');
});

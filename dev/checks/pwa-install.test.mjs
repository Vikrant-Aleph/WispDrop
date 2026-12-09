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

function createWindow({standalone = false} = {}) {
    return {
        matchMedia(query) {
            return {matches: standalone && query === '(display-mode: standalone)', media: query};
        },
    };
}

function createController({button, standalone = false, navigatorStandalone = false} = {}) {
    const events = createEvents();
    const fakeButton = button === undefined ? createButton() : button;
    // PwaInstall reads the real page globals. Feed its vm realm the fakes here, after the
    // source has run, so the bottom-level PairDrop construction stays skipped.
    context.Events = events;
    context.window = createWindow({standalone});
    context.navigator = {standalone: navigatorStandalone};
    const controller = new PwaInstall(fakeButton);
    return {button: fakeButton, controller, events};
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
    // Mirrors a narrow viewport where #install sits in the collapsed #site-options menu:
    // removing the button's own hidden attribute still leaves it unrendered.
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

test('a collapsed event drops a stale wide event and hands the browser the new one', async () => {
    const button = createButton();
    let rects = 1;
    button.getClientRects = () => rects ? [{}] : [];
    const {button: entry, controller, events} = createController({button});

    const wide = createPromptEvent();
    events.dispatch('beforeinstallprompt', wide.event);
    assert.equal(wide.event.defaultPrevented, true);
    assert.equal(controller.event, wide.event);
    assert.equal(entry.hidden, false);

    rects = 0;
    const narrow = createPromptEvent();
    events.dispatch('beforeinstallprompt', narrow.event);
    assert.equal(narrow.event.defaultPrevented, false, 'the collapsed page leaves native UI alone');
    assert.equal(controller.event, null, 'the superseded wide event is dropped');
    assert.equal(entry.hidden, true, 'the stale entry is hidden');

    entry.click();
    assert.equal(wide.event.promptCalls, 0, 'the stale event must not be prompted');
    assert.equal(narrow.event.promptCalls, 0);

    rects = 1;
    const later = createPromptEvent();
    events.dispatch('beforeinstallprompt', later.event);
    assert.equal(entry.hidden, false, 'a later visible event can still offer the entry');
    entry.click();
    assert.equal(later.event.promptCalls, 1);
    assert.equal(wide.event.promptCalls, 0);
    assert.equal(narrow.event.promptCalls, 0);
    await flush();
    assert.equal(entry.hidden, true);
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

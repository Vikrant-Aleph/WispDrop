// T-0006 R-001 evidence. This probes the pre-T-0006 cached client UI against
// the current compatibility /config shape. It is pinned to the candidate base
// commit and is not part of the application or repository gates.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const base = '172f18dae66921d2c7f04580fba3ae79c24034c7';
const head = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
assert.equal(head, base, 'probe is pinned to the T-0006 baseline commit');

const oldUI = execFileSync('git', ['show', 'HEAD:public/scripts/ui.js'], { encoding: 'utf8' });
const localization = readFileSync('public/scripts/localization.js', 'utf8');
const noop = () => {};
const element = () => ({
    setAttribute(name, value) { this[name] = value; },
    removeAttribute(name) { delete this[name]; },
});
const nodes = new Map();
const context = {
    URL, console: { ...console, log: noop }, setTimeout: noop, changeFavicon: noop,
    document: { title: 'WispDrop', createElement: () => ({ set innerHTML(value) {}, get innerHTML() { return ''; } }) },
    window: { isMobile: true, blop: { play: noop }, location: new URL('http://127.0.0.1:31876/') },
    Events: { on: noop, fire: noop },
    zipper: { createNewZipWriter: noop, addFile: noop, getBlobURL: noop },
    $(id) {
        if (!nodes.has(id)) nodes.set(id, element());
        return nodes.get(id);
    },
};
const { AboutUI } = runInNewContext(`${localization}\n${oldUI}\n({AboutUI})`, context);
const aboutUI = new AboutUI();
const config = {
    donation_button: {}, twitter_button: {}, mastodon_button: {}, bluesky_button: {},
    custom_button: { active: 'true', link: 'https://example.test/legacy', title: 'Legacy title' },
    privacypolicy_button: { active: 'false' },
};
await aboutUI._onConfig(config);
assert.equal(context.$('custom-btn').href, 'https://example.test/legacy');
assert.equal(context.$('custom-btn').title, 'Legacy title');
assert.equal(context.$('privacypolicy-btn').hidden, true);
console.log('PASS: old HEAD ui.js + new empty-placeholder config; no rejection; custom/privacy applied');
import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import test from 'node:test';

const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const zh = read('README.md');
const en = read('README.en.md');

test('README defaults to Chinese, links both ways, and carries the shared status anchor', () => {
    assert.match(zh, /^# WispDrop$/m);
    assert.match(zh, /^\*\*简体中文\*\* · \[English\]\(README\.en\.md\)$/m);
    assert.match(en, /^\[简体中文\]\(README\.md\) · \*\*English\*\*$/m);
    assert.match(zh, /<a name="project-status"><\/a>/);
    assert.match(en, /<a name="project-status"><\/a>/);
});

test('both README versions use valid local targets and agree on project and source details', () => {
    const local = (text, guide) => {
        const targets = new Set([...text.matchAll(/\]\(([^\s)#]+)(?:#[^)]*)?\)|\bsrc="([^"\n]+)"/g)]
            .map(match => match[1] ?? match[2])
            .filter(target => !/^https?:/.test(target) && !/^README(?:\.en)?\.md$/.test(target)));
        assert.ok(targets.delete(guide), `README links to ${guide}`);
        assert.ok(existsSync(new URL(guide, root)), guide);
        for (const target of targets) assert.ok(existsSync(new URL(target, root)), target);
        return targets;
    };
    assert.deepEqual(local(zh, 'docs/how-to.md'), local(en, 'docs/how-to.en.md'));
    for (const text of [zh, en]) {
        assert.match(text, /<https:\/\/github\.com\/Vikrant-Aleph\/WispDrop>/);
        assert.match(text, /<https:\/\/github\.com\/schlagmichdoch\/PairDrop>/);
        assert.match(text, /PairDrop\/tree\/372814cf19d13dcc77300b23f4ff9f638458bb42/);
        assert.match(text, /`GPL-3\.0-only`/);
        assert.match(text, /```sh\s+npm ci\s+npm start -- --localhost-only\s+```/);
        assert.match(text, /src="public\/images\/wispdrop\.svg"/);
        assert.match(text, /wispdrop\.109601\.xyz/);
        assert.doesNotMatch(text, /buymeacoffee|github\.com\/Vikrant-Aleph\/PairDrop/i);
        assert.doesNotMatch(text, /beta/i, 'the public README must not describe a beta build');
    }
});

test('the WispDrop guides switch languages without invalidating existing guide links', () => {
    const guide = read('docs/how-to.md');
    const english = read('docs/how-to.en.md');
    assert.match(guide, /^\*\*简体中文\*\* · \[English\]\(how-to\.en\.md\)$/m);
    assert.match(english, /^\[简体中文\]\(how-to\.md\) · \*\*English\*\*$/m);
    for (const text of [guide, english]) assert.match(text, /`wispdrop-cli\.zip`/);
    for (const match of read('docs/faq.md').matchAll(/\]\(how-to\.md#([^\s)]+)\)/g)) {
        assert.ok(guide.includes(`name="${match[1]}"`) || guide.includes(`id="${match[1]}"`), match[1]);
    }
    assert.match(guide, /(?:name|id)="send-directly-via-command-line-interface"/);
});

test('FAQ answers use the same default-collapsed structure', () => {
    const faq = read('docs/faq.md');
    assert.doesNotMatch(faq, /^### /m, 'questions must be summaries, not visible headings');
    const answers = [...faq.matchAll(/<details>\s*<summary[^>]*>\s*([^<]+?)\s*<\/summary>\s*([\s\S]+?)<\/details>/g)];
    assert.ok(answers.length > 0);
    assert.equal(answers.length, [...faq.matchAll(/<details\b[^>]*>/g)].length);
    assert.equal(answers.length, [...faq.matchAll(/<\/details>/g)].length);
});

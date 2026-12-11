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
    // The logo and the project name share one centred masthead.
    for (const text of [zh, en]) {
        assert.match(text, /^<div align="center">\n/, 'the masthead opens as a centred block');
        const masthead = text.slice(0, text.indexOf('</div>'));
        assert.ok(masthead.includes('<img src="public/images/wispdrop.svg"'), 'the logo sits in the masthead');
        assert.ok(masthead.includes('<a name="project-status"></a>'), 'the shared anchor stays in the masthead');
        assert.ok(masthead.includes('# WispDrop'), 'the project name sits in the masthead');
    }
});

test('both README versions use valid local targets and agree on project and source details', () => {
    const local = (text, guide) => {
        const targets = new Set([...text.matchAll(/\]\(([^\s)#]+)(?:#[^)]*)?\)|\bsrc="([^"\n]+)"/g)]
            .map(match => match[1] ?? match[2])
            .filter(target => !/^https?:/.test(target) && !/^README(?:\.en)?\.md$/.test(target)));
        assert.ok(targets.delete(guide), `README links to ${guide}`);
        assert.ok(existsSync(new URL(guide, root)), guide);
        for (const target of targets) assert.ok(existsSync(new URL(target, root)), target);
        // Each README carries its own localized hero preview; both are checked above,
        // but they are expected to differ, so they are not part of the shared target set.
        for (const target of [...targets]) {
            if (/^docs\/images\/app-preview-(?:zh|en)\.webp$/.test(target)) targets.delete(target);
        }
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

test('both READMEs lead with their own captioned preview and cover the same product sections', () => {
    const layouts = [
        [zh, ['特性', '快速开始', '相比 PairDrop 有哪些改进？', '架构图', '浏览器支持', '隐私与安全', '自部署', '参与和反馈', '许可证', '项目来源'], 'docs/images/app-preview-zh.webp'],
        [en, ['Features', 'Quick start', 'What changed from PairDrop?', 'Architecture', 'Browser support', 'Privacy and security', 'Self-hosting', 'Getting involved', 'License', 'Project origins'], 'docs/images/app-preview-en.webp'],
    ];
    for (const [text, headings, preview] of layouts) {
        const sections = [...text.matchAll(/^## (.+)$/gm)];
        assert.deepEqual(sections.map(([, title]) => title), headings);
        const intro = text.slice(0, sections[0].index);
        // The preview is part of the first screen, not buried further down.
        const images = [...intro.matchAll(/<img\s+([^>]+)>/g)]
            .map(([, attributes]) => ({ attributes, src: /src="([^"]+)"/.exec(attributes)?.[1] }))
            .filter(image => image.src?.startsWith('docs/images/'));
        assert.deepEqual(images.map(image => image.src), [preview]);
        // The desktop and phone captures share one image so the two captions stay
        // aligned without a framed table.
        assert.match(images[0].attributes, /\balt="[^"]{20,}"/, 'the preview needs a descriptive alt text');
        assert.match(images[0].attributes, /\bwidth="883" height="426"/, 'keep the composite at its rendered CSS size');
        // WebP keeps the 2x composite at roughly a sixth of the PNG weight.
        assert.match(preview, /\.webp$/, 'the preview ships as WebP for faster loading');
        assert.doesNotMatch(intro, /^\| *-+ *\|/m, 'the preview must not be laid out with a bordered table');
        const sectionBody = index => text.slice(sections[index].index, sections[index + 1]?.index);
        assert.match(sectionBody(0), /^- .+/m, 'features are a scannable list');
        assert.match(sectionBody(1), /^1\. .+/m, 'quick start leads with the browser workflow');
        assert.match(sectionBody(3), /```mermaid\s+flowchart LR[\s\S]+?WebRTC DataChannel[\s\S]+?```/);
        assert.match(sectionBody(6), /docker build -t wispdrop:local/);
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

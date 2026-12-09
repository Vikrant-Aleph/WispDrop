import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';

const readWorkflow = name => readFileSync(new URL(`../../.github/workflows/${name}.yml`, import.meta.url), 'utf8').replaceAll('\r\n', '\n');
const classifier = fileURLToPath(new URL('../ci/classify-release-tag.mjs', import.meta.url));
const betaTags = ['v1.11.5-beta.1', 'v1.11.5-beta.2', 'v12.0.34-beta.105', 'v0.0.0-beta.0'];
const otherTags = [
    'v1.11.5', 'v1.11.5-rc.1', 'v1.11.5-beta', 'v1.11.5-beta.2.1',
    'v1.11.5-beta.2+build', 'v1.11.5-BETA.2', 'v1.11.5-my-beta.2',
    'preview-v1.11.5-beta.2', 'v1.11.5-beta.2/extra', 'v1.11.5-beta.2junk',
    'v01.11.5-beta.2', 'v1.011.5-beta.2', 'v1.11.05-beta.2', 'v1.11.5-beta.02',
];

test('release classifier emits a fixed prerelease flag for exact beta tags only', t => {
    const dir = mkdtempSync(join(tmpdir(), 'wispdrop-release-tags-'));
    t.after(() => rmSync(dir, {recursive: true, force: true}));
    const cases = [...betaTags, ...otherTags, 'beta/v1.11.5-beta.2', 'v1.11.5-beta.2\nis_beta=true', 'v1.11.5-beta.2$(echo x)'];
    for (const [index, tag] of cases.entries()) {
        const output = join(dir, `output-${index}`);
        execFileSync(process.execPath, [classifier], {env: {...process.env, GITHUB_REF_NAME: tag, GITHUB_OUTPUT: output}});
        assert.equal(readFileSync(output, 'utf8'), `is_prerelease=${betaTags.includes(tag)}\n`, JSON.stringify(tag));
    }
});

test('both release workflows keep their tag trigger and use the same classifier', () => {
    const image = readWorkflow('github-image');
    const zip = readWorkflow('zip-release');
    for (const workflow of [image, zip]) {
        assert.match(workflow, /^on:\n  push:\n    tags:\n      - "v\*\.\*\.\*"\n\n/m);
        assert.match(workflow, /^        id: release-tag\n        run: node dev\/ci\/classify-release-tag\.mjs$/m);
    }
    assert.ok(image.includes("latest=${{ steps.release-tag.outputs.is_prerelease == 'true' && 'false' || 'auto' }}"));
    assert.ok(zip.includes("prerelease: ${{ steps.release-tag.outputs.is_prerelease == 'true' }}"));
});

test('CLI release archive uses the WispDrop asset name and upload path', () => {
    const zip = readWorkflow('zip-release');
    assert.ok(zip.includes("filename: 'wispdrop-cli.zip'"));
    assert.ok(zip.includes('artifacts: "pairdrop-cli/wispdrop-cli.zip"'));
    assert.equal(zip.includes('pairdrop-cli.zip'), false);
});

// Only model the GitHub Actions glob operators used here: digit classes, +,
// *, and ordered negation. The dot is literal and * does not cross a slash.
function matchesBranch(patterns, ref) {
    let included = false;
    for (const pattern of patterns) {
        const negative = pattern.startsWith('!');
        const glob = negative ? pattern.slice(1) : pattern;
        assert.match(glob, /^(?:[a-z0-9/.*-]|\[0-9\]\+?)+$/);
        const expression = glob.replaceAll('.', '\\.').replaceAll('*', '[^/]*');
        if (new RegExp(`^${expression}$`).test(ref)) included = !negative;
    }
    return included;
}

test('branch pushes run both checks for stable branches and prerelease refs only', () => {
    const included = ['dev-custom', 'master', ...betaTags.map(tag => `beta/${tag}`)];
    const excluded = [...otherTags.map(tag => `beta/${tag}`), ...betaTags, 'feature/beta/v1.11.5-beta.2', 'beta/foo/v1.11.5-beta.2'];
    for (const name of ['engineering-checks', 'security-integration']) {
        const workflow = readWorkflow(name);
        assert.match(workflow, /^  pull_request:\n    branches: \[dev-custom, master\]$/m);
        const push = workflow.match(/^  push:\n    branches:\n((?: {6}(?:#|-)[^\n]*\n)+)\n/m);
        assert.ok(push, `${name} must use branch push filters`);
        const patterns = [...push[1].matchAll(/^ {6}- '?([^'\n]+)'?$/gm)].map(match => match[1]);
        for (const ref of included) assert.equal(matchesBranch(patterns, ref), true, `${name}: ${ref}`);
        for (const ref of excluded) assert.equal(matchesBranch(patterns, ref), false, `${name}: ${ref}`);
    }
});

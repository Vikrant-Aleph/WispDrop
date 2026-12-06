import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {copyFileSync, existsSync, mkdtempSync, readFileSync, rmdirSync, unlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

const cli = new URL('../../pairdrop-cli/pairdrop', import.meta.url);
const bash = process.env.WISPDROP_BASH || 'bash';
const config = '.pairdrop-cli-config';

function setup(t) {
    const temp = mkdtempSync(join(tmpdir(), 'wispdrop-cli-test-'));
    const path = name => join(temp, name);
    copyFileSync(cli, path('pairdrop'));
    writeFileSync(path('uname'), '#!/bin/bash\nprintf "Linux test\\n"\n', {mode: 0o755});
    writeFileSync(path('xdg-open'), '#!/bin/bash\nprintf "%s\\n" "$1" > opened-url\n', {mode: 0o755});
    writeFileSync(path('base64'), '#!/bin/bash\ntouch base64-ran\nexec /usr/bin/base64 "$@"\n', {mode: 0o755});
    t.after(() => {
        for (const name of ['pairdrop', 'uname', 'xdg-open', 'base64', config, 'opened-url', 'base64-ran']) {
            if (existsSync(path(name))) unlinkSync(path(name));
        }
        rmdirSync(temp);
    });
    const run = (...args) => {
        const result = spawnSync(bash, ['-c', 'export PATH="$PWD:$PATH"; bash ./pairdrop "$@"', 'pairdrop-cli-test', ...args], {
            cwd: temp, encoding: 'utf8', timeout: 5_000, windowsHide: true,
        });
        assert.ifError(result.error);
        return result;
    };
    return {path, run};
}

test('unconfigured CLI shows help without creating a target and does not prepare transfers', t => {
    const {run, path} = setup(t);
    const help = run('--help');
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /WispDrop/);
    assert.equal(existsSync(path(config)), false);
    for (const args of [[], ['-t', 'fixture'], ['not-a-real-file.bin']]) {
        const result = run(...args);
        assert.equal(result.status, 1, result.stdout);
        assert.match(result.stderr, /No WispDrop instance configured/);
    }
    for (const name of [config, 'opened-url', 'base64-ran']) assert.equal(existsSync(path(name)), false, name);
});

test('CLI saves an explicitly selected instance and preserves a legacy configuration', t => {
    const {run, path} = setup(t);
    const address = 'http://127.0.0.1:3000/';
    const set = run('-d', address);
    assert.equal(set.status, 0, set.stderr);
    assert.equal(readFileSync(path(config), 'utf8'), `DOMAIN=${address}\nDOMAIN_EXPLICIT=true\n`);
    assert.equal(existsSync(path('opened-url')), false);
    const invalid = run('-d', 'not-a-url/');
    assert.equal(invalid.status, 1);
    assert.equal(readFileSync(path(config), 'utf8'), `DOMAIN=${address}\nDOMAIN_EXPLICIT=true\n`);
    const send = run('-t', 'fixture');
    assert.equal(send.status, 0, send.stderr);
    assert.equal(readFileSync(path('opened-url'), 'utf8').trim(), `${address}?base64text=hash#Zml4dHVyZQ==`);
    const legacy = '# inherited format\nDOMAIN="https://example.test/custom/"\n';
    writeFileSync(path(config), legacy);
    const open = run();
    assert.equal(open.status, 0, open.stderr);
    assert.equal(readFileSync(path('opened-url'), 'utf8').trim(), 'https://example.test/custom/');
    assert.equal(readFileSync(path(config), 'utf8'), legacy);
});

test('a legacy upstream address does not silently open upstream, and an explicit choice still works', t => {
    const {run, path} = setup(t);
    const legacy = 'DOMAIN=https://pairdrop.net/\n';
    writeFileSync(path(config), legacy);
    for (const args of [[], ['-t', 'fixture'], ['not-a-real-file.bin']]) {
        const result = run(...args);
        assert.equal(result.status, 1, result.stdout);
        assert.match(result.stderr, /legacy upstream PairDrop address/);
    }
    for (const name of ['opened-url', 'base64-ran']) assert.equal(existsSync(path(name)), false, name);
    assert.equal(readFileSync(path(config), 'utf8'), legacy);

    const explicit = run('-d', 'https://pairdrop.net/');
    assert.equal(explicit.status, 0, explicit.stderr);
    assert.match(explicit.stderr, /upstream PairDrop service/);
    assert.equal(existsSync(path('opened-url')), false);
    const send = run('-t', 'fixture');
    assert.equal(send.status, 0, send.stderr);
    assert.equal(readFileSync(path('opened-url'), 'utf8').trim(), 'https://pairdrop.net/?base64text=hash#Zml4dHVyZQ==');
});

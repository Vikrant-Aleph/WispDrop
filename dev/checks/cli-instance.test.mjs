import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

const cli = new URL('../../pairdrop-cli/pairdrop', import.meta.url);
const wrapper = new URL('../../pairdrop-cli/wispdrop', import.meta.url);
const bash = process.env.WISPDROP_BASH || 'bash';
const config = '.pairdrop-cli-config';

function setup(t) {
    const temp = mkdtempSync(join(tmpdir(), 'wispdrop-cli-test-'));
    const path = name => join(temp, name);
    const toPosix = value => value.replaceAll('\\', '/');
    copyFileSync(cli, path('pairdrop'));
    copyFileSync(wrapper, path('wispdrop'));
    writeFileSync(path('uname'), '#!/bin/bash\nprintf "Linux test\\n"\n', {mode: 0o755});
    writeFileSync(path('xdg-open'), '#!/bin/bash\nprintf "%s\\n" "$1" > opened-url\n', {mode: 0o755});
    writeFileSync(path('base64'), '#!/bin/bash\ntouch base64-ran\nexec /usr/bin/base64 "$@"\n', {mode: 0o755});
    const zipLog = toPosix(path('zip-args.log'));
    writeFileSync(path('zip'), `#!/bin/bash\nprintf '%s\\n' "$*" >> "$WISPDROP_CLI_TEST_ZIP_LOG"\nfor arg in "$@"; do case "$arg" in *.zip) printf x > "$arg" ;; esac; done\n`, {mode: 0o755});
    t.after(() => rmSync(temp, {recursive: true, force: true}));
    const runScript = (script, ...args) => {
        const result = spawnSync(bash, ['-c', `export PATH="$PWD:$PATH"; bash ./${script} "$@"`, 'wispdrop-cli-test', ...args], {
            cwd: temp, encoding: 'utf8', timeout: 5_000, windowsHide: true,
            env: {...process.env, WISPDROP_CLI_TEST_ZIP_LOG: zipLog},
        });
        assert.ifError(result.error);
        return result;
    };
    const run = (...args) => runScript('pairdrop', ...args);
    const runWispdrop = (...args) => runScript('wispdrop', ...args);
    return {path, toPosix, run, runWispdrop};
}

test('unconfigured CLI shows help without creating a target and does not prepare transfers', t => {
    const {run, path} = setup(t);
    const help = run('--help');
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /WispDrop/);
    assert.match(help.stdout, /pairdrop -d/);
    assert.doesNotMatch(help.stdout, /wispdrop -d/);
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

test('wispdrop shows its own name and shares the inherited configuration', t => {
    const {run, runWispdrop, path} = setup(t);
    const help = runWispdrop('--help');
    assert.equal(help.status, 0, help.stderr);
    assert.match(help.stdout, /wispdrop -d/);
    assert.doesNotMatch(help.stdout, /pairdrop -d/);
    assert.equal(existsSync(path(config)), false);

    const unconfigured = runWispdrop();
    assert.equal(unconfigured.status, 1);
    assert.match(unconfigured.stderr, /No WispDrop instance configured/);
    assert.match(unconfigured.stderr, /wispdrop -d/);
    for (const name of [config, 'opened-url', 'base64-ran']) assert.equal(existsSync(path(name)), false, name);

    const address = 'http://127.0.0.1:3000/';
    assert.equal(runWispdrop('-d', address).status, 0);
    assert.equal(readFileSync(path(config), 'utf8'), `DOMAIN=${address}\nDOMAIN_EXPLICIT=true\n`);
    assert.equal(run('-t', 'fixture').status, 0);
    assert.equal(readFileSync(path('opened-url'), 'utf8').trim(), `${address}?base64text=hash#Zml4dHVyZQ==`);

    const other = 'http://127.0.0.1:3001/';
    assert.equal(run('-d', other).status, 0);
    assert.equal(runWispdrop('-t', 'fixture').status, 0);
    assert.equal(readFileSync(path('opened-url'), 'utf8').trim(), `${other}?base64text=hash#Zml4dHVyZQ==`);

    const legacy = 'DOMAIN=https://pairdrop.net/\n';
    writeFileSync(path(config), legacy);
    const blocked = runWispdrop('-t', 'fixture');
    assert.equal(blocked.status, 1);
    assert.match(blocked.stderr, /legacy upstream PairDrop address/);
    assert.match(blocked.stderr, /wispdrop -d/);
    assert.equal(readFileSync(path(config), 'utf8'), legacy);
});

test('wispdrop resolves its companion script from another working directory', t => {
    const {path, toPosix} = setup(t);
    const result = spawnSync(bash, ['-c', 'bash "$1" --help', 'wispdrop-cli-test', toPosix(path('wispdrop'))], {
        cwd: tmpdir(), encoding: 'utf8', timeout: 5_000, windowsHide: true,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /wispdrop -d/);
});

test('directory sends bundle wispdrop-named archives', t => {
    const {run, path} = setup(t);
    const address = 'http://127.0.0.1:3000/';
    const name = `fixture_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
    const zipPath = `/tmp/pairdrop-cli-temp/${name}_wispdrop.zip`;
    const wrapperPath = `/tmp/pairdrop-cli-temp/${name}_wispdrop_wrapper.zip`;
    const clean = () => spawnSync(bash, ['-c', 'rm -f -- "$1" "$2"', 'wispdrop-cli-test', zipPath, wrapperPath]);
    clean();
    t.after(clean);
    assert.equal(run('-d', address).status, 0);
    mkdirSync(path(name));
    writeFileSync(join(path(name), 'note.txt'), 'fixture');

    const send = run(name);
    assert.equal(send.status, 0, send.stderr);
    const log = readFileSync(path('zip-args.log'), 'utf8').trim().split('\n');
    assert.equal(log.length, 2, log.join('\n'));
    assert.match(log[0], new RegExp(`${name}_wispdrop\\.zip`));
    assert.doesNotMatch(log[0], /_pairdrop/);
    assert.match(log[1], new RegExp(`${name}_wispdrop_wrapper\\.zip`));
    assert.match(log[1], new RegExp(`${name}_wispdrop\\.zip$`));
    assert.equal(readFileSync(path('opened-url'), 'utf8').trim(), `${address}?base64zip=hash#eA==`);
});

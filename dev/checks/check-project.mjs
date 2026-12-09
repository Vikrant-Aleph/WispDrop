import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

function listFiles(root, dir) {
    return readdirSync(join(root, dir), { withFileTypes: true })
        .flatMap(entry => {
            const path = `${dir}/${entry.name}`;
            return entry.isDirectory() ? listFiles(root, path) : entry.isFile() ? [path] : [];
        }).sort();
}

// Keep offsets stable when masking common JS comments and strings. This is a
// scoped reader for the project's literal declarations, not a JS interpreter.
const nonCode = /\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|"(?:\\[\s\S]|[^"\\\r\n])*"|'(?:\\[\s\S]|[^'\\\r\n])*'|`(?:\\[\s\S]|[^`\\])*`/g;
const blank = text => text.replace(/[^\r\n]/g, ' ');
function sourceViews(source) {
    return {
        code: source.replace(nonCode, blank),
        text: source.replace(nonCode, token => token.startsWith('/') ? blank(token) : token),
    };
}

// Count writes before checking their shape. A literal-looking assignment must
// not mask a second assignment that uses an unsupported expression.
function writes({ code, text }, target) {
    const assignment = '(?:\\*\\*|>>>|>>|<<|&&|\\|\\||\\?\\?|[+*\\/%&|^\\-])=|=(?!=|>)';
    return [...text.matchAll(new RegExp(`\\b${target}\\s*(${assignment})`, 'g'))]
        .map(match => ({ start: match.index, equals: match.index + match[0].length - 1, operator: match[1] }))
        .filter(({ equals, operator }) => code.slice(equals - operator.length + 1, equals + 1) === operator);
}

const property = (object, key) => `${object}\\s*(?:\\.\\s*${key}\\b|\\[\\s*(?:"${key}"|'${key}')\\s*\\])`;

function readLiteralList(source, target, requiresConst = false) {
    const views = sourceViews(source);
    const assignments = writes(views, target);
    if (assignments.length !== 1) throw new Error('expected exactly one assignment in active source');
    const [{ start, equals, operator }] = assignments;
    const mutators = 'copyWithin|fill|pop|push|reverse|shift|sort|splice|unshift';
    const member = `(?:\\.\\s*(?:${mutators})\\b|\\[\\s*(?:"(?:${mutators})"|'(?:${mutators})')\\s*\\])`;
    const mutations = [...views.text.matchAll(new RegExp(`\\b${target}\\s*${member}\\s*\\(`, 'g'))];
    if (operator !== '=' || mutations.some(m => views.code[m.index + m[0].length - 1] === '(') ||
        writes(views, `${target}\\s*(?:\\.\\s*length\\b|\\[[^\\]\\r\\n]+\\])`).length) {
        throw new Error('expected a directly assigned array without direct mutation');
    }
    if (requiresConst && !/\bconst\s*$/.test(views.code.slice(0, start))) {
        throw new Error('expected a const array declaration');
    }
    const declaration = views.code.slice(equals + 1).match(/^\s*\[[^\]]*\]\s*;/)?.[0];
    if (!declaration) throw new Error('expected a literal array on the active assignment');
    const offset = equals + 1;
    const items = views.text.slice(offset + declaration.indexOf('[') + 1, offset + declaration.lastIndexOf(']'))
        .trim().replace(/,$/, '');
    return items === '' ? [] : items.split(',').map(item => {
        const literal = item.trim().match(/^(['"])([^'"\\\r\n]+)\1$/);
        if (!literal) throw new Error(`expected a plain quoted literal: ${item.trim()}`);
        return literal[2];
    });
}

function block(views, opening, label) {
    let depth = 1;
    for (let i = opening + 1; i < views.code.length; i++) {
        if (views.code[i] === '{') depth++;
        if (views.code[i] === '}' && --depth === 0) {
            return { code: views.code.slice(opening + 1, i), text: views.text.slice(opening + 1, i), end: i };
        }
    }
    throw new Error(`unclosed ${label}`);
}

function uniqueBlock(views, pattern, label) {
    const matches = [...views.code.matchAll(pattern)];
    if (matches.length !== 1) throw new Error(`expected one ${label} block`);
    return block(views, matches[0].index + matches[0][0].lastIndexOf('{'), label);
}

function readNotificationIcon(source) {
    const notifications = uniqueBlock(sourceViews(source), /\bclass\s+Notifications\s*\{/g, 'Notifications class');
    const notify = uniqueBlock(notifications, /\b_notify\s*\([^()]*\)\s*\{/g, '_notify method');
    const configs = writes(notify, 'config');
    const calls = [...notify.code.matchAll(/\b(?:new\s+Notification|serviceWorker\s*\.\s*showNotification)\s*\(/g)];
    const configUses = [...notify.code.matchAll(/\bconfig\b/g)];
    if (configs.length !== 1 || configs[0].operator !== '=' || !/\bconst\s*$/.test(notify.code.slice(0, configs[0].start)) ||
        !calls.length || !calls.some(call => call[0].startsWith('new')) ||
        calls.some(call => !/^[^,]+,\s*config\s*\)/.test(notify.code.slice(call.index + call[0].length))) ||
        configUses.length !== calls.length + 1) {
        throw new Error('expected one literal config used directly by Notification without other uses');
    }
    const offset = configs[0].equals + 1;
    const opening = notify.code.slice(offset).match(/^\s*\{/)?.[0];
    if (!opening) throw new Error('expected a literal Notification config object');
    const options = block(notify, offset + opening.length - 1, 'Notification config');
    // Accept the project's standalone initializer (semicolon or its existing
    // ASI form), not a prefix object followed by more expression tokens.
    if (!/^(?:\s*;|[^\S\r\n]*\r?\n\s*(?:let|const|return|try)\b)/.test(notify.code.slice(options.end + 1))) {
        throw new Error('expected a standalone Notification config literal');
    }
    const ends = [...options.code.matchAll(/,/g)].map(match => match.index).concat(options.code.length);
    let icon;
    let start = 0;
    for (const end of ends) {
        const field = options.text.slice(start, end).trim();
        start = end + 1;
        if (!field) continue;
        const named = field.match(/^(?:([\w$]+)|"([\w$]+)"|'([\w$]+)'|\[\s*(?:"([\w$]+)"|'([\w$]+)')\s*\])\s*:\s*([\s\S]+)$/);
        if (!named) throw new Error('expected plain Notification config fields');
        const name = named.slice(1, 6).find(Boolean);
        const value = named[6];
        if (name !== 'icon') continue;
        if (icon !== undefined) throw new Error('expected exactly one Notification icon field');
        const literal = value.match(/^(['"])([^'"\\\r\n]*)\1$/);
        if (!literal) throw new Error('expected a quoted literal icon path');
        icon = literal[2];
    }
    if (icon === undefined) throw new Error('no icon declaration found in Notification config');
    return icon;
}

const rawTextElements = new Set(['script', 'style', 'textarea', 'title', 'xmp', 'iframe', 'noembed', 'noframes', 'noscript']);
function* startTags(html) {
    const opening = /<!--[\s\S]*?(?:-->|$)|<(\/?)([a-z][\w:-]*)(?=[\s/>])(?:[^>"']|"[^"]*"|'[^']*')*>/gi;
    for (let match; (match = opening.exec(html));) {
        if (!match[2] || match[1]) continue;
        const name = match[2].toLowerCase();
        yield [name, match[0]];
        if (name === 'plaintext') return;
        if (rawTextElements.has(name)) {
            const end = new RegExp(`</${name}(?=[\\s/>])[^>]*>`, 'gi');
            end.lastIndex = opening.lastIndex;
            if (!end.exec(html)) return;
            opening.lastIndex = end.lastIndex;
        }
    }
}

const htmlEntities = new Map(Object.entries({ amp: '&', apos: "'", colon: ':', gt: '>', lt: '<', quot: '"', sol: '/' }));
function htmlValue(value) {
    return value.replace(/&#(x[\da-f]+|\d+);?|&(amp|apos|colon|gt|lt|quot|sol);/gi, (_, numeric, named) => {
        if (named) return htmlEntities.get(named.toLowerCase());
        const code = numeric[0].toLowerCase() === 'x' ? parseInt(numeric.slice(1), 16) : Number(numeric);
        return code > 0 && code <= 0x10ffff && (code < 0xd800 || code > 0xdfff) ? String.fromCodePoint(code) : '\ufffd';
    });
}

function attributes(tag) {
    const values = new Map();
    for (const [, name, double, single, bare] of tag.matchAll(/\s([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g)) {
        const key = name.toLowerCase();
        // An HTML start tag keeps the first occurrence of duplicate attributes.
        if (!values.has(key)) values.set(key, htmlValue(double ?? single ?? bare ?? ''));
    }
    return values;
}

export function checkProject(root) {
    const errors = [];
    const counts = { js: 0, json: 0, assets: 0, i18n: 0 };
    const add = (where, message) => errors.push({ where, message });
    const read = path => readFileSync(join(root, path), 'utf8');
    const step = (where, check) => {
        try { return check(); } catch (error) { add(where, error.message); }
    };
    const publicFiles = step('public/', () => listFiles(root, 'public')) ?? [];
    const serverFiles = step('server/', () => listFiles(root, 'server')) ?? [];
    const publicPaths = new Set(publicFiles.map(path => path.slice('public/'.length)));
    const localOrigin = 'https://static.invalid'; // URL parsing only; no network calls.
    const checkAsset = (where, path, allowAppRoot = false) => {
        counts.assets++;
        step(where, () => {
            if (typeof path !== 'string' || !path.trim()) throw new Error('missing asset path');
            const url = new URL(path, localOrigin);
            if (url.origin !== localOrigin || /^([a-z][\w+.-]*:|\/\/)/i.test(path.trim())) {
                throw new Error(`expected a local asset: ${path}`);
            }
            const relative = decodeURIComponent(url.pathname).slice(1);
            if (allowAppRoot && relative === '' && publicPaths.has('index.html')) return;
            if (!publicPaths.has(relative)) throw new Error(`asset not found: ${path}`);
        });
    };
    const assetList = (where, path, target, requiresConst = false) =>
        step(where, () => readLiteralList(read(path), target, requiresConst));

    const js = [...serverFiles, ...publicFiles].filter(path => /\.(?:js|mjs|cjs)$/.test(path));
    for (const path of js) {
        counts.js++;
        step(path, () => {
            const result = spawnSync(process.execPath, ['--check', join(root, path)], {
                encoding: 'utf8', timeout: 10_000, windowsHide: true,
            });
            if (result.error) throw result.error;
            if (result.status !== 0) throw new Error(result.stderr.trim() || `syntax check exited ${result.status}`);
        });
    }

    const json = new Map();
    for (const path of ['package.json', 'package-lock.json', 'rtc_config_example.json',
        ...publicFiles.filter(path => path.endsWith('.json'))]) {
        counts.json++;
        step(path, () => json.set(path, JSON.parse(read(path))));
    }
    const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    const pkg = json.get('package.json');
    const lock = json.get('package-lock.json');
    const validPackage = isObject(pkg) && typeof pkg.name === 'string' && typeof pkg.version === 'string';
    if (json.has('package.json') && !validPackage) add('package.json', 'expected an object with name and version');
    const lockPath = 'package-lock.json';
    const locked = lock?.packages?.[''];
    if (json.has(lockPath) && !isObject(locked)) {
        add(lockPath, 'expected an object at packages[""]');
    } else if (validPackage && isObject(locked)) {
        for (const field of ['name', 'version']) {
            if (lock[field] !== pkg[field]) add(lockPath, `top-level ${field} differs from package.json`);
        }
        for (const field of ['name', 'version', 'license', 'dependencies', 'devDependencies',
            'optionalDependencies', 'peerDependencies', 'engines']) {
            if (!isDeepStrictEqual(pkg[field], locked[field])) {
                add(lockPath, `root ${field} differs from package.json`);
            }
        }
        for (const name of new Set([...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})])) {
            const path = `node_modules/${name}`;
            const entry = lock.packages[path];
            if (!isObject(entry) || typeof entry.version !== 'string' || !entry.version) {
                add(lockPath, `missing resolved direct dependency record: ${path}`);
            }
        }
    }

    const manifestPath = 'public/manifest.json';
    const manifest = json.get(manifestPath);
    for (const field of ['icons', 'screenshots']) {
        const entries = manifest?.[field];
        if (field === 'screenshots' && entries === undefined) continue; // Optional PWA field.
        if (!Array.isArray(entries) || entries.length === 0) {
            add(`${manifestPath} ${field}`, 'expected a non-empty array');
            continue;
        }
        entries.forEach((entry, i) => checkAsset(`${manifestPath} ${field}[${i}]`, entry?.src));
    }

    const precacheSource = 'public/service-worker.js';
    const precache = assetList(precacheSource, precacheSource, 'relativePathsToCache', true);
    precache?.forEach(path => checkAsset(precacheSource, path, true));
    const languagesPath = 'public/scripts/localization.js';
    const languages = assetList(languagesPath, languagesPath, property('Localization', 'supportedLocales'));
    languages?.forEach(code => {
        const path = `lang/${code}.json`;
        checkAsset(`${languagesPath} supported locale`, path);
        if (precache && !precache.includes(path)) add(precacheSource, `enabled locale missing from precache: ${path}`);
    });

    const main = 'public/scripts/main.js';
    for (const field of ['deferredStyles', 'deferredScripts']) {
        const where = `${main} ${field}`;
        assetList(where, main, property('this', field))?.forEach(path => checkAsset(where, path));
    }

    const page = 'public/index.html';
    step(page, () => {
        for (const [name, tag] of startTags(read(page))) {
            if (!['link', 'script', 'img', 'audio', 'video', 'source', 'meta'].includes(name)) continue;
            const attrs = attributes(tag);
            if (name === 'meta') {
                const role = (attrs.get('property') ?? attrs.get('name') ?? '').toLowerCase();
                if (['twitter:image', 'og:image', 'msapplication-tileimage'].includes(role)) {
                    checkAsset(`${page} ${role}`, attrs.get('content'));
                }
            } else if (name === 'link') {
                const rel = attrs.get('rel') ?? '';
                if (rel.split(/\s+/).some(item => /^(?:icon|apple-touch-icon(?:-precomposed)?|fluid-icon|preload|stylesheet|manifest)$/i.test(item))) {
                    checkAsset(`${page} ${rel}`, attrs.get('href'));
                }
            } else if (attrs.has('src')) {
                checkAsset(`${page} ${name}`, attrs.get('src'));
            }
        }
    });

    // Static localization is declarative: `text` resolves the base key, every
    // other listed attribute resolves `<key>_<attr>`, and a missing default
    // value renders as an empty string after localization.js falls back to this
    // bundle. Only keys referenced by the page are required here: unreferenced
    // legacy keys and non-default locales keep their existing fallback behavior.
    const defaultTranslations = json.get('public/lang/en.json');
    const own = (object, name) => Object.prototype.hasOwnProperty.call(object, name);
    const englishValue = (key, attr) => {
        let node = defaultTranslations;
        const parts = key.split('.');
        for (const part of parts.slice(0, -1)) {
            if (!isObject(node) || !own(node, part)) return undefined;
            node = node[part];
        }
        const name = parts[parts.length - 1] + (attr === 'text' ? '' : `_${attr}`);
        return isObject(node) && own(node, name) ? node[name] : undefined;
    };
    step(`${page} i18n`, () => {
        for (const [name, tag] of startTags(read(page))) {
            const attrs = attributes(tag);
            if (!attrs.has('data-i18n-key')) continue;
            const key = attrs.get('data-i18n-key');
            const listed = attrs.get('data-i18n-attrs');
            const where = `${page} <${name}>`;
            if (!key.trim()) {
                add(where, 'expected a non-empty data-i18n-key');
                continue;
            }
            if (listed === undefined) {
                add(where, `missing data-i18n-attrs for data-i18n-key "${key}"`);
                continue;
            }
            const names = listed.split(' ');
            if (names.some(attr => attr === '')) {
                add(where, `expected no empty data-i18n-attrs entries for data-i18n-key "${key}"`);
                continue;
            }
            for (const attr of names) {
                counts.i18n++;
                const lookup = attr === 'text' ? key : `${key}_${attr}`;
                const value = englishValue(key, attr);
                if (typeof value !== 'string' || value.trim() === '') {
                    add(where, `missing or empty default translation "${lookup}" for data-i18n-key "${key}"`);
                }
            }
        }
    });

    const ui = 'public/scripts/ui.js';
    const notification = `${ui} notification icon`;
    step(notification, () => checkAsset(notification, readNotificationIcon(read(ui))));
    return { counts, errors };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    const root = fileURLToPath(new URL('../../', import.meta.url));
    const { counts, errors } = checkProject(root);
    for (const { where, message } of errors) console.error(`${where}: ${message}`);
    console.log(`Checked ${counts.js} JS files, ${counts.json} JSON files, ${counts.assets} asset references and ${counts.i18n} i18n bindings; ${errors.length} problem(s).`);
    if (errors.length) process.exitCode = 1;
}

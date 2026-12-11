importScripts('scripts/worker/opfs-download.js');

const cacheVersion = 'v1.12.4-wispdrop.3';
const cacheTitle = `pairdrop-cache-${cacheVersion}`;
// The shell generation makes each UI asset URL unique per release. A document that was
// fetched from the network (private app queries bypass the cache) therefore cannot be
// paired with assets cached for another generation: the older worker misses every
// versioned key and takes the current generation from the network instead.
// index.html declares the same token as data-shell-generation; both copies are kept in
// step by dev/checks/pwa-shell-upgrade.mjs and the icon asset gate.
const shellGeneration = cacheVersion.slice(1);
const relativePathsToCache = [
    './',
    'index.html',
    'manifest.json',
    'styles/styles-main.css',
    'styles/styles-deferred.css',
    'scripts/browser-tabs-connector.js',
    'scripts/localization.js',
    'scripts/main.js',
    'scripts/nat-type.js',
    'scripts/network.js',
    'scripts/opfs-download.js',
    'scripts/persistent-storage.js',
    'scripts/resume-manager.js',
    'scripts/stream-writer.js',
    'scripts/ui.js',
    'scripts/ui-main.js',
    'scripts/util.js',
    'scripts/vendor/sha256.js',
    'scripts/vendor/sha256.LICENSE.txt',
    'scripts/worker/opfs-download.js',
    'scripts/worker/opfs-writer.js',
    'scripts/libs/no-sleep.min.js',
    'scripts/libs/qr-code.min.js',
    'scripts/libs/zip.min.js',
    'sounds/blop.mp3',
    'sounds/blop.ogg',
    'images/wispdrop.svg',
    'images/favicon-96x96.png',
    'images/favicon-96x96-notification.png',
    'images/android-chrome-192x192.png',
    'images/android-chrome-192x192-maskable.png',
    'images/android-chrome-512x512.png',
    'images/android-chrome-512x512-maskable.png',
    'images/apple-touch-icon.png',
    'lang/ar.json',
    'lang/az.json',
    'lang/be.json',
    'lang/bg.json',
    'lang/bn.json',
    'lang/ca.json',
    'lang/cs.json',
    'lang/da.json',
    'lang/de.json',
    'lang/el.json',
    'lang/en.json',
    'lang/es.json',
    'lang/et.json',
    'lang/eu.json',
    'lang/fa.json',
    'lang/fi.json',
    'lang/fr.json',
    'lang/gl.json',
    'lang/gu.json',
    'lang/he.json',
    'lang/hu.json',
    'lang/id.json',
    'lang/it.json',
    'lang/ja.json',
    'lang/kab.json',
    'lang/kn.json',
    'lang/ko.json',
    'lang/lv.json',
    'lang/ml.json',
    'lang/nb.json',
    'lang/nl.json',
    'lang/nn.json',
    'lang/pl.json',
    'lang/pt-BR.json',
    'lang/pt.json',
    'lang/ro.json',
    'lang/ru.json',
    'lang/sk.json',
    'lang/sl.json',
    'lang/sr.json',
    'lang/sv.json',
    'lang/ta.json',
    'lang/te.json',
    'lang/th.json',
    'lang/tr.json',
    'lang/uk.json',
    'lang/uz.json',
    'lang/vi.json',
    'lang/zh-CN.json',
    'lang/zh-HK.json',
    'lang/zh-TW.json'
];
// Assets whose bytes are identical across shell generations, or that are not part of the
// UI shell at all: the offline document fallback, the manifest, binary media, and the
// transfer workers (their script URLs are fixed by scripts/stream-writer.js and the
// service worker's own importScripts, so they are keyed without a generation).
const unversionedPathPrefixes = ['./', 'index.html', 'manifest.json', 'images/', 'sounds/', 'scripts/worker/'];
const isVersionedPath = path =>
    !unversionedPathPrefixes.some(prefix => path === prefix || path.startsWith(prefix));
// Same paths, requested under the shell generation. The old worker keeps serving the
// windows it opened from its own cache, where these keys are the previous tokens.
const versionedKey = path => isVersionedPath(path) ? `${path}?g=${shellGeneration}` : path;

// Two layers, derived from the one declared inventory above so a new asset cannot be
// dropped silently by forgetting one of them.
//
// Layer 1 is what install caches: the shell the document needs to paint and run without
// the network. The default bundle is included because index.html preloads it and every
// translation falls back to it.
const defaultLanguagePath = 'lang/en.json';
const isLanguagePath = path => path.startsWith('lang/');
const shellPathsToCache = relativePathsToCache
    .filter(path => !isLanguagePath(path) || path === defaultLanguagePath)
    .map(versionedKey);
// Layer 2 is the other enabled languages (~0.6 MiB of JSON). A visitor reads one bundle,
// so these leave the install critical path: they are filled after activation and cached
// on first use by the fetch handler below. Nothing here is required to open the app.
const backgroundPathsToCache = relativePathsToCache
    .filter(path => isLanguagePath(path) && path !== defaultLanguagePath)
    .map(versionedKey);
const relativePathsNotToCache = [
    'config'
]
// Match evaluateUrlParams in scripts/main.js: share_target also covers title, text and url.
const privateQueryKeys = ['pair_key', 'room_id', 'base64text', 'base64zip', 'share_target'];

self.addEventListener('install', function(event) {
    // Perform install steps
    console.log("Cache files for sw:", cacheVersion);
    event.waitUntil(
        caches.open(cacheTitle)
            .then(function(cache) {
                return cache
                    .addAll(shellPathsToCache)
                    .then(_ => {
                        console.log('Shell cached for sw:', cacheVersion);
                        // Only a first install takes over at once. During an upgrade the
                        // previous worker stays in charge of the windows it opened: taking
                        // them over mid-life can mix two shell generations (an old document
                        // with new styles or scripts). The new worker activates after the
                        // last page of the previous generation has been released.
                        if (!self.registration?.active) self.skipWaiting();
                    });
            })
    );
});

class RedirectedResponseError extends Error {}

// fetch the resource from the network
const fromNetwork = (request, timeout, shouldUpdateCache = true) =>
    new Promise((resolve, reject) => {
        const timeoutId = setTimeout(reject, timeout);
        fetch(request, {cache: "no-store"})
            .then(response => {
                if (response.redirected) {
                    throw new RedirectedResponseError("Fetch is redirect. Abort usage and cache!");
                }

                clearTimeout(timeoutId);
                resolve(response);

                if (!shouldUpdateCache) return;

                updateCache(request)
                    .then(() => console.log('Service Worker: cache updated'))
                    .catch(() => console.error('Service Worker: cache update failed'));
            })
            .catch(error => {
                // Request URLs and error details can include pairing or sharing parameters.
                console.error('Service Worker: network fetch failed');
                reject(error);
            });
    });

// fetch the resource from the browser cache
const fromCache = request =>
    caches
        .open(cacheTitle)
        .then(cache =>
            cache.match(request)
        );

// The original URL goes to the network, never to runtime cache lookup or update.
const fromNetworkForPrivateUrl = (request, url) => {
    const response = fromNetwork(request, 10000, false);
    if (request.method !== 'GET' || request.mode !== 'navigate') return response;

    const scope = new URL(self.registration.scope);
    if (url.pathname !== scope.pathname && url.pathname !== new URL('index.html', scope).pathname) return response;

    // Only the app's exact, queryless pre-cached shell may be read on network failure.
    return response.catch(async error => {
        if (error instanceof RedirectedResponseError) throw error;
        const shell = await fromCache(url.origin + url.pathname).catch(() => undefined);
        if (shell) return shell;
        throw error;
    });
};

const rootUrl = location.href.substring(0, location.href.length - "service-worker.js".length);
const rootUrlLength = rootUrl.length;

const doNotCacheRequest = request => {
    const requestRelativePath = request.url.substring(rootUrlLength);
    return relativePathsNotToCache.indexOf(requestRelativePath) !== -1
};

// cache the current page to make it available for offline
const updateCache = async request => {
    const cache = await caches.open(cacheTitle);
    const response = await fetch(request, {cache: "no-store"});
    if (response.redirected) {
        throw new Error("Fetch is redirect. Abort usage and cache!");
    }

    await cache.put(request, response);
};

// Fill layer 2 once this worker is in charge. Sequential on purpose: the first page is
// usually still loading, and a burst of ~50 extra requests would compete with it. Best
// effort by design: a bundle that fails here, or that the browser never lets us reach,
// is still cached by the fetch handler on first use.
const fillLanguageCache = async () => {
    const cache = await caches.open(cacheTitle);
    for (const path of backgroundPathsToCache) {
        const url = new URL(path, rootUrl).href;
        try {
            if (await cache.match(url)) continue;
            const response = await fetch(url);
            if (response.redirected || !response.ok) continue;
            await cache.put(url, response);
        } catch (_) { /* Cached on first use instead. */ }
    }
};

self.addEventListener('message', opfsDownload.register);

// general strategy when making a request:
// 1. Try to retrieve file from cache
// 2. If cache is not available: Fetch from network and update cache.
// This way, cached files are only updated if the cacheVersion is changed
self.addEventListener('fetch', function(event) {
    if (opfsDownload.route(event)) return;

    const swOrigin = new URL(self.location.href).origin;
    const requestUrl = new URL(event.request.url);

    if (swOrigin !== requestUrl.origin) {
        // Do not handle requests from other origin
        event.respondWith(fetch(event.request));
    }
    else if (event.request.method === "POST") {
        // Requests related to Web Share Target.
        event.respondWith((async () => {
            const share_url = await evaluateRequestData(event.request);
            return Response.redirect(encodeURI(share_url), 302);
        })());
    }
    else if (privateQueryKeys.some(key => requestUrl.searchParams.has(key))) {
        event.respondWith(fromNetworkForPrivateUrl(event.request, requestUrl));
    }
    else {
        // If request is excluded from cache, go to the network without an update.
        // Otherwise try its exact cache key first.
        event.respondWith(
            doNotCacheRequest(event.request)
                ? fromNetwork(event.request, 10000, false)
                : fromCache(event.request)
                    .then(rsp => {
                        // if fromCache resolves to undefined fetch from network instead
                        if (!rsp) {
                            throw new Error("No match found.");
                        }
                        return rsp;
                    })
                    .catch(() => {
                        console.log('Service Worker: cache miss or read failure; fetching from network');
                        return fromNetwork(event.request, 10000);
                    })
        );
    }
});


// on activation, we clean up the previously registered service workers
self.addEventListener('activate', evt => {
    console.log("Activate sw:", cacheVersion);
    evt.waitUntil(clients.claim());
    // Deliberately not part of waitUntil: awaiting the language fill would hold back
    // takeover and the stale-cache cleanup until every bundle had arrived. A partial
    // fill is harmless, because the fetch handler caches whatever is used first.
    fillLanguageCache().catch(() => console.log('Service Worker: language fill stopped early'));
    return evt.waitUntil(
        caches
            .keys()
            .then(cacheNames => {
                return Promise.all(
                    cacheNames.map(cacheName => {
                        if (cacheName !== cacheTitle) {
                            console.log("Delete cache:", cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
    )
});

const evaluateRequestData = function (request) {
    return new Promise(async (resolve) => {
        const formData = await request.formData();
        const title = formData.get("title");
        const text = formData.get("text");
        const url = formData.get("url");
        const files = formData.getAll("allfiles");

        const pairDropUrl = request.url;

        if (files && files.length > 0) {
            let fileObjects = [];
            for (let i=0; i<files.length; i++) {
                fileObjects.push({
                    name: files[i].name,
                    buffer: await files[i].arrayBuffer()
                });
            }

            const DBOpenRequest = indexedDB.open('pairdrop_store');
            DBOpenRequest.onsuccess = e => {
                const db = e.target.result;
                for (let i = 0; i < fileObjects.length; i++) {
                    const transaction = db.transaction('share_target_files', 'readwrite');
                    const objectStore = transaction.objectStore('share_target_files');

                    const objectStoreRequest = objectStore.add(fileObjects[i]);
                    objectStoreRequest.onsuccess = _ => {
                        if (i === fileObjects.length - 1) resolve(pairDropUrl + '?share_target=files');
                    }
                }
            }
            DBOpenRequest.onerror = _ => {
                resolve(pairDropUrl);
            }
        }
        else {
            let urlArgument = '?share_target=text';

            if (title) urlArgument += `&title=${title}`;
            if (text) urlArgument += `&text=${text}`;
            if (url) urlArgument += `&url=${url}`;

            resolve(pairDropUrl + urlArgument);
        }
    });
}

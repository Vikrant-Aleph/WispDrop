class PwaInstall {

    constructor($button) {
        this.$button = $button;
        this.events = Events;
        this.event = null;
        this.pending = false;
        this.installed = PwaInstall.isStandalone();

        // One click listener for the page lifetime. beforeinstallprompt may fire more
        // than once, but an event can be prompted only once; listeners must not pile up.
        this.$button?.addEventListener('click', () => this.promptInstall());
        this.events.on('beforeinstallprompt', event => this._onInstallable(event));
        this.events.on('appinstalled', () => this._onInstalled());

        // The markup hides the button; render once so a stale shell cannot show it.
        this._render();
    }

    static isStandalone() {
        return navigator.standalone === true ||
            !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
    }

    _onInstallable(event) {
        if (this.installed || PwaInstall.isStandalone() || !this._canOffer()) {
            // The browser owns an event this page cannot offer. Drop any older slot and
            // hide the stale entry so a later resize cannot prompt the superseded event.
            this.event = null;
            this._render();
            return;
        }

        // Only suppress the browser's mini-infobar once this page can show its button.
        event.preventDefault?.();

        // Keep only the newest unused event. While a prompt is pending it is stored
        // here too and rendered after the pending choice settles.
        this.event = event;
        this._render();
    }

    _canOffer() {
        if (!this.$button || this.$button.isConnected === false) return false;

        // Measure with the button's own hidden attribute removed: the markup hides it
        // until an event arrives, but an ancestor may still be display:none (mobile).
        const wasHidden = this.$button.hidden === true;
        if (wasHidden) this.$button.removeAttribute('hidden');
        const visible = typeof this.$button.getClientRects !== 'function' ||
            this.$button.getClientRects().length > 0;
        if (wasHidden && !visible) this.$button.setAttribute('hidden', '');
        return visible;
    }

    async promptInstall() {
        if (!this.event || this.pending || this.installed) return;

        // Consume before any await so the one-shot event cannot be prompted twice, and
        // hide immediately: a visible button that cannot react looks like a hang.
        const event = this.event;
        this.event = null;
        this.pending = true;
        this._render();

        try {
            // prompt() must run synchronously inside the trusted click.
            const promptResult = event.prompt();
            const promptPromise = promptResult && typeof promptResult.then === 'function'
                ? promptResult
                : null;
            if (promptPromise) promptPromise.catch(() => {});

            const choice = await this._waitForChoice(promptPromise, event.userChoice);
            if (this.installed) return;
            if (choice?.outcome === 'accepted') {
                // Chrome may fire appinstalled when it accepts/starts the install, not
                // when the WebAPK is finally launchable. Accepting only closes our entry;
                // appinstalled or a standalone launch remains the browser-reported
                // completion signal, not proof that the OS install is launchable.
                this.event = null;
            }
        }
        catch (_) {
            // A rejected prompt() is not a choice. A newer event, if any, stays in the
            // slot and is rendered below; otherwise the button stays hidden.
        }
        finally {
            this.pending = false;
            this._render();
        }
    }

    _waitForChoice(promptPromise, userChoice) {
        const userChoicePromise = userChoice && typeof userChoice.then === 'function'
            ? userChoice
            : null;
        if (!promptPromise && !userChoicePromise) {
            return Promise.reject(new Error('The install prompt exposed no user choice.'));
        }

        return new Promise((resolve, reject) => {
            let pending = 0;
            let settled = false;
            const finish = choice => {
                if (settled) return;
                settled = true;
                resolve(choice);
            };
            const fail = error => {
                if (settled) return;
                settled = true;
                reject(error);
            };
            const watch = promise => {
                pending += 1;
                promise.then(value => {
                    if (settled) return;
                    if (value?.outcome === 'accepted' || value?.outcome === 'dismissed') {
                        finish(value);
                        return;
                    }
                    // prompt() can resolve undefined even when userChoice will carry the
                    // real outcome. Do not let that win; wait for the other promise.
                    pending -= 1;
                    if (pending === 0) finish(null);
                }, fail);
            };
            if (promptPromise) watch(promptPromise);
            if (userChoicePromise) watch(userChoicePromise);
        });
    }

    _onInstalled() {
        // Used only to collapse our own install entry. Some Chrome/Android builds fire
        // appinstalled for browser acceptance/start; do not treat it as OS acceptance.
        this.installed = true;
        this.event = null;
        this._render();
    }

    _render() {
        const canOffer = this.$button && this.$button.isConnected !== false &&
            !this.installed && !this.pending && this.event;
        if (canOffer) this.$button.removeAttribute('hidden');
        else this.$button?.setAttribute('hidden', '');
    }
}

class PairDrop {

    constructor() {
        this.$headerNotificationBtn = $('notification');
        this.$headerEditPairedDevicesBtn = $('edit-paired-devices');
        this.$footerPairedDevicesBadge = $$('.discovery-wrapper .badge-room-secret');
        this.$headerInstallBtn = $('install');

        this.deferredStyles = [
            "styles/styles-deferred.css"
        ];
        this.deferredScripts = [
            "scripts/browser-tabs-connector.js",
            "scripts/util.js",
            "scripts/nat-type.js",
            "scripts/network.js",
            "scripts/stream-writer.js",
            "scripts/resume-manager.js",
            "scripts/opfs-download.js",
            "scripts/ui.js",
            "scripts/libs/no-sleep.min.js",
            "scripts/libs/qr-code.min.js",
            "scripts/libs/zip.min.js"
        ];

        this.registerServiceWorker();

        this.pwaInstall = new PwaInstall(this.$headerInstallBtn);

        this.persistentStorage = new PersistentStorage();
        this.localization = new Localization();
        this.themeUI = new ThemeUI();
        this.backgroundCanvas = new BackgroundCanvas();
        this.headerUI = new HeaderUI();
        this.centerUI = new CenterUI();
        this.footerUI = new FooterUI();

        this.initialize()
            .then(_ => {
                console.log("Initialization completed.");
            });
    }

    async initialize() {
        // Translate page before fading in
        await this.localization.setInitialTranslation()
        console.log("Initial translation successful.");

        // Show "Loading..." until connected to WsServer
        await this.footerUI.showLoading();

        // Evaluate css shifting UI elements and fade in UI elements
        await this.evaluatePermissionsAndRoomSecrets();
        await this.headerUI.evaluateOverflowing();
        await this.headerUI.fadeIn();
        await this.footerUI._evaluateFooterBadges();
        await this.footerUI.fadeIn();
        await this.centerUI.fadeIn();
        await this.backgroundCanvas.fadeIn();

        // Load deferred assets
        console.log("Load deferred assets...");
        await this.loadDeferredAssets();
        void TransferStorage.cleanup().catch(() => {});
        void TransferResume.cleanup().catch(() => {});
        console.log("Loading of deferred assets completed.");

        console.log("Hydrate UI...");
        await this.hydrate();
        console.log("UI hydrated.");

        // Evaluate url params as soon as ws is connected
        console.log("Evaluate URL params as soon as websocket connection is established.");
        Events.on('ws-connected', _ => this.evaluateUrlParams(), {once: true});
    }

    registerServiceWorker() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker
                .register('service-worker.js')
                .then(serviceWorker => {
                    console.log('Service Worker registered');
                    window.serviceWorker = serviceWorker
                });
        }
    }

    async evaluatePermissionsAndRoomSecrets() {
        // Check whether notification permissions have already been granted
        if ('Notification' in window && Notification.permission !== 'granted') {
            this.$headerNotificationBtn.removeAttribute('hidden');
        }

        let roomSecrets = await PersistentStorage.getAllRoomSecrets();
        if (roomSecrets.length > 0) {
            this.$headerEditPairedDevicesBtn.removeAttribute('hidden');
            this.$footerPairedDevicesBadge.removeAttribute('hidden');
        }
    }

    loadDeferredAssets() {
        // Deferred assets are part of the UI shell and must match the document's own
        // generation: private app queries are fetched from the network, so a document can
        // otherwise be paired with styles and scripts cached by an older worker.
        const query = Localization.shellGenerationQuery();
        const stylePromises = this.deferredStyles.map(url => this.loadAndApplyStylesheet(url + query));
        const scriptPromises = this.deferredScripts.map(url => this.loadAndApplyScript(url + query));

        return Promise.all([...stylePromises, ...scriptPromises]);
    }

    loadStyleSheet(url) {
        return new Promise((resolve, reject) => {
            let stylesheet = document.createElement('link');
            stylesheet.rel = 'preload';
            stylesheet.as = 'style';
            stylesheet.href = url;
            stylesheet.onload = _ => {
                stylesheet.onload = null;
                stylesheet.rel = 'stylesheet';
                resolve();
            };
            stylesheet.onerror = reject;

            document.head.appendChild(stylesheet);
        });
    }

    loadAndApplyStylesheet(url) {
        return new Promise( async (resolve) => {
            try {
                await this.loadStyleSheet(url);
                console.log(`Stylesheet loaded successfully: ${url}`);
                resolve();
            } catch (error) {
                console.error('Error loading stylesheet:', error);
            }
        });
    }

    loadScript(url) {
        return new Promise((resolve, reject) => {
            let script = document.createElement("script");
            script.src = url;
            script.onload = resolve;
            script.onerror = reject;

            document.body.appendChild(script);
        });
    }

    loadAndApplyScript(url) {
        return new Promise( async (resolve) => {
            try {
                await this.loadScript(url);
                console.log(`Script loaded successfully: ${url}`);
                resolve();
            } catch (error) {
                console.error('Error loading script:', error);
            }
        });
    }

    async hydrate() {
        this.aboutUI = new AboutUI();
        this.peersUI = new PeersUI();
        this.languageSelectDialog = new LanguageSelectDialog();
        this.receiveFileDialog = new ReceiveFileDialog();
        this.receiveRequestDialog = new ReceiveRequestDialog();
        this.sendTextDialog = new SendTextDialog();
        this.receiveTextDialog = new ReceiveTextDialog();
        this.pairDeviceDialog = new PairDeviceDialog();
        this.clearDevicesDialog = new EditPairedDevicesDialog();
        this.publicRoomDialog = new PublicRoomDialog();
        this.base64Dialog = new Base64Dialog();
        this.shareTextDialog = new ShareTextDialog();
        this.toast = new Toast();
        this.notifications = new Notifications();
        this.networkStatusUI = new NetworkStatusUI();
        this.webShareTargetUI = new WebShareTargetUI();
        this.webFileHandlersUI = new WebFileHandlersUI();
        this.noSleepUI = new NoSleepUI();
        this.broadCast = new BrowserTabsConnector();
        this.server = new ServerConnection();
        this.peers = new PeersManager(this.server);
    }

    async evaluateUrlParams() {
        // get url params
        const urlParams = new URLSearchParams(window.location.search);
        const hash = window.location.hash.substring(1);

        // evaluate url params
        if (urlParams.has('pair_key')) {
            const pairKey = urlParams.get('pair_key');
            this.pairDeviceDialog._pairDeviceJoin(pairKey);
        }
        else if (urlParams.has('room_id')) {
            const roomId = urlParams.get('room_id');
            this.publicRoomDialog._joinPublicRoom(roomId);
        }
        else if (urlParams.has('base64text')) {
            const base64Text = urlParams.get('base64text');
            await this.base64Dialog.evaluateBase64Text(base64Text, hash);
        }
        else if (urlParams.has('base64zip')) {
            const base64Zip = urlParams.get('base64zip');
            await this.base64Dialog.evaluateBase64Zip(base64Zip, hash);
        }
        else if (urlParams.has("share_target")) {
            const shareTargetType = urlParams.get("share_target");
            const title = urlParams.get('title') || '';
            const text = urlParams.get('text') || '';
            const url = urlParams.get('url') || '';
            await this.webShareTargetUI.evaluateShareTarget(shareTargetType, title, text, url);
        }
        else if (urlParams.has("file_handler")) {
            await this.webFileHandlersUI.evaluateLaunchQueue();
        }
        else if (urlParams.has("init")) {
            const init = urlParams.get("init");
            if (init === "pair") {
                this.pairDeviceDialog._pairDeviceInitiate();
            }
            else if (init === "public_room") {
                this.publicRoomDialog._createPublicRoom();
            }
        }

        // remove url params from url
        const urlWithoutParams = getUrlWithoutArguments();
        window.history.replaceState({}, "Rewrite URL", urlWithoutParams);

        console.log("URL params evaluated.");
    }
}

function blockEmbeddedBrowser() {
    if (!/MicroMessenger|QQ\//i.test(navigator.userAgent)) return false;
    let guard = document.getElementById('embedded-browser-guard');
    if (!guard) {
        // The HTML may still come from a prior PWA cache during an upgrade.
        guard = document.createElement('section');
        guard.id = 'embedded-browser-guard';
        guard.lang = 'zh-CN';
        guard.tabIndex = -1;
        guard.textContent = '请点击右上角选择『在默认浏览器中打开』';
        document.body.replaceChildren(guard);
    }
    document.documentElement.setAttribute('data-embedded-browser', '');
    guard.hidden = false;
    guard.focus();
    return true;
}

const pairDrop = typeof window !== 'undefined'
    ? (blockEmbeddedBrowser() ? null : new PairDrop())
    : null;
class PwaInstall {

    constructor($button, $help) {
        this.$button = $button;
        this.$help = $help;
        this.events = Events;
        this.event = null;
        this.pending = false;
        this.installed = PwaInstall.isStandalone();

        // #install and the manual help live in #site-options, which the shell collapses
        // into a menu at this same breakpoint. The media query only decides whether the
        // help is offered; it is never a gate on keeping an install event.
        this.compact = typeof window.matchMedia === 'function'
            ? window.matchMedia('(max-width: 600px)')
            : null;
        // A landscape phone is wider than the compact breakpoint, so the menu (and the
        // help) would otherwise have no visible install entry at all. Coarse pointers mark
        // touch devices regardless of orientation.
        this.coarse = typeof window.matchMedia === 'function'
            ? window.matchMedia('(pointer: coarse)')
            : null;
        // Older iOS Safari exposes only addListener; both just re-render the fallback.
        const onCompactChange = () => this._render();
        if (this.compact?.addEventListener) this.compact.addEventListener('change', onCompactChange);
        else this.compact?.addListener?.(onCompactChange);
        if (this.coarse?.addEventListener) this.coarse.addEventListener('change', onCompactChange);
        else this.coarse?.addListener?.(onCompactChange);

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

        // Take ownership only now that the entry is reachable. This suppresses the
        // automatic mini-infobar for this event; it does not disable the browser's own
        // Install / Add to Home Screen menu entry, which stays available throughout.
        event.preventDefault?.();

        // Keep only the newest unused event. While a prompt is pending it is stored
        // here too and rendered after the pending choice settles.
        this.event = event;
        this._render();
    }

    _canOffer() {
        if (!this.$button || this.$button.isConnected === false) return false;

        // #install lives in #site-options, which the compact shell hides behind #expand.
        // A collapsed menu is still an entry the user can open, so its event must be kept
        // for the click after expanding; measuring the button's rects here would throw
        // the event away and leave the expanded menu with a dead control.
        const menu = typeof this.$button.closest === 'function'
            ? this.$button.closest('#site-options')
            : null;
        if (menu && menu !== this.$button) {
            if (this._isUnrendered(menu) && !this._canOpen(menu)) return false;
            return true;
        }

        // No known container (an older shell, or markup this file does not own): keep the
        // original protection so an entry the page truly cannot show never hoards a
        // prompt. The button's own hidden attribute is ours and is restored after the
        // measure; _render() decides the final state.
        const wasHidden = this.$button.hidden === true;
        if (wasHidden) this.$button.removeAttribute('hidden');
        const rendered = typeof this.$button.getClientRects !== 'function' ||
            this.$button.getClientRects().length > 0;
        if (wasHidden) this.$button.setAttribute('hidden', '');
        return rendered;
    }

    _isUnrendered(element) {
        if (element.hidden === true) return true;
        return typeof element.getClientRects === 'function' && element.getClientRects().length === 0;
    }

    _canOpen(menu) {
        // The shell opens the collapsed menu through the control that names it. That
        // control is the reason a collapsed menu is reachable, so only the opener's own
        // rendering is measured; the closed menu itself is never treated as unusable.
        const id = menu.id;
        if (!id || typeof document === 'undefined') return false;
        const control = document.querySelector(`[aria-controls="${id}"]`);
        return !!(control && control.isConnected !== false && !this._isUnrendered(control));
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

        // The help is the fallback entry, never a second install button: it is offered
        // only while the page has no prompt to hand out, so the two never both appear.
        // It explains the browser's own menu and makes no claim about any progress.
        const showHelp = this.$help && this.$help.isConnected !== false &&
            !this.installed && !this.pending && !canOffer &&
            (this._isCompact() || this._isCoarse());
        if (showHelp) this.$help.removeAttribute('hidden');
        else {
            this.$help?.setAttribute('hidden', '');
            // Collapse an open disclosure too: a hidden <details> would otherwise reopen
            // already expanded the next time an event makes the help visible again.
            this.$help?.removeAttribute('open');
        }
    }

    _isCompact() {
        // Same breakpoint as the header CSS. Without matchMedia there is no compact
        // shell to explain, so the help stays out of the way.
        return this.compact ? this.compact.matches === true : false;
    }

    _isCoarse() {
        // A phone in landscape is wider than the compact breakpoint but still has no
        // visible install entry when the browser offers no prompt. Coarse pointers
        // identify that device class without guessing from the user agent.
        return this.coarse ? this.coarse.matches === true : false;
    }
}

class PairDrop {

    constructor() {
        this.$headerNotificationBtn = $('notification');
        this.$headerEditPairedDevicesBtn = $('edit-paired-devices');
        this.$footerPairedDevicesBadge = $$('.discovery-wrapper .badge-room-secret');
        this.$headerInstallBtn = $('install');
        this.$headerInstallHelp = $('install-help');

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

        this.pwaInstall = new PwaInstall(this.$headerInstallBtn, this.$headerInstallHelp);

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
            })
            .catch(error => {
                // Keep a failed startup observable instead of leaving it as an unhandled
                // rejection that also hides which step broke.
                console.error("Initialization failed.", error);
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
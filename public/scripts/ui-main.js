// Selector shortcuts
const $ = query => document.getElementById(query);
const $$ = query => document.querySelector(query);

// Event listener shortcuts
class Events {
    static fire(type, detail = {}) {
        window.dispatchEvent(new CustomEvent(type, { detail: detail }));
    }

    static on(type, callback, options) {
        return window.addEventListener(type, callback, options);
    }

    static off(type, callback, options) {
        return window.removeEventListener(type, callback, options);
    }
}

// UIs needed on start
class ThemeUI {
    constructor() {
        this.$root = document.documentElement;
        this.$themeColor = $$('meta[name="theme-color"]');
        this.$menu = $('theme-wrapper');
        this.$summary = this.$menu.querySelector('summary');
        this.$icon = this.$summary?.querySelector('use');
        this.system = window.matchMedia('(prefers-color-scheme: dark)');
        const modes = ['auto', 'light', 'dark'];
        this.buttons = modes.map(mode => $(`theme-${mode}`));
        this.buttons.forEach((button, index) => {
            button.addEventListener('click', () => {
                this._applyTheme(modes[index], true);
                this._closeMenu(true);
            });
        });
        let stored = this.$root.dataset.theme;
        if (!stored) {
            try { stored = localStorage.getItem('theme'); } catch (_) {}
        }
        this._applyTheme(modes.includes(stored) ? stored : 'auto');
        if (this.system.addEventListener) this.system.addEventListener('change', () => this._updateChromeColor());
        else if (this.system.addListener) this.system.addListener(() => this._updateChromeColor());

        document.addEventListener('pointerdown', event => {
            if (!this.$menu.contains(event.target)) this._closeMenu();
        });
        this.$menu.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || !this.$menu.open) return;
            event.stopPropagation();
            this._closeMenu(true);
        });
    }

    _applyTheme(mode, save = false) {
        if (mode === 'auto') delete this.$root.dataset.theme;
        else this.$root.dataset.theme = mode;

        this.buttons.forEach(button => {
            const current = button.id === `theme-${mode}`;
            button.classList.toggle('selected', current);
            button.setAttribute('aria-pressed', String(current));
        });
        if (this.$icon) this.$icon.setAttribute('href', `#icon-theme-${mode}`);
        this._updateChromeColor();
        if (save) {
            try {
                if (mode === 'auto') localStorage.removeItem('theme');
                else localStorage.setItem('theme', mode);
            } catch (_) { /* The current tab still uses the selected appearance. */ }
        }
    }

    _updateChromeColor() {
        const explicit = this.$root.dataset.theme;
        const dark = explicit ? explicit === 'dark' : this.system.matches;
        this.$themeColor.content = dark ? '#111522' : '#f7f8fc';
    }

    _closeMenu(restoreFocus = false) {
        if (!this.$menu.open) return;
        this.$menu.open = false;
        if (restoreFocus) this.$summary.focus();
    }
}

class HeaderUI {
    constructor() {
        this.$header = $$('header');
        this.$expandBtn = $('expand');
        this.$options = $('site-options');
        this.compact = window.matchMedia('(max-width: 600px)');
        Events.on('resize', () => this.evaluateOverflowing());
        this.$expandBtn.addEventListener('click', () => {
            this._setExpanded(this.$expandBtn.getAttribute('aria-expanded') !== 'true');
        });
        this.$header.addEventListener('keydown', event => {
            if (event.key !== 'Escape' || this.$expandBtn.getAttribute('aria-expanded') !== 'true') return;
            event.stopPropagation();
            this._setExpanded(false);
            this.$expandBtn.focus();
        });
        document.addEventListener('pointerdown', event => {
            if (!this.$header.contains(event.target)) this._setExpanded(false);
        });
    }

    async fadeIn() {
        this.$header.classList.remove('opacity-0');
    }

    async evaluateOverflowing() {
        if (!this.compact.matches) this._setExpanded(false);
    }

    _setExpanded(expanded) {
        if (this.$expandBtn.getAttribute('aria-expanded') === String(expanded)) return;
        this.$expandBtn.setAttribute('aria-expanded', String(expanded));
        if (!expanded) this.$options?.querySelector('details')?.removeAttribute('open');
        Events.fire('header-changed');
    }
}

class CenterUI {
    constructor() {
        this.$center = $$('#center');
        this.$center.querySelectorAll('[data-open-dialog]').forEach(button => {
            // Keep a single authoritative pairing / room handler on the original control.
            button.addEventListener('click', () => $(button.dataset.openDialog).click());
        });
    }

    async fadeIn() {
        this.$center.classList.remove('opacity-0');
    }
}

class FooterUI {

    constructor() {
        this.$footer = $$('footer');
        this.$displayName = $('display-name');
        this.$discoveryWrapper = $$('footer .discovery-wrapper');
        this.$natBadge = $('nat-type');
        this._natType = 'unknown';

        this.$displayName.addEventListener('keydown', e => this._onKeyDownDisplayName(e));
        this.$displayName.addEventListener('focus', e => this._onFocusDisplayName(e));
        this.$displayName.addEventListener('blur', e => this._onBlurDisplayName(e));

        Events.on('display-name', e => this._onDisplayName(e.detail.displayName));
        Events.on('self-display-name-changed', e => this._insertDisplayName(e.detail));
        Events.on('evaluate-footer-badges', _ => this._evaluateFooterBadges());
        Events.on('nat-type', e => this._setNatBadge(e.detail.type));
        Events.on('translation-loaded', _ => this._setNatBadge(this._natType));
    }

    _setNatBadge(type) {
        // The badge is optional so a page cached before this feature does not throw.
        if (!this.$natBadge) return;
        this._natType = ['nat4-like', 'stun-blocked'].includes(type) ? type : 'unknown';
        const key = this._natType === 'nat4-like'
            ? 'footer.nat-type_nat4-like'
            : this._natType === 'stun-blocked'
                ? 'footer.nat-type_stun-blocked'
                : 'footer.nat-type_unknown';
        this.$natBadge.innerText = Localization.getTranslation(key);
        this.$natBadge.title = Localization.getTranslation('footer.nat-type_title');
    }

    async showLoading() {
        this.$displayName.setAttribute('placeholder', this.$displayName.dataset.placeholder);
    }

    async fadeIn() {
        this.$footer.classList.remove('opacity-0');
    }

    async _evaluateFooterBadges() {
        if (this.$discoveryWrapper.querySelectorAll('.badge[hidden]').length < 2) {
            this.$discoveryWrapper.classList.remove('row');
            this.$discoveryWrapper.classList.add('column');
        }
        else {
            this.$discoveryWrapper.classList.remove('column');
            this.$discoveryWrapper.classList.add('row');
        }
    }

    async _loadSavedDisplayName() {
        const displayNameSaved = await this._getSavedDisplayName()

        if (!displayNameSaved) return;

        Events.fire('self-display-name-changed', displayNameSaved);
    }

    async _onDisplayName(displayNameServer){
        // load saved displayname first to prevent flickering
        await this._loadSavedDisplayName();

        // set original display name as placeholder
        this.$displayName.setAttribute('placeholder', displayNameServer);
    }


    _insertDisplayName(displayName) {
        this.$displayName.textContent = displayName;
        this.$displayName.scrollLeft = 0;
    }

    _onKeyDownDisplayName(e) {
        if (e.key === "Enter" || e.key === "Escape") {
            e.preventDefault();
            e.target.blur();
        }
    }

    _onFocusDisplayName(e) {
        if (!e.target.innerText) {
            // Fix z-position of cursor when div is completely empty (Firefox only)
            e.target.innerText = "\n";

            // On Chromium based browsers the cursor position is lost when adding sth. to the focused node. This adds it back.
            let sel = window.getSelection();
            sel.collapse(e.target.lastChild);
        }
    }

    async _onBlurDisplayName(e) {
        // fix for Firefox inserting a linebreak into div on edit which prevents the placeholder from showing automatically when it is empty
        if (/^(\n|\r|\r\n)$/.test(e.target.innerText)) {
            e.target.innerText = '';
        }

        // Reveal the start again after the caret has scrolled a long name.
        window.getSelection().removeAllRanges();
        e.target.scrollLeft = 0;

        await this._saveDisplayName(e.target.innerText)
    }

    async _saveDisplayName(newDisplayName) {
        newDisplayName = newDisplayName.replace(/(\n|\r|\r\n)/, '')
        const savedDisplayName = await this._getSavedDisplayName();
        if (newDisplayName === savedDisplayName) return;

        if (newDisplayName) {
            PersistentStorage.set('edited_display_name', newDisplayName)
                .then(_ => {
                    Events.fire('notify-user', Localization.getTranslation("notifications.display-name-changed-permanently"));
                })
                .catch(_ => {
                    console.log("This browser does not support IndexedDB. Use localStorage instead.");
                    localStorage.setItem('edited_display_name', newDisplayName);
                    Events.fire('notify-user', Localization.getTranslation("notifications.display-name-changed-temporarily"));
                })
                .finally(() => {
                    Events.fire('self-display-name-changed', newDisplayName);
                    Events.fire('broadcast-send', {type: 'self-display-name-changed', detail: newDisplayName});
                });
        }
        else {
            PersistentStorage.delete('edited_display_name')
                .catch(_ => {
                    console.log("This browser does not support IndexedDB. Use localStorage instead.")
                    localStorage.removeItem('edited_display_name');
                })
                .finally(() => {
                    Events.fire('notify-user', Localization.getTranslation("notifications.display-name-random-again"));
                    Events.fire('self-display-name-changed', '');
                    Events.fire('broadcast-send', {type: 'self-display-name-changed', detail: ''});
                });
        }
    }

    _getSavedDisplayName() {
        return new Promise((resolve) => {
            PersistentStorage.get('edited_display_name')
                .then(displayName => {
                    if (!displayName) displayName = "";
                    resolve(displayName);
                })
                .catch(_ => {
                    let displayName = localStorage.getItem('edited_display_name');
                    if (!displayName) displayName = "";
                    resolve(displayName);
                })
        });
    }
}

class BackgroundCanvas {
    constructor() {
        this.$radar = $$('.radar');
        if (!this.$radar) return;

        // These events only govern the CSS effect; they never drive device discovery.
        const syncAnimation = () => {
            this.$radar.toggleAttribute('data-paused', !navigator.onLine || !!$$('x-peer'));
        };
        syncAnimation();
        Events.on('background-animation', syncAnimation);
        Events.on('offline', syncAnimation);
        Events.on('online', syncAnimation);
        Events.on('share-mode-changed', e => this.$radar.toggleAttribute('data-sharing', e.detail.active));
    }

    async fadeIn() {
        this.$radar?.classList.remove('opacity-0');
    }
}

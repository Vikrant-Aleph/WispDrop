class Localization {
    constructor() {
        Localization.$htmlRoot = document.querySelector('html');
        // The served HTML is what a crawler reads before any script runs, and it is the
        // fallback for a bundle that does not translate the page metadata.
        Localization.pageMetadataDefaults = {
            title: document.title,
            description: document.querySelector('meta[name="description"]')?.content ?? ''
        };

        Localization.defaultLocale = "en";
        // Add the language codes of any languages that have been translated by at least 80%
        Localization.supportedLocales = [
            "ar", "az", "be", "bg", "bn", "ca", "cs", "da", "de", "el",
            "en", "es", "et", "eu", "fa", "fi", "fr", "he", "hu", "id",
            "it", "ja", "kn", "ko", "ml", "nb", "nl", "nn", "pl", "pt",
            "pt-BR", "ro", "ru", "sk", "sl", "sr", "sv", "ta", "te", "th",
            "tr", "uk", "uz", "vi", "zh-CN", "zh-HK", "zh-TW"
        ];
        Localization.supportedLocalesRtl = ["ar", "he", "fa"];

        Localization.translations = {};
        Localization.translationsDefaultLocale = {};

        Localization.systemLocale = Localization.getSupportedOrDefaultLocales(navigator.languages);

        let storedLanguageCode = localStorage.getItem('language_code');

        Localization.initialLocale = storedLanguageCode && Localization.localeIsSupported(storedLanguageCode)
            ? storedLanguageCode
            : Localization.systemLocale;
    }

    static localeIsSupported(locale) {
        return Localization.supportedLocales.indexOf(locale) > -1;
    }

    static localeIsRtl(locale) {
        return Localization.supportedLocalesRtl.indexOf(locale) > -1;
    }

    static currentLocaleIsRtl() {
        return Localization.localeIsRtl(Localization.locale);
    }

    static currentLocaleIsDefault() {
        return Localization.locale === Localization.defaultLocale
    }

    static getSupportedOrDefaultLocales(locales) {
        // get generic locales not included in locales
        // ["en-us", "de-CH", "fr"] --> ["en", "de"]
        let localesGeneric = locales
            .map(locale => locale.split("-")[0])
            .filter(locale => locales.indexOf(locale) === -1);

        // If there is no perfect match for browser locales, try generic locales first before resorting to the default locale
        return locales.find(Localization.localeIsSupported)
            || localesGeneric.find(Localization.localeIsSupported)
            || Localization.defaultLocale;
    }

    async setInitialTranslation() {
        await Localization.fetchDefaultTranslations();
        await Localization.setTranslation(Localization.initialLocale)
    }

    static async setTranslation(locale) {
        if (!locale) locale = Localization.systemLocale;

        await Localization.fetchTranslations(locale)

        // A language pack can be unavailable offline: the service worker keeps the shell and
        // the default bundle on its install path and fills the other bundles afterwards. One
        // missing bundle must not fail startup, so fall back to the default locale instead.
        if (Localization.locale !== locale && locale !== Localization.defaultLocale) {
            console.warn(`Language ${locale} unavailable, using ${Localization.defaultLocale}.`);
            await Localization.fetchTranslations(Localization.defaultLocale);
            locale = Localization.defaultLocale;
        }

        // Even the default bundle can be missing (a first, still uncached offline start).
        // Keep the default locale active with an empty bundle so that a missing key degrades
        // to an empty string in getTranslation instead of throwing through initialization.
        if (Localization.locale !== locale) {
            locale = Localization.defaultLocale;
            Localization.locale = locale;
            Localization.translations = Localization.translationsDefaultLocale || {};
        }

        await Localization.translatePage();

        if (Localization.localeIsRtl(locale)) {
            Localization.$htmlRoot.setAttribute('dir', 'rtl');
        }
        else {
            Localization.$htmlRoot.removeAttribute('dir');
        }

        Localization.setDocumentMetadata(locale);


        console.log("Page successfully translated",
            `System language: ${Localization.systemLocale}`,
            `Selected language: ${locale}`
        );

        Events.fire("translation-loaded");
    }

    static setDocumentMetadata(locale) {
        // `<html lang>`, the tab title and the description are read without a translation
        // pass of their own, so they follow the locale that was just applied.
        Localization.$htmlRoot.setAttribute('lang', locale);

        document.title = Localization.getPageTitle();

        const description = Localization.getMetadataTranslation("document-titles.page-description")
            || Localization.pageMetadataDefaults.description;
        const $description = document.querySelector('meta[name="description"]');
        if (description && $description) $description.content = description;
    }

    static getPageTitle() {
        // Dialogs replace the tab title while they are open; this restores the page title
        // of the language that is rendered.
        return Localization.getMetadataTranslation("document-titles.page-title")
            || Localization.pageMetadataDefaults.title;
    }

    static async fetchDefaultTranslations() {
        // Normalise a miss to an empty bundle: callers treat it as "no strings available",
        // and `false` would surface as a bogus translation object further down.
        Localization.translationsDefaultLocale =
            await Localization.fetchTranslationsFor(Localization.defaultLocale) || {};
    }

    static async fetchTranslations(newLocale) {
        if (newLocale === Localization.locale) return false;

        const newTranslations = await Localization.fetchTranslationsFor(newLocale);

        if(!newTranslations) return false;

        Localization.locale = newLocale;
        Localization.translations = newTranslations;
    }

    static getLocale() {
        return Localization.locale;
    }

    static isSystemLocale() {
        return !localStorage.getItem('language_code');
    }

    static async fetchTranslationsFor(newLocale) {
        // Language packs are part of the UI shell, so they share its generation token.
        // A document from another generation therefore never reuses cached strings that
        // are missing the keys its own markup needs.
        let response;
        try {
            response = await fetch(`lang/${newLocale}.json${Localization.shellGenerationQuery()}`, {
                method: 'GET',
                credentials: 'include',
                mode: 'no-cors',
            });
        }
        catch (e) {
            // Offline with the bundle outside the install cache: report the miss so the
            // caller can fall back, instead of rejecting the whole startup.
            console.warn(`Language pack unreachable: ${newLocale}`);
            return false;
        }

        if (response.redirected === true || response.status !== 200) return false;

        try {
            return await response.json();
        }
        catch (e) {
            console.warn(`Language pack unreadable: ${newLocale}`);
            return false;
        }
    }

    static shellGenerationQuery() {
        // Static so scripts deferring translations can reuse it without a second copy of
        // the version string; the token is declared once on the document element.
        const generation = typeof document === 'object'
            ? document.documentElement?.dataset?.shellGeneration
            : undefined;
        return generation ? `?g=${encodeURIComponent(generation)}` : '';
    }

    static async translatePage() {
        document
            .querySelectorAll("[data-i18n-key]")
            .forEach(element => Localization.translateElement(element));
    }

    static async translateElement(element) {
        const key = element.getAttribute("data-i18n-key");
        const attrs = element.getAttribute("data-i18n-attrs").split(" ");

        attrs.forEach(attr => {
            if (attr === "text") {
                element.innerText = Localization.getTranslation(key);
            }
            else {
                element.setAttribute(attr, Localization.getTranslation(key, attr));
            }
        })
    }

    static getTranslationFromTranslationsObj(translationObj, key, attr) {
        let translation;
        try {
            const keys = key.split(".");

            for (let i = 0; i < keys.length - 1; i++) {
                // iterate into translation object until last layer
                translationObj = translationObj[keys[i]]
            }

            let lastKey = keys[keys.length - 1];

            if (attr) lastKey += "_" + attr;

            translation = translationObj[lastKey];

        } catch (e) {
            console.error(e);
        }

        if (!translation) {
            throw new Error(`Translation misses entry. Key: ${key} Attribute: ${attr}`);
        }

        return translation;
    }

    static addDataToTranslation(translation, data) {
        for (let j in data) {
            if (!translation.includes(`{{${j}}}`)) {
                throw new Error(`Translation misses data placeholder: ${j}`);
            }
            // Add data to translation
            translation = translation.replace(`{{${j}}}`, data[j]);
        }
        return translation;
    }

    static getMetadataTranslation(key) {
        // Page metadata is optional per bundle, so a missing entry is expected: it falls
        // back quietly instead of logging the missing-key warnings getTranslation() emits
        // for visible UI strings.
        const read = translations => key.split(".").reduce((node, part) => node?.[part], translations);
        const translation = read(Localization.translations) ?? read(Localization.translationsDefaultLocale);
        return typeof translation === "string" ? translation : undefined;
    }

    static getTranslation(key, attr = null, data = {}, useDefault = false) {
        let translationObj = useDefault
            ? Localization.translationsDefaultLocale
            : Localization.translations;

        let translation;

        try {
            translation = Localization.getTranslationFromTranslationsObj(translationObj, key, attr);
            translation = Localization.addDataToTranslation(translation, data);
        }
        catch (e) {
            // Log warnings and help calls
            console.warn(e);
            Localization.logTranslationMissingOrBroken(key, attr, data, useDefault);
            Localization.logHelpCallKey(key, attr);
            Localization.logHelpCall();

            if (useDefault || Localization.currentLocaleIsDefault()) {
                // Is default locale already
                // Use empty string as translation
                translation = ""
            }
            else {
                // Is not default locale yet
                // Get translation for default language with same arguments
                console.log(`Using default language ${Localization.defaultLocale.toUpperCase()} instead.`);
                translation = this.getTranslation(key, attr, data, true);
            }
        }

        return Localization.escapeHTML(translation);
    }

    static logTranslationMissingOrBroken(key, attr, data, useDefault) {
        let usedLocale = useDefault
            ? Localization.defaultLocale.toUpperCase()
            : Localization.locale.toUpperCase();

        // Placeholder names are safe to log; their values can be pairing keys or names.
        console.warn(`Missing or broken translation for language ${usedLocale}.\n`, 'key:', key, 'attr:', attr,
            'placeholders:', Object.keys(data));
    }

    static logHelpCall() {
        console.log("Contribute WispDrop translations: https://github.com/Vikrant-Aleph/WispDrop/blob/master/CONTRIBUTING.md");
    }

    static logHelpCallKey(key, attr) {
        let locale = Localization.locale.toLowerCase();

        let keyComplete = !attr || attr === "text"
            ? key
            : `${key}_${attr}`;

        console.warn(`Look up this key in upstream PairDrop translations: https://hosted.weblate.org/browse/pairdrop/pairdrop-spa/${locale}/?q=${keyComplete}`);
    }

    static escapeHTML(unsafeText) {
        let div = document.createElement('div');
        div.innerText = unsafeText;
        return div.innerHTML;
    }
}

// ==UserScript==
// @name         DC - Thème Color
// @namespace    Dreadcast
// @version      0.1.8
// @description  Personnalisation des couleurs et remplacement réel du premier lot d’assets de DreadCast.
// @match        https://www.dreadcast.net/Main*
// @match        https://www.dreadcast.eu/Main*
// @run-at       document-idle
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @connect      www.dreadcast.net
// @connect      dreadcast.net
// ==/UserScript==

(function () {
    'use strict';

    const APP = 'dctc';
    const STORAGE_KEY = 'DCThemeColor_UI_v016';

    const DEFAULT_THEME = {
        primary: '#95BB41',
        secondary: '#59663C',
        text: '#FFFFFF',
        background: '#1A1F16',
        border: '#000000',
        glow: '#FFFFFF'
    };

    const DEFAULT_STATE = {
        activeProfile: 'Défaut',
        profiles: {
            'Défaut': { ...DEFAULT_THEME }
        },
        activeTab: 'simple',
        applyToGame: false,
        assetsEnabled: false,
        assetColor: 'original',
        panelOpen: false,
        minimized: false,
        panelX: null,
        panelY: null,
        panelW: 460,
        panelH: 600
    };

    const ASSET_COLORS = [
        'original',
        'bleu',
        'rouge',
        'vert',
        'jaune',
        'rose',
        'violet'
    ];

    /*
     * Premier lot volontairement limité :
     * - sprite principal d'icônes
     * - icônes d'interface
     * - boutons d'action
     * - sprite de boutons
     *
     * URLs reprises du Thème Horny v1.3.2.
     */
    const ASSET_PACK_1 = {
        icones: {
            original: 'https://www.dreadcast.net/images/fr/design/icones/icones.png',
            bleu: 'https://i.imgur.com/HaymQfl.png',
            rouge: 'https://i.imgur.com/g49mhmd.png',
            vert: 'https://i.imgur.com/MD0K5Ll.png',
            jaune: 'https://i.imgur.com/F1aU0Ox.png',
            rose: 'https://i.imgur.com/n0cN9WW.png',
            violet: 'https://i.imgur.com/nlAx4Th.png'
        },
        interfaceIcons: {
            original: 'https://www.dreadcast.net/images/fr/design/fond_interface_icons.png',
            bleu: 'https://i.imgur.com/jqanDsD.png',
            rouge: 'https://i.imgur.com/jLfLzQm.png',
            vert: 'https://i.imgur.com/fhcOmFs.png',
            jaune: 'https://i.imgur.com/1KunNEY.png',
            rose: 'https://i.imgur.com/BLCLe7i.png',
            violet: 'https://i.imgur.com/83w7y9z.png'
        },
        btnActions: {
            original: 'https://www.dreadcast.net/images/fr/design/boutons/btn_actions.png',
            bleu: 'https://i.imgur.com/XrxBcDM.png',
            rouge: 'https://i.imgur.com/EDa9INM.png',
            vert: 'https://i.imgur.com/ckkRcJo.png',
            jaune: 'https://i.imgur.com/dBlOlHz.png',
            rose: 'https://i.imgur.com/NJJpXsJ.png',
            violet: 'https://i.imgur.com/TyjRkjU.png'
        },
        boutons: {
            original: 'https://www.dreadcast.net/images/fr/design/boutons/boutons.png',
            bleu: 'https://i.imgur.com/37plO9i.png',
            rouge: 'https://i.imgur.com/SKcf1aN.png',
            vert: 'https://i.imgur.com/iP4Z8Yx.png',
            jaune: 'https://i.imgur.com/ZVbIu46.png',
            rose: 'https://i.imgur.com/sXzwP7a.png',
            violet: 'https://i.imgur.com/SixjSFf.png'
        }
    };

    let state = loadState();
    let panel = null;
    let button = null;
    let gameStyle = null;
    let assetStyle = null;
    let assetObserver = null;
    let assetRefreshTimer = null;
    let assetReplacementGeneration = 0;
    const assetStylesheetTextCache = new Map();
    let toastTimer = null;

    function clone(value) {
        return JSON.parse(JSON.stringify(value));
    }

    function loadState() {
        try {
            const raw = GM_getValue(STORAGE_KEY, '');
            if (!raw) return clone(DEFAULT_STATE);

            const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
            const merged = {
                ...clone(DEFAULT_STATE),
                ...parsed,
                profiles: {
                    ...clone(DEFAULT_STATE.profiles),
                    ...(parsed.profiles || {})
                }
            };

            for (const [name, profile] of Object.entries(merged.profiles)) {
                merged.profiles[name] = {
                    ...DEFAULT_THEME,
                    ...profile
                };
            }

            if (!merged.profiles[merged.activeProfile]) {
                merged.activeProfile = Object.keys(merged.profiles)[0] || 'Défaut';
            }

            if (!ASSET_COLORS.includes(merged.assetColor)) {
                merged.assetColor = 'original';
            }

            return merged;
        } catch (error) {
            console.warn('[DC — Thème Color] Impossible de charger les réglages.', error);
            return clone(DEFAULT_STATE);
        }
    }

    function saveState() {
        GM_setValue(STORAGE_KEY, JSON.stringify(state));
    }

    function getTheme() {
        if (!state.profiles[state.activeProfile]) {
            state.profiles[state.activeProfile] = { ...DEFAULT_THEME };
        }
        return state.profiles[state.activeProfile];
    }

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }

    function normalizeHex(value) {
        return String(value || '').trim().toUpperCase();
    }

    function isValidHex(value) {
        return /^#(?:[0-9A-F]{3}|[0-9A-F]{4}|[0-9A-F]{6}|[0-9A-F]{8})$/i.test(
            String(value || '').trim()
        );
    }



    function normalizeURLPath(value, baseURL = window.location.href) {
        try {
            return new URL(String(value || '').trim(), baseURL).pathname;
        } catch (error) {
            return '';
        }
    }

    function selectedAssetColor() {
        return ASSET_COLORS.includes(state.assetColor)
            ? state.assetColor
            : 'original';
    }

    function getAssetURL(asset, color) {
        const selected = ASSET_COLORS.includes(color) ? color : 'original';
        return asset[selected] || asset.original;
    }

    function buildAssetReplacementMap(color = selectedAssetColor()) {
        const selected = ASSET_COLORS.includes(color) ? color : 'original';
        const replacements = new Map();

        Object.values(ASSET_PACK_1).forEach(asset => {
            const target = getAssetURL(asset, selected);

            Object.values(asset).forEach(url => {
                const path = normalizeURLPath(url);
                if (path) replacements.set(path, target);
            });
        });

        return replacements;
    }

    function replaceURLsInValue(value, replacements, baseURL = window.location.href) {
        const source = String(value || '');

        return source.replace(
            /url\(\s*(["']?)(.*?)\1\s*\)/gi,
            (fullMatch, quote, rawURL) => {
                try {
                    const absoluteURL = new URL(rawURL.trim(), baseURL);
                    const replacement = replacements.get(absoluteURL.pathname);

                    return replacement
                        ? `url("${replacement}")`
                        : fullMatch;
                } catch (error) {
                    return fullMatch;
                }
            }
        );
    }

    function replaceDirectImageURL(value, replacements, baseURL = window.location.href) {
        const source = String(value || '').trim();

        try {
            const absoluteURL = new URL(source, baseURL);
            return replacements.get(absoluteURL.pathname) || source;
        } catch (error) {
            return source;
        }
    }

    function ensureAssetStyle() {
        if (assetStyle && document.contains(assetStyle)) return assetStyle;

        assetStyle = document.createElement('style');
        assetStyle.id = `${APP}-asset-style`;
        (document.head || document.documentElement).appendChild(assetStyle);

        return assetStyle;
    }

    function collectAssetOverridesFromRules(
        rules,
        replacements,
        output,
        baseURL = window.location.href
    ) {
        Array.from(rules || []).forEach(rule => {
            try {
                if (rule.cssRules) {
                    collectAssetOverridesFromRules(
                        rule.cssRules,
                        replacements,
                        output,
                        baseURL
                    );
                    return;
                }

                if (!rule.selectorText || !rule.style) return;

                const declarations = [];

                Array.from(rule.style).forEach(property => {
                    const currentValue = rule.style.getPropertyValue(property);
                    if (!currentValue || !/url\(/i.test(currentValue)) return;

                    const replacedValue = replaceURLsInValue(
                        currentValue,
                        replacements,
                        baseURL
                    );

                    if (replacedValue === currentValue) return;

                    const priority = rule.style.getPropertyPriority(property);

                    declarations.push(
                        `${property}:${replacedValue}${priority ? ' !important' : ''};`
                    );
                });

                if (declarations.length) {
                    output.push(
                        `${rule.selectorText}{${declarations.join('')}}`
                    );
                }
            } catch (error) {
                // Une règle atypique ne doit jamais interrompre le script.
            }
        });
    }

    function fetchStylesheetText(url) {
        if (assetStylesheetTextCache.has(url)) {
            return Promise.resolve(assetStylesheetTextCache.get(url));
        }

        return new Promise((resolve, reject) => {
            GM_xmlhttpRequest({
                method: 'GET',
                url,

                onload(response) {
                    if (
                        response.status >= 200
                        && response.status < 300
                    ) {
                        assetStylesheetTextCache.set(
                            url,
                            response.responseText
                        );

                        resolve(response.responseText);
                    } else {
                        reject(
                            new Error(`CSS ${response.status} : ${url}`)
                        );
                    }
                },

                onerror() {
                    reject(
                        new Error(`CSS inaccessible : ${url}`)
                    );
                }
            });
        });
    }

    function absolutizeCSSURLs(cssText, stylesheetURL) {
        return String(cssText || '').replace(
            /url\(\s*(["']?)(.*?)\1\s*\)/gi,
            (fullMatch, quote, rawURL) => {
                const value = rawURL.trim();

                if (
                    !value
                    || value.startsWith('data:')
                    || value.startsWith('blob:')
                    || value.startsWith('#')
                ) {
                    return fullMatch;
                }

                try {
                    return `url("${new URL(value, stylesheetURL).href}")`;
                } catch (error) {
                    return fullMatch;
                }
            }
        );
    }

    function collectOverridesFromText(
        cssText,
        stylesheetURL,
        replacements,
        output
    ) {
        const temporaryStyle = document.createElement('style');

        temporaryStyle.media = 'not all';
        temporaryStyle.dataset.dctcTemporary = 'true';
        temporaryStyle.textContent = absolutizeCSSURLs(
            cssText,
            stylesheetURL
        );

        (document.head || document.documentElement)
            .appendChild(temporaryStyle);

        try {
            collectAssetOverridesFromRules(
                temporaryStyle.sheet?.cssRules,
                replacements,
                output,
                stylesheetURL
            );
        } finally {
            temporaryStyle.remove();
        }
    }

    function replaceAssetURLsInElement(element, replacements) {
        if (!(element instanceof Element)) return;

        if (
            element.tagName === 'IMG'
            || (
                element.tagName === 'INPUT'
                && element.type === 'image'
            )
        ) {
            const currentSrc = element.getAttribute('src') || '';
            const nextSrc = replaceDirectImageURL(
                currentSrc,
                replacements
            );

            if (nextSrc !== currentSrc) {
                element.setAttribute('src', nextSrc);
            }
        }

        if (element.hasAttribute('style')) {
            const currentStyle = element.getAttribute('style') || '';
            const nextStyle = replaceURLsInValue(
                currentStyle,
                replacements
            );

            if (nextStyle !== currentStyle) {
                element.setAttribute('style', nextStyle);
            }
        }
    }

    function extractImageURLs(
        value,
        baseURL = window.location.href
    ) {
        const urls = [];
        const source = String(value || '');

        source.replace(
            /url\(\s*(["']?)(.*?)\1\s*\)/gi,
            (fullMatch, quote, rawURL) => {
                try {
                    urls.push(
                        new URL(
                            rawURL.trim(),
                            baseURL
                        ).href
                    );
                } catch (error) {
                    // URL invalide : ignorée.
                }

                return fullMatch;
            }
        );

        return urls;
    }

    function applyComputedAssetReplacements(replacements) {
        let replacedElements = 0;

        document.querySelectorAll('*').forEach(element => {
            if (!(element instanceof Element)) return;

            let computed;

            try {
                computed = getComputedStyle(element);
            } catch (error) {
                return;
            }

            const currentBackgroundImage = computed.backgroundImage;

            if (
                !currentBackgroundImage
                || currentBackgroundImage === 'none'
            ) {
                return;
            }

            const imageURLs = extractImageURLs(currentBackgroundImage);
            let nextBackgroundImage = currentBackgroundImage;

            imageURLs.forEach(imageURL => {
                const path = normalizeURLPath(imageURL);
                const replacement = replacements.get(path);

                if (!replacement) return;

                nextBackgroundImage = nextBackgroundImage
                    .split(imageURL)
                    .join(replacement);
            });

            if (
                nextBackgroundImage === currentBackgroundImage
            ) {
                return;
            }

            /*
             * On remplace uniquement background-image.
             * Taille, position et découpage des sprites restent natifs.
             */
            element.style.setProperty(
                'background-image',
                nextBackgroundImage,
                'important'
            );

            replacedElements += 1;
        });

        return replacedElements;
    }

    async function applyNativeAssetReplacements(
        color = selectedAssetColor()
    ) {
        const generation = ++assetReplacementGeneration;
        const replacements = buildAssetReplacementMap(color);
        const overrides = [];
        const inaccessibleStylesheets = [];

        Array.from(document.styleSheets || []).forEach(sheet => {
            const owner = sheet.ownerNode;

            if (
                owner?.id === `${APP}-asset-style`
                || owner?.dataset?.dctcTemporary === 'true'
            ) {
                return;
            }

            try {
                collectAssetOverridesFromRules(
                    sheet.cssRules,
                    replacements,
                    overrides,
                    sheet.href || window.location.href
                );
            } catch (error) {
                if (sheet.href) {
                    inaccessibleStylesheets.push(sheet.href);
                }
            }
        });

        const uniqueStylesheets = [
            ...new Set(inaccessibleStylesheets)
        ];

        await Promise.all(
            uniqueStylesheets.map(async stylesheetURL => {
                try {
                    const cssText = await fetchStylesheetText(
                        stylesheetURL
                    );

                    collectOverridesFromText(
                        cssText,
                        stylesheetURL,
                        replacements,
                        overrides
                    );
                } catch (error) {
                    console.warn(
                        '[DC — Thème Color]',
                        error.message
                    );
                }
            })
        );

        if (generation !== assetReplacementGeneration) return;

        ensureAssetStyle().textContent = overrides.join('\n');

        document
            .querySelectorAll('[style], img[src], input[type="image"][src]')
            .forEach(element => {
                replaceAssetURLsInElement(
                    element,
                    replacements
                );
            });

        const computedReplacements =
            applyComputedAssetReplacements(replacements);

        console.info(
            `[DC — Thème Color] Assets "${color}" : `
            + `${overrides.length} règles CSS, `
            + `${computedReplacements} éléments calculés remplacés.`
        );
    }

    function scheduleAssetRefresh(
        color = selectedAssetColor()
    ) {
        clearTimeout(assetRefreshTimer);

        assetRefreshTimer = setTimeout(() => {
            applyNativeAssetReplacements(color)
                .catch(error => {
                    console.error(
                        '[DC — Thème Color] Remplacement assets impossible :',
                        error
                    );
                });
        }, 100);
    }

    function startAssetObserver() {
        if (assetObserver) return;

        assetObserver = new MutationObserver(() => {
            if (!state.assetsEnabled) return;
            scheduleAssetRefresh();
        });

        assetObserver.observe(
            document.documentElement,
            {
                childList: true,
                subtree: true,
                attributes: true,
                attributeFilter: ['style', 'src']
            }
        );
    }

    function stopAssetObserver() {
        if (!assetObserver) return;

        assetObserver.disconnect();
        assetObserver = null;
    }

    async function restoreOriginalAssets() {
        stopAssetObserver();

        try {
            await applyNativeAssetReplacements('original');
        } catch (error) {
            console.warn(
                '[DC — Thème Color] Restauration des assets natifs incomplète :',
                error
            );
        }

        if (assetStyle) {
            assetStyle.textContent = '';
        }
    }

    function applyAssets() {
        if (!state.assetsEnabled) {
            restoreOriginalAssets()
                .finally(updateAssetUI);

            return;
        }

        applyNativeAssetReplacements()
            .then(() => {
                startAssetObserver();
                updateAssetUI();
            })
            .catch(error => {
                console.error(
                    '[DC — Thème Color] Assets :',
                    error
                );

                updateAssetUI();
            });
    }

    function updateAssetUI() {
        const toggle = document.getElementById(
            `${APP}-assets-toggle`
        );

        const select = document.getElementById(
            `${APP}-assets-color`
        );

        const status = document.getElementById(
            `${APP}-assets-status`
        );

        if (toggle) {
            toggle.textContent = state.assetsEnabled
                ? 'Désactiver les assets colorés'
                : 'Activer les assets colorés';

            toggle.classList.toggle(
                `${APP}-on`,
                !!state.assetsEnabled
            );
        }

        if (select) {
            select.value = selectedAssetColor();
            select.disabled = false;
        }

        if (status) {
            status.textContent = state.assetsEnabled
                ? `Lot 1 actif · couleur : ${selectedAssetColor()}`
                : 'Lot 1 inactif · les images natives de Dreadcast sont conservées.';
        }
    }

    function ensureGameStyle() {
        if (gameStyle && document.contains(gameStyle)) return gameStyle;

        gameStyle = document.createElement('style');
        gameStyle.id = `${APP}-game-style`;
        document.head.appendChild(gameStyle);
        return gameStyle;
    }

    function clearGameAccent() {
        if (gameStyle) {
            gameStyle.textContent = '';
        }
    }

    function applyGameAccent() {
        if (!state.applyToGame) {
            clearGameAccent();
            updateApplyButton();
            return;
        }

        const t = getTheme();
        const style = ensureGameStyle();

        /*
         * Couche volontairement limitée :
         * - aucune image / aucun background-image
         * - aucun display / position / taille
         * - aucune règle touchant au loader
         * - uniquement couleurs, bordures et lueurs
         */
        style.textContent = `
            /* Barre supérieure / accents */
            #bandeau ul.menus > li:not(.separator),
            #bandeau ul.menus > li:not(.separator) > a,
            #bandeau ul.menus > li:not(.separator) .link {
                color: ${t.primary} !important;
                border-color: ${t.primary} !important;
            }

            #bandeau ul.menus > li:not(.separator):hover,
            #bandeau ul.menus > li:not(.separator):hover > a,
            #bandeau ul.menus > li:not(.separator):hover .link {
                color: ${t.text} !important;
                text-shadow: 0 0 6px ${t.glow} !important;
            }

            /* Panneaux / conteneurs : couleur uniquement, jamais le layout */
            #zone_gauche .contenu,
            #zone_droite .contenu,
            #zone_gauche .content,
            #zone_droite .content,
            #zone_gauche .inside,
            #zone_droite .inside,
            #chatContent {
                background-color: ${t.background} !important;
                color: ${t.text} !important;
            }

            #zone_gauche > div,
            #zone_droite > div,
            #chatContent,
            #chat_preview,
            .conteneur,
            .conteneur_principal,
            .zone_contenu {
                border-color: ${t.border} !important;
            }

            /* Titres */
            #zone_gauche h1, #zone_gauche h2, #zone_gauche h3,
            #zone_gauche .title, #zone_gauche .titre,
            #zone_droite h1, #zone_droite h2, #zone_droite h3,
            #zone_droite .title, #zone_droite .titre {
                color: ${t.primary} !important;
                border-color: ${t.primary} !important;
                text-shadow: 0 0 5px ${t.glow} !important;
            }

            /* Champs / boutons */
            #zone_gauche button, #zone_droite button,
            #zone_gauche input[type="button"], #zone_droite input[type="button"],
            #zone_gauche input[type="submit"], #zone_droite input[type="submit"],
            #zone_gauche select, #zone_droite select,
            #zone_gauche input[type="text"], #zone_droite input[type="text"],
            #zone_gauche input[type="number"], #zone_droite input[type="number"],
            #zone_gauche input[type="search"], #zone_droite input[type="search"],
            #zone_gauche textarea, #zone_droite textarea {
                border-color: ${t.primary} !important;
                background-color: ${t.secondary} !important;
                color: ${t.text} !important;
            }

            #zone_gauche input::placeholder, #zone_droite input::placeholder,
            #zone_gauche textarea::placeholder, #zone_droite textarea::placeholder {
                color: ${t.text} !important;
                opacity: .55 !important;
            }

            #zone_gauche button:hover, #zone_droite button:hover,
            #zone_gauche input[type="button"]:hover, #zone_droite input[type="button"]:hover,
            #zone_gauche input[type="submit"]:hover, #zone_droite input[type="submit"]:hover {
                border-color: ${t.glow} !important;
                box-shadow: 0 0 6px ${t.glow} !important;
            }

            #zone_gauche .link:hover, #zone_droite .link:hover,
            #zone_gauche a:hover, #zone_droite a:hover {
                color: ${t.primary} !important;
                text-shadow: 0 0 5px ${t.glow} !important;
            }
        `;

        updateApplyButton();
    }

    function updateApplyButton() {
        const applyButton = document.getElementById(`${APP}-apply-game`);
        const status = document.getElementById(`${APP}-game-status`);

        if (applyButton) {
            applyButton.textContent = state.applyToGame
                ? 'Retirer les couleurs de Dreadcast'
                : 'Appliquer les couleurs à Dreadcast';

            applyButton.classList.toggle(`${APP}-on`, !!state.applyToGame);
        }

        if (status) {
            status.textContent = state.applyToGame
                ? 'Couleurs Dreadcast actives : accents, panneaux, titres et champs.'
                : 'Couleurs Dreadcast inactives : seul l’aperçu local est modifié.';
        }
    }

    function toast(message) {
        let el = document.getElementById(`${APP}-toast`);

        if (!el) {
            el = document.createElement('div');
            el.id = `${APP}-toast`;
            document.body.appendChild(el);
        }

        el.textContent = message;
        el.classList.add(`${APP}-show`);

        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
            el.classList.remove(`${APP}-show`);
        }, 1700);
    }

    function injectStyles() {
        if (document.getElementById(`${APP}-style`)) return;

        const style = document.createElement('style');
        style.id = `${APP}-style`;
        style.textContent = `
#${APP}-button{
position:fixed;
right:16px;
bottom:230px;
z-index:2147483500;
width:42px;
height:30px;
padding:0;
border:1px solid #4A96B8;
background:#111A20;
color:#DDEAF0;
font:bold 12px Arial,sans-serif;
cursor:pointer;
}

#${APP}-panel{
position:fixed;
z-index:2147483501;
display:none;
flex-direction:column;
width:460px;
height:600px;
min-width:350px;
min-height:260px;
max-width:calc(100vw - 20px);
max-height:calc(100vh - 20px);
resize:both;
overflow:hidden;
background:#0C1014;
border:1px solid #4A96B8;
box-shadow:0 0 24px rgba(0,0,0,.85);
color:#DDEAF0;
font:13px Arial,sans-serif;
}

#${APP}-panel.${APP}-open{display:flex;}
#${APP}-panel.${APP}-minimized{
height:38px!important;
min-height:38px!important;
resize:none;
}

#${APP}-panel *{box-sizing:border-box;}

#${APP}-head{
flex:0 0 38px;
display:flex;
align-items:center;
gap:7px;
padding:0 9px;
background:linear-gradient(#18232B,#0B1115);
border-bottom:1px solid #356A82;
cursor:move;
user-select:none;
}

#${APP}-head strong{
flex:1;
color:#77D7FF;
}

#${APP}-head button{
width:28px;
height:25px;
padding:0;
}

#${APP}-content{
flex:1;
min-height:0;
display:flex;
flex-direction:column;
}

#${APP}-panel.${APP}-minimized #${APP}-content{
display:none;
}

#${APP}-tabs{
display:grid;
grid-template-columns:repeat(3,1fr);
height:36px;
background:#101820;
border-bottom:1px solid #263D49;
}

#${APP}-tabs button{
border:0;
border-right:1px solid #263D49;
background:transparent;
color:#8198A3;
cursor:pointer;
}

#${APP}-tabs button.${APP}-active{
color:#F0FBFF;
background:#182832;
box-shadow:inset 0 -2px 0 #49BFE9;
}

#${APP}-pages{
flex:1;
min-height:0;
overflow:auto;
padding:12px;
}

.${APP}-page{display:none;}
.${APP}-page.${APP}-page-active{display:block;}

#${APP}-panel button{
color:#E7F8FE;
background:#142630;
border:1px solid #3B7B97;
cursor:pointer;
padding:6px 8px;
}

#${APP}-panel button:hover{
background:#1A4A5D;
}

#${APP}-panel button.${APP}-danger{
background:#351818;
border-color:#8D4141;
}

#${APP}-panel button.${APP}-on{
background:#173727;
border-color:#53BC80;
color:#BDF1D0;
}

#${APP}-panel h3{
margin:3px 0 10px;
color:#72CFF2;
font-size:13px;
text-transform:uppercase;
}

.${APP}-field{
margin:9px 0;
}

.${APP}-field label{
display:block;
margin-bottom:4px;
color:#9BB8C5;
font-size:11px;
text-transform:uppercase;
}

.${APP}-field input,
.${APP}-field select{
width:100%;
padding:7px;
background:#111A20;
color:#EDF9FD;
border:1px solid #355363;
outline:none;
}

.${APP}-field input:focus,
.${APP}-field select:focus{
border-color:#49BFE9;
}

.${APP}-invalid{
border-color:#D65A5A!important;
box-shadow:0 0 4px rgba(214,90,90,.35);
}

.${APP}-colors{
display:grid;
grid-template-columns:1fr 1fr;
gap:8px;
}

.${APP}-colors .${APP}-field{
margin:0;
}

.${APP}-row{
display:flex;
align-items:center;
gap:7px;
}

.${APP}-grow{
flex:1;
min-width:0;
}

.${APP}-hint{
color:#78929E;
font-size:11px;
line-height:1.4;
margin:7px 0;
}

#${APP}-preview-wrap{
margin-top:14px;
padding:10px;
border:1px solid #314A57;
background:#080B0D;
}

#${APP}-preview{
padding:14px;
border:1px solid;
box-shadow:0 0 12px;
transition:.15s ease;
}

#${APP}-preview-title{
font-weight:bold;
margin-bottom:8px;
}

#${APP}-preview-button{
display:inline-block;
padding:6px 10px;
border:1px solid;
margin-top:8px;
}

#${APP}-toast{
position:fixed;
right:16px;
bottom:272px;
z-index:2147483647;
padding:8px 11px;
background:#0B1115;
color:#E7F8FE;
border:1px solid #3F9FC5;
box-shadow:0 0 12px #000;
opacity:0;
transform:translateY(6px);
pointer-events:none;
transition:.18s ease;
}

#${APP}-toast.${APP}-show{
opacity:1;
transform:translateY(0);
}

.${APP}-status{
padding:8px;
margin-bottom:10px;
background:#101820;
border-left:3px solid #4E7E93;
color:#B8CCD5;
}
`;
        document.head.appendChild(style);
    }

    function makeHexField(key, label) {
        return `
<div class="${APP}-field">
<label>${escapeHtml(label)}</label>
<input
type="text"
maxlength="9"
spellcheck="false"
data-theme-key="${escapeHtml(key)}"
value="${escapeHtml(getTheme()[key])}"
>
</div>`;
    }

    function buildPanel() {
        if (panel) return;

        panel = document.createElement('div');
        panel.id = `${APP}-panel`;

        panel.innerHTML = `
<div id="${APP}-head">
<strong>DC — Thème Color</strong>
<span style="font-size:11px;color:#728A96">v0.1.8 ASSETS ENGINE</span>
<button id="${APP}-min" type="button" title="Réduire">—</button>
<button id="${APP}-close" type="button" title="Fermer">×</button>
</div>

<div id="${APP}-content">
<div id="${APP}-tabs">
<button data-tab="simple" class="${APP}-active">Simple</button>
<button data-tab="advanced">Avancé</button>
<button data-tab="profiles">Profils</button>
</div>

<div id="${APP}-pages">

<section id="${APP}-page-simple" class="${APP}-page ${APP}-page-active">

<div class="${APP}-status" id="${APP}-game-status">
Couleurs Dreadcast inactives : seul l’aperçu local est modifié.
</div>

<div class="${APP}-row" style="margin-bottom:10px">
<button id="${APP}-apply-game" class="${APP}-grow" type="button">
Appliquer les couleurs à Dreadcast
</button>
</div>

<div class="${APP}-hint">
Cette étape recolore uniquement des éléments sûrs : accents, fonds de panneaux, titres, champs et boutons.
Aucune image, aucun asset, aucune taille ni position ne sont modifiés.
</div>

<h3>Couleurs</h3>

<div class="${APP}-colors">
${makeHexField('primary','Principale')}
${makeHexField('secondary','Secondaire')}
${makeHexField('text','Texte')}
${makeHexField('background','Fond')}
${makeHexField('border','Bordure')}
${makeHexField('glow','Éclat / néon')}
</div>

<div class="${APP}-hint">
Saisie manuelle uniquement : #RGB, #RGBA, #RRGGBB ou #RRGGBBAA.
</div>

<h3 style="margin-top:16px">Assets colorés · Lot 1</h3>

<div class="${APP}-status" id="${APP}-assets-status">
Lot 1 inactif · les images natives de Dreadcast sont conservées.
</div>

<div class="${APP}-field">
<label>Couleur des assets</label>
<select id="${APP}-assets-color">
<option value="original">Original</option>
<option value="bleu">Bleu</option>
<option value="rouge">Rouge</option>
<option value="vert">Vert</option>
<option value="jaune">Jaune</option>
<option value="rose">Rose</option>
<option value="violet">Violet</option>
</select>
</div>

<div class="${APP}-row">
<button id="${APP}-assets-toggle" class="${APP}-grow" type="button">
Activer les assets colorés
</button>
</div>

<div class="${APP}-hint">
Test limité aux sprites d’icônes, icônes d’interface et boutons.
Cette version lit aussi les feuilles CSS natives et les background-image réellement calculés.
</div>

<div id="${APP}-preview-wrap">
<div class="${APP}-hint">Aperçu local</div>
<div id="${APP}-preview">
<div id="${APP}-preview-title">Interface Dreadcast</div>
<div>Exemple de texte et de panneau coloré.</div>
<div id="${APP}-preview-button">Bouton exemple</div>
</div>
</div>

</section>

<section id="${APP}-page-advanced" class="${APP}-page">

<h3>Avancé</h3>

<div class="${APP}-field">
<label>Intensité du néon</label>
<input id="${APP}-glow-power" type="range" min="0" max="30" step="1" value="12">
</div>

<div class="${APP}-field">
<label>Police d'aperçu</label>
<select id="${APP}-font">
<option value="Arial, sans-serif">Arial</option>
<option value="Verdana, sans-serif">Verdana</option>
<option value="'Trebuchet MS', sans-serif">Trebuchet MS</option>
<option value="Consolas, monospace">Consolas</option>
<option value="'Courier New', monospace">Courier New</option>
</select>
</div>

<div class="${APP}-hint">
Ces options servent seulement à valider l'ergonomie du panneau pour l'instant.
</div>

</section>

<section id="${APP}-page-profiles" class="${APP}-page">

<h3>Profils</h3>

<div class="${APP}-field">
<label>Profil actif</label>
<select id="${APP}-profile-list"></select>
</div>

<div class="${APP}-row">
<button id="${APP}-profile-new" class="${APP}-grow">Nouveau</button>
<button id="${APP}-profile-duplicate">Dupliquer</button>
</div>

<div class="${APP}-row" style="margin-top:7px">
<button id="${APP}-profile-rename" class="${APP}-grow">Renommer</button>
<button id="${APP}-profile-delete" class="${APP}-danger">Supprimer</button>
</div>

<div class="${APP}-row" style="margin-top:12px">
<button id="${APP}-reset" class="${APP}-grow">Réinitialiser le profil</button>
</div>

<div class="${APP}-hint">
Les profils sont stockés localement via Tampermonkey.
</div>

</section>

</div>
</div>
`;

        document.body.appendChild(panel);

        bindPanel();
        makeDraggable();
        makeResizePersistent();
        updateUI();
    }

    function bindPanel() {
        document.getElementById(`${APP}-close`).addEventListener('click', closePanel);

        document.getElementById(`${APP}-min`).addEventListener('click', () => {
            state.minimized = !state.minimized;
            saveState();
            updateUI();
        });

        document.getElementById(`${APP}-apply-game`).addEventListener('click', () => {
            state.applyToGame = !state.applyToGame;
            saveState();
            applyGameAccent();

            toast(
                state.applyToGame
                    ? 'Couleurs appliquées à Dreadcast.'
                    : 'Couleurs retirées de Dreadcast.'
            );
        });

        document.getElementById(`${APP}-assets-toggle`).addEventListener('click', () => {
            state.assetsEnabled = !state.assetsEnabled;
            saveState();
            applyAssets();

            toast(
                state.assetsEnabled
                    ? 'Assets colorés activés.'
                    : 'Assets natifs restaurés.'
            );
        });

        document.getElementById(`${APP}-assets-color`).addEventListener('change', event => {
            const value = event.target.value;

            state.assetColor = ASSET_COLORS.includes(value)
                ? value
                : 'original';

            saveState();

            if (state.assetsEnabled) {
                applyNativeAssetReplacements()
                    .then(() => {
                        startAssetObserver();
                        updateAssetUI();
                        toast(`Assets : ${state.assetColor}.`);
                    })
                    .catch(error => {
                        console.error(
                            '[DC — Thème Color] Changement couleur assets :',
                            error
                        );
                    });
            } else {
                updateAssetUI();
            }
        });

        document.querySelectorAll(`#${APP}-tabs button`).forEach(button => {
            button.addEventListener('click', () => {
                state.activeTab = button.dataset.tab;
                saveState();
                updateUI();
            });
        });

        panel.querySelectorAll('[data-theme-key]').forEach(input => {
            input.addEventListener('input', () => {
                const key = input.dataset.themeKey;
                const value = normalizeHex(input.value);
                const valid = isValidHex(value);

                input.classList.toggle(`${APP}-invalid`, !valid);

                if (!valid) return;

                input.value = value;
                getTheme()[key] = value;
                saveState();
                renderPreview();
                applyGameAccent();
            });

            input.addEventListener('blur', () => {
                const key = input.dataset.themeKey;

                if (!isValidHex(input.value)) {
                    input.value = getTheme()[key];
                    input.classList.remove(`${APP}-invalid`);
                    toast('Couleur invalide.');
                }
            });
        });

        document.getElementById(`${APP}-glow-power`).addEventListener('input', renderPreview);
        document.getElementById(`${APP}-font`).addEventListener('change', renderPreview);

        document.getElementById(`${APP}-profile-list`).addEventListener('change', event => {
            state.activeProfile = event.target.value;
            saveState();
            updateUI();
            applyGameAccent();
            toast(`Profil « ${state.activeProfile} » chargé.`);
        });

        document.getElementById(`${APP}-profile-new`).addEventListener('click', () => {
            createProfile(false);
        });

        document.getElementById(`${APP}-profile-duplicate`).addEventListener('click', () => {
            createProfile(true);
        });

        document.getElementById(`${APP}-profile-rename`).addEventListener('click', renameProfile);
        document.getElementById(`${APP}-profile-delete`).addEventListener('click', deleteProfile);

        document.getElementById(`${APP}-reset`).addEventListener('click', () => {
            if (!confirm(`Réinitialiser le profil « ${state.activeProfile} » ?`)) return;

            state.profiles[state.activeProfile] = { ...DEFAULT_THEME };
            saveState();
            updateUI();
            applyGameAccent();
            toast('Profil réinitialisé.');
        });
    }

    function renderPreview() {
        const preview = document.getElementById(`${APP}-preview`);
        const title = document.getElementById(`${APP}-preview-title`);
        const sampleButton = document.getElementById(`${APP}-preview-button`);

        if (!preview || !title || !sampleButton) return;

        const t = getTheme();
        const glowPower = Number(document.getElementById(`${APP}-glow-power`)?.value || 12);
        const font = document.getElementById(`${APP}-font`)?.value || 'Arial, sans-serif';

        preview.style.background = t.background;
        preview.style.color = t.text;
        preview.style.borderColor = t.primary;
        preview.style.boxShadow = `0 0 ${glowPower}px ${t.glow}`;
        preview.style.fontFamily = font;

        title.style.color = t.primary;

        sampleButton.style.background = t.secondary;
        sampleButton.style.color = t.text;
        sampleButton.style.borderColor = t.primary;
        sampleButton.style.boxShadow = `0 0 ${Math.round(glowPower / 2)}px ${t.glow}`;
    }

    function updateUI() {
        if (!panel) return;

        panel.classList.toggle(`${APP}-minimized`, !!state.minimized);

        document.getElementById(`${APP}-min`).textContent =
            state.minimized ? '□' : '—';

        document.querySelectorAll(`#${APP}-tabs button`).forEach(button => {
            button.classList.toggle(
                `${APP}-active`,
                button.dataset.tab === state.activeTab
            );
        });

        document.querySelectorAll(`.${APP}-page`).forEach(page => {
            page.classList.toggle(
                `${APP}-page-active`,
                page.id === `${APP}-page-${state.activeTab}`
            );
        });

        const theme = getTheme();

        panel.querySelectorAll('[data-theme-key]').forEach(input => {
            input.value = theme[input.dataset.themeKey];
            input.classList.remove(`${APP}-invalid`);
        });

        const list = document.getElementById(`${APP}-profile-list`);

        list.innerHTML = Object.keys(state.profiles)
            .sort((a, b) => a.localeCompare(b, 'fr'))
            .map(name => (
                `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`
            ))
            .join('');

        list.value = state.activeProfile;

        applyPanelGeometry();
        renderPreview();
        updateApplyButton();
        updateAssetUI();
    }

    function createProfile(copyCurrent) {
        const suggestion = copyCurrent
            ? `${state.activeProfile} - copie`
            : '';

        const name = prompt(
            copyCurrent ? 'Nom de la copie :' : 'Nom du nouveau profil :',
            suggestion
        );

        if (!name) return;

        const clean = name.trim();

        if (!clean || state.profiles[clean]) {
            toast('Nom invalide ou déjà utilisé.');
            return;
        }

        state.profiles[clean] = copyCurrent
            ? clone(getTheme())
            : { ...DEFAULT_THEME };

        state.activeProfile = clean;

        saveState();
        updateUI();
        applyGameAccent();
        toast(`Profil « ${clean} » créé.`);
    }

    function renameProfile() {
        const oldName = state.activeProfile;
        const name = prompt('Nouveau nom :', oldName);

        if (!name) return;

        const clean = name.trim();

        if (!clean || clean === oldName) return;

        if (state.profiles[clean]) {
            toast('Ce nom existe déjà.');
            return;
        }

        state.profiles[clean] = state.profiles[oldName];
        delete state.profiles[oldName];

        state.activeProfile = clean;

        saveState();
        updateUI();
        applyGameAccent();
        toast('Profil renommé.');
    }

    function deleteProfile() {
        if (Object.keys(state.profiles).length <= 1) {
            toast('Il faut conserver au moins un profil.');
            return;
        }

        const name = state.activeProfile;

        if (!confirm(`Supprimer « ${name} » ?`)) return;

        delete state.profiles[name];
        state.activeProfile = Object.keys(state.profiles)[0];

        saveState();
        updateUI();
        applyGameAccent();
        toast('Profil supprimé.');
    }

    function applyPanelGeometry() {
        if (!panel) return;

        panel.style.width = `${Math.max(350, Number(state.panelW) || 460)}px`;

        if (!state.minimized) {
            panel.style.height = `${Math.max(260, Number(state.panelH) || 600)}px`;
        }

        if (
            Number.isFinite(state.panelX)
            && Number.isFinite(state.panelY)
        ) {
            panel.style.left =
                `${Math.max(0, Math.min(state.panelX, window.innerWidth - 80))}px`;

            panel.style.top =
                `${Math.max(0, Math.min(state.panelY, window.innerHeight - 40))}px`;

            panel.style.right = 'auto';
            panel.style.bottom = 'auto';
        } else {
            panel.style.right = '65px';
            panel.style.bottom = '95px';
            panel.style.left = 'auto';
            panel.style.top = 'auto';
        }
    }

    function makeDraggable() {
        const head = document.getElementById(`${APP}-head`);

        let dragging = false;
        let dx = 0;
        let dy = 0;

        head.addEventListener('mousedown', event => {
            if (event.target.closest('button')) return;

            const rect = panel.getBoundingClientRect();

            dragging = true;
            dx = event.clientX - rect.left;
            dy = event.clientY - rect.top;

            event.preventDefault();
        });

        window.addEventListener('mousemove', event => {
            if (!dragging) return;

            const x = Math.max(
                0,
                Math.min(event.clientX - dx, window.innerWidth - 80)
            );

            const y = Math.max(
                0,
                Math.min(event.clientY - dy, window.innerHeight - 40)
            );

            panel.style.left = `${x}px`;
            panel.style.top = `${y}px`;
            panel.style.right = 'auto';
            panel.style.bottom = 'auto';

            state.panelX = x;
            state.panelY = y;
        });

        window.addEventListener('mouseup', () => {
            if (!dragging) return;

            dragging = false;
            saveState();
        });
    }

    function makeResizePersistent() {
        if (!window.ResizeObserver) return;

        const observer = new ResizeObserver(() => {
            if (
                !panel
                || state.minimized
                || !panel.classList.contains(`${APP}-open`)
            ) {
                return;
            }

            const rect = panel.getBoundingClientRect();

            if (rect.width >= 350 && rect.height >= 260) {
                state.panelW = Math.round(rect.width);
                state.panelH = Math.round(rect.height);
                saveState();
            }
        });

        observer.observe(panel);
    }

    function openPanel() {
        panel.classList.add(`${APP}-open`);
        state.panelOpen = true;

        saveState();
        updateUI();
    }

    function closePanel() {
        panel.classList.remove(`${APP}-open`);
        state.panelOpen = false;

        saveState();
    }

    function togglePanel() {
        if (panel.classList.contains(`${APP}-open`)) {
            closePanel();
        } else {
            openPanel();
        }
    }

    function boot() {
        injectStyles();
        buildPanel();

        button = document.createElement('button');
        button.id = `${APP}-button`;
        button.type = 'button';
        button.textContent = 'TC';
        button.title = 'DC — Thème Color';
        button.addEventListener('click', togglePanel);

        document.body.appendChild(button);

        if (state.panelOpen) {
            openPanel();
        }

        applyGameAccent();
        applyAssets();

        window.addEventListener('resize', applyPanelGeometry);

        console.log('[DC — Thème Color] v0.1.8 ASSETS ENGINE chargé.');
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, { once: true });
    } else {
        boot();
    }
})();

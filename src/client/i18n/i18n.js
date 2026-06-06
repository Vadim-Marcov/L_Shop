import { translations } from './translations.js';

const LANG_COOKIE_NAME = 'user_lang';
const SESSION_KEY = 'lang_session_active';

function getBrowserLanguage() {
    const lang = navigator.language || navigator.userLanguage;
    return lang && lang.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}

function getCookie(name) {
    const match = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return match ? decodeURIComponent(match[1]) : null;
}

function setSessionCookie(name, value) {
    document.cookie = name + '=' + encodeURIComponent(value) + '; path=/; samesite=lax';
}

function deleteCookie(name) {
    document.cookie = name + '=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; samesite=lax';
}

function getCountryByTimezone() {
    try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const tzLower = tz.toLowerCase();
        if (tzLower.includes('minsk') || tzLower.includes('belarus')) return 'Беларусь';
        if (tzLower.includes('moscow') || tzLower.includes('st_petersburg') || tzLower.includes('volgograd') || tzLower.includes('yekaterinburg') || tzLower.includes('novosibirsk') || tzLower.includes('krasnoyarsk') || tzLower.includes('irkutsk') || tzLower.includes('vladivostok')) return 'Россия';
        if (tzLower.includes('almaty') || tzLower.includes('astana') || tzLower.includes('kazakhstan')) return 'Казахстан';
        if (tzLower.includes('kyiv') || tzLower.includes('kiev') || tzLower.includes('ukraine')) return 'Украина';
        if (tzLower.includes('warsaw') || tzLower.includes('poland')) return 'Польша';
        if (tzLower.includes('london') || tzLower.includes('britain') || tzLower.includes('united_kingdom')) return 'Великобритания';
        if (tzLower.includes('berlin') || tzLower.includes('germany') || tzLower.includes('frankfurt')) return 'Германия';
        if (tzLower.includes('new_york') || tzLower.includes('los_angeles') || tzLower.includes('chicago') || tzLower.includes('denver') || tzLower.includes('phoenix')) return 'США';
        if (tzLower.includes('paris') || tzLower.includes('france')) return 'Франция';
        if (tzLower.includes('tokyo') || tzLower.includes('japan')) return 'Япония';
        if (tzLower.includes('beijing') || tzLower.includes('shanghai') || tzLower.includes('china')) return 'Китай';
        if (tzLower.includes('tashkent')) return 'Узбекистан';
        if (tzLower.includes('baku')) return 'Азербайджан';
        if (tzLower.includes('tbilisi')) return 'Грузия';
        if (tzLower.includes('yerevan')) return 'Армения';
        if (tzLower.includes('bishkek')) return 'Кыргызстан';
        if (tzLower.includes('dushanbe')) return 'Таджикистан';
        if (tzLower.includes('ashgabat')) return 'Туркменистан';
        if (tzLower.includes('riga')) return 'Латвия';
        if (tzLower.includes('vilnius')) return 'Литва';
        if (tzLower.includes('tallinn')) return 'Эстония';
    } catch (e) {}
    return 'Неизвестно';
}

function isNewSession() {
    try {
        if (!sessionStorage.getItem(SESSION_KEY)) {
            sessionStorage.setItem(SESSION_KEY, '1');
            return true;
        }
        return false;
    } catch (e) {
        return true;
    }
}

let currentLang = 'en';
let currentCountry = 'Other';
let onLanguageChanged = null;

export function initLanguage(callback) {
    onLanguageChanged = callback;
    const newSession = isNewSession();
    const saved = getCookie(LANG_COOKIE_NAME);

    if (saved && translations[saved] && !newSession) {
        currentLang = saved;
        currentCountry = getCountryByTimezone();
        return { lang: currentLang, country: currentCountry, detected: false };
    }

    if (saved && newSession) {
        deleteCookie(LANG_COOKIE_NAME);
    }

    const browserLang = getBrowserLanguage();
    currentLang = browserLang;
    currentCountry = getCountryByTimezone();
    return { lang: currentLang, country: currentCountry, detected: true };
}

export function confirmLanguage() {
    setSessionCookie(LANG_COOKIE_NAME, currentLang);
}

export function switchLanguage(lang) {
    if (!translations[lang]) return;
    currentLang = lang;
    setSessionCookie(LANG_COOKIE_NAME, lang);
    if (onLanguageChanged) {
        onLanguageChanged(lang);
    }
}

export function t(key) {
    const dict = translations[currentLang] || translations['en'];
    return dict[key] || key;
}

export function getCurrentLang() {
    return currentLang;
}

export function getCurrentCountry() {
    return currentCountry;
}

// TwinStudio translations (renderer). The catalogues are plain scripts in assets/i18n/<code>.js, generated from the
// JSON files beside them, that fill window.TWINSTUDIO_I18N; this file never fetches, evals or writes HTML.
// Markup:  data-i18n="key" sets textContent; data-i18n-placeholder, data-i18n-aria-label and data-i18n-title set
// those attributes. Scripts: I18N.t('key', { name }) with {name} placeholders. A missing key falls back to English.
(() => {
  const root = typeof window === 'object' ? window : globalThis;
  const catalogues = root.TWINSTUDIO_I18N ?? (root.TWINSTUDIO_I18N = {});
  // Each language in its own name, in the order of the Language menu.
  const languages = Object.freeze([
    ['en', 'English'], ['ar', 'العربية'], ['de', 'Deutsch'], ['ka', 'ქართული'], ['fr', 'Français'], ['it', 'Italiano'],
    ['ja', '日本語'], ['zh-CN', '简体中文'], ['zh-TW', '繁體中文'], ['ru', 'Русский'], ['ko', '한국어'], ['cs', 'Čeština'],
    ['es', 'Español'], ['vi', 'Tiếng Việt'], ['pt', 'Português'], ['tr', 'Türkçe'], ['th', 'ไทย'], ['et', 'Eesti'],
  ].map((entry) => Object.freeze(entry)));
  const codes = Object.freeze(languages.map(([code]) => code));
  const rtl = new Set(['ar']);

  // The closest supported language for an OS locale such as "ar-SA", "zh-Hant-HK" or "pt_BR". English otherwise.
  // languages.mjs in the main process does the same; test/i18n.test.mjs checks that they agree.
  function systemLanguage(locale) {
    const tag = typeof locale === 'string' ? locale.trim().replace(/_/g, '-').toLowerCase() : '';
    const [base, ...rest] = tag.split('-');
    if (base === 'zh') return rest.some((part) => ['hant', 'tw', 'hk', 'mo'].includes(part)) ? 'zh-TW' : 'zh-CN';
    return codes.find((code) => code === base) ?? 'en';
  }
  const resolve = (preference, locale) => (preference === 'system' || !codes.includes(preference) ? systemLanguage(locale) : preference);

  let lang = 'en';
  const fill = (text, vars) => (vars ? text.replace(/\{(\w+)\}/g, (match, name) => (Object.hasOwn(vars, name) ? String(vars[name]) : match)) : text);
  function t(key, vars) {
    const text = catalogues[lang]?.[key] ?? catalogues.en?.[key];
    return typeof text === 'string' ? fill(text, vars) : key;
  }
  // Numbers and dates follow the language, with Western digits everywhere so sizes, codes and widths read the same.
  const locale = () => (lang === 'ar' ? 'ar-u-nu-latn' : lang);
  const number = (value) => Number(value).toLocaleString(locale());
  const date = (value) => new Date(value).toLocaleString(locale());

  const attributes = [['i18nPlaceholder', 'placeholder'], ['i18nAriaLabel', 'aria-label'], ['i18nTitle', 'title']];
  function apply(scope = root.document) {
    if (!scope?.querySelectorAll) return;
    for (const node of scope.querySelectorAll('[data-i18n]')) {
      const text = t(node.dataset.i18n);
      if (node.textContent !== text) node.textContent = text;
    }
    for (const [data, attribute] of attributes) {
      const selector = '[data-' + data.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase()) + ']';
      for (const node of scope.querySelectorAll(selector)) node.setAttribute(attribute, t(node.dataset[data]));
    }
  }

  // Sets the language of the whole window: <html lang dir>, every marked element, and a change event for scripts.
  function set(code) {
    const next = codes.includes(code) ? code : 'en';
    const changed = next !== lang;
    lang = next;
    const html = root.document?.documentElement;
    if (html) {
      html.lang = lang;
      html.dir = rtl.has(lang) ? 'rtl' : 'ltr';
      apply();
    }
    try { root.localStorage?.setItem('twinstudio-language', lang); } catch {}
    if (changed && root.document) root.document.dispatchEvent(new CustomEvent('twinstudio:language', { detail: { lang } }));
    return lang;
  }

  // Messages from the main process arrive in English. A message that matches an English catalogue entry under
  // "error." is shown in the current language, with its {values} carried over; anything else stays as it came.
  let patterns;
  const quote = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function errorPatterns() {
    if (patterns) return patterns;
    patterns = Object.entries(catalogues.en ?? {}).filter(([key, text]) => key.startsWith('error.') && !/^error\.E[A-Z]+$/.test(key) && typeof text === 'string')
      .map(([key, text]) => {
        const names = [...text.matchAll(/\{(\w+)\}/g)].map(([, name]) => name);
        const source = text.split(/\{\w+\}/).map(quote).join('(.+?)');
        return { key, names, literal: text.replace(/\{\w+\}/g, '').length, whole: new RegExp('^' + source + '$', 's'), start: new RegExp('^' + source + ' (?=\\S)', 's') };
      })
      .sort((a, b) => b.literal - a.literal);
    return patterns;
  }
  function translateMatch(pattern, match) {
    const vars = {};
    pattern.names.forEach((name, index) => { vars[name] = match[index + 1]; });
    if (vars.name === catalogues.en?.['builder.localName']) vars.name = t('builder.localName');
    return t(pattern.key, vars);
  }
  function error(message) {
    const text = String(message ?? '');
    if (lang === 'en' || !text) return text;
    for (const pattern of errorPatterns()) {
      const match = text.match(pattern.whole);
      if (match) return translateMatch(pattern, match);
    }
    // Several sentences from main joined by spaces, such as a settings notice and the name of its backup copy.
    for (const pattern of errorPatterns()) {
      const match = text.match(pattern.start);
      if (match) return translateMatch(pattern, match) + ' ' + error(text.slice(match[0].length));
    }
    // An untranslated message (often REA's own English words) inside a right-to-left window is isolated, so its
    // full stop and any path stay at its own end instead of jumping to the other side of the Arabic line.
    return rtl.has(lang) && /[A-Za-z]/.test(text) ? '⁨' + text + '⁩' : text;
  }

  root.I18N = Object.freeze({
    t, apply, set, error, resolve, systemLanguage, number, date, languages, codes,
    get lang() { return lang; },
    get dir() { return rtl.has(lang) ? 'rtl' : 'ltr'; },
  });

  // First paint uses the language chosen last time; studio.js confirms it from the saved settings.
  let cached;
  try { cached = root.localStorage?.getItem('twinstudio-language'); } catch {}
  if (root.document) set(codes.includes(cached) ? cached : 'en');
})();

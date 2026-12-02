import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rmdir, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import { catalogueScript } from '../i18n-build.mjs';
import { dialogText, isLanguagePreference, languageCodes, resolveLanguage, systemLanguage } from '../languages.mjs';

const folder = new URL('../assets/i18n/', import.meta.url);
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const codes = ['en', 'ar', 'de', 'ka', 'fr', 'it', 'ja', 'zh-CN', 'zh-TW', 'ru', 'ko', 'cs', 'es', 'vi', 'pt', 'tr', 'th', 'et'];
const catalogues = Object.fromEntries(await Promise.all(codes.map(async (code) => [code, JSON.parse(await readFile(new URL(code + '.json', folder), 'utf8'))])));
const en = catalogues.en;
const placeholders = (text) => [...new Set([...text.matchAll(/\{(\w+)\}/g)].map(([match]) => match))].sort();

// assets/i18n.js as the window runs it, in a context with the catalogues and no document.
async function loadRenderer() {
  const window = { TWINSTUDIO_I18N: structuredClone(catalogues) };
  vm.runInNewContext(await read('../assets/i18n.js'), { window, globalThis: window });
  return window.I18N;
}

test('every catalogue has exactly the English keys, keeps every placeholder, and has no empty text', () => {
  assert.deepEqual(languageCodes, codes);
  const keys = Object.keys(en);
  assert.ok(keys.length > 300, 'en.json holds the renderer text');
  for (const code of codes) {
    const catalogue = catalogues[code];
    assert.deepEqual(Object.keys(catalogue).filter((key) => !Object.hasOwn(en, key)), [], code + ' has extra keys');
    assert.deepEqual(keys.filter((key) => !Object.hasOwn(catalogue, key)), [], code + ' is missing keys');
    for (const key of keys) {
      assert.equal(typeof catalogue[key], 'string', code + ' ' + key);
      assert.ok(catalogue[key].trim(), code + ' ' + key + ' is empty');
      assert.deepEqual(placeholders(catalogue[key]), placeholders(en[key]), code + ' ' + key + ' placeholders');
    }
  }
});

test('the generated catalogue scripts match their JSON, and the window loads all of them before its own scripts', async () => {
  const files = (await readdir(folder)).filter((name) => name.endsWith('.json')).map((name) => name.slice(0, -5)).sort();
  assert.deepEqual(files, [...codes].sort());
  for (const code of codes) assert.equal(await readFile(new URL(code + '.js', folder), 'utf8'), catalogueScript(code, catalogues[code]), code + '.js is stale: run npm run i18n');
  const html = await read('../index.html');
  const scripts = [...html.matchAll(/<script src="([^"]+)" defer><\/script>/g)].map(([, src]) => src);
  assert.deepEqual(scripts, [...codes.map((code) => 'assets/i18n/' + code + '.js'), 'assets/i18n.js', 'assets/shortcuts.js', 'assets/help.js', 'studio.js', 'assets/ui.js']);
  assert.ok((await read('../package-windows.mjs')).includes("'languages.mjs'"));
});

test('the Language menu lists the 18 languages in their own names, matching the renderer and main lists', async () => {
  const I18N = await loadRenderer();
  assert.deepEqual([...I18N.codes], codes);
  const html = await read('../index.html');
  const menu = html.slice(html.indexOf('<select id="studio-language"'), html.indexOf('</select>', html.indexOf('<select id="studio-language"')));
  const options = [...menu.matchAll(/<option value="([^"]+)"[^>]*>([^<]+)<\/option>/g)].map(([, value, label]) => [value, label]);
  assert.deepEqual(options[0][0], 'system');
  assert.deepEqual(options.slice(1), JSON.parse(JSON.stringify(I18N.languages)));
  assert.deepEqual(JSON.parse(JSON.stringify(I18N.languages.map(([, name]) => name))), ['English', 'العربية', 'Deutsch', 'ქართული', 'Français', 'Italiano', '日本語', '简体中文', '繁體中文', 'Русский', '한국어', 'Čeština', 'Español', 'Tiếng Việt', 'Português', 'Türkçe', 'ไทย', 'Eesti']);
});

test('main accepts the 18 codes and System and refuses anything else', () => {
  for (const code of [...codes, 'system']) assert.equal(isLanguagePreference(code), true, code);
  for (const value of ['xx', 'EN', 'zh', 'pt-BR', 'ar-SA', '', null, undefined, 1, {}]) assert.equal(isLanguagePreference(value), false, String(value));
});

test('System maps the OS locale to the closest language, the same way in main and in the window', async () => {
  const I18N = await loadRenderer();
  const cases = { 'ar-SA': 'ar', ar: 'ar', 'zh-HK': 'zh-TW', 'zh-TW': 'zh-TW', 'zh-Hant': 'zh-TW', 'zh-Hant-HK': 'zh-TW', 'zh-MO': 'zh-TW', 'zh-CN': 'zh-CN', 'zh-Hans': 'zh-CN', zh: 'zh-CN', 'zh-SG': 'zh-CN',
    'pt-BR': 'pt', 'pt-PT': 'pt', pt_BR: 'pt', 'fr-CA': 'fr', 'de-AT': 'de', 'ka-GE': 'ka', 'et-EE': 'et', 'en-US': 'en', 'en-GB': 'en', xx: 'en', 'xx-YY': 'en', '': 'en', undefined: 'en' };
  for (const [locale, expected] of Object.entries(cases)) {
    const input = locale === 'undefined' ? undefined : locale;
    assert.equal(systemLanguage(input), expected, 'main ' + locale);
    assert.equal(I18N.systemLanguage(input), expected, 'window ' + locale);
    assert.equal(resolveLanguage('system', input), expected);
    assert.equal(I18N.resolve('system', input), expected);
  }
  assert.equal(resolveLanguage('ja', 'ar-SA'), 'ja');
  assert.equal(I18N.resolve('ja', 'ar-SA'), 'ja');
});

test('the window falls back to English, fills placeholders, and translates known main-process errors', async () => {
  const I18N = await loadRenderer();
  assert.equal(I18N.lang, 'en');
  assert.equal(I18N.t('builder.localOption', { model: 'qwen' }), 'qwen (local)');
  assert.equal(I18N.set('ar'), 'ar');
  assert.equal(I18N.dir, 'rtl');
  assert.equal(I18N.t('nav.settings'), 'الإعدادات');
  assert.equal(I18N.t('no.such.key'), 'no.such.key');
  const window = { TWINSTUDIO_I18N: structuredClone(catalogues) };
  delete window.TWINSTUDIO_I18N.ar['nav.help'];
  vm.runInNewContext(await read('../assets/i18n.js'), { window, globalThis: window });
  window.I18N.set('ar');
  assert.equal(window.I18N.t('nav.help'), en['nav.help'], 'a missing key falls back to English');
  assert.equal(I18N.error('Study canceled.'), catalogues.ar['error.studyCanceled']);
  assert.equal(I18N.error('The website could not be opened (ERR_NAME_NOT_RESOLVED).'), catalogues.ar['error.siteOpen'].replace('{code}', 'ERR_NAME_NOT_RESOLVED'));
  assert.equal(I18N.error('The project list "C:\\Data\\twinstudio-briefs.json" is damaged and cannot be read. TwinStudio left the file unchanged. Repair or move that file, or choose another folder in Settings.'),
    catalogues.ar['error.damagedList'].replace('{path}', 'C:\\Data\\twinstudio-briefs.json'));
  assert.equal(I18N.error('TwinStudio could not read its settings file. Local only is on, and settings that could not be recovered were reset. A copy was kept as settings.json.bad-1.'),
    catalogues.ar['error.settingsReset'] + ' ' + catalogues.ar['error.settingsCopy'].replace('{file}', 'settings.json.bad-1'));
  assert.equal(I18N.error('The local AI builder sent no data for 2 minutes, so the build was stopped. Your brief is saved.'),
    catalogues.ar['error.timeout'].replace('{name}', catalogues.ar['builder.localName']).replace('{minutes}', '2'));
  assert.equal(I18N.error('The local server returned HTTP 503.'), catalogues.ar['error.localHttp'].replace('{status}', '503'));
  assert.equal(I18N.error('OpenAI returned HTTP 429.'), catalogues.ar['error.builderHttp'].replace('{name}', 'OpenAI').replace('{status}', '429'));
  // Untranslated English inside the right-to-left window is isolated so its full stop stays at its own end.
  assert.equal(I18N.error('Something nobody planned for.'), '⁨Something nobody planned for.⁩');
  I18N.set('de');
  assert.equal(I18N.error('Local only is on. Choose a local builder or change Privacy settings.'), catalogues.de['error.localOnly']);
  I18N.set('en');
  assert.equal(I18N.error('Study canceled.'), 'Study canceled.');
});

test('every error the main process throws that the window maps has its English text in en.json', async () => {
  const sources = (await Promise.all(['../main.mjs', '../study-website.mjs', '../website.mjs', '../build-project.mjs', '../inspect.mjs', '../build-queue.mjs', '../ai-detect.mjs', '../ask-change.mjs'].map(read))).join('\n');
  const thrown = [...sources.matchAll(/new (?:Syntax)?Error\('([^']+)'\)/g)].map(([, text]) => text);
  const english = new Set(Object.entries(en).filter(([key]) => key.startsWith('error.')).map(([, text]) => text));
  const internal = new Set(['Unrecognized window.', 'Invalid update check.', 'Invalid project folder setting.', 'Invalid input type.', 'Invalid privacy settings.', 'Invalid builder settings.', 'Invalid local builder identifier.',
    'Not found', 'not available in this version', 'not a public HTTPS address', 'scroll timed out', 'An attached image changed while being read.', 'Only a saved Website project can hold a website study.', 'Choose a saved website study.',
    // Settings → Engines offers only the cards it lists; another name comes only from a tampered window.
    'Pick a graphics card from the list.',
    // Replaced in main by the full message before it reaches the window.
    'Build canceled.']);
  const unmapped = thrown.filter((text) => !english.has(text) && !internal.has(text));
  assert.deepEqual(unmapped, [], 'add these to en.json as error.* or to the internal list');
});

test('native dialog strings exist in English and Arabic, and other languages use English', () => {
  for (const key of Object.keys(dialogText('en'))) assert.equal(typeof dialogText('ar')[key], typeof dialogText('en')[key], key);
  assert.equal(dialogText('ja'), dialogText('en'));
  assert.match(dialogText('en').consentStudy('1,200', false, 2), /website study digest \(1,200 characters\) and 2 screenshots from that study/);
  assert.match(dialogText('ar').consentMessage('OpenAI'), /OpenAI/);
});

test('index.html has no visible text without a catalogue key, and no data-ar attributes remain', async () => {
  const html = await read('../index.html');
  assert.doesNotMatch(html, /data-ar=/);
  assert.doesNotMatch(html, /\sstyle=|<script>|\son[a-z]+="/i, 'the content policy allows no inline styles, scripts or handlers');
  // Brand and product names, language self-names, and the tokens of the decorative code sample.
  const ignore = new Set(['TwinStudio', 'Windows', 'macOS', 'Linux', 'Android', 'iOS', 'OpenAI', 'Anthropic', 'Gemini', 'NVIDIA', 'OpenRouter', 'https://your-site.example',
    'format', '(input) {', 'return', '"ok"', ': true,', '"lines"', ...['English', 'العربية', 'Deutsch', 'ქართული', 'Français', 'Italiano', '日本語', '简体中文', '繁體中文', 'Русский', '한국어', 'Čeština', 'Español', 'Tiếng Việt', 'Português', 'Türkçe', 'ไทย', 'Eesti']]);
  const voids = new Set(['meta', 'link', 'img', 'input', 'br', 'hr', 'source']);
  const stack = [];
  const missing = [];
  const keys = [];
  for (const [, comment, closing, tag, attributes, text] of html.matchAll(/(<!--[\s\S]*?-->|<!doctype[^>]*>)|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>'"])*)>|([^<]+)/g)) {
    if (comment) continue;
    if (tag) {
      const name = tag.toLowerCase();
      if (closing) {
        const index = stack.map(({ name: open }) => open).lastIndexOf(name);
        if (index !== -1) stack.length = index;
      } else if (!voids.has(name) && !attributes.trim().endsWith('/')) stack.push({ name, attributes });
      for (const [, key] of attributes.matchAll(/data-i18n(?:-placeholder|-aria-label|-title)?="([^"]+)"/g)) keys.push(key);
      continue;
    }
    const value = text.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&').trim();
    if (!value || !/\p{L}/u.test(value) || ignore.has(value)) continue;
    if (stack.some(({ name }) => ['title', 'script', 'style'].includes(name))) continue;
    const parent = stack.at(-1);
    const key = parent?.attributes.match(/data-i18n="([^"]+)"/)?.[1];
    if (!key) missing.push(value.slice(0, 60));
    else assert.equal(value, en[key], 'the markup text of ' + key + ' matches en.json');
  }
  assert.deepEqual(missing, []);
  for (const key of keys) assert.ok(Object.hasOwn(en, key), 'index.html uses ' + key + ', which en.json lacks');
});

test('renderer scripts stay within the content policy', async () => {
  for (const file of ['../studio.js', '../assets/ui.js', '../assets/i18n.js', '../assets/shortcuts.js', '../assets/help.js']) {
    const source = await read(file);
    assert.doesNotMatch(source, /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function\(/, file);
  }
});

// The backend with a stand-in for Electron, as in project-storage.test.mjs, to check the saved language.
test('the Language choice is saved for every supported code and anything else is refused', async () => {
  const main = new URL('../main.mjs', import.meta.url);
  const source = await readFile(main, 'utf8');
  const dir = await mkdtemp(join(tmpdir(), 'twinstudio-i18n-'));
  const handlers = new Map();
  const contents = { setWindowOpenHandler() {}, on() {}, session: { setPermissionRequestHandler() {} } };
  let ready;
  globalThis.twinStudioTestElectron = {
    app: { getPath: () => dir, getLocale: () => 'ar-SA', requestSingleInstanceLock: () => true, whenReady: () => Promise.resolve(), on() {}, quit() {} },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    dialog: { showErrorBox: (_title, message) => { throw new Error(message); } },
    safeStorage: {},
    BrowserWindow: class { webContents = contents; async loadFile() { ready(); } },
  };
  const adapter = 'data:text/javascript,' + encodeURIComponent('export const { app, ipcMain, dialog, BrowserWindow, safeStorage, session, nativeImage, shell } = globalThis.twinStudioTestElectron;') + '#' + encodeURIComponent(dir);
  const moduleSource = source.replace("from 'electron'", "from '" + adapter + "'")
    .replace(/from '\.\/([^']+)'/g, (_match, file) => "from '" + new URL(file, main).href + "'")
    .replaceAll('import.meta.url', JSON.stringify(main.href));
  const page = new URL('../index.html', import.meta.url).href;
  const invoke = (name, ...args) => handlers.get(name)({ sender: contents, senderFrame: { url: page } }, ...args);
  try {
    const loaded = new Promise((resolve) => { ready = resolve; });
    await import('data:text/javascript,' + encodeURIComponent(moduleSource) + '#i18n');
    await loaded;
    const first = await invoke('preferences');
    assert.equal(first.language, 'system');
    assert.equal(first.systemLanguage, 'ar-SA');
    for (const code of [...codes, 'system']) assert.equal((await invoke('save-preferences', { language: code })).language, code);
    for (const value of ['xx', 'zh', 'AR', 42]) await assert.rejects(invoke('save-preferences', { language: value }), /supported language/);
    assert.equal((await invoke('preferences')).language, 'system');
  } finally {
    delete globalThis.twinStudioTestElectron;
    for (const name of ['settings.json', 'settings.json.pending']) await unlink(join(dir, name)).catch((error) => { if (error.code !== 'ENOENT') throw error; });
    await rmdir(dir);
  }
});

test('starter pages are Arabic and right-to-left for an Arabic brief, and English otherwise', async () => {
  const { buildStarter, starterLanguage } = await import('../build-project.mjs');
  assert.equal(starterLanguage({ name: 'مسار', prompt: 'اصنع لعبة ذاكرة' }), 'ar');
  assert.equal(starterLanguage({ name: 'Signal', prompt: 'Make a memory game for مسار' }), 'en');
  assert.equal(starterLanguage({ name: 'Signal', prompt: 'Make a memory game for مسار', appLanguage: 'ar' }), 'ar');
  assert.equal(starterLanguage({ name: 'Signal', prompt: 'Make a memory game', appLanguage: 'ar' }), 'en');
  const arabic = buildStarter({ name: 'مسار', prompt: 'اصنع لعبة ذاكرة', kind: 'game' });
  assert.match(arabic, /<html lang="ar" dir="rtl">/);
  assert.match(arabic, /شمال/);
  assert.doesNotMatch(arabic, />North</);
  const english = buildStarter({ name: 'Signal', prompt: 'Make a memory game', kind: 'game' });
  assert.match(english, /<html lang="en" dir="ltr">/);
  assert.match(english, /const directions = \["North","East","South","West"\]/);
  assert.match(await read('../build-project.mjs'), /Write the page in the language of the brief, and use dir="rtl" on the html element when that language is Arabic\./);
});

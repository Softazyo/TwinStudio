// Help (sections, search, visual guide), the first-run tour and its tourSeen setting.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const codes = ['en', 'ar', 'de', 'ka', 'fr', 'it', 'ja', 'zh-CN', 'zh-TW', 'ru', 'ko', 'cs', 'es', 'vi', 'pt', 'tr', 'th', 'et'];
const catalogues = Object.fromEntries(await Promise.all(codes.map(async (code) => [code, JSON.parse(await read('../assets/i18n/' + code + '.json'))])));
const en = catalogues.en;
const html = await read('../index.html');
const block = (start) => {
  const from = html.indexOf(start);
  assert.ok(from >= 0, start + ' is in index.html');
  return html.slice(from, html.indexOf('</dialog>', from) + '</dialog>'.length);
};
const helpHtml = block('<dialog id="help"');
const tourHtml = block('<dialog id="tour"');
const tourRow = html.slice(html.indexOf('id="tour-setting-label"') - 200, html.indexOf('id="tour-again"') + 200);
const keysIn = (markup) => [...new Set([...markup.matchAll(/data-i18n(?:-placeholder|-aria-label|-title)?="([^"]+)"/g)].map(([, key]) => key))];

// assets/help.js as the window runs it.
async function loadHelp() {
  const window = {};
  vm.runInNewContext(await read('../assets/help.js'), { window, globalThis: window });
  return window.TwinHelp;
}

// New keys may equal English only where the word is the same in that language.
const sameAsEnglish = { de: ['help.s.plugins', 'help.s.feedback'], fr: ['help.s.plugins'], it: ['help.s.feedback'], es: ['help.s.plugins'], pt: ['help.s.plugins'] };

test('every key of the Help window, the guide and the tour is in all 18 catalogues, and the new ones are translated', () => {
  const keys = keysIn(helpHtml + tourHtml + tourRow);
  assert.ok(keys.length > 150, 'the Help window, guide and tour are marked for translation');
  const scriptKeys = ['help.found', 'help.noMatch', 'tour.count', 'error.tourSeen'];
  for (const code of codes) {
    for (const key of [...keys, ...scriptKeys]) assert.equal(typeof catalogues[code][key], 'string', code + ' has ' + key);
  }
  // The new keys; the Help title and the Feedback section's keys were translated before.
  const older = new Set(['help.title', 'help.feedback', 'help.bug', 'help.feature']);
  const fresh = [...keys, ...scriptKeys].filter((key) => (/^(help|tour)\./.test(key) && !older.has(key)) || key === 'error.tourSeen');
  for (const code of codes.filter((code) => code !== 'en')) {
    const same = fresh.filter((key) => catalogues[code][key] === en[key]);
    assert.deepEqual(same, sameAsEnglish[code] ?? [], code + ': new keys left in English');
  }
  assert.equal(Object.hasOwn(en, 'help.faq'), false, 'the old FAQ heading is gone');
  // The Arabic text keeps the technical names in Latin letters.
  for (const name of ['REA', 'Ghidra', 'MCP', 'SHA-256', 'HTML']) assert.ok(Object.keys(catalogues.ar).some((key) => key.startsWith('help.') && catalogues.ar[key].includes(name)), 'Arabic keeps ' + name);
  assert.match(catalogues.ar['help.inspect.engines.q'], /الأنظمة/, 'Engines is «الأنظمة» in Arabic');
});

test('Help has 14 sections and 35 to 45 questions, each with an answer', () => {
  const buttons = [...helpHtml.matchAll(/<button type="button" data-help-section="([^"]+)" aria-controls="([^"]+)"/g)];
  const sections = [...helpHtml.matchAll(/<section id="(help-[a-z]+)" class="help-section/g)].map(([, id]) => id);
  assert.equal(buttons.length, 14);
  assert.deepEqual(buttons.map(([, id]) => id), sections, 'one button for each section, in order');
  for (const [, id, controls] of buttons) assert.equal(id, controls);
  assert.deepEqual(sections.slice(-2), ['help-guide', 'help-feedback']);
  const questions = [...helpHtml.matchAll(/<details class="help-q" id="([^"]+)"><summary data-i18n="([^"]+)\.q">([^<]+)<\/summary><p data-i18n="([^"]+)\.a">([^<]+)<\/p><\/details>/g)];
  assert.equal(questions.length, helpHtml.split('<details').length - 1, 'every question has the same shape');
  assert.ok(questions.length >= 35 && questions.length <= 50, questions.length + ' questions');
  assert.equal(new Set(questions.map(([, id]) => id)).size, questions.length, 'question ids are unique');
  for (const [, , q, , a, answer] of questions) {
    assert.equal(q, a, 'question and answer belong together');
    assert.ok(en[q + '.q'] && en[q + '.a'], q);
    const sentences = answer.split(/(?<=[.!?])\s+(?=[A-Z])/).length;
    assert.ok(sentences >= 1 && sentences <= 6, q + ' is a short answer');
  }
  // The Feedback section still works as before.
  for (const id of ['feedback', 'help-status', 'feedback-description']) assert.match(helpHtml, new RegExp('id="' + id + '"'));
  assert.match(helpHtml, /data-feedback="bug"/);
  assert.match(helpHtml, /data-feedback="feature"/);
  assert.match(helpHtml, /<input type="search" id="help-search"/);
});

test('the visual guide is drawn in the window: the flow, a numbered map, and the two pairs of cards', () => {
  const guide = helpHtml.slice(helpHtml.indexOf('<section id="help-guide"'), helpHtml.indexOf('<section id="help-feedback"'));
  assert.equal([...guide.matchAll(/<li class="guide-step">/g)].length, 5);
  for (const key of ['pp.rail.study', 'pp.rail.build', 'help.guide.flow.compare', 'refine.run', 'pp.rail.ready', 'pp.composer.label', 'help.guide.flow.keep']) assert.match(guide, new RegExp('data-i18n="' + key.replace(/\./g, '\\.') + '"'));
  assert.match(guide, /<svg class="guide-map-art" viewBox="0 0 320 200" role="img" aria-label="[^"]+" data-i18n-aria-label="help\.guide\.mapAria" aria-describedby="help-guide-map-legend">/);
  assert.deepEqual([...guide.matchAll(/<text [^>]*>(\d)<\/text>/g)].map(([, n]) => n), ['1', '2', '3', '4', '5', '6']);
  assert.equal([...guide.matchAll(/data-i18n="help\.guide\.map\.\d"/g)].length, 6);
  assert.deepEqual([...guide.matchAll(/data-guide-card="([a-z]+)"/g)].map(([, kind]) => kind), ['clean', 'deep', 'simple', 'advanced']);
  assert.doesNotMatch(guide, /<img|https?:\/\/|<image/, 'no external images');
  return read('../studio.css').then((css) => {
    assert.match(css, /\[dir=rtl\] \.guide-step \+ \.guide-step::before/, 'the flow arrows turn in Arabic');
    assert.match(css, /\[dir=rtl\] \.guide-arrow,\[dir=rtl\] \.tour-arrow/, 'the arrows mirror in Arabic');
    assert.match(css, /\[dir=rtl\] \.guide-map-art \{ transform:scaleX\(-1\); \}/, 'the map mirrors');
    assert.match(css, /\[dir=rtl\] \.guide-map-art text \{ transform:scaleX\(-1\)/, 'its digits stay readable');
  });
});

test('the search filter matches question and answer text, ignores case and accents, and works in Arabic', async () => {
  const help = await loadHelp();
  const ids = [...helpHtml.matchAll(/<details class="help-q" id="([^"]+)"><summary data-i18n="([^"]+)\.q">/g)].map(([, id, key]) => ({ id, key }));
  const entries = (code) => ids.map(({ id, key }) => ({ id, question: catalogues[code][key + '.q'], answer: catalogues[code][key + '.a'] }));
  assert.equal(help.helpMatches(entries('en'), ''), null, 'an empty box is no search');
  assert.equal(help.helpMatches(entries('en'), '   '), null);
  const keep = help.helpMatches(entries('en'), 'KEEP discard');
  assert.ok(keep.includes('help-q-change-review'), 'every word, any case');
  assert.ok(help.helpMatches(entries('en'), 'ctx-size').includes('help-q-trouble-context'), 'answer text is searched');
  assert.ok(help.helpMatches(entries('en'), 'ghidra').includes('help-q-trouble-ghidra'));
  assert.deepEqual(help.helpMatches(entries('en'), 'zebra crossing'), [], 'no match is an empty list');
  assert.equal(help.foldText('Éléments Ñandú İstanbul'), 'elements nandu istanbul', 'accents and case');
  // Arabic: plain words, and the same words written with short vowels or another hamza.
  const arabic = entries('ar');
  const clean = help.helpMatches(arabic, 'الغرفة النظيفة');
  assert.ok(clean.includes('help-q-study-modes'), 'Skimmed in Arabic');
  assert.deepEqual(help.helpMatches(arabic, 'الغُرفة النَّظيفة'), clean, 'short vowels are ignored');
  assert.ok(help.helpMatches(arabic, 'الاضافات').includes('help-q-plugins-what'), 'a bare alef finds «الإضافات»');
  assert.ok(help.helpMatches(arabic, 'Ghidra').includes('help-q-trouble-ghidra'), 'Latin names inside Arabic text');
  assert.deepEqual(help.helpMatches(arabic, 'كلمةغيرموجودة'), []);
  assert.equal(help.foldText('مُسْوَدَّة ـــ إضافة'), help.foldText('مسوده اضافه'));
});

test('tourSeen: the tour shows for fresh settings, closing it saves true, and only a boolean is accepted', () => withBackend(async ({ invoke, boot, folder }) => {
  const help = await loadHelp();
  const fresh = await invoke('preferences');
  assert.equal(fresh.tourSeen, false);
  assert.equal(help.tourShouldShow(fresh), true, 'a fresh install sees the tour');
  assert.equal(help.tourShouldShow({}), true, 'settings from before the tour see it too');
  for (const tourSeen of ['yes', 1, null, {}, 'true']) await assert.rejects(invoke('save-preferences', { tourSeen }), /Choose whether the welcome tour was seen/);
  const saved = await invoke('save-preferences', { tourSeen: true });
  assert.equal(saved.tourSeen, true);
  assert.equal(help.tourShouldShow(saved), false);
  assert.equal(JSON.parse(await readFile(join(folder, 'settings.json'), 'utf8')).tourSeen, true);
  assert.equal((await invoke('save-preferences', { language: 'ar' })).tourSeen, true, 'other saves keep it');
  await boot();
  assert.equal((await invoke('preferences')).tourSeen, true, 'kept after a restart');
  const file = JSON.parse(await readFile(join(folder, 'settings.json'), 'utf8'));
  await writeFile(join(folder, 'settings.json'), JSON.stringify({ ...file, tourSeen: 'yes' }));
  await boot();
  assert.equal((await invoke('preferences')).tourSeen, false, 'a bad saved value shows the tour again');
  assert.equal(help.tourStep(0), 1);
  assert.equal(help.tourStep(9), help.tourCards);
  assert.equal(help.tourCards, 4);
}));

test('the tour: four cards, Back / Next, a counter, Skip on every card, Done and Open Help on the last, and the Settings button', async () => {
  assert.equal([...tourHtml.matchAll(/<section class="tour-card" data-tour-card="(\d)"/g)].length, 4);
  for (const n of [1, 2, 3, 4]) {
    assert.match(tourHtml, new RegExp('data-i18n="tour\\.' + n + '\\.title"'));
    assert.match(tourHtml, new RegExp('data-i18n="tour\\.' + n + '\\.text"'));
  }
  for (const id of ['tour-skip', 'tour-back', 'tour-next', 'tour-done', 'tour-help', 'tour-count']) assert.match(tourHtml, new RegExp('id="' + id + '"'));
  assert.match(tourHtml, /class="ic tour-arrow"/);
  const general = html.slice(html.indexOf('<section id="general"'), html.indexOf('<section id="ai-builders"'));
  assert.match(general, /<button type="button" id="tour-again"[^>]*data-i18n="tour\.again">/, 'Show the tour again is in Settings → General');
  const script = await read('../studio.js');
  assert.match(script, /if \(help\.tourShouldShow\(preferences\)\) openTour\(\);/, 'shown once at startup');
  assert.match(script, /savePreferences\(\{ tourSeen: true \}\)/, 'closing it saves tourSeen');
  assert.match(script, /tourDialog\.addEventListener\('close'/, 'every way of closing saves it, Esc included');
  assert.match(script, /el\('tour-again'\)\.onclick/);
  assert.match(script, /el\('open-help'\)\.onclick = \(\) => openHelp\(\)/, 'Help opens only from its button');
  assert.doesNotMatch(html, /class="[^"]*help-link|data-help-open/, 'no "?" links next to features');
});

test('the content policy and the one sender-checked handle() still hold', async () => {
  assert.doesNotMatch(html, /\sstyle=|<script>|\son[a-z]+="/i);
  for (const file of ['../studio.js', '../assets/help.js']) assert.doesNotMatch(await read(file), /innerHTML|outerHTML|insertAdjacentHTML|document\.write|\beval\(|new Function\(|\.style\./, file);
  const main = await read('../main.mjs');
  assert.equal(main.match(/ipcMain\.handle/g).length, 1, 'one sender-checked handle()');
  assert.match(main, /tourSeen = preferences\.tourSeen, updateCheck = preferences\.updateCheck \} = value \?\? \{\};/, 'tourSeen is read only from the whitelist of saved fields');
});

// ── The main process, with stubbed Electron (as in advanced-mode.test.mjs) ──
const mainUrl = new URL('../main.mjs', import.meta.url);
const page = new URL('../index.html', import.meta.url).href;
async function withBackend(run) {
  const mainSource = await readFile(mainUrl, 'utf8');
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-help-'));
  const handlers = new Map();
  const contents = { setWindowOpenHandler() {}, on() {}, send() {}, session: { setPermissionRequestHandler() {} } };
  let ready;
  globalThis.twinStudioTestElectron = {
    app: { getPath: () => folder, getLocale: () => 'en-US', requestSingleInstanceLock: () => true, whenReady: () => Promise.resolve(), on() {}, quit() {} },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    dialog: { showErrorBox: (_title, message) => { throw new Error(message); }, showMessageBox: async () => ({ response: 0 }), showOpenDialog: async () => ({ canceled: true, filePaths: [] }) },
    safeStorage: { isAsyncEncryptionAvailable: async () => true, encryptStringAsync: async (text) => Buffer.from('sealed:' + text.length), decryptStringAsync: async () => ({ result: 'k' }) },
    session: { fromPartition: () => ({}) },
    nativeImage: { createFromBuffer: () => ({ isEmpty: () => true }) },
    BrowserWindow: class { constructor() { this.webContents = contents; } async loadFile() { ready(); } },
  };
  const adapter = 'data:text/javascript,' + encodeURIComponent('export const { app, ipcMain, dialog, BrowserWindow, safeStorage, session, nativeImage, shell } = globalThis.twinStudioTestElectron;') + '#' + encodeURIComponent(folder);
  const moduleSource = mainSource.replace("from 'electron'", "from '" + adapter + "'")
    .replace(/from '\.\/([^']+)'/g, (_match, file) => "from '" + new URL(file, mainUrl).href + "'")
    .replaceAll('import.meta.url', JSON.stringify(mainUrl.href));
  let bootCount = 0;
  const boot = async () => {
    const loaded = new Promise((resolve) => { ready = resolve; });
    await import('data:text/javascript,' + encodeURIComponent(moduleSource) + '#help-' + folder + '-' + bootCount++);
    await loaded;
  };
  const invoke = async (name, ...args) => handlers.get(name)({ sender: contents, senderFrame: { url: page } }, ...args);
  try {
    await boot();
    await run({ invoke, boot, folder });
  } finally {
    delete globalThis.twinStudioTestElectron;
    await rm(folder, { recursive: true, force: true });
  }
}

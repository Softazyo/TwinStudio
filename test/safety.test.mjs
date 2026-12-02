// Settings → Safety: Builder's questions (Check with me / Go ahead), Auto mode, and "Always for this project" for
// cloud sending, with the rules in safety.mjs. Every AI here is a stand-in: fetch is replaced, nothing leaves this
// process, and the profile is a fresh temporary folder. The Electron stand-in is the one ask-change.test.mjs uses.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { modelBrief, questionMarker, questionText } from '../build-project.mjs';
import { applyProjectSafety, approvalFor, asksQuestions, checkAnswers, checkProjectSafety, checkSafetyPreferences, choiceTextLimit, cloudApproval, consentStep, decideNote, effectiveAutoMode, effectiveQuestions, parseQuestions, projectSafety, publicQuestions, questionLimit, questionsRecord, questionTextLimit, safetyBrief, safetyDefaults, safetyPreferences } from '../safety.mjs';
import { duplicateBrief, historyEntry, historyTypes } from '../project-history.mjs';
import { dialogText } from '../languages.mjs';

const main = new URL('../main.mjs', import.meta.url);
const page = new URL('../index.html', import.meta.url).href;
const source = await readFile(main, 'utf8');
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const en = JSON.parse(await read('../assets/i18n/en.json'));
const exists = (path) => stat(path).then(() => true, () => false);
const site = 'https://93.184.215.14/';
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

// ── Stand-in pictures and pages, as in compare-refine.test.mjs: a build at a higher level looks more like the
// studied original, so a change to level 3 scores higher than the first build at level 0. ──
const png = (tag) => Buffer.concat([signature, Buffer.from('TAG:' + tag)]);
const bands = [[20, 40, 200], [240, 240, 240], [200, 30, 60], [30, 30, 30], [250, 200, 40]];
function bitmapFor(tag) {
  const [, width, level] = /^w(\d+):(orig|L[\d.]+)$/.exec(tag) ?? [];
  const w = Math.max(8, Math.round(Number(width) / 10));
  const h = 240;
  const data = Buffer.alloc(w * h * 4);
  const cutoff = level === 'orig' ? h : Math.round(h * Math.min(4, Number(String(level).slice(1)) || 0) / 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let [r, g, b] = bands[Math.floor(y / 12) % bands.length];
      if (x < w / 3) [r, g, b] = [255 - r, 255 - g, 255 - b];
      if (y >= cutoff) [r, g, b] = [128, 128, 128];
      data[i] = b; data[i + 1] = g; data[i + 2] = r; data[i + 3] = 255;
    }
  }
  return { width: w, height: h, data };
}
const fakeNativeImage = {
  createFromBuffer(buffer) {
    const bitmap = bitmapFor(buffer.subarray(8).toString().replace(/^TAG:/, ''));
    const image = {
      isEmpty: () => false,
      getSize: () => ({ width: bitmap.width, height: bitmap.height }),
      crop: ({ height }) => {
        const copy = { width: bitmap.width, height, data: Buffer.from(bitmap.data.subarray(0, bitmap.width * height * 4)) };
        const next = Object.create(image);
        next.getSize = () => ({ width: copy.width, height: copy.height });
        next.toBitmap = () => copy.data;
        return next;
      },
      toBitmap: () => bitmap.data,
      resize: () => image, toJPEG: () => buffer, toPNG: () => buffer,
    };
    return image;
  },
};
const original = (width) => ({
  title: 'Field Station', description: 'A field station.', lang: 'en', dir: 'ltr',
  page: { w: width, h: 2400 }, viewport: { w: width, h: 900 }, sidewaysScroll: false,
  design: {
    pageBackground: '#fdf6e3', textColors: [{ value: '#073642', count: 40 }], backgrounds: [{ value: '#eee8d5', count: 8 }],
    borders: [{ value: '#93a1a1', count: 3 }], accents: [{ value: '#d33682', count: 9 }],
    fonts: [{ value: '"Source Serif", Georgia, serif', count: 30 }], fontSizes: [{ value: '16px', count: 30 }], fontWeights: [{ value: '400', count: 30 }],
    spacing: [{ value: '24px', count: 10 }], radii: [{ value: '8px', count: 4 }], shadows: [], maxWidths: [{ value: '960px', count: 1 }],
  },
  type: { body: 16, h1: 48, h2: 28, h3: 20 },
  outline: [
    { tag: 'header', role: 'banner', label: '', box: { x: 0, y: 0, w: width, h: 80 }, depth: 0 },
    { tag: 'main', role: 'main', label: 'Visit', box: { x: 0, y: 80, w: width, h: 2000 }, depth: 0 },
    { tag: 'footer', role: 'contentinfo', label: '', box: { x: 0, y: 2080, w: width, h: 320 }, depth: 0 },
  ],
  headings: [{ level: 1, text: 'Field Station' }, { level: 2, text: 'Plan your visit' }],
  links: [{ text: 'Plan a visit', href: 'https://93.184.215.14/visit' }], linkCount: 8,
  forms: [], text: 'STUDY-VISIBLE-TEXT Field Station on the northern coast. Plan your visit and meet the scientists who study tides, birds and weather.',
  accessibility: { imagesWithoutAlt: 0, inputsWithoutLabel: 0, buttonsWithoutName: 0, headingOrderIssues: 0, h1Count: 1, langSet: true, landmarks: { header: 1, nav: 0, main: 1, footer: 1 } },
  images: { count: 2, withoutAlt: 0 },
});
function build(width, level) {
  const theirs = original(width);
  const ours = { ...theirs, title: 'Build', design: { ...theirs.design, pageBackground: '#101010', textColors: [{ value: '#eeeeee', count: 9 }], accents: [], fonts: [{ value: 'Comic Neue, cursive', count: 9 }] }, outline: [], headings: [], links: [], linkCount: 0, text: 'Lorem ipsum.' };
  if (level >= 1) ours.design = theirs.design;
  if (level >= 2) Object.assign(ours, { outline: theirs.outline, headings: theirs.headings });
  if (level >= 3) Object.assign(ours, { links: theirs.links, linkCount: theirs.linkCount, text: theirs.text });
  return ours;
}
const levelOf = (html) => Number(/<!--level:([\d.]+)-->/.exec(html)?.[1] ?? 0);
const pageAt = (level, marker = '') => '<!doctype html><html><body><!--level:' + level + '--><h1>Build ' + marker + '</h1><!-- a comment that a compact copy drops --></body></html>';

async function withBackend(run, { confirm = async () => ({ response: 1 }) } = {}) {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-safety-test-'));
  const handlers = new Map();
  const opened = [];
  const contents = { setWindowOpenHandler() {}, on() {}, send() {}, setWebRTCIPHandlingPolicy() {}, session: { setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, webRequest: { onBeforeRequest() {} } } };
  const originalFetch = globalThis.fetch;
  let ready;
  const sessions = new Map();
  const sessionFor = (partition) => {
    if (!sessions.has(partition)) {
      const ses = {
        setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, setDevicePermissionHandler() {},
        getUserAgent: () => 'Mozilla/5.0 Electron/45.3.2', setUserAgent() {}, on() {}, removeListener() {},
        webRequest: { onBeforeRequest: (handler) => { ses.before = handler; }, onCompleted: (handler) => { ses.completed = handler; }, onErrorOccurred() {} },
        closeAllConnections: async () => {}, clearStorageData: async () => {}, clearCache: async () => {}, fetch: async () => new Response(''),
      };
      sessions.set(partition, ses);
    }
    return sessions.get(partition);
  };
  class FakeWindow {
    constructor(options = {}) {
      const partition = options.webPreferences?.partition ?? '';
      if (!/^(?:study|compare)-/.test(partition)) {
        this.webContents = contents;
        // A preview window: what it loads is remembered.
        if (partition === 'twinstudio-preview') this.loadURL = async (url) => { opened.push(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64').toString('utf8')); };
        return;
      }
      const ses = sessionFor(partition);
      const entry = { kind: partition.startsWith('study-') ? 'study' : 'compare', html: '', current: '', destroyed: false };
      let width = 1440;
      this.setContentSize = (w) => { width = w; };
      this.isDestroyed = () => entry.destroyed;
      this.destroy = () => { entry.destroyed = true; };
      this.webContents = {
        setWindowOpenHandler() {}, setWebRTCIPHandlingPolicy() {}, setAudioMuted() {}, setFrameRate() {}, stop() {}, on() {},
        getURL: () => entry.current,
        debugger: {
          attach() {}, detach() {},
          sendCommand: async (method, params) => {
            if (method === 'Emulation.setDeviceMetricsOverride') width = params.width;
            if (method !== 'Page.captureScreenshot') return {};
            return { data: png('w' + width + ':' + (entry.kind === 'study' ? 'orig' : 'L' + levelOf(entry.html))).toString('base64') };
          },
        },
        loadURL: async (url) => {
          await new Promise((resolve) => ses.before({ url, resourceType: 'mainFrame', id: 1 }, resolve));
          entry.current = url;
          if (url.startsWith('data:')) entry.html = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64').toString('utf8');
          ses.completed?.({ id: 1, url: url.slice(0, 40), resourceType: 'mainFrame', method: 'GET', statusCode: 200 });
        },
        executeJavaScriptInIsolatedWorld: async () => (entry.kind === 'study' ? original(width) : build(width, levelOf(entry.html))),
      };
    }
  }
  globalThis.twinStudioTestElectron = {
    app: { getPath: () => folder, requestSingleInstanceLock: () => true, whenReady: () => Promise.resolve(), on() {}, quit() {} },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    dialog: { showErrorBox: (_title, message) => { throw new Error(message); }, showMessageBox: confirm, showOpenDialog: async () => ({ canceled: true }) },
    safeStorage: { isAsyncEncryptionAvailable: async () => true, encryptStringAsync: async () => Buffer.from('ciphertext'), decryptStringAsync: async () => ({ result: 'test-key' }) },
    session: { fromPartition: (partition) => sessionFor(partition) },
    nativeImage: fakeNativeImage,
    shell: { openPath: async () => '' },
    BrowserWindow: class extends FakeWindow { async loadFile() { ready(); } },
  };
  const adapter = 'data:text/javascript,' + encodeURIComponent('export const { app, ipcMain, dialog, BrowserWindow, safeStorage, session, nativeImage, shell } = globalThis.twinStudioTestElectron;') + '#' + encodeURIComponent(folder);
  const moduleSource = source.replace("from 'electron'", "from '" + adapter + "'")
    .replace(/from '\.\/([^']+)'/g, (_match, file) => "from '" + new URL(file, main).href + "'")
    .replaceAll('import.meta.url', JSON.stringify(main.href));
  let bootCount = 0;
  const boot = async () => {
    const loaded = new Promise((resolve) => { ready = resolve; });
    await import('data:text/javascript,' + encodeURIComponent(moduleSource) + '#safety-' + folder + '-' + bootCount++);
    await loaded;
  };
  const invoke = async (name, ...args) => handlers.get(name)({ sender: contents, senderFrame: { url: page } }, ...args);
  const foreign = (name, ...args) => handlers.get(name)({ sender: {}, senderFrame: { url: 'https://example.com/' } }, ...args);
  try {
    await boot();
    await run({ invoke, foreign, handlers, boot, folder, opened });
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.twinStudioTestElectron;
    await rm(folder, { recursive: true, force: true });
  }
}


const localBuilder = { url: 'http://127.0.0.1:18999/v1', model: 'stand-in' };
const reply = (content) => Response.json({ choices: [{ message: { content }, finish_reason: 'stop' }], usage: { prompt_tokens: 900, completion_tokens: 300 } });
const systemOf = (body) => String(body.system ?? body.messages?.[0]?.content ?? '');
const userOf = (body) => String(body.messages?.at(-1)?.content ?? '');
const kindOf = (body) => {
  const system = systemOf(body);
  if (system.startsWith(questionMarker)) return 'questions';
  if (system.includes('You improve an existing')) return 'refine';
  if (system.includes('You change an existing')) return 'change';
  if (system.includes('You answer a question')) return 'ask';
  return 'build';
};
const twoQuestions = JSON.stringify({ questions: [
  { question: 'Which colour should the main buttons be?', choices: ['Blue', 'Green', 'Orange'] },
  { question: 'Should the page have a contact form?', choices: ['Yes', 'No'] },
] });
// A stand-in AI server. The question request (its system message starts with TWINSTUDIO-QUESTIONS) gets the
// next questions reply; builds get level 0; refinements level 3. GET requests (context probes) get 404.
function standIn({ questions = [], requests = [], hold } = {}) {
  globalThis.fetch = async (url, request = {}) => {
    if (!request.body) return new Response('', { status: 404 });
    const body = JSON.parse(request.body);
    const kind = kindOf(body);
    requests.push({ url: String(url), body, kind });
    if (hold && kind === hold.kind) return hold.run(request.signal);
    if (kind === 'questions') return reply(questions.shift() ?? '{"questions":[]}');
    if (kind === 'refine') return reply(pageAt(3, 'refined'));
    if (kind === 'change') return reply(pageAt(2, 'changed'));
    if (kind === 'ask') return reply('An answer.');
    return reply(pageAt(0, 'first'));
  };
  return requests;
}
const codeBrief = { name: 'Formatter', prompt: 'A JSON formatter.', mode: 'create', kind: 'code', codeToolType: 'Data formatter' };
const until = async (check) => { for (let i = 0; i < 300 && !(await check()); i++) await new Promise((done) => setTimeout(done, 10)); assert.ok(await check()); };

// ── Pure rules (safety.mjs) ──

test('Safety preferences: Check with me and Auto mode off by default, bad values fall back on load and are refused on save', () => {
  assert.deepEqual(safetyDefaults, { builderQuestions: 'ask', autoMode: false });
  assert.deepEqual(safetyPreferences(undefined), { builderQuestions: 'ask', autoMode: false });
  assert.deepEqual(safetyPreferences({ builderQuestions: 'decide', autoMode: true }), { builderQuestions: 'decide', autoMode: true });
  assert.deepEqual(safetyPreferences({ builderQuestions: 'sometimes', autoMode: 'yes' }), { builderQuestions: 'ask', autoMode: false });
  assert.deepEqual(checkSafetyPreferences({ builderQuestions: 'decide', autoMode: false }), { builderQuestions: 'decide', autoMode: false });
  assert.throws(() => checkSafetyPreferences({ builderQuestions: 'never', autoMode: false }), /Choose Check with me or Go ahead\./);
  assert.throws(() => checkSafetyPreferences({ builderQuestions: 'ask', autoMode: 1 }), /Choose whether Auto mode is on\./);
  for (const key of ['error.questionsMode', 'error.autoMode', 'error.projectQuestions', 'error.projectAuto', 'error.answers', 'error.noQuestions', 'error.questionsFirst']) assert.ok(en[key], key);
});

test('the builder\'s reply is read defensively: good JSON, fences and thinking, junk, too many, too long, none', () => {
  assert.deepEqual(parseQuestions(twoQuestions), [
    { question: 'Which colour should the main buttons be?', choices: ['Blue', 'Green', 'Orange'] },
    { question: 'Should the page have a contact form?', choices: ['Yes', 'No'] },
  ]);
  assert.equal(parseQuestions('<think>hmm {"questions":[]}</think>Sure:\n```json\n' + twoQuestions + '\n```').length, 2);
  for (const junk of ['', 'Nothing is unclear.', '<!doctype html><html><style>body { margin: 0 }</style></html>', '{"questions": "none"}', '{broken', 'null', 42, undefined]) assert.deepEqual(parseQuestions(junk), [], String(junk));
  assert.deepEqual(parseQuestions('{"questions":[]}'), [], 'zero questions');
  const many = JSON.stringify({ questions: Array.from({ length: 6 }, (_, n) => ({ question: 'Question ' + n + '?', choices: ['A', 'B', 'C', 'D', 'E', 'F'] })) });
  const kept = parseQuestions(many);
  assert.equal(kept.length, questionLimit);
  assert.ok(kept.every(({ choices }) => choices.length === 4), 'at most four choices');
  const long = parseQuestions(JSON.stringify([{ question: 'Why? '.repeat(100), choices: ['x'.repeat(300), 'Short', 'Short', '  ', 7] }]));
  assert.equal(long.length, 1);
  assert.ok(long[0].question.length <= questionTextLimit);
  assert.ok(long[0].question.endsWith('…'));
  assert.equal(long[0].choices.length, 2, 'duplicates, blanks and non-text choices are dropped');
  assert.ok(long[0].choices[0].length <= choiceTextLimit);
  // Malformed questions are dropped, the rest kept.
  assert.deepEqual(parseQuestions(JSON.stringify({ questions: [{ question: 'One choice?', choices: ['Only'] }, { choices: ['A', 'B'] }, 'text', { q: 'Kept?', options: ['A', 'B'] }] })), [{ question: 'Kept?', choices: ['A', 'B'] }]);
  // Control characters never survive.
  assert.doesNotMatch(parseQuestions(JSON.stringify([{ question: 'Bell\u0007?', choices: ['A\u0000', 'B'] }]))[0].question, /[\u0000-\u001f]/);
});

test('answers are folded into the build request as "The owner answered" lines; Let the AI decide and Go ahead add the note', () => {
  const record = questionsRecord({ id: '11111111-1111-4111-8111-111111111111', builder: 'local-ai', questions: parseQuestions(twoQuestions), consented: true, tokensIn: 5, tokensOut: 6 });
  assert.equal(publicQuestions(record).consented, undefined, 'the window does not see consent or tokens');
  assert.equal(publicQuestions(record).tokensIn, undefined);
  const answered = checkAnswers(record, [2, null]);
  assert.deepEqual(answered.lines, ['The owner answered: Which colour should the main buttons be? — Orange', 'The owner let you decide: Should the page have a contact form?']);
  assert.deepEqual(answered.qa, [{ question: 'Which colour should the main buttons be?', answer: 'Orange' }, { question: 'Should the page have a contact form?' }]);
  assert.equal(answered.decided, false);
  assert.equal(checkAnswers(record, null).decided, true);
  for (const bad of [[0], [0, 5], ['0', 1], [0.5, 1], 'yes', {}]) assert.throws(() => checkAnswers(record, bad), /Choose one answer for each question/, JSON.stringify(bad));
  assert.throws(() => checkAnswers({ id: 'nope' }, null), /There are no questions waiting/);
  const item = { name: 'N', prompt: 'P', ownerAnswers: answered.lines };
  const brief = modelBrief({ ...item, ...safetyBrief(item, { builderQuestions: 'ask' }) });
  assert.deepEqual(brief.ownerAnswers, answered.lines);
  assert.equal(brief.builderChoices, decideNote, 'an answer left to the AI asks it to choose');
  const decide = modelBrief({ name: 'N', prompt: 'P', ...safetyBrief({}, { builderQuestions: 'decide' }) });
  assert.equal(decide.builderChoices, decideNote);
  assert.equal(decide.ownerAnswers, undefined);
  const plain = JSON.parse(JSON.stringify(modelBrief({ name: 'N', prompt: 'P', ...safetyBrief({}, { builderQuestions: 'ask' }) })));
  assert.equal('ownerAnswers' in plain || 'builderChoices' in plain, false, 'nothing new is sent without answers');
  assert.equal(asksQuestions({ item: {}, preferences: { builderQuestions: 'ask' }, model: true }), true);
  assert.equal(asksQuestions({ item: { ownerAnswers: answered.lines }, preferences: { builderQuestions: 'ask' }, model: true }), false, 'answered once');
  assert.equal(asksQuestions({ item: {}, preferences: { builderQuestions: 'ask' }, model: false }), false, 'Automatic never asks');
  assert.match(questionText({ name: 'N', prompt: 'P' }), /"name":"N"/);
});

test('a project\'s own choices win over the app-wide default, and Use default removes them', () => {
  const app = { builderQuestions: 'ask', autoMode: false };
  assert.equal(effectiveQuestions({}, app), 'ask');
  assert.equal(effectiveQuestions({ questions: 'decide' }, app), 'decide');
  assert.equal(effectiveQuestions({ questions: 'maybe' }, { builderQuestions: 'decide' }), 'decide');
  assert.equal(effectiveAutoMode({}, app), false);
  assert.equal(effectiveAutoMode({ autoMode: true }, app), true);
  assert.equal(effectiveAutoMode({ autoMode: false }, { autoMode: true }), false);
  const item = { questions: 'decide', autoMode: true };
  applyProjectSafety(item, checkProjectSafety({ questions: 'default' }));
  assert.deepEqual(projectSafety(item), { autoMode: true });
  applyProjectSafety(item, checkProjectSafety({ questions: 'ask', autoMode: 'default' }));
  assert.deepEqual(projectSafety(item), { questions: 'ask' });
  for (const bad of [undefined, null, [], {}, { questions: 'sometimes' }, { autoMode: 'on' }, { autoMode: 1 }]) assert.throws(() => checkProjectSafety(bad), /Choose/, JSON.stringify(bad));
});

test('Always for this project: the same provider skips the question, another provider asks, Local only still blocks', () => {
  const item = { cloudApproved: approvalFor('cloud-anthropic', '2026-11-26T10:00:00.000Z') };
  assert.deepEqual(cloudApproval(item.cloudApproved), { provider: 'cloud-anthropic', at: '2026-11-26T10:00:00.000Z' });
  assert.equal(consentStep({ item, builder: 'cloud-anthropic', localOnly: false }), 'skip');
  assert.equal(consentStep({ item, builder: 'cloud-openai', localOnly: false }), 'ask');
  assert.equal(consentStep({ item, builder: 'cloud-anthropic', localOnly: true }), 'blocked');
  assert.equal(consentStep({ item: {}, builder: 'cloud-anthropic', localOnly: false }), 'ask');
  assert.equal(consentStep({ item, builder: 'local-ai', localOnly: true }), 'skip', 'a local AI is never a cloud send');
  for (const bad of [undefined, {}, { provider: 'local-ai' }, { provider: 'cloud-elsewhere' }, 'cloud-openai']) assert.equal(cloudApproval(bad), undefined);
  assert.equal(consentStep({ item: { cloudApproved: { provider: 'cloud-evil' } }, builder: 'cloud-openai', localOnly: false }), 'ask');
});

test('Duplicate never copies an approval, waiting questions or the answers; it keeps the project\'s own Safety choices', () => {
  const item = {
    id: 'old', name: 'Twin', prompt: 'P', mode: 'create', kind: 'code', builder: 'cloud-openai', tags: [], questions: 'decide', autoMode: true,
    cloudApproved: { provider: 'cloud-openai', at: '2026-11-26T10:00:00.000Z' }, ownerAnswers: ['The owner answered: A — B'],
    pendingQuestions: { id: '11111111-1111-4111-8111-111111111111', questions: parseQuestions(twoQuestions) },
  };
  const copy = duplicateBrief(item, { id: 'new', name: 'Twin copy', now: '2026-11-26T11:00:00.000Z' });
  for (const field of ['cloudApproved', 'ownerAnswers', 'pendingQuestions']) assert.equal(copy[field], undefined, field);
  assert.equal(copy.questions, 'decide');
  assert.equal(copy.autoMode, true);
});

test('What happened accepts the builder\'s questions and Auto mode steps, clipped, and nothing else new', () => {
  assert.ok(historyTypes.includes('questions'));
  const entry = historyEntry({ type: 'questions', ok: true, decided: false, builder: 'local-ai', tokensIn: 10, tokensOut: 20,
    qa: [{ question: 'Q? '.repeat(200), answer: 'A '.repeat(100) }, { question: 'Second?' }, { question: '' }, { question: 'Third?', answer: 'Yes' }, { question: 'Fourth?' }], html: '<p>no</p>', prompt: 'secret' });
  assert.equal(entry.qa.length, 2, 'at most three pairs; empty questions are dropped');
  assert.ok(entry.qa[0].question.length <= 200);
  assert.ok(entry.qa[0].answer.length <= 80);
  assert.deepEqual(entry.qa[1], { question: 'Second?' });
  assert.equal(entry.html, undefined);
  assert.equal(entry.prompt, undefined);
  assert.equal(historyEntry({ type: 'questions', ok: true, decided: true }).decided, true);
  assert.equal(historyEntry({ type: 'questions', ok: false, canceled: true, decided: true }).decided, undefined);
  const refine = historyEntry({ type: 'refine', ok: true, round: 1, likeness: 74.4, version: 2, auto: true });
  assert.deepEqual([refine.auto, refine.version, refine.likeness], [true, 2, 74]);
  assert.equal(historyEntry({ type: 'compare', ok: true, auto: true }).auto, true);
  assert.equal(historyEntry({ type: 'build', ok: true, auto: true }).auto, undefined);
  assert.equal(historyEntry({ type: 'refine', ok: true, auto: 'yes' }).auto, undefined);
  assert.equal(historyEntry({ type: 'questions', ok: true, qa: [{ question: 'Key sk-abcdefghijklmnop?' }] }).qa[0].question.includes('sk-abcdefghijklmnop'), false, 'a key-like text is cut out');
});

// ── The backend, with a stand-in for Electron and for the AI ──

test('Check with me: questions pause the build, survive a restart, block Retry, and the answers go into the build and What happened', () => withBackend(async ({ invoke, boot }) => {
  await invoke('save-builder-settings', localBuilder);
  const requests = standIn({ questions: ['Let me think. ' + twoQuestions] });
  const paused = await invoke('save', { ...codeBrief, builder: 'local-ai' });
  assert.equal(paused.built, false);
  assert.equal(paused.buildError, undefined);
  assert.deepEqual(paused.pendingQuestions.questions.map(({ question }) => question), ['Which colour should the main buttons be?', 'Should the page have a contact form?']);
  assert.equal(paused.pendingQuestions.tokensIn, undefined, 'the window gets no tokens or consent');
  assert.deepEqual(requests.map(({ kind }) => kind), ['questions'], 'only the question was sent');
  const asked = requests[0].body;
  assert.ok(systemOf(asked).startsWith('TWINSTUDIO-QUESTIONS'));
  assert.ok(asked.max_tokens <= 1024, 'a short answer');
  assert.equal(JSON.parse(userOf(asked)).prompt, codeBrief.prompt);
  assert.deepEqual(await invoke('build-queue'), [], 'the build slot is free while it waits');
  await boot();
  const [listed] = await invoke('briefs');
  assert.equal(listed.pendingQuestions.id, paused.pendingQuestions.id, 'kept with the project');
  await assert.rejects(invoke('retry-build', paused.id), /Answer the builder’s questions first, or cancel the build\./);
  await assert.rejects(invoke('answer-questions', paused.id, [0]), /Choose one answer for each question/);
  await assert.rejects(invoke('answer-questions', 'not-an-id', null), /no longer in your saved list/);
  const built = await invoke('answer-questions', paused.id, [1, null]);
  assert.equal(built.built, true, built.buildError);
  assert.equal(built.pendingQuestions, undefined);
  const buildRequest = requests.at(-1);
  assert.equal(buildRequest.kind, 'build');
  const sent = JSON.parse(userOf(buildRequest.body));
  assert.deepEqual(sent.ownerAnswers, ['The owner answered: Which colour should the main buttons be? — Green', 'The owner let you decide: Should the page have a contact form?']);
  assert.equal(sent.builderChoices, decideNote);
  assert.equal(requests.filter(({ kind }) => kind === 'questions').length, 1, 'answered once: not asked again');
  const steps = built.history.map(({ type }) => type);
  assert.deepEqual(steps.slice(-2), ['questions', 'build']);
  const questions = built.history.at(-2);
  assert.deepEqual(questions.qa, [{ question: 'Which colour should the main buttons be?', answer: 'Green' }, { question: 'Should the page have a contact form?' }]);
  assert.deepEqual([questions.tokensIn, questions.tokensOut], [900, 300]);
  await assert.rejects(invoke('answer-questions', paused.id, null), /There are no questions waiting for this project\./);
}));

test('Cancel build clears waiting questions; no questions, junk or a failed request just build; Go ahead sends no question', () => withBackend(async ({ invoke, folder }) => {
  await invoke('save-builder-settings', localBuilder);
  let requests = standIn({ questions: [twoQuestions] });
  const paused = await invoke('save', { ...codeBrief, builder: 'local-ai' });
  assert.ok(paused.pendingQuestions);
  assert.equal(await invoke('cancel-build', paused.id), true);
  const [canceled] = await invoke('briefs');
  assert.equal(canceled.pendingQuestions, undefined);
  assert.match(canceled.buildError, /canceled/i);
  assert.deepEqual([canceled.history.at(-1).type, canceled.history.at(-1).canceled], ['questions', true]);
  assert.equal(JSON.parse(await readFile(join(folder, 'briefs.json'), 'utf8'))[0].pendingQuestions, undefined, 'gone from the saved brief too');
  // Retry asks again; this time there is nothing unclear.
  const retried = await invoke('retry-build', paused.id);
  assert.equal(retried.built, true);
  assert.deepEqual(requests.slice(-2).map(({ kind }) => kind), ['questions', 'build']);

  for (const answer of ['I have no questions.', '<!doctype html><html><body>{"a":1}</body></html>']) {
    requests = standIn({ questions: [answer] });
    const built = await invoke('save', { ...codeBrief, builder: 'local-ai' });
    assert.equal(built.built, true, answer);
    assert.deepEqual(requests.map(({ kind }) => kind), ['questions', 'build']);
  }
  // A question request that fails still builds.
  requests = [];
  globalThis.fetch = async (_url, request = {}) => {
    if (!request.body) return new Response('', { status: 404 });
    const body = JSON.parse(request.body);
    requests.push(kindOf(body));
    return kindOf(body) === 'questions' ? new Response('busy', { status: 503 }) : reply(pageAt(0));
  };
  assert.equal((await invoke('save', { ...codeBrief, builder: 'local-ai' })).built, true);
  assert.deepEqual(requests, ['questions', 'build']);

  // Go ahead: no question request, and the builder is asked to choose.
  await invoke('save-preferences', { builderQuestions: 'decide' });
  assert.equal((await invoke('preferences')).builderQuestions, 'decide');
  requests = standIn({ questions: [twoQuestions] });
  const decided = await invoke('save', { ...codeBrief, builder: 'local-ai' });
  assert.equal(decided.built, true);
  assert.deepEqual(requests.map(({ kind }) => kind), ['build']);
  assert.equal(JSON.parse(userOf(requests[0].body)).builderChoices, decideNote);
  // A project's own Check with me wins over the app-wide Go ahead.
  const own = await invoke('project-safety', decided.id, { questions: 'ask', autoMode: false });
  assert.deepEqual([own.questions, own.autoMode], ['ask', false]);
  const back = await invoke('project-safety', decided.id, { questions: 'default', autoMode: 'default' });
  assert.deepEqual([back.questions, back.autoMode], [undefined, undefined]);
  await assert.rejects(invoke('project-safety', decided.id, { questions: 'often' }), /Choose Check with me, Go ahead or Use default\./);
  await assert.rejects(invoke('save-preferences', { builderQuestions: 'often' }), /Choose Check with me or Go ahead\./);
  await assert.rejects(invoke('save-preferences', { autoMode: 'yes' }), /Choose whether Auto mode is on\./);
  // The Automatic starter never asks.
  requests = standIn();
  await invoke('save-preferences', { builderQuestions: 'ask' });
  assert.equal((await invoke('save', { ...codeBrief, builder: 'automatic' })).built, true);
  assert.deepEqual(requests, []);
}));

test('cloud: one consent covers the questions and the build; Always for this project skips it for that provider only; Local only still blocks', async () => {
  const asked = [];
  const answers = [];
  await withBackend(async ({ invoke, folder }) => {
    await invoke('save-builder-settings', localBuilder);
    await invoke('save-cloud-builder', { id: 'cloud-openai', model: 'test-model', key: 'test-key' });
    await invoke('save-cloud-builder', { id: 'cloud-nvidia', model: 'test-model', key: 'test-key' });
    const requests = standIn({ questions: [twoQuestions] });
    answers.push(2);
    const paused = await invoke('save', { ...codeBrief, builder: 'cloud-openai' });
    assert.equal(asked.length, 1, 'asked once');
    assert.deepEqual(asked[0].buttons.slice(1), ['Send to OpenAI', 'Always for this project']);
    assert.match(asked[0].detail, /first sends the same brief in one short request/);
    assert.deepEqual(paused.cloudApproved?.provider, 'cloud-openai');
    assert.equal(requests[0].url, 'https://api.openai.com/v1/chat/completions');
    const built = await invoke('answer-questions', paused.id, null);
    assert.equal(built.built, true, built.buildError);
    assert.equal(asked.length, 1, 'answering does not ask again');
    // Approved: a change to the same provider is not asked; another provider is.
    await invoke('change-project', built.id, 'Bigger.', 'ask', 'cloud-openai');
    assert.equal(asked.length, 1);
    answers.push(1);
    await invoke('change-project', built.id, 'Bigger?', 'ask', 'cloud-nvidia');
    assert.equal(asked.length, 2);
    assert.match(asked[1].message, /NVIDIA/);
    // Local only blocks everything, approved or not.
    const sent = requests.length;
    await invoke('save-preferences', { localOnly: true });
    await assert.rejects(invoke('change-project', built.id, 'Bigger.', 'ask', 'cloud-openai'), /Local only is on/);
    assert.equal(requests.length, sent);
    await invoke('save-preferences', { localOnly: false });
    // Duplicate does not copy the approval; Take back removes it.
    const copy = await invoke('duplicate-project', built.id, 'Copy');
    assert.equal(copy.cloudApproved, undefined);
    const revoked = await invoke('revoke-cloud-approval', built.id);
    assert.equal(revoked.cloudApproved, undefined);
    answers.push(1);
    await invoke('change-project', built.id, 'Bigger.', 'ask', 'cloud-openai');
    assert.equal(asked.length, 3, 'asks again after Take back');
    // Take all back: a native confirmation first; declining changes nothing.
    answers.push(2);
    await invoke('change-project', copy.id, 'Bigger.', 'ask', 'cloud-openai');
    assert.equal((await invoke('briefs')).filter(({ cloudApproved }) => cloudApproved).length, 1);
    answers.push(0);
    assert.deepEqual(await invoke('revoke-all-cloud-approvals'), { count: 0, canceled: true });
    assert.match(asked.at(-1).message, /Projects with Always for this project: 1/);
    answers.push(1);
    assert.deepEqual(await invoke('revoke-all-cloud-approvals'), { count: 1 });
    assert.equal((await invoke('briefs')).filter(({ cloudApproved }) => cloudApproved).length, 0);
    assert.equal(JSON.parse(await readFile(join(folder, 'briefs.json'), 'utf8')).some((item) => item.cloudApproved), false);
    assert.deepEqual(await invoke('revoke-all-cloud-approvals'), { count: 0 }, 'nothing to take back: no question');
    assert.doesNotMatch(await readFile(join(folder, 'briefs.json'), 'utf8'), /test-key|ciphertext/);
  }, { confirm: async (_window, options) => { asked.push(options); return { response: answers.shift() ?? 1 }; } });
});

test('Auto mode compares and refines after a build where Refine is possible, marks its steps, and does nothing elsewhere', () => withBackend(async ({ invoke }) => {
  await invoke('save-builder-settings', localBuilder);
  await invoke('save-preferences', { builderQuestions: 'decide', autoMode: true, refineRounds: 2 });
  const requests = standIn();
  const study = await invoke('study-website', { url: site, mode: 'clean' });
  const saved = await invoke('save', { name: 'Field Station', prompt: 'Make a site for a field station.', mode: 'create', kind: 'website', builder: 'local-ai', studyId: study.id, studyMode: 'clean' });
  assert.equal(saved.built, true, saved.buildError);
  assert.equal(saved.refine?.auto, true, 'the reply says Auto mode refined it');
  assert.ok(requests.some(({ kind }) => kind === 'refine'));
  const auto = saved.history.filter((entry) => entry.auto);
  assert.equal(auto[0].type, 'compare');
  const rounds = auto.filter(({ type, ok }) => type === 'refine' && ok);
  assert.ok(rounds.length >= 1);
  assert.ok(rounds.every(({ version, likeness }) => Number.isInteger(version) && Number.isFinite(likeness)));
  assert.ok(saved.versions.length >= 2);
  // A project where Refine is not possible (no study, no pictures): Auto mode does nothing.
  const before = requests.length;
  const tool = await invoke('save', { ...codeBrief, builder: 'local-ai' });
  assert.equal(tool.built, true);
  assert.equal(tool.refine, undefined);
  assert.deepEqual(requests.slice(before).map(({ kind }) => kind), ['build']);
  // A project's own Off wins.
  await invoke('project-safety', saved.id, { autoMode: false });
  assert.equal((await invoke('briefs')).find(({ id }) => id === saved.id).autoMode, false);
}));

test('the Safety calls go through the sender-checked handle(), are in the preload, and the window follows the content policy', () => withBackend(async ({ foreign }) => {
  for (const name of ['answer-questions', 'project-safety', 'revoke-cloud-approval', 'revoke-all-cloud-approvals']) {
    assert.throws(() => foreign(name), /Unrecognized window\./, name);
  }
  assert.equal([...source.matchAll(/ipcMain\.handle\(/g)].length, 1);
  const preload = await read('../preload.cjs');
  for (const name of ['answer-questions', 'project-safety', 'revoke-cloud-approval', 'revoke-all-cloud-approvals']) assert.match(preload, new RegExp("'" + name + "'"));
  const markup = await read('../index.html');
  assert.match(markup, /data-settings-section="settings-safety"/);
  assert.match(markup, /<section id="settings-safety" class="settings-section"/);
  assert.match(markup, /class="form-note settings-intro" id="safety-intro"/);
  const script = await read('../studio.js');
  assert.doesNotMatch(script, /innerHTML|outerHTML|\.style\.|setAttribute\('style'|\beval\(/);
  assert.ok((await read('../package-windows.mjs')).includes("'safety.mjs'"));
  for (const key of ['consentAlways', 'consentAlwaysNote', 'consentQuestions', 'revokeTitle', 'revokeMessage', 'revokeDetail', 'revokeKeep', 'revokeConfirm']) {
    assert.equal(typeof dialogText('en')[key], typeof dialogText('ar')[key], key);
  }
}));

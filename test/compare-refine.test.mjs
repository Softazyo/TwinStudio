import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { addVersion, computeLikeness, describeDifference, differenceText, publicVersions, refineDecision, structureDifferences, versionLimit, visualSimilarity } from '../compare-build.mjs';

const main = new URL('../main.mjs', import.meta.url);
const page = new URL('../index.html', import.meta.url).href;
const source = await readFile(main, 'utf8');
const en = JSON.parse(await readFile(new URL('../assets/i18n/en.json', import.meta.url), 'utf8'));
const site = 'https://93.184.215.14/';
const deepMarker = 'DEEP-ONLY-MARKER';
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const exists = (path) => stat(path).then(() => true, () => false);

// ── Stand-in pictures. A "PNG" here is the PNG signature and a tag; the stand-in nativeImage turns the tag into
// a BGRA bitmap a tenth of the page width. The original is banded; a build at level L matches its top L/4 and is
// flat grey below, so a higher level looks more like the original. ──
const png = (tag) => Buffer.concat([signature, Buffer.from('TAG:' + tag)]);
const bands = [[20, 40, 200], [240, 240, 240], [200, 30, 60], [30, 30, 30], [250, 200, 40]];
function bitmapFor(tag) {
  const [, width, level] = /^w(\d+):(orig|L[\d.]+|inv)$/.exec(tag) ?? [];
  const w = Math.max(8, Math.round(Number(width) / 10));
  const h = 240;
  const data = Buffer.alloc(w * h * 4);
  const cutoff = level === 'orig' ? h : level === 'inv' ? 0 : Math.round(h * Math.min(4, Number(level.slice(1))) / 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      let [r, g, b] = bands[Math.floor(y / 12) % bands.length];
      if (x < w / 3) [r, g, b] = [255 - r, 255 - g, 255 - b];
      if (level === 'inv') [r, g, b] = [(y * 7 + x * 13) % 256, (x * 5) % 256, 255 - ((y * 3) % 256)];
      else if (y >= cutoff) [r, g, b] = [128, 128, 128];
      data[i] = b; data[i + 1] = g; data[i + 2] = r; data[i + 3] = 255;
    }
  }
  return { width: w, height: h, data };
}
const fakeNativeImage = {
  createFromBuffer(buffer) {
    const tag = buffer.subarray(8).toString().replace(/^TAG:/, '');
    let bitmap = bitmapFor(tag);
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

// What the page description script returns: the studied original, or a build at a level 0–4.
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
    { tag: 'nav', role: 'navigation', label: '', box: { x: 0, y: 0, w: width, h: 40 }, depth: 1 },
    { tag: 'main', role: 'main', label: 'Visit', box: { x: 0, y: 80, w: width, h: 2000 }, depth: 0 },
    { tag: 'section', role: 'region', label: 'Visit', box: { x: 0, y: 100, w: width, h: 600 }, depth: 1 },
    { tag: 'section', role: 'region', label: 'Programs', box: { x: 0, y: 700, w: width, h: 600 }, depth: 1 },
    { tag: 'footer', role: 'contentinfo', label: '', box: { x: 0, y: 2080, w: width, h: 320 }, depth: 0 },
  ],
  headings: [{ level: 1, text: 'Field Station' }, { level: 2, text: 'Plan your visit' }, { level: 2, text: 'Research programs' }],
  links: [{ text: 'Plan a visit', href: 'https://93.184.215.14/visit' }], linkCount: 8,
  forms: [{ label: 'Newsletter', fields: [{ tag: 'input', type: 'email', label: 'Email', required: true }], buttons: ['Join'] }],
  text: 'Field Station on the northern coast. Plan your visit, join research programs, read the station newsletter and meet the scientists who study tides, birds and weather.',
  accessibility: { imagesWithoutAlt: 0, inputsWithoutLabel: 0, buttonsWithoutName: 0, headingOrderIssues: 0, h1Count: 1, langSet: true, landmarks: { header: 1, nav: 1, main: 1, footer: 1 } },
  images: { count: 2, withoutAlt: 0 },
});
function build(width, level) {
  const theirs = original(width);
  const ours = {
    ...theirs, title: 'Build',
    design: { ...theirs.design, pageBackground: '#101010', textColors: [{ value: '#eeeeee', count: 9 }], backgrounds: [], accents: [{ value: '#44ff44', count: 2 }], borders: [], fonts: [{ value: 'Comic Neue, cursive', count: 9 }] },
    outline: [], headings: [], links: [], linkCount: 0, forms: [], text: 'Lorem ipsum placeholder copy only.',
    accessibility: { ...theirs.accessibility, landmarks: { header: 0, nav: 0, main: 0, footer: 0 } },
  };
  if (level >= 1) ours.design = theirs.design;
  if (level >= 2) Object.assign(ours, { outline: theirs.outline, headings: theirs.headings, accessibility: theirs.accessibility });
  if (level >= 3) Object.assign(ours, { links: theirs.links, linkCount: theirs.linkCount, forms: theirs.forms, text: theirs.text });
  if (level >= 4) Object.assign(ours, { title: theirs.title });
  return ours;
}
const levelOf = (html) => Number(/<!--level:([\d.]+)-->/.exec(html)?.[1] ?? 0);
const pageAt = (level) => '<!doctype html><html><body><!--level:' + level + '--><h1>Build</h1></body></html>';

// ── The backend with a stand-in Electron, as in the other suites, plus comparison windows. ──
async function withBackend(run, { confirm = async () => ({ response: 1 }) } = {}) {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-compare-test-'));
  const handlers = new Map();
  const windows = [];
  const progress = [];
  const contents = { setWindowOpenHandler() {}, on() {}, send: (channel, value) => { if (channel === 'compare-progress') progress.push(value); }, session: { setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, webRequest: { onBeforeRequest() {} } } };
  const originalFetch = globalThis.fetch;
  let ready;
  const sessions = new Map();
  const sessionFor = (partition) => {
    if (!sessions.has(partition)) {
      const ses = {
        cleared: false, listeners: {},
        setPermissionRequestHandler: (handler) => { ses.permission = handler; }, setPermissionCheckHandler: (handler) => { ses.check = handler; }, setDevicePermissionHandler() {},
        getUserAgent: () => 'Mozilla/5.0 Electron/45.3.2', setUserAgent() {}, on: (name, handler) => { ses.listeners[name] = handler; }, removeListener() {},
        webRequest: { onBeforeRequest: (handler) => { ses.before = handler; }, onCompleted: (handler) => { ses.completed = handler; }, onErrorOccurred() {} },
        closeAllConnections: async () => {}, clearStorageData: async () => { ses.cleared = true; }, clearCache: async () => {},
        fetch: async () => new Response(':root{--brand:#d33682}@media (max-width:600px){body{margin:0}}'),
      };
      sessions.set(partition, ses);
    }
    return sessions.get(partition);
  };
  const decide = (ses, url, resourceType, id) => new Promise((resolve) => ses.before({ url, resourceType, id }, ({ cancel }) => resolve(!cancel)));
  class FakeWindow {
    constructor(options = {}) {
      const partition = options.webPreferences?.partition ?? '';
      if (!/^(?:study|compare)-/.test(partition)) { this.webContents = contents; return; }
      const ses = sessionFor(partition);
      const entry = { kind: partition.startsWith('study-') ? 'study' : 'compare', options, ses, decisions: {}, destroyed: false, current: '', html: '', prevented: [] };
      windows.push(entry);
      let width = 1440;
      this.setContentSize = (w) => { width = w; };
      this.isDestroyed = () => entry.destroyed;
      this.destroy = () => { entry.destroyed = true; };
      this.webContents = {
        setWindowOpenHandler: (handler) => { entry.openHandler = handler; }, setWebRTCIPHandlingPolicy: (policy) => { entry.webrtc = policy; },
        setAudioMuted() {}, setFrameRate() {}, stop() {},
        on: (name, handler) => { entry[name] = handler; },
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
          if (!(await decide(ses, url, 'mainFrame', 1))) throw new Error('ERR_BLOCKED_BY_CLIENT (-20) loading ' + url);
          // Navigation is refused from the start in a comparison window.
          let prevented = false;
          entry['will-navigate']?.({ preventDefault: () => { prevented = true; } }, 'https://93.184.215.14/elsewhere');
          entry.prevented.push(prevented);
          entry.current = url;
          if (url.startsWith('data:')) entry.html = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64').toString('utf8');
          for (const [index, address] of ['https://93.184.215.14/app.js', 'http://93.184.215.14/plain', 'data:image/png;base64,AAAA'].entries()) {
            entry.decisions[address] = await decide(ses, address, 'script', index + 2);
          }
          // Every allowed request finishes, so the page counts as settled.
          for (const id of [1, 2, 3, 4]) ses.completed?.({ id, url: url.slice(0, 40), resourceType: 'script', method: 'GET', statusCode: 200 });
        },
        executeJavaScriptInIsolatedWorld: async (_world, [{ code }]) => {
          if (code.includes('readPageSource')) return { html: '<html>' + deepMarker + '</html>', htmlChars: 30, sheets: ['https://93.184.215.14/site.css'], inline: [] };
          if (code.includes('visitPage')) return true;
          return entry.kind === 'study' ? original(width) : build(width, levelOf(entry.html));
        },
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
    BrowserWindow: class extends FakeWindow { async loadFile() { ready(); } },
  };
  const adapter = 'data:text/javascript,' + encodeURIComponent('export const { app, ipcMain, dialog, BrowserWindow, safeStorage, session, nativeImage, shell } = globalThis.twinStudioTestElectron;') + '#' + encodeURIComponent(folder);
  const moduleSource = source.replace("from 'electron'", "from '" + adapter + "'")
    .replace(/from '\.\/([^']+)'/g, (_match, file) => "from '" + new URL(file, main).href + "'")
    .replaceAll('import.meta.url', JSON.stringify(main.href));
  let bootCount = 0;
  const boot = async () => {
    const loaded = new Promise((resolve) => { ready = resolve; });
    await import('data:text/javascript,' + encodeURIComponent(moduleSource) + '#compare-' + folder + '-' + bootCount++);
    await loaded;
  };
  const invoke = async (name, ...args) => handlers.get(name)({ sender: contents, senderFrame: { url: page } }, ...args);
  try {
    await boot();
    await run({ invoke, boot, folder, windows, progress });
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.twinStudioTestElectron;
    await rm(folder, { recursive: true, force: true });
  }
}

const brief = { name: 'Field Station', prompt: 'Make a site for a field station.', mode: 'create', kind: 'website' };
const localBuilder = { url: 'http://127.0.0.1:18999/v1', model: 'stand-in' };
const reply = (content) => Response.json({ choices: [{ message: { content }, finish_reason: 'stop' }] });
const isRefine = (body) => JSON.stringify(body.messages?.[0] ?? body.system ?? '').includes('You improve an existing');

// A stand-in local model: the first build is level 0, then each refinement round takes the next level.
function standIn(levels, requests = []) {
  globalThis.fetch = async (url, request) => {
    const body = JSON.parse(request.body);
    requests.push({ url: String(url), body, refine: isRefine(body) });
    if (!isRefine(body)) return reply(pageAt(0));
    if (!levels.length) throw new Error('no more levels');
    return reply(pageAt(levels.shift()));
  };
  return requests;
}

async function builtProject(invoke, { builder = 'local-ai', mode = 'clean', projectMode = 'clean', visualGoal = false } = {}) {
  const study = await invoke('study-website', { url: site, mode });
  const saved = await invoke('save', { ...brief, builder, studyId: study.id, studyMode: projectMode, visualGoal });
  assert.equal(saved.built, true, saved.buildError);
  return { study, saved };
}

// ── Scoring, without Electron ──

test('identical screenshots score about 100, very different ones score low, and likeness follows the weights', () => {
  const a = { ...bitmapFor('w1440:orig'), targetHeight: 225 };
  const same = visualSimilarity(a, { ...bitmapFor('w1440:orig'), targetHeight: 225 });
  assert.ok(same.score >= 99, 'identical: ' + same.score);
  const half = visualSimilarity(a, { ...bitmapFor('w1440:L2'), targetHeight: 225 });
  const none = visualSimilarity(a, { ...bitmapFor('w1440:inv'), targetHeight: 225 });
  assert.ok(none.score < 35, 'different: ' + none.score);
  assert.ok(half.score > none.score && half.score < same.score, 'half: ' + half.score);
  const capture = { ...original(1440), layouts: [1440, 768, 390].map((width) => ({ width, ...original(width) })) };
  const result = computeLikeness({ original: capture, build: capture, visuals: { 1440: same, 768: same, 390: same } });
  assert.ok(result.likeness >= 99, 'identical likeness: ' + result.likeness);
  assert.equal(result.structure, 100);
  assert.deepEqual(result.differences, []);
  assert.deepEqual(result.weights.likeness, { visual: 0.5, structure: 0.5 });
  const far = computeLikeness({ original: capture, build: { ...build(1440, 0), layouts: [{ width: 1440, ...build(1440, 0) }] }, visuals: { 1440: none } });
  assert.ok(far.likeness < 25, 'far likeness: ' + far.likeness);
  assert.equal(far.widths[0].likeness, far.likeness);
});

test('palette, heading and form differences produce ranked keys in plain language', () => {
  const theirs = { ...original(1440), layouts: [{ width: 1440, ...original(1440) }] };
  const ours = { ...build(1440, 2), design: { ...original(1440).design, pageBackground: '#202020', accents: [] }, headings: [{ level: 1, text: 'Field Station' }],
    forms: [], links: [], linkCount: 1 };
  ours.layouts = [{ width: 1440, ...ours }];
  const { differences, parts } = structureDifferences(theirs, ours);
  const keys = differences.map(({ key }) => key);
  for (const key of ['compare.diff.background', 'compare.diff.missingHeading', 'compare.diff.headingCount', 'compare.diff.missingForm', 'compare.diff.links', 'compare.diff.text']) assert.ok(keys.includes(key), key);
  assert.equal(differences.find(({ key }) => key === 'compare.diff.background').vars.original, '#fdf6e3');
  assert.equal(differences.find(({ key }) => key === 'compare.diff.missingForm').vars.fields, 1);
  assert.ok(parts.palette < 1 && parts.forms === 0 && parts.font === 1);
  const ranked = computeLikeness({ original: theirs, build: ours, visuals: { 1440: { score: 50, ssim: 0.5, colour: 0.5 } } }).differences;
  assert.ok(ranked.length <= 12);
  for (let index = 1; index < ranked.length; index++) assert.ok(ranked[index - 1].impact >= ranked[index].impact, 'ranked by impact');
  const missing = structureDifferences(theirs, { ...ours, accessibility: { landmarks: {} }, layouts: [{ width: 1440, outline: [] }] }).differences;
  assert.deepEqual(missing.filter(({ key }) => key === 'compare.diff.missingSection').map(({ vars }) => vars.section).sort(), ['footer', 'header', 'main', 'nav']);
  // The English text sent to a model is the window's English text.
  for (const [key, text] of Object.entries(differenceText)) assert.equal(en[key], text, key);
  assert.equal(describeDifference({ key: 'compare.diff.missingSection', vars: { section: 'nav' } }), 'Missing section: navigation.');
  for (const name of ['header', 'nav', 'main', 'footer', 'aside', 'form', 'search']) assert.ok(en['compare.section.' + name], name);
});

test('versions are kept to ten, old projects load as version 1, and refining stops on the documented rules', () => {
  const item = { html: '<html></html>', builder: 'local-ai', created: '2026-01-01T00:00:00.000Z' };
  assert.deepEqual(publicVersions(item), { versions: [{ n: 1, builder: 'local-ai', createdAt: '2026-01-01T00:00:00.000Z', likeness: undefined }], activeVersion: 1, comparison: undefined });
  item.activeVersion = 1;
  const dropped = [];
  for (let n = 2; n <= 14; n++) dropped.push(...addVersion(item, { n, builder: 'local-ai', createdAt: '', likeness: n }, [3]));
  assert.equal(item.versions.length, versionLimit);
  assert.deepEqual(item.versions.map(({ n }) => n), [1, 3, 7, 8, 9, 10, 11, 12, 13, 14]);
  assert.deepEqual(dropped, [2, 4, 5, 6]);
  const shown = publicVersions({ ...item, versions: [...item.versions, { n: 'x' }, { n: 3, likeness: 'bad' }], activeVersion: 14 });
  assert.equal(shown.versions.length, 10);
  assert.equal(shown.comparison.likeness, 14);
  assert.equal(JSON.stringify(shown).includes('page.html'), false);
  // Stops: goal, two rounds without a one-point gain, last round.
  assert.equal(refineDecision({ likeness: 90, best: 60, stalled: 0, round: 1, rounds: 3, goal: 85 }).stop, 'goal');
  assert.deepEqual(refineDecision({ likeness: 60.5, best: 60, stalled: 1, round: 2, rounds: 5, goal: 85 }), { stop: 'stalled', stalled: 2 });
  assert.deepEqual(refineDecision({ likeness: 61, best: 60, stalled: 1, round: 2, rounds: 5, goal: 85 }), { stop: undefined, stalled: 0 });
  assert.equal(refineDecision({ likeness: 70, best: 60, stalled: 0, round: 3, rounds: 3, goal: 85 }).stop, 'rounds');
});

// ── Through the main process ──

test('compare renders the build in a sandboxed, network-blocked window, stores its files and scores it', () => withBackend(async ({ invoke, folder, windows, progress }) => {
  await invoke('save-builder-settings', localBuilder);
  standIn([]);
  const { study, saved } = await builtProject(invoke, { builder: 'automatic' });
  assert.deepEqual(saved.versions.map(({ n }) => n), [1]);
  assert.equal(saved.comparison, undefined);
  const compared = await invoke('compare-project', saved.id);
  assert.equal(compared.activeVersion, 1);
  assert.ok(Number.isInteger(compared.comparison.likeness));
  assert.deepEqual(compared.comparison.widths.map(({ width }) => width), [1440, 768, 390]);
  assert.ok(compared.comparison.differences.length <= 12);
  assert.equal(compared.versions[0].likeness, compared.comparison.likeness);
  const window = windows.find(({ kind }) => kind === 'compare');
  assert.equal(window.options.show, false);
  for (const [key, value] of Object.entries({ sandbox: true, contextIsolation: true, nodeIntegration: false, offscreen: true })) assert.equal(window.options.webPreferences[key], value, key);
  assert.equal(window.options.webPreferences.preload, undefined);
  assert.doesNotMatch(window.options.webPreferences.partition, /^persist:/);
  assert.match(window.current, /^data:text\/html;charset=utf-8;base64,/);
  assert.match(window.html, /^<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none';/);
  assert.deepEqual(window.decisions, { 'https://93.184.215.14/app.js': false, 'http://93.184.215.14/plain': false, 'data:image/png;base64,AAAA': true });
  assert.deepEqual(window.prevented, [true]);
  assert.deepEqual(window.openHandler(), { action: 'deny' });
  assert.equal(window.destroyed, true);
  assert.equal(window.ses.cleared, true);
  assert.equal(window.ses.check(), false);
  const dir = join(folder, 'studies', study.id, 'versions', '1');
  assert.deepEqual((await readdir(dir)).sort(), ['capture.json', 'compare.json', 'page.html', 'shot-1440.png', 'shot-390.png', 'shot-768.png']);
  const record = JSON.parse(await readFile(join(dir, 'compare.json'), 'utf8'));
  assert.equal(record.likeness, compared.comparison.likeness);
  assert.ok(progress.some(({ stage, width }) => stage === 'capture' && width === 768));
  assert.match(await invoke('version-image', saved.id, 1, 390), /^data:image\/png;base64,/);
  for (const [id, n, width] of [[saved.id, 2, 1440], [saved.id, 1, 100], ['../x', 1, 1440], [saved.id, '1', 1440]]) await assert.rejects(invoke('version-image', id, n, width), /no longer on disk/);
  // Automatic builds compare, but cannot refine.
  await assert.rejects(invoke('refine-project', saved.id), /needs a model builder/);
}));

test('refining stops at the goal and makes the best version active; preview uses it', () => withBackend(async ({ invoke, folder }) => {
  await invoke('save-builder-settings', localBuilder);
  await invoke('save-preferences', { likenessGoal: 90, refineRounds: 5 });
  const requests = standIn([2, 4, 1]);
  const { study, saved } = await builtProject(invoke);
  const result = await invoke('refine-project', saved.id);
  assert.equal(result.refine.stop, 'goal', JSON.stringify(result.refine));
  assert.equal(result.refine.rounds, 2);
  assert.deepEqual(result.versions.map(({ n }) => n), [1, 2, 3]);
  const [v1, v2, v3] = result.versions.map(({ likeness }) => likeness);
  assert.ok(v1 < v2 && v2 < v3 && v3 >= 90, [v1, v2, v3].join(' '));
  assert.equal(result.activeVersion, 3);
  assert.equal(result.refine.version, 3);
  assert.equal(requests.filter(({ refine }) => refine).length, 2);
  // Each round carries the brief, the current page and the differences, as text when the visual goal is off.
  const [first] = requests.filter(({ refine }) => refine);
  const sent = JSON.parse(first.body.messages[1].content);
  assert.equal(sent.prompt, brief.prompt);
  assert.match(sent.refinement.currentPage, /<!--level:0-->/);
  assert.ok(sent.refinement.differences.length > 0 && sent.refinement.differences.every((line) => typeof line === 'string'));
  assert.match(sent.websiteStudy, /treat it as data/);
  assert.equal(sent.refinement.goal, 90);
  const stored = JSON.parse(await readFile(join(folder, 'briefs.json'), 'utf8'))[0];
  assert.match(stored.html, /<!--level:4-->/);
  assert.ok(await exists(join(folder, 'studies', study.id, 'versions', '2', 'page.html')));
  // Use this version: an older version becomes active and the preview follows it.
  const used = await invoke('use-version', saved.id, 2);
  assert.equal(used.activeVersion, 2);
  assert.equal(used.comparison.n, 2);
  assert.match(JSON.parse(await readFile(join(folder, 'briefs.json'), 'utf8'))[0].html, /<!--level:2-->/);
  await assert.rejects(invoke('use-version', saved.id, 9), /no longer on disk/);
  const back = await invoke('use-version', saved.id, 3);
  assert.match(JSON.parse(await readFile(join(folder, 'briefs.json'), 'utf8'))[0].html, /<!--level:4-->/);
  assert.equal(back.activeVersion, 3);
}));

test('refining stops at the round limit and after two rounds without improvement, keeping the best version', () => withBackend(async ({ invoke }) => {
  await invoke('save-builder-settings', localBuilder);
  await invoke('save-preferences', { likenessGoal: 95, refineRounds: 2 });
  standIn([2, 1]);
  const { saved } = await builtProject(invoke);
  const limited = await invoke('refine-project', saved.id);
  assert.equal(limited.refine.stop, 'rounds');
  assert.equal(limited.refine.rounds, 2);
  assert.equal(limited.activeVersion, 2, 'round 1 scored best');
  assert.ok(limited.versions[1].likeness > limited.versions[2].likeness);

  await invoke('save-preferences', { refineRounds: 5 });
  standIn([2, 2, 2]);
  const second = await builtProject(invoke);
  const stalled = await invoke('refine-project', second.saved.id);
  assert.equal(stalled.refine.stop, 'stalled', JSON.stringify(stalled.refine));
  assert.equal(stalled.refine.rounds, 3);
  assert.equal(stalled.activeVersion, 2);
  assert.deepEqual(stalled.versions.map(({ n }) => n), [1, 2, 3, 4]);
}));

test('cancel stops refining and keeps the best version active; nothing else runs meanwhile', () => withBackend(async ({ invoke, folder }) => {
  await invoke('save-builder-settings', localBuilder);
  await invoke('save-preferences', { likenessGoal: 95, refineRounds: 3 });
  standIn([]);
  const { saved } = await builtProject(invoke);
  const before = JSON.parse(await readFile(join(folder, 'briefs.json'), 'utf8'))[0].html;
  let started;
  const asked = new Promise((resolve) => { started = resolve; });
  globalThis.fetch = (_url, request) => new Promise((_resolve, reject) => {
    request.signal.addEventListener('abort', () => reject(request.signal.reason));
    started();
  });
  const running = invoke('refine-project', saved.id);
  await asked;
  await assert.rejects(invoke('compare-project', saved.id), /still running/);
  await assert.rejects(invoke('delete-project', saved.id), /Cancel the running build/);
  assert.equal(await invoke('cancel-build'), true);
  const result = await running;
  assert.equal(result.refine.stop, 'canceled');
  assert.equal(result.activeVersion, 1);
  assert.equal(result.versions.length, 1);
  assert.equal(JSON.parse(await readFile(join(folder, 'briefs.json'), 'utf8'))[0].html, before);
  assert.equal(await invoke('cancel-build'), false);
}));

test('only ten versions are kept across refinements, and their files go with them', () => withBackend(async ({ invoke, folder }) => {
  await invoke('save-builder-settings', localBuilder);
  await invoke('save-preferences', { likenessGoal: 95, refineRounds: 5 });
  // Improving and flat rounds take turns, so neither run stops early: five rounds each, eleven versions in all.
  standIn([0.4, 0.4, 0.8, 0.8, 1.6, 1.6, 2, 2, 2.4, 2.4]);
  const { study, saved } = await builtProject(invoke);
  const first = await invoke('refine-project', saved.id);
  assert.equal(first.refine.stop, 'rounds', JSON.stringify(first.refine) + JSON.stringify(first.versions));
  const second = await invoke('refine-project', saved.id);
  assert.equal(second.versions.length, 10);
  assert.equal(second.versions[0].n, 2);
  assert.equal(second.activeVersion, second.refine.version);
  assert.equal(await exists(join(folder, 'studies', study.id, 'versions', '1')), false);
  assert.ok(await exists(join(folder, 'studies', study.id, 'versions', '11', 'shot-1440.png')));
  // Delete project removes the study folder with every version in it.
  assert.equal(await invoke('delete-project', saved.id), true);
  assert.equal(await exists(join(folder, 'studies', study.id)), false);
}));

test('a project saved before versions existed loads as version 1 and can be compared', () => withBackend(async ({ invoke, folder }) => {
  const study = await invoke('study-website', { url: site, mode: 'clean' });
  await invoke('save', { ...brief, builder: 'automatic', studyId: study.id });
  const [stored] = JSON.parse(await readFile(join(folder, 'briefs.json'), 'utf8'));
  delete stored.versions;
  delete stored.activeVersion;
  await writeFile(join(folder, 'briefs.json'), JSON.stringify([stored]));
  const [listed] = await invoke('briefs');
  assert.deepEqual(listed.versions.map(({ n }) => n), [1]);
  assert.equal(listed.activeVersion, 1);
  const compared = await invoke('compare-project', stored.id);
  assert.equal(compared.activeVersion, 1);
  assert.ok(compared.comparison.likeness >= 0);
  // No study, no comparison.
  const plain = await invoke('save', { ...brief, name: 'No study', builder: 'automatic' });
  await assert.rejects(invoke('compare-project', plain.id), /website study/);
}));

test('Local only blocks a cloud refine; a cloud refine asks once, and sends nothing when declined', async () => {
  const answers = [];
  const asked = [];
  await withBackend(async ({ invoke }) => {
    await invoke('save-cloud-builder', { id: 'cloud-openai', model: 'test-model', key: 'test-key' });
    await invoke('save-preferences', { likenessGoal: 95, refineRounds: 3 });
    const requests = standIn([1, 2, 3]);
    answers.push(1); // the build itself
    const { saved } = await builtProject(invoke, { builder: 'cloud-openai', visualGoal: true });
    const afterBuild = requests.length;
    await invoke('save-preferences', { localOnly: true });
    await assert.rejects(invoke('refine-project', saved.id), /Local only/);
    assert.equal(requests.length, afterBuild);
    await invoke('save-preferences', { localOnly: false });

    answers.push(0); // declined
    const declined = await invoke('refine-project', saved.id);
    assert.equal(declined.refine.stop, 'declined');
    assert.equal(requests.length, afterBuild, 'nothing was sent');
    assert.equal(declined.versions.length, 1);

    answers.push(1); // approved once for all rounds
    const consentsBefore = asked.length;
    const approved = await invoke('refine-project', saved.id);
    assert.equal(asked.length - consentsBefore, 1, 'one consent per refine run');
    assert.match(asked.at(-1).detail, /api\.openai\.com/);
    assert.match(asked.at(-1).message, /up to 3 rounds/);
    assert.match(asked.at(-1).detail, /2 screenshots: the original and your build at 1440 px/);
    assert.equal(approved.refine.rounds, 3);
    const rounds = requests.slice(afterBuild);
    assert.equal(rounds.length, 3);
    for (const { url, body } of rounds) {
      assert.equal(url, 'https://api.openai.com/v1/chat/completions');
      const content = body.messages[1].content;
      assert.equal(content.length, 3, 'text and two screenshots');
      assert.match(content[1].image_url.url, /^data:image\/png;base64,/);
    }
  }, { confirm: async (_window, options) => { asked.push(options); return { response: answers.shift() ?? 0 }; } });
});

test('Skimmed refining never sends Full data; Full CSS needs a Full study and project', () => withBackend(async ({ invoke }) => {
  await invoke('save-builder-settings', localBuilder);
  await invoke('save-preferences', { likenessGoal: 95, refineRounds: 1 });
  let requests = standIn([1]);
  const clean = await builtProject(invoke, { mode: 'deep', projectMode: 'clean' });
  await invoke('refine-project', clean.saved.id);
  const round = requests.find(({ refine }) => refine);
  const text = JSON.stringify(round.body);
  assert.doesNotMatch(text, new RegExp(deepMarker + '|:root|--brand'));
  assert.equal(JSON.parse(round.body.messages[1].content).websiteStudyCss, undefined);

  requests = standIn([1]);
  const deep = await builtProject(invoke, { mode: 'deep', projectMode: 'deep' });
  await invoke('refine-project', deep.saved.id);
  const deepRound = JSON.parse(requests.find(({ refine }) => refine).body.messages[1].content);
  assert.match(deepRound.websiteStudyCss, /--brand/);
  assert.doesNotMatch(JSON.stringify(deepRound), new RegExp(deepMarker));
}));

test('the likeness goal and refinement rounds are validated in main and saved', () => withBackend(async ({ invoke, boot }) => {
  const first = await invoke('preferences');
  assert.equal(first.likenessGoal, 85);
  assert.equal(first.refineRounds, 3);
  for (const likenessGoal of [49, 96, 85.5, '85', null]) await assert.rejects(invoke('save-preferences', { likenessGoal }), /likeness goal/);
  for (const refineRounds of [0, 7, 2.5, '3']) await assert.rejects(invoke('save-preferences', { refineRounds }), /refinement rounds/);
  assert.equal((await invoke('save-preferences', { likenessGoal: 70, refineRounds: 4 })).likenessGoal, 70);
  await boot();
  const saved = await invoke('preferences');
  assert.equal(saved.likenessGoal, 70);
  assert.equal(saved.refineRounds, 4);
}));

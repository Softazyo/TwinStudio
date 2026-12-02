// Settings → Builds and Settings → AI: refinement rounds, extra website pages, Match my pictures, builds at once,
// pinned versions, AI roles, home-network AIs and Detect. Stubbed Electron, temporary folders, no real network.
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { detectPorts, detectServers, detectTools } from '../ai-detect.mjs';
import { networkModelEndpoint, studyDigest, studyDigestLimit } from '../build-project.mjs';
import { createBuildQueue } from '../build-queue.mjs';
import { addVersion, pictureLikeness, versionLimit, visualSimilarity } from '../compare-build.mjs';
import { checkStudyUrl, pickExtraPages } from '../study-website.mjs';
import { homeHostName, resolveHomeHost } from '../website.mjs';

const main = new URL('../main.mjs', import.meta.url);
const page = new URL('../index.html', import.meta.url).href;
const source = await readFile(main, 'utf8');
const site = 'https://93.184.215.14/';
const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const exists = (path) => stat(path).then(() => true, () => false);
const deepMarker = 'DEEP-ONLY-MARKER';

// ── Stand-in pictures, as in compare-refine.test.mjs: a "PNG" is the signature and a tag that the stand-in
// nativeImage turns into a banded bitmap; a build at level L matches the original's top L/4. ──
const png = (tag) => Buffer.concat([signature, Buffer.from('TAG:' + tag)]);
const bands = [[20, 40, 200], [240, 240, 240], [200, 30, 60], [30, 30, 30], [250, 200, 40]];
function bitmapFor(tag) {
  const [, width, level] = /^w(\d+):(orig|L[\d.]+|inv)$/.exec(tag) ?? [, '1440', 'orig'];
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
    const bitmap = bitmapFor(buffer.subarray(8).toString().replace(/^TAG:/, ''));
    const image = {
      isEmpty: () => false,
      getSize: () => ({ width: bitmap.width, height: bitmap.height }),
      crop: ({ height }) => {
        const copy = Buffer.from(bitmap.data.subarray(0, bitmap.width * height * 4));
        const next = Object.create(image);
        next.getSize = () => ({ width: bitmap.width, height });
        next.toBitmap = () => copy;
        return next;
      },
      toBitmap: () => bitmap.data, resize: () => image, toJPEG: () => buffer, toPNG: () => buffer,
    };
    return image;
  },
};

// What the page description script returns: the studied page (with links for extra pages) or a build at a level.
const links = [
  { text: 'Home', href: site, nav: true },
  { text: 'Section', href: site + '#top' },
  { text: 'Report', href: site + 'report.pdf', nav: true },
  { text: 'Sign in', href: site + 'login', nav: true },
  { text: 'Cart', href: site + 'shop/cart' },
  { text: 'Elsewhere', href: 'https://93.184.215.15/about', nav: true },
  { text: 'Plain', href: 'http://93.184.215.14/plain' },
  { text: 'Blog', href: site + 'blog?page=1' },
  { text: 'Blog again', href: site + 'blog?page=2' },
  { text: 'About', href: site + 'about', nav: true },
  { text: 'Visit', href: site + 'visit/', nav: true },
  { text: 'Contact', href: site + 'contact' },
];
const describe = (width, url) => ({
  title: url.endsWith('/about') ? 'About' : url.includes('visit') ? 'Visit' : 'Field Station', description: '', lang: 'en', dir: 'ltr',
  page: { w: width, h: 2400 }, viewport: { w: width, h: 900 }, sidewaysScroll: false,
  design: { pageBackground: '#fdf6e3', textColors: [{ value: '#073642', count: 40 }], backgrounds: [], borders: [], accents: [{ value: '#d33682', count: 9 }],
    fonts: [{ value: 'Georgia, serif', count: 30 }], fontSizes: [], fontWeights: [], spacing: [], radii: [], shadows: [], maxWidths: [] },
  type: { body: 16, h1: 48, h2: 28, h3: 20 },
  outline: [{ tag: 'header', role: 'banner', label: '', box: { x: 0, y: 0, w: width, h: 80 }, depth: 0 }],
  headings: [{ level: 1, text: 'Field Station' }, { level: 2, text: 'Plan your visit' }],
  links, linkCount: links.length, forms: [], text: 'Field Station on the northern coast. ' + 'Words. '.repeat(400),
  accessibility: { imagesWithoutAlt: 0, inputsWithoutLabel: 0, buttonsWithoutName: 0, headingOrderIssues: 0, h1Count: 1, langSet: true, landmarks: { header: 1, nav: 1, main: 1, footer: 1 } },
  images: { count: 0, withoutAlt: 0 },
});
const levelOf = (html) => Number(/<!--level:([\d.]+)-->/.exec(html)?.[1] ?? 0);
const pageAt = (level) => '<!doctype html><html><body><!--level:' + level + '--><h1>Build</h1></body></html>';
const reply = (content) => Response.json({ choices: [{ message: { content }, finish_reason: 'stop' }] });
const isRefine = (body) => JSON.stringify(body.messages?.[0] ?? body.system ?? '').includes('You improve an existing');

async function withBackend(run, { confirm = async () => ({ response: 1 }), pick = async () => ({ canceled: true }) } = {}) {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-builds-ai-'));
  const handlers = new Map();
  const windows = [];
  const sent = [];
  const contents = { setWindowOpenHandler() {}, on() {}, send: (channel, value) => sent.push([channel, value]), session: { setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, webRequest: { onBeforeRequest() {} } } };
  const originalFetch = globalThis.fetch;
  let ready;
  const sessions = new Map();
  const sessionFor = (partition) => {
    if (!sessions.has(partition)) {
      const ses = {
        cleared: false, setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, setDevicePermissionHandler() {},
        getUserAgent: () => 'Mozilla/5.0 Electron/45.3.2', setUserAgent() {}, on() {}, removeListener() {},
        webRequest: { onBeforeRequest: (handler) => { ses.before = handler; }, onCompleted: (handler) => { ses.completed = handler; }, onErrorOccurred() {} },
        closeAllConnections: async () => {}, clearStorageData: async () => { ses.cleared = true; }, clearCache: async () => {},
        fetch: async () => new Response(':root{--brand:#d33682}'),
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
      const entry = { kind: partition.startsWith('study-') ? 'study' : 'compare', options, ses, scripts: [], destroyed: false, current: '', html: '' };
      windows.push(entry);
      let width = 1440;
      this.setContentSize = (w) => { width = w; };
      this.isDestroyed = () => entry.destroyed;
      this.destroy = () => { entry.destroyed = true; };
      this.webContents = {
        setWindowOpenHandler() {}, setWebRTCIPHandlingPolicy() {}, setAudioMuted() {}, setFrameRate() {}, stop() {},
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
          entry.current = url;
          if (url.startsWith('data:')) entry.html = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64').toString('utf8');
          ses.completed?.({ id: 1, url: url.slice(0, 40), resourceType: 'mainFrame', method: 'GET', statusCode: 200 });
        },
        executeJavaScriptInIsolatedWorld: async (_world, [{ code }]) => {
          entry.scripts.push(code);
          if (code.includes('readPageSource')) return { html: '<html>' + deepMarker + '</html>', htmlChars: 30, sheets: [], inline: [] };
          if (code.includes('visitPage')) return true;
          return entry.kind === 'study' ? describe(width, entry.current) : { ...describe(width, 'generated'), links: [], linkCount: 0, text: 'Build' };
        },
      };
    }
  }
  globalThis.twinStudioTestElectron = {
    app: { getPath: () => folder, requestSingleInstanceLock: () => true, whenReady: () => Promise.resolve(), on() {}, quit() {} },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    dialog: { showErrorBox: (_title, message) => { throw new Error(message); }, showMessageBox: confirm, showOpenDialog: (_window, options) => pick(options, folder) },
    safeStorage: { isAsyncEncryptionAvailable: async () => true, encryptStringAsync: async (text) => Buffer.from('sealed:' + text.length), decryptStringAsync: async () => ({ result: 'home-key' }) },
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
    await import('data:text/javascript,' + encodeURIComponent(moduleSource) + '#builds-ai-' + folder + '-' + bootCount++);
    await loaded;
  };
  const invoke = async (name, ...args) => handlers.get(name)({ sender: contents, senderFrame: { url: page } }, ...args);
  try {
    await boot();
    await run({ invoke, boot, folder, windows, sent });
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.twinStudioTestElectron;
    await rm(folder, { recursive: true, force: true });
  }
}

const websiteBrief = { name: 'Field Station', prompt: 'Make a site for a field station.', mode: 'create', kind: 'website' };
const appBrief = { name: 'Field Notes', prompt: 'Make a field notes app.', mode: 'create', kind: 'app' };
const localA = { url: 'http://127.0.0.1:18999/v1', model: 'stand-in-a' };
const localB = { url: 'http://127.0.0.1:18998/v1', model: 'stand-in-b' };

// A stand-in model on 127.0.0.1: builds answer level 0; refinement rounds take the next level.
function standIn(levels, requests = []) {
  globalThis.fetch = async (url, request) => {
    const body = JSON.parse(request.body);
    requests.push({ url: String(url), body, refine: isRefine(body), headers: request.headers });
    if (!isRefine(body)) return reply(pageAt(0));
    if (!levels.length) throw new Error('no more levels');
    return reply(pageAt(levels.shift()));
  };
  return requests;
}

// ── Refinement rounds ──

test('refinement rounds go up to 6, validated in main and offered in the control', () => withBackend(async ({ invoke }) => {
  assert.equal((await invoke('save-preferences', { refineRounds: 6 })).refineRounds, 6);
  for (const refineRounds of [0, 7, 6.5, '6']) await assert.rejects(invoke('save-preferences', { refineRounds }), /1 to 6 refinement rounds/);
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const select = html.slice(html.indexOf('<select id="refine-rounds"'), html.indexOf('</select>', html.indexOf('<select id="refine-rounds"')));
  assert.deepEqual([...select.matchAll(/<option value="(\d)">/g)].map(([, n]) => Number(n)), [1, 2, 3, 4, 5, 6]);
  for (const [key, bad] of [['extraPages', 7], ['extraPages', -1], ['parallelBuilds', 0], ['parallelBuilds', 5], ['matchPictures', 'yes']]) {
    await assert.rejects(invoke('save-preferences', { [key]: bad }));
  }
}));

// ── Extra website pages ──

test('extra pages: same origin only, no anchors, files, sign-in, cart or query-only variants, deduped, navigation first, capped', () => {
  assert.deepEqual(pickExtraPages(site, links, 6), [site + 'about', site + 'visit/', site + 'blog?page=1', site + 'contact']);
  assert.deepEqual(pickExtraPages(site, links, 2), [site + 'about', site + 'visit/']);
  assert.deepEqual(pickExtraPages(site, links, 0), []);
  assert.equal(pickExtraPages(site, Array.from({ length: 40 }, (_, n) => ({ href: site + 'p' + n })), 99).length, 6);
  assert.deepEqual(pickExtraPages('https://en.example/wiki/Main', [{ href: 'https://en.example/wiki/Special:Search' }, { href: 'https://en.example/wiki/Special:UserLogin' }, { href: 'https://en.example/my_account/x' }, { href: 'https://en.example/w/index.php?title=Special:CreateAccount&returnto=Main' }, { href: 'https://en.example/w/index.php?title=Main&action=edit' }, { href: 'https://en.example/wiki/Tides' }], 3), ['https://en.example/wiki/Tides']);
});

test('a Skimmed study with two extra pages captures each page the same way and never runs the Full script', () => withBackend(async ({ invoke, folder, windows, sent }) => {
  await invoke('save-preferences', { extraPages: 2 });
  const summary = await invoke('study-website', { url: site, mode: 'clean' });
  const studies = windows.filter(({ kind }) => kind === 'study');
  assert.equal(studies.length, 3, 'one window per page');
  assert.deepEqual(studies.map(({ current }) => current), [site, site + 'about', site + 'visit/']);
  for (const study of studies) {
    assert.ok(study.scripts.every((code) => !code.includes('readPageSource')), 'no Full script in Skimmed');
    assert.equal(study.destroyed, true);
    assert.equal(study.ses.cleared, true);
    assert.equal(study.options.webPreferences.sandbox, true);
  }
  assert.deepEqual(summary.pages.map(({ n, url, title }) => [n, url, title]), [[1, site, 'Field Station'], [2, site + 'about', 'About'], [3, site + 'visit/', 'Visit']]);
  assert.match(summary.notes, /2 other pages of the site/);
  const dir = join(folder, 'studies', summary.id);
  for (const n of [2, 3]) assert.deepEqual((await readdir(join(dir, 'pages', String(n)))).sort(), ['capture.json', 'shot-1440.png', 'shot-390.png', 'shot-768.png']);
  assert.match(await invoke('study-image', summary.id, 768, 2), /^data:image\/png;base64,/);
  await assert.rejects(invoke('study-image', summary.id, 768, 9), /saved website study/);
  assert.ok(sent.some(([channel, value]) => channel === 'study-progress' && value.page === 3 && value.pages === 3 && value.stage === 'capture'));
}));

test('the builder digest covers every page within the character cap, main page first', () => {
  const capture = { mode: 'clean', url: site, widths: [1440], ...describe(1440, site), layouts: [{ width: 1440, page: { w: 1440, h: 2400 }, type: {}, outline: describe(1440, site).outline }] };
  const pages = Array.from({ length: 6 }, (_, n) => ({ ...capture, finalUrl: site + 'page-' + n, title: 'Page ' + n + ' '.repeat(5) + 'x'.repeat(300), headings: Array.from({ length: 50 }, (_, h) => ({ level: 2, text: 'Heading ' + h })) }));
  const digest = studyDigest(capture, pages);
  assert.ok(digest.length <= studyDigestLimit, String(digest.length));
  assert.match(digest, /^Website study \(Skimmed\)/);
  assert.match(digest, /Other pages of the same site/);
  assert.match(digest, /Page 7 \/page-5/);
  assert.ok(digest.indexOf('Visible text excerpt') < digest.indexOf('Other pages'));
  assert.equal(studyDigest(capture).length <= studyDigestLimit, true);
});

// ── Match my pictures ──

test('picture likeness: identical bitmaps score about 100, different ones low, best width per picture averaged', () => {
  const picture = { ...bitmapFor('w1440:orig'), targetHeight: 240 };
  const same = visualSimilarity(picture, { ...bitmapFor('w1440:orig'), targetHeight: 240 });
  const other = visualSimilarity(picture, { ...bitmapFor('w1440:inv'), targetHeight: 240 });
  assert.ok(same.score >= 99 && other.score < 40, same.score + ' ' + other.score);
  const result = pictureLikeness([{ n: 1, score: 90, width: 390 }, { n: 2, score: 50, width: 1440 }]);
  assert.equal(result.likeness, 70);
  assert.equal(result.mode, 'pictures');
  assert.deepEqual(result.differences.map(({ key, vars }) => [key, vars.n]), [['compare.diff.picture', 2]]);
});

test('an App with pictures compares against them; Refine only with Match my pictures on, sending pictures only with the visual goal', async () => {
  const pictures = await mkdtemp(join(tmpdir(), 'twinstudio-pictures-'));
  const files = [join(pictures, 'one.png'), join(pictures, 'two.png')];
  try {
    await writeFile(files[0], png('w1440:orig'));
    await writeFile(files[1], png('w1440:L2'));
    await withBackend(async ({ invoke, folder, windows }) => {
      await invoke('save-builder-settings', localA);
      const requests = standIn([4]);
      const attached = await invoke('attach-images');
      const saved = await invoke('save', { ...appBrief, builder: 'local-ai', images: attached.map(({ id }) => id), visualGoal: true });
      assert.equal(saved.built, true, saved.buildError);
      const compared = await invoke('compare-project', saved.id);
      assert.equal(compared.comparison.mode, 'pictures');
      assert.deepEqual(compared.comparison.pictures.map(({ n }) => n), [1, 2]);
      assert.ok(Number.isInteger(compared.comparison.likeness));
      assert.ok(windows.some(({ kind }) => kind === 'compare'));
      assert.ok(await exists(join(folder, 'projects', saved.id, 'versions', '1', 'shot-1440.png')));
      assert.match(await invoke('project-picture', saved.id, 2), /^data:image\/png;base64,/);
      await assert.rejects(invoke('project-picture', saved.id, 3), /Attach the pictures again/);
      // Off: the likeness is reported, but Refine is refused.
      await assert.rejects(invoke('refine-project', saved.id), /Match my pictures/);
      await invoke('save-preferences', { matchPictures: true, refineRounds: 1, likenessGoal: 95 });
      const refined = await invoke('refine-project', saved.id);
      assert.equal(refined.refine.rounds, 1, JSON.stringify(refined.refine));
      const round = requests.find(({ refine }) => refine);
      const content = round.body.messages[1].content;
      assert.equal(content.length, 4, 'text, two pictures and the build');
      assert.match(content[0].text, /pictures the owner supplied/);
      assert.equal(JSON.parse(content[0].text.split(' The images before')[0]).websiteStudy, undefined);
      assert.ok(refined.comparison.likeness > compared.comparison.likeness);
      // Pictures that merely appear in a briefs file are never read.
      const store = join(folder, 'briefs.json');
      const list = JSON.parse(await readFile(store, 'utf8'));
      list[0].images = list[0].images.map((image) => ({ ...image, id: 'planted' }));
      await writeFile(store, JSON.stringify(list));
      await assert.rejects(invoke('compare-project', saved.id), /Attach the pictures again/);
    }, { pick: async () => ({ filePaths: files }) });
  } finally { await rm(pictures, { recursive: true, force: true }); }
});

// ── Builds at once ──

test('the queue holds builds beyond the limit, runs them in order, and cancels one while it waits', () => withBackend(async ({ invoke, sent }) => {
  await invoke('save-preferences', { builderQuestions: 'decide' }); // counts build requests; the question step is in safety.test.mjs
  await invoke('save-builder-settings', localA);
  const started = [];
  const finish = new Map();
  globalThis.fetch = (_url, request) => new Promise((resolve, reject) => {
    const name = JSON.parse(JSON.parse(request.body).messages[1].content).name;
    started.push(name);
    finish.set(name, () => resolve(reply(pageAt(0))));
    request.signal.addEventListener('abort', () => reject(request.signal.reason));
  });
  const until = async (check) => { for (let i = 0; i < 200 && !check(); i++) await new Promise((done) => setTimeout(done, 10)); assert.ok(check()); };
  const builds = ['One', 'Two', 'Three'].map((name) => invoke('save', { ...appBrief, name, builder: 'local-ai' }));
  await until(() => started.length === 1);
  await until(() => (sent.filter(([channel]) => channel === 'build-queue').at(-1)?.[1].length ?? 0) === 3);
  const queue = await invoke('build-queue');
  assert.deepEqual(queue.map(({ name, state, ahead }) => [name, state, ahead]), [['One', 'running', undefined], ['Two', 'waiting', 0], ['Three', 'waiting', 1]]);
  assert.equal(await invoke('cancel-build', queue[1].id), true);
  const two = await builds[1];
  assert.equal(two.built, false);
  assert.match(two.buildError, /canceled/i);
  assert.deepEqual(started, ['One'], 'nothing more starts while the slot is taken');
  finish.get('One')();
  assert.equal((await builds[0]).built, true);
  await until(() => started.length === 2);
  assert.deepEqual(started, ['One', 'Three']);
  finish.get('Three')();
  assert.equal((await builds[2]).built, true);
  assert.deepEqual(await invoke('build-queue'), []);
  // Two at once: both start together.
  await invoke('save-preferences', { parallelBuilds: 2 });
  started.length = 0;
  const pair = ['Four', 'Five'].map((name) => invoke('save', { ...appBrief, name, builder: 'local-ai' }));
  await until(() => started.length === 2);
  for (const name of ['Four', 'Five']) finish.get(name)();
  for (const result of await Promise.all(pair)) assert.equal(result.built, true);
}));

test('the queue module keeps order, counts those ahead and frees a slot for the next job', async () => {
  let limit = 1;
  const queue = createBuildQueue({ limit: () => limit });
  const [a, b, c] = ['a', 'b', 'c'].map((id) => queue.enter(id, 'build', id));
  assert.deepEqual(queue.snapshot().map(({ state, ahead }) => [state, ahead]), [['running', undefined], ['waiting', 0], ['waiting', 1]]);
  assert.throws(() => queue.enter('a', 'build', 'a'), /already building/);
  assert.equal(queue.cancel('b'), true);
  await assert.rejects(b.ready, /canceled/);
  queue.leave(a);
  await c.ready;
  limit = 3;
  const d = queue.enter('d', 'refine', 'd');
  await d.ready;
  assert.deepEqual(queue.snapshot().map(({ id, state }) => [id, state]), [['c', 'running'], ['d', 'running']]);
});

// ── Pinned versions ──

test('pinned versions survive the version limit', () => {
  const item = { html: '<html></html>', builder: 'local-ai', created: '2026-01-01T00:00:00.000Z', activeVersion: 1, versions: [{ n: 1 }, { n: 2, pinned: true }] };
  for (let n = 3; n <= 20; n++) addVersion(item, { n, builder: 'local-ai', createdAt: '' });
  assert.equal(item.versions.length, versionLimit);
  assert.ok(item.versions.some(({ n, pinned }) => n === 2 && pinned));
  assert.ok(item.versions.some(({ n }) => n === 1));
});

test('a pinned version keeps its files, survives studying the site again, and is counted in the pinned size', () => withBackend(async ({ invoke, folder }) => {
  const study = await invoke('study-website', { url: site, mode: 'clean' });
  const saved = await invoke('save', { ...websiteBrief, builder: 'automatic', studyId: study.id });
  assert.deepEqual(await invoke('pinned-size'), { bytes: 0, count: 0 });
  const pinned = await invoke('pin-version', saved.id, 1, true);
  assert.equal(pinned.versions[0].pinned, true);
  const first = await invoke('pinned-size');
  assert.equal(first.count, 1);
  assert.ok(first.bytes > 0, 'the page was written to the version folder');
  await invoke('compare-project', saved.id);
  assert.ok((await invoke('pinned-size')).bytes > first.bytes, 'screenshots count too');
  await assert.rejects(invoke('pin-version', saved.id, 5, true), /no longer on disk/);
  const again = await invoke('study-website', { url: site, mode: 'clean', projectId: saved.id });
  const [listed] = await invoke('briefs');
  assert.equal(listed.study.id, again.id);
  assert.deepEqual(listed.versions.map(({ n, pinned: flag, likeness }) => [n, flag, likeness]), [[1, true, undefined]]);
  assert.ok(await exists(join(folder, 'studies', again.id, 'versions', '1', 'shot-1440.png')));
  assert.equal(await exists(join(folder, 'studies', again.id, 'versions', '1', 'compare.json')), false);
  assert.equal(await exists(join(folder, 'studies', study.id)), false);
  assert.equal((await invoke('pinned-size')).count, 1);
  assert.equal((await invoke('pin-version', saved.id, 1, false)).versions[0].pinned, undefined);
  assert.deepEqual(await invoke('pinned-size'), { bytes: 0, count: 0 });
}));

// ── Roles ──

test('roles: default, the refiner used by Refine under the same rules, and a turned-off AI refused', async () => {
  const answers = [];
  const asked = [];
  await withBackend(async ({ invoke }) => {
    await invoke('save-builder-settings', localA);
    const b = await invoke('save-builder-settings', localB);
    await invoke('save-cloud-builder', { id: 'cloud-openai', model: 'test-model', key: 'test-key' });
    assert.equal((await invoke('save-preferences', { defaultBuilder: b.id })).defaultBuilder, b.id);
    await assert.rejects(invoke('save-preferences', { refineBuilder: 'local-ai:00000000-0000-4000-8000-000000000009' }), /available AI for refining/);
    await invoke('save-preferences', { refineBuilder: b.id, likenessGoal: 95, refineRounds: 1 });
    const requests = standIn([2]);
    const study = await invoke('study-website', { url: site, mode: 'clean' });
    const saved = await invoke('save', { ...websiteBrief, builder: 'local-ai', studyId: study.id });
    const refined = await invoke('refine-project', saved.id);
    const round = requests.find(({ refine }) => refine);
    assert.equal(round.url, 'http://127.0.0.1:18998/v1/chat/completions', 'the refiner answered');
    assert.equal(refined.versions.at(-1).builder, b.id);
    // A cloud refiner follows Local only and asks first.
    await invoke('save-preferences', { refineBuilder: 'cloud-openai', localOnly: true });
    await assert.rejects(invoke('refine-project', saved.id), /Local only/);
    await invoke('save-preferences', { localOnly: false });
    answers.push(0);
    assert.equal((await invoke('refine-project', saved.id)).refine.stop, 'declined');
    assert.match(asked.at(-1).detail, /api\.openai\.com/);
    // A refiner that is turned off leaves Refine to the project's own builder.
    await invoke('save-preferences', { refineBuilder: b.id, disabledBuilders: [b.id] });
    standIn([3], requests);
    await invoke('refine-project', saved.id);
    assert.equal(requests.filter(({ refine }) => refine).at(-1).url, 'http://127.0.0.1:18999/v1/chat/completions');
    // A turned-off AI cannot build, by a new brief or a switch.
    await invoke('save-preferences', { disabledBuilders: ['local-ai'] });
    const paused = await invoke('save', { ...appBrief, builder: 'local-ai' });
    assert.match(paused.buildError, /switched off/);
    await invoke('save-preferences', { disabledBuilders: [b.id] });
    await assert.rejects(invoke('retry-build', paused.id, b.id), /switched off/);
    await assert.rejects(invoke('save-preferences', { disabledBuilders: ['local-ai:00000000-0000-4000-8000-000000000009'] }), /AIs to turn off/);
    // Removing an AI clears its roles.
    const after = await invoke('remove-builder-settings', b.id);
    assert.equal(after.defaultBuilder, 'automatic');
    assert.equal(after.refineBuilder, '');
    assert.deepEqual(after.disabledBuilders, []);
  }, { confirm: async (_window, options) => { asked.push(options); return { response: answers.shift() ?? 1 }; } });
});

// ── Home network ──

test('home-network addresses: private accepted, public and loopback refused, and the website study still refuses private ones', async () => {
  for (const address of ['http://192.168.1.250:11434/v1', 'https://10.0.0.7/v1', 'http://172.20.1.1:1234', 'http://nas.local:8080/v1', 'http://homeserver:11434/v1']) {
    assert.match(networkModelEndpoint(address).href, /\/chat\/completions$/, address);
  }
  for (const address of ['http://8.8.8.8/v1', 'http://172.32.0.1/v1', 'http://127.0.0.1:11434/v1', 'http://localhost/v1', 'http://api.example.com/v1', 'http://[fd00::1]/v1', 'ftp://192.168.1.2/', 'http://user:pw@192.168.1.2/', 'http://192.168.1.2/v1?x=1']) {
    assert.throws(() => networkModelEndpoint(address), Error, address);
  }
  assert.equal(homeHostName('printer.local'), true);
  assert.equal(homeHostName('example.com'), false);
  await assert.rejects(resolveHomeHost('nas.local', async () => [{ address: '93.184.215.14' }]), /private home-network/);
  await assert.rejects(resolveHomeHost('nas.local', async () => [{ address: '192.168.1.5' }, { address: '8.8.4.4' }]), /private home-network/);
  assert.deepEqual(await resolveHomeHost('nas.local', async () => [{ address: '192.168.1.5' }]), ['192.168.1.5']);
  for (const address of ['https://192.168.1.250/', 'https://10.0.0.7/', 'https://nas.local/']) await assert.rejects(checkStudyUrl(address), Error, address);
});

test('a home-network AI is saved with an encrypted key, counts as local for Local only, and asks once over http', async () => {
  const asked = [];
  await withBackend(async ({ invoke, folder }) => {
    const saved = await invoke('save-builder-settings', { kind: 'network', name: 'Den PC', url: 'http://192.168.1.250:11434/v1', model: 'llama', key: 'secret-home-key' });
    assert.deepEqual(saved, { id: 'local-ai', kind: 'network', name: 'Den PC', url: 'http://192.168.1.250:11434/v1/chat/completions', model: 'llama', hasKey: true });
    assert.doesNotMatch(await readFile(join(folder, 'builder.json'), 'utf8'), /secret-home-key/);
    assert.doesNotMatch(JSON.stringify(await invoke('builder-settings')), /secret|sealed/);
    await assert.rejects(invoke('save-builder-settings', { kind: 'network', url: 'http://8.8.8.8/v1' }), /private home-network address/);
    await assert.rejects(invoke('save-builder-settings', { url: 'http://192.168.1.250:11434/v1', model: 'x' }), /127\.0\.0\.1/);
    await assert.rejects(invoke('save-builder-settings', { id: 'local-ai', url: 'http://127.0.0.1:1/v1', model: 'x' }), /keeps its kind/);
    await invoke('save-preferences', { localOnly: true });
    const requests = [];
    globalThis.fetch = async (url, request) => { requests.push({ url: String(url), auth: request.headers.Authorization }); return reply(pageAt(0)); };
    const first = await invoke('save', { ...appBrief, builder: 'local-ai' });
    assert.equal(first.built, true, first.buildError);
    assert.equal(asked.length, 1);
    assert.match(asked[0].detail, /unencrypted/);
    assert.match(asked[0].message, /192\.168\.1\.250:11434/);
    assert.equal(requests[0].url, 'http://192.168.1.250:11434/v1/chat/completions');
    assert.equal(requests[0].auth, 'Bearer home-key');
    assert.equal((await invoke('save', { ...appBrief, name: 'Second', builder: 'local-ai' })).built, true);
    assert.equal(asked.length, 1, 'asked once');
    // A new address asks again; declining sends nothing.
    await invoke('save-builder-settings', { id: 'local-ai', kind: 'network', name: 'Den PC', url: 'http://192.168.1.251:11434/v1', model: 'llama' });
    const before = requests.length;
    const declined = await invoke('save', { ...appBrief, name: 'Third', builder: 'local-ai' });
    assert.match(declined.buildError, /Home-network request canceled/);
    assert.equal(requests.length, before);
    assert.equal((await invoke('builder-settings'))[0].hasKey, true, 'a blank key keeps the saved one');
  }, { confirm: async (_window, options) => { asked.push(options); return { response: asked.length === 2 ? 0 : 1 }; } });
});

// ── Detect ──

test('Detect probes only 127.0.0.1 on the listed ports, with GET and no body, and lists tools without running them', async () => {
  const calls = [];
  const fetchStub = async (url, init) => {
    calls.push({ url, method: init.method, body: init.body, redirect: init.redirect, signal: Boolean(init.signal) });
    const { port, pathname } = new URL(url);
    if (port === '11434' && pathname === '/api/tags') return Response.json({ models: [{ name: 'qwen3:8b' }] });
    if (port === '11434') return Response.json({ data: [{ id: 'qwen3:8b', owned_by: 'library' }] });
    if (port === '1234') return Response.json({ data: [{ id: 'gemma', owned_by: 'organization_owner' }] });
    if (port === '8080') return new Response('<html>not a model server</html>');
    if (port === '5000') return new Response('', { status: 404 });
    throw new TypeError('fetch failed');
  };
  const servers = await detectServers(fetchStub, 50);
  assert.deepEqual(calls.map(({ url }) => url).sort(), [...detectPorts.map((port) => 'http://127.0.0.1:' + port + '/v1/models'), 'http://127.0.0.1:11434/api/tags'].sort());
  assert.ok(calls.every(({ method, body, redirect, signal }) => method === 'GET' && body === undefined && redirect === 'error' && signal));
  assert.deepEqual(detectPorts, [11434, 1234, 8080, 8000, 18600, 5000, 5001]);
  assert.deepEqual(servers.map(({ port, kind, models }) => [port, kind, models]), [[11434, 'ollama', ['qwen3:8b']], [1234, 'lmstudio', ['gemma']]]);
  const asked = [];
  const tools = await detectTools(async (name) => { asked.push(name); return ['claude', 'opencode'].includes(name) ? 'C:\\Tools\\' + name + '.exe' : ''; });
  assert.deepEqual(tools, ['claude', 'opencode']);
  assert.deepEqual(asked, ['claude', 'codex', 'copilot', 'opencode', 'gemini', 'aider', 'goose', 'qwen']);
});

test('Detect through main uses only the probes and adds nothing', () => withBackend(async ({ invoke }) => {
  const urls = [];
  globalThis.fetch = async (url, init) => { urls.push(String(url)); assert.equal(init.body, undefined); throw new TypeError('fetch failed'); };
  const result = await invoke('detect-ai');
  assert.deepEqual(result.servers, []);
  assert.ok(Array.isArray(result.tools));
  assert.ok(urls.length === 8 && urls.every((url) => url.startsWith('http://127.0.0.1:')));
  assert.deepEqual(await invoke('builder-settings'), []);
}));

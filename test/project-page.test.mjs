import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { buildWithCloudModel, buildWithLocalModel, readUsage } from '../build-project.mjs';
import { aiCost, appendHistory, duplicateBrief, historyEntry, historyLimit, historyOf, projectStats, publicHistory } from '../project-history.mjs';

const main = new URL('../main.mjs', import.meta.url);
const page = new URL('../index.html', import.meta.url).href;
const source = await readFile(main, 'utf8');
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const html = '<!doctype html><html><body><h1>Field Notes</h1></body></html>';
const sse = (events) => new Response(events.map((event) => 'data: ' + (typeof event === 'string' ? event : JSON.stringify(event)) + '\n\n').join(''), { headers: { 'Content-Type': 'text/event-stream' } });
const openAiStream = (usage) => sse([{ choices: [{ delta: { content: html } }] }, { choices: [{ delta: {}, finish_reason: 'stop' }] }, ...(usage ? [{ choices: [], usage }] : []), '[DONE]']);

// The backend with a stand-in for Electron, as in project-storage.test.mjs. Nothing leaves this process: fetch is
// replaced in every test that builds, and the profile is a fresh temporary folder.
async function withBackend(run, { confirm = async () => ({ response: 1 }), openPath = async () => '' } = {}) {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-page-'));
  const handlers = new Map();
  const opened = [];
  const contents = { setWindowOpenHandler() {}, on() {}, send() {}, setWebRTCIPHandlingPolicy() {}, session: { setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, webRequest: { onBeforeRequest() {} } } };
  const originalFetch = globalThis.fetch;
  let ready;
  globalThis.twinStudioTestElectron = {
    app: { getPath: () => folder, requestSingleInstanceLock: () => true, whenReady: () => Promise.resolve(), on() {}, quit() {} },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    dialog: { showErrorBox: (_title, message) => { throw new Error(message); }, showMessageBox: confirm, showOpenDialog: async () => ({ canceled: true }) },
    safeStorage: {
      isAsyncEncryptionAvailable: async () => true,
      encryptStringAsync: async () => Buffer.from('test-ciphertext'),
      decryptStringAsync: async () => ({ result: 'test-key' }),
    },
    shell: { openPath: async (path) => { opened.push(path); return openPath(path); } },
    BrowserWindow: class {
      webContents = contents;
      isDestroyed() { return false; }
      async loadFile() { ready(); }
    },
  };
  const adapter = 'data:text/javascript,' + encodeURIComponent('export const { app, ipcMain, dialog, BrowserWindow, safeStorage, session, nativeImage, shell } = globalThis.twinStudioTestElectron;') + '#' + encodeURIComponent(folder);
  const moduleSource = source.replace("from 'electron'", "from '" + adapter + "'")
    .replace(/from '\.\/([^']+)'/g, (_match, file) => "from '" + new URL(file, main).href + "'")
    .replaceAll('import.meta.url', JSON.stringify(main.href));
  const invoke = (name, ...args) => handlers.get(name)({ sender: contents, senderFrame: { url: page } }, ...args);
  const foreign = (name, ...args) => handlers.get(name)({ sender: {}, senderFrame: { url: 'https://example.com/' } }, ...args);
  try {
    const loaded = new Promise((resolve) => { ready = resolve; });
    await import('data:text/javascript,' + encodeURIComponent(moduleSource) + '#' + folder);
    await loaded;
    await run({ invoke, foreign, handlers, folder, store: join(folder, 'briefs.json'), opened });
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.twinStudioTestElectron;
    await rm(folder, { recursive: true, force: true });
  }
}

test('usage is read from every provider shape the builders talk to', () => {
  assert.deepEqual(readUsage({ usage: { prompt_tokens: 6120, completion_tokens: 3904, total_tokens: 10024 } }), { tokensIn: 6120, tokensOut: 3904 }, 'OpenAI style');
  assert.deepEqual(readUsage({ usage: { input_tokens: 1000, output_tokens: 250, cache_read_input_tokens: 200, cache_creation_input_tokens: 50 } }), { tokensIn: 1250, tokensOut: 250 }, 'Anthropic');
  assert.deepEqual(readUsage({ usageMetadata: { promptTokenCount: 900, candidatesTokenCount: 300, thoughtsTokenCount: 40 } }), { tokensIn: 900, tokensOut: 340 }, 'Gemini');
  assert.deepEqual(readUsage({ timings: { prompt_n: 700, cache_n: 100, predicted_n: 420 } }), { tokensIn: 800, tokensOut: 420 }, 'llama.cpp timings');
  assert.deepEqual(readUsage({ usage: { prompt_tokens: 512, completion_tokens: 64 }, timings: { prompt_n: 1, predicted_n: 1 } }), { tokensIn: 512, tokensOut: 64 }, 'llama.cpp usage wins over timings');
  assert.deepEqual(readUsage({ prompt_eval_count: 30, eval_count: 12 }), { tokensIn: 30, tokensOut: 12 }, 'Ollama');
  for (const value of [undefined, null, {}, { usage: {} }, { usage: { prompt_tokens: -1, completion_tokens: 'x' } }, { usage: { prompt_tokens: 0, completion_tokens: 0 } }, { usageMetadata: { promptTokenCount: 1.5 } }]) {
    assert.equal(readUsage(value), undefined, JSON.stringify(value));
  }
});

test('streamed and plain answers hand the usage back on fit, and OpenAI is asked to include it', async () => {
  const originalFetch = globalThis.fetch;
  const bodies = [];
  try {
    globalThis.fetch = async (_url, request) => { bodies.push(JSON.parse(request.body)); return openAiStream({ prompt_tokens: 1200, completion_tokens: 340 }); };
    let fit = {};
    assert.match(await buildWithCloudModel({ name: 'A', prompt: 'B' }, 'cloud-openai', 'gpt-test', 'test-key', undefined, fit), /Field Notes/);
    assert.deepEqual(fit.usage, { tokensIn: 1200, tokensOut: 340 });
    assert.deepEqual(bodies[0].stream_options, { include_usage: true });

    globalThis.fetch = async (_url, request) => {
      bodies.push(JSON.parse(request.body));
      return sse([{ type: 'message_start', message: { usage: { input_tokens: 2048, output_tokens: 1 } } }, { type: 'content_block_delta', delta: { type: 'text_delta', text: html } },
        { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 777 } }, { type: 'message_stop' }]);
    };
    fit = {};
    await buildWithCloudModel({ name: 'A', prompt: 'B' }, 'cloud-anthropic', 'claude-test', 'test-key', undefined, fit);
    assert.deepEqual(fit.usage, { tokensIn: 2048, tokensOut: 777 });
    assert.equal(bodies.at(-1).stream_options, undefined, 'only OpenAI gets stream_options');

    globalThis.fetch = async () => new Response(JSON.stringify({ choices: [{ message: { content: html }, finish_reason: 'stop' }], usageMetadata: { promptTokenCount: 50, candidatesTokenCount: 60 } }), { headers: { 'Content-Type': 'application/json' } });
    fit = {};
    await buildWithCloudModel({ name: 'A', prompt: 'B' }, 'cloud-gemini', 'gemini-test', 'test-key', undefined, fit);
    assert.deepEqual(fit.usage, { tokensIn: 50, tokensOut: 60 });

    globalThis.fetch = async (url, request) => {
      assert.equal(new URL(url).hostname, '127.0.0.1');
      bodies.push(JSON.parse(request.body));
      return sse([{ choices: [{ delta: { content: html } }] }, { choices: [{ delta: {}, finish_reason: 'stop' }], timings: { prompt_n: 3000, cache_n: 0, predicted_n: 900 } }, '[DONE]']);
    };
    fit = { budget: 2048, tokens: 10 };
    await buildWithLocalModel({ name: 'A', prompt: 'B' }, { url: 'http://127.0.0.1:18999/v1', model: 'stand-in' }, undefined, fit);
    assert.deepEqual(fit.usage, { tokensIn: 3000, tokensOut: 900 });
    assert.equal(bodies.at(-1).stream_options, undefined, 'local servers are sent nothing new');

    globalThis.fetch = async () => openAiStream();
    fit = {};
    await buildWithCloudModel({ name: 'A', prompt: 'B' }, 'cloud-nvidia', 'nv-test', 'test-key', undefined, fit);
    assert.equal(fit.usage, undefined, 'an AI that reports nothing leaves fit.usage unset');
  } finally { globalThis.fetch = originalFetch; }
});

test('history entries are typed, capped at 200, and never keep keys, HTML or unknown fields', () => {
  const item = { id: 'x', name: 'X', html };
  const start = '2026-11-25T10:00:00.000Z';
  for (let index = 0; index < historyLimit + 25; index++) appendHistory(item, { type: 'refine', ok: true, round: (index % 6) + 1, likeness: 50 + (index % 40), startedAt: start, endedAt: '2026-11-25T10:01:05.000Z' });
  assert.equal(item.history.length, historyLimit);
  assert.equal(item.history[0].likeness, 50 + (25 % 40), 'the oldest entries go first');
  const kept = appendHistory(item, {
    type: 'build', ok: false, builder: 'cloud-openai', startedAt: start, endedAt: '2026-11-25T10:00:03.000Z', tokensIn: 10, tokensOut: 0,
    message: 'OpenAI returned HTTP 401. Bearer sk-live-abcdef123456 was refused. <!doctype html><html><body>secret page</body></html>',
    prompt: 'Make a field notes app.', html, request: { messages: [] }, key: 'test-key', apiKey: 'sk-abcdefghijkl', body: '{}',
  });
  assert.deepEqual(Object.keys(kept).sort(), ['builder', 'endedAt', 'message', 'ok', 'startedAt', 'tokensIn', 'tokensOut', 'type']);
  const text = JSON.stringify(item.history);
  for (const secret of ['sk-live-abcdef123456', 'sk-abcdefghijkl', 'test-key', '<html', '<!doctype', 'secret page', 'Make a field notes app.', 'messages']) assert.ok(!text.includes(secret), secret);
  assert.match(kept.message, /^OpenAI returned HTTP 401\./);
  assert.equal(historyEntry({ type: 'install', ok: true }), undefined);
  assert.equal(historyEntry({ type: 'build', ok: true, builder: 'my friend' }).builder, undefined, 'only real builder ids are kept');
  assert.equal(historyEntry({ type: 'build', ok: true, startedAt: '2026-11-25T10:00:00Z', endedAt: '2026-11-24T10:00:00Z' }).startedAt, undefined, 'an end before the start keeps no duration');
  assert.equal(historyEntry({ type: 'compare', ok: true, likeness: 140 }).likeness, undefined);
  assert.equal(historyEntry({ type: 'refine', ok: true, round: 9 }).round, undefined);
});

test('an old project without a history gets a Built line with no time, and the window gets at most 60 steps', () => {
  const old = { id: 'a', name: 'Old', mode: 'create', kind: 'app', builder: 'automatic', html, created: '2026-01-02T03:04:05.000Z' };
  assert.deepEqual(historyOf(old), [{ type: 'build', ok: true, endedAt: '2026-01-02T03:04:05.000Z', builder: 'automatic', derived: true }]);
  const paused = { id: 'b', name: 'Paused', mode: 'create', kind: 'app', builder: 'cloud-openai', buildError: 'OpenAI returned HTTP 429.' };
  assert.deepEqual(historyOf(paused).map(({ type, ok, message }) => [type, ok, message]), [['build', false, 'OpenAI returned HTTP 429.']]);
  const website = { id: 'c', name: 'Site', mode: 'create', kind: 'website', html, study: { url: 'https://example.com/', widths: [1440, 390], mode: 'clean', captured: '2026-01-01T00:00:00.000Z' }, versions: [{ n: 1, likeness: 72 }], activeVersion: 1 };
  assert.deepEqual(historyOf(website).map(({ type, likeness, widths }) => [type, likeness, widths]), [['study', undefined, [1440, 390]], ['build', undefined, undefined], ['compare', 72, undefined]]);
  assert.equal(historyOf({ id: 'd', name: 'Brief only', mode: 'project' }).length, 0);
  const later = { ...website, history: [{ type: 'compare', ok: true, likeness: 80, startedAt: '2026-11-25T10:00:00.000Z', endedAt: '2026-11-25T10:00:12.000Z' }] };
  assert.deepEqual(historyOf(later).map(({ type, likeness, derived }) => [type, likeness, derived]), [['study', undefined, true], ['build', undefined, true], ['compare', 80, undefined]],
    'a history that began after the build keeps the older study and Built lines in front');
  const busy = { id: 'e', name: 'Busy', html };
  for (let index = 0; index < 90; index++) appendHistory(busy, { type: 'compare', ok: true, likeness: index % 100 });
  assert.equal(publicHistory(busy).length, 60);
  assert.equal(publicHistory(busy).at(-1).likeness, 89);
});

test('time and tokens add up over the steps; AI cost is free locally, price × tokens in the cloud, and unknown without a price', () => {
  const step = (seconds, fields) => ({ type: 'refine', ok: true, startedAt: '2026-11-25T10:00:00.000Z', endedAt: new Date(Date.parse('2026-11-25T10:00:00.000Z') + seconds * 1000).toISOString(), ...fields });
  const prices = { 'cloud-openai': { in: 2, out: 8 } };
  const priceFor = (id) => (id === 'automatic' || id.startsWith('local-ai') ? { free: true } : prices[id]);
  const local = [step(41, { type: 'study' }), step(48, { type: 'build', builder: 'local-ai', tokensIn: 6120, tokensOut: 3904 }), step(12, { type: 'compare' }), step(65, { builder: 'local-ai', tokensIn: 7000, tokensOut: 4456 })];
  const stats = projectStats(local, priceFor);
  assert.equal(stats.ms, 166000);
  assert.equal(stats.timed, 4);
  assert.equal(stats.tokens, 21480);
  assert.equal(stats.estimated, false);
  assert.deepEqual(stats.cost, { kind: 'free' });
  assert.deepEqual(aiCost([step(1, { builder: 'cloud-openai', tokensIn: 1_000_000, tokensOut: 500_000 })], priceFor), { kind: 'amount', amount: 6, estimated: false });
  assert.deepEqual(aiCost([step(1, { builder: 'cloud-openai', tokensIn: 1200, tokensOut: 340, estimated: true }), step(1, { builder: 'local-ai', tokensIn: 5, tokensOut: 5 })], priceFor),
    { kind: 'amount', amount: 0.00512, estimated: true });
  assert.deepEqual(aiCost([step(1, { builder: 'cloud-anthropic', tokensIn: 100, tokensOut: 100 })], priceFor), { kind: 'unknown' });
  assert.deepEqual(aiCost([step(1, { builder: 'cloud-anthropic' })], priceFor), { kind: 'free' }, 'a cloud step that used no tokens costs nothing');
  // Coding agents report no tokens: one that used the cloud is paid through its own sign-in ("Your plan").
  const agentPrice = (id, entry) => (id === 'agent-claude' || entry?.model === 'opencode/cloud-model' ? { plan: true } : id.startsWith('agent-') ? { free: true } : priceFor(id));
  assert.deepEqual(aiCost([step(1, { type: 'build', builder: 'agent-claude', files: 4 })], agentPrice), { kind: 'plan' });
  assert.deepEqual(aiCost([step(1, { type: 'build', builder: 'agent-opencode', model: 'ollama/local' })], agentPrice), { kind: 'free' });
  assert.deepEqual(aiCost([step(1, { type: 'change', builder: 'agent-opencode', model: 'opencode/cloud-model' })], agentPrice), { kind: 'plan' });
  assert.deepEqual(aiCost([step(1, { builder: 'agent-claude' }), step(1, { builder: 'cloud-openai', tokensIn: 1_000_000, tokensOut: 0 })], agentPrice), { kind: 'amount', amount: 2, estimated: false });
  const none = projectStats([{ type: 'build', ok: true, builder: 'automatic', derived: true }], priceFor);
  assert.equal(none.timed, 0);
  assert.equal(none.tokens, undefined);
});

test('duplicate copies the brief and the page in use only', () => {
  const item = {
    id: 'old', name: 'Stripe Twin', prompt: 'P', mode: 'create', kind: 'website', builder: 'local-ai', tags: ['a'], studyMode: 'deep', visualGoal: true, html,
    study: { id: '11111111-1111-4111-8111-111111111111', url: 'https://example.com/' }, versions: [{ n: 1, builder: 'local-ai' }, { n: 3, builder: 'cloud-openai', likeness: 90, pinned: true }], activeVersion: 3,
    history: [{ type: 'build', ok: true }], buildError: 'old', created: '2026-01-01T00:00:00.000Z',
  };
  const copy = duplicateBrief(item, { id: 'new', name: 'Stripe Twin copy', now: '2026-11-25T00:00:00.000Z' });
  assert.equal(copy.id, 'new');
  assert.equal(copy.html, html);
  assert.deepEqual(copy.versions, [{ n: 1, builder: 'cloud-openai', createdAt: '2026-11-25T00:00:00.000Z' }]);
  assert.equal(copy.activeVersion, 1);
  for (const field of ['study', 'history', 'buildError']) assert.equal(copy[field], undefined, field);
  assert.equal(copy.referenceUrl, 'https://example.com/', 'the study address stays, so the copy can be studied again');
  assert.equal(copy.visualGoal, false, 'a website copy has no study for a visual goal');
  assert.equal(copy.studyMode, 'deep');
});

test('a build records its step with the reported tokens, never the key, prompt or page; cost follows the prices in Settings', () => withBackend(async ({ invoke, store }) => {
  await invoke('save-cloud-builder', { id: 'cloud-openai', model: 'gpt-test', key: 'test-key' });
  globalThis.fetch = async (url) => {
    assert.equal(new URL(url).hostname, 'api.openai.com');
    return openAiStream({ prompt_tokens: 1200, completion_tokens: 340 });
  };
  const built = await invoke('save', { name: 'Field Notes', prompt: 'Make a field notes app.', mode: 'create', kind: 'app', builder: 'cloud-openai' });
  assert.equal(built.built, true);
  assert.equal(built.history.length, 1);
  const [entry] = built.history;
  assert.equal(entry.type, 'build');
  assert.equal(entry.ok, true);
  assert.equal(entry.builder, 'cloud-openai');
  assert.equal(entry.tokensIn, 1200);
  assert.equal(entry.tokensOut, 340);
  assert.ok(entry.startedAt && entry.endedAt);
  assert.equal(built.stats.tokens, 1540);
  assert.deepEqual(built.stats.cost, { kind: 'unknown' }, 'no price entered yet');
  const saved = JSON.parse(await readFile(store, 'utf8')).find(({ id }) => id === built.id);
  const history = JSON.stringify(saved.history);
  for (const secret of ['test-key', 'test-ciphertext', '<html', 'Make a field notes app.', 'Field Notes']) assert.ok(!history.includes(secret), secret);

  await assert.rejects(invoke('save-cloud-builder', { id: 'cloud-openai', model: 'gpt-test', priceIn: '-1' }), /Enter a price from 0 to 10,000/);
  const priced = await invoke('save-cloud-builder', { id: 'cloud-openai', model: 'gpt-test', priceIn: '2.5', priceOut: '10' });
  assert.deepEqual([priced.priceIn, priced.priceOut], [2.5, 10]);
  assert.equal(Object.hasOwn(priced, 'secret'), false);
  const [listed] = await invoke('briefs');
  assert.deepEqual(listed.stats.cost, { kind: 'amount', amount: (1200 * 2.5 + 340 * 10) / 1e6, estimated: false });

  globalThis.fetch = async () => new Response('busy', { status: 500 });
  const paused = await invoke('save', { name: 'Second', prompt: 'Another app.', mode: 'create', kind: 'app', builder: 'cloud-openai' });
  assert.equal(paused.built, false);
  assert.deepEqual(paused.history.map(({ type, ok, message }) => [type, ok, message]), [['build', false, 'OpenAI returned HTTP 500.']]);

  globalThis.fetch = async () => { throw new Error('the Automatic starter makes no request'); };
  const starter = await invoke('save', { name: 'Starter', prompt: 'A list.', mode: 'create', kind: 'app', builder: 'automatic' });
  assert.deepEqual(starter.history.map(({ type, ok, builder }) => [type, ok, builder]), [['build', true, 'automatic']]);
  assert.deepEqual(starter.stats.cost, { kind: 'free' });
}));

test('a declined cloud build is a stopped step', () => withBackend(async ({ invoke }) => {
  await invoke('save-cloud-builder', { id: 'cloud-openai', model: 'gpt-test', key: 'test-key' });
  globalThis.fetch = async () => { throw new Error('nothing may be sent'); };
  const item = await invoke('save', { name: 'Kept', prompt: 'P', mode: 'create', kind: 'app', builder: 'cloud-openai' });
  assert.deepEqual(item.history.map(({ type, ok, canceled, stop }) => [type, ok, canceled, stop]), [['build', false, true, 'declined']]);
}, { confirm: async () => ({ response: 0 }) }));

test('rename changes only the name, refuses bad names, and duplicate makes a separate project', () => withBackend(async ({ invoke, store }) => {
  const item = await invoke('save', { name: 'Field Notes', prompt: 'Make a field notes app.', mode: 'create', kind: 'app', builder: 'automatic', tags: 'a, b' });
  const renamed = await invoke('rename-project', item.id, '  Trail Log  ');
  assert.equal(renamed.name, 'Trail Log');
  assert.equal(renamed.id, item.id);
  for (const name of ['', '   ', 'x'.repeat(101), 42, undefined]) await assert.rejects(invoke('rename-project', item.id, name), /Enter a project name of up to 100 characters\./);
  await assert.rejects(invoke('rename-project', 'missing', 'Name'), /no longer in your saved list/);
  const copy = await invoke('duplicate-project', item.id, 'Trail Log copy');
  assert.notEqual(copy.id, item.id);
  assert.equal(copy.name, 'Trail Log copy');
  assert.equal(copy.built, true);
  assert.deepEqual(copy.tags, ['a', 'b']);
  assert.deepEqual(copy.versions.map(({ n }) => n), [1]);
  assert.deepEqual(copy.history.map(({ type, derived }) => [type, derived]), [['build', true]], 'a fresh history: only the derived Built line');
  const english = await invoke('duplicate-project', item.id);
  assert.equal(english.name, 'Trail Log copy');
  const list = JSON.parse(await readFile(store, 'utf8'));
  assert.equal(list.length, 3);
  const original = list.find(({ id }) => id === item.id);
  const duplicate = list.find(({ id }) => id === copy.id);
  assert.equal(duplicate.html, original.html);
  assert.equal(original.name, 'Trail Log');
  await rm(store);
  await writeFile(store, JSON.stringify([{ id: 'legacy', name: 'Legacy', mode: 'create', kind: 'game', builder: 'automatic', prompt: 'P', html, created: '2026-01-01T00:00:00.000Z' }]));
  const [legacy] = await invoke('briefs');
  assert.deepEqual(legacy.history, [{ type: 'build', ok: true, endedAt: '2026-01-01T00:00:00.000Z', builder: 'automatic', derived: true }]);
  assert.equal(legacy.stats.timed, 0);
}));

test('open folder opens only an app folder that exists, and says so when Windows cannot', () => withBackend(async ({ invoke, folder, opened }) => {
  const item = await invoke('save', { name: 'Field Notes', prompt: 'P', mode: 'create', kind: 'app', builder: 'automatic' });
  assert.equal(await invoke('open-project-folder', item.id), true);
  assert.deepEqual(opened, [folder], 'a project without its own folder opens the folder of its project list');
  await assert.rejects(invoke('open-project-folder', 'missing'), /no longer in your saved list/);
}));

test('open folder reports a failure from the shell', () => withBackend(async ({ invoke }) => {
  const item = await invoke('save', { name: 'Field Notes', prompt: 'P', mode: 'create', kind: 'app', builder: 'automatic' });
  await assert.rejects(invoke('open-project-folder', item.id), /^Error: The folder could not be opened\.$/);
}, { openPath: async () => 'Access denied' }));

test('the new calls go through the sender-checked handle() and are exposed by the preload', () => withBackend(async ({ handlers, foreign }) => {
  for (const name of ['rename-project', 'duplicate-project', 'open-project-folder']) {
    assert.ok(handlers.has(name), name);
    await assert.rejects(async () => foreign(name, 'x', 'y'), /Unrecognized window\./, name);
  }
  assert.equal([...source.matchAll(/ipcMain\.handle\(/g)].length, 1, 'only handle() registers IPC handlers');
  for (const name of ['rename-project', 'duplicate-project', 'open-project-folder']) assert.match(source, new RegExp("handle\\('" + name + "'"));
  const preload = await read('../preload.cjs');
  assert.match(preload, /renameProject: \(id, name\) => ipcRenderer\.invoke\('rename-project', id, name\)/);
  assert.match(preload, /duplicateProject: \(id, name\) => ipcRenderer\.invoke\('duplicate-project', id, name\)/);
  assert.match(preload, /openProjectFolder: \(id\) => ipcRenderer\.invoke\('open-project-folder', id\)/);
}));

test('the project page is in the window, keeps every element studio.js uses, and stays within the content policy', async () => {
  const markup = await read('../index.html');
  const script = await read('../studio.js');
  const ids = new Set([...markup.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id));
  const used = [...new Set([...script.matchAll(/el\('([^']+)'\)/g)].map(([, id]) => id))];
  assert.deepEqual(used.filter((id) => !ids.has(id) && id !== 'switch-builder'), [], 'every el() id exists in index.html');
  for (const id of ['project-feed', 'project-activity', 'project-error', 'project-plan', 'project-card', 'project-rail', 'stat-time', 'stat-tokens', 'stat-cost', 'stat-likeness',
    'study', 'compare', 'versions', 'output', 'project-actions', 'preview-project', 'export-project', 'delete-project', 'open-folder', 'pin-project', 'rename-project', 'duplicate-project']) assert.ok(ids.has(id), id);
  assert.match(markup, /<input id="change-input"[^>]* disabled/);
  assert.match(markup, /<button type="button" id="change-send" class="primary" disabled/);
  assert.doesNotMatch(script, /\.style\.|setAttribute\('style'/, 'dynamic values use classes, attributes and elements, not inline styles');
  assert.match(await read('../package-windows.mjs'), /'project-history\.mjs'/, 'the package carries the history module main.mjs imports');
});

test('a coding-agent step you declined sent nothing, so it does not make the cost "Your plan"', () => {
  const priceFor = (builder) => (builder === 'agent-claude' ? { plan: true } : { free: true });
  assert.deepEqual(aiCost([{ builder: 'agent-claude', ok: false, canceled: true, stop: 'declined' }], priceFor), { kind: 'free' });
  assert.deepEqual(aiCost([{ builder: 'agent-claude', ok: true }], priceFor), { kind: 'plan' });
});

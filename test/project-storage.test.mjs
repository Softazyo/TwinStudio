import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, unlink, writeFile, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

const main = new URL('../main.mjs', import.meta.url);
const page = new URL('../index.html', import.meta.url).href;
const source = await readFile(main, 'utf8');

async function withBackend(run, confirm = async () => ({ response: 0 }), pick = async () => ({ canceled: true })) {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-test-'));
  const store = join(folder, 'briefs.json');
  const handlers = new Map();
  const preview = { pages: [], webrtc: [], requests: [], checks: [] };
  const contents = {
    setWindowOpenHandler() {}, on() {},
    setWebRTCIPHandlingPolicy: (policy) => preview.webrtc.push(policy),
    session: {
      setPermissionRequestHandler: (handler) => preview.requests.push(handler),
      setPermissionCheckHandler: (handler) => preview.checks.push(handler),
      webRequest: { onBeforeRequest() {} },
    },
  };
  const originalFetch = globalThis.fetch;
  let ready;
  globalThis.twinStudioTestElectron = {
    app: { getPath: () => folder, requestSingleInstanceLock: () => true, whenReady: () => Promise.resolve(), on() {}, quit() {} },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    dialog: { showErrorBox: (_title, message) => { throw new Error(message); }, showMessageBox: confirm, showOpenDialog: (_window, options) => pick(options, folder) },
    safeStorage: {
      isAsyncEncryptionAvailable: async () => true,
      encryptStringAsync: async () => Buffer.from('test-ciphertext'),
      decryptStringAsync: async () => ({ result: 'test-key' }),
    },
    BrowserWindow: class {
      webContents = contents;
      async loadFile() { ready(); }
      async loadURL(url) { preview.pages.push(url); }
    },
  };
  const adapter = 'data:text/javascript,' + encodeURIComponent('export const { app, ipcMain, dialog, BrowserWindow, safeStorage, session, nativeImage, shell } = globalThis.twinStudioTestElectron;') + '#' + encodeURIComponent(folder);
  const moduleSource = source.replace("from 'electron'", "from '" + adapter + "'")
    .replace(/from '\.\/([^']+)'/g, (_match, file) => "from '" + new URL(file, main).href + "'")
    .replaceAll('import.meta.url', JSON.stringify(main.href));
  let bootCount = 0;
  const boot = async () => {
    const loaded = new Promise((resolve) => { ready = resolve; });
    await import('data:text/javascript,' + encodeURIComponent(moduleSource) + '#' + folder + '-' + bootCount++);
    await loaded;
  };
  const invoke = (name, ...args) => handlers.get(name)({ sender: contents, senderFrame: { url: page } }, ...args);
  try {
    await boot();
    await run({ boot, invoke, store, preview });
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.twinStudioTestElectron;
    for (const name of ['briefs.json', 'briefs.json.pending', 'twinstudio-briefs.json', 'settings.json', 'settings.json.pending', 'builder.json', ...['openai', 'gemini', 'anthropic', 'nvidia', 'openrouter'].flatMap((provider) => [provider + '-builder.json', provider + '-builder.json.pending'])]) {
      await unlink(join(folder, name)).catch((error) => { if (error.code !== 'ENOENT') throw error; });
    }
    await rmdir(folder);
  }
}

const brief = { name: 'Field Notes', prompt: 'Make a field notes app.', mode: 'create', kind: 'app' };

test('General folder choices persist and route project saving, listing and pickers', () => withBackend(async ({ boot, invoke, store }) => {
  const legacy = await invoke('save', { ...brief, builder: 'automatic' });
  for (const key of ['newProjectsFolder', 'listProjectsFolder', 'pickerFolder']) await invoke('project-folder-setting', key);
  await invoke('save-preferences', { language: 'ar' });
  await boot();
  assert.equal((await invoke('preferences')).language, 'ar');
  const item = await invoke('save', { ...brief, builder: 'automatic' });
  assert.deepEqual((await invoke('briefs')).map(({ id }) => id).sort(), [item.id, legacy.id].sort());
  assert.equal(JSON.parse(await readFile(store, 'utf8'))[0].id, legacy.id);
  assert.equal(JSON.parse(await readFile(join(dirname(store), 'twinstudio-briefs.json'), 'utf8'))[0].id, item.id);
  assert.equal(await invoke('choose', 'file'), join(dirname(store), 'project.txt'));
  await invoke('project-folder-setting', 'listProjectsFolder', true);
  assert.equal((await invoke('briefs')).length, 2);
}, undefined, (options, folder) => {
  if (options.properties.includes('openFile')) {
    assert.equal(options.defaultPath, folder);
    return { filePaths: [join(folder, 'project.txt')] };
  }
  return { filePaths: [folder] };
}));

test('Local only persists and blocks cloud calls while allowing a saved brief to switch to Automatic', () => withBackend(async ({ boot, invoke }) => {
  await invoke('save-cloud-builder', { id: 'cloud-nvidia', key: 'test-key', model: 'test-model' });
  await invoke('save-preferences', { localOnly: true, defaultBuilder: 'cloud-nvidia' });
  await boot();
  globalThis.fetch = () => { assert.fail('Local only entered the network'); };
  assert.equal((await invoke('preferences')).defaultBuilder, 'cloud-nvidia');
  await assert.rejects(invoke('list-cloud-models', { id: 'cloud-nvidia' }), /Local only/);
  const saved = await invoke('save', { ...brief, builder: 'cloud-nvidia' });
  assert.match(saved.buildError, /Local only/);
  const result = await invoke('retry-build', saved.id, 'automatic');
  assert.equal(result.id, saved.id);
  assert.equal(result.built, true);
}));

test('model discovery offers a catalog default and sends no project text', () => withBackend(async ({ invoke }) => {
  const requests = [];
  globalThis.fetch = async (url, request) => {
    requests.push({ host: url.host, path: url.pathname });
    assert.equal(request.body, undefined);
    assert.equal(request.redirect, 'error');
    assert.equal(request.headers.Authorization, 'Bearer test-key');
    return Response.json({ data: [
      { id: 'nvidia/embed-test' },
      { id: 'provider/alternate', name: 'Alternate' },
      { id: 'meta/llama-3.1-8b-instruct', name: 'Llama 3.1 8B' },
    ] });
  };
  await assert.rejects(invoke('list-cloud-models', { id: 'cloud-nvidia' }), /API key/);
  const options = await invoke('list-cloud-models', { id: 'cloud-nvidia', key: 'test-key' });
  assert.deepEqual(options, {
    models: [
      { id: 'provider/alternate', label: 'Alternate' },
      { id: 'meta/llama-3.1-8b-instruct', label: 'Llama 3.1 8B' },
    ],
    defaultModel: 'meta/llama-3.1-8b-instruct',
  });
  assert.deepEqual(await invoke('cloud-builders'), []);
  await invoke('save-cloud-builder', { id: 'cloud-nvidia', model: options.defaultModel, key: 'test-key' });
  await invoke('list-cloud-models', { id: 'cloud-nvidia' });
  assert.deepEqual(requests, Array.from({ length: 2 }, () => ({ host: 'integrate.api.nvidia.com', path: '/v1/models' })));
}));

test('NVIDIA and OpenRouter use their own endpoints and require consent', async () => {
  const consent = [];
  await withBackend(async ({ invoke }) => {
    for (const [id, endpoint] of [
      ['cloud-nvidia', 'https://integrate.api.nvidia.com/v1/chat/completions'],
      ['cloud-openrouter', 'https://openrouter.ai/api/v1/chat/completions'],
    ]) {
      await invoke('save-cloud-builder', { id, model: id + '-test', key: 'test-key' });
      let requested = false;
      globalThis.fetch = async (url, request) => {
        assert.equal(url, endpoint);
        assert.ok(consent.at(-1).includes(new URL(url).hostname));
        assert.equal(request.headers.Authorization, 'Bearer test-key');
        assert.equal(JSON.parse(request.body).model, id + '-test');
        requested = true;
        return Response.json({ choices: [{ message: { content: '<!doctype html><html><head></head><body>Notes</body></html>' } }] });
      };
      assert.equal((await invoke('save', { ...brief, builder: id })).built, true);
      assert.ok(requested);
    }
  }, async (_window, { detail }) => {
    consent.push(detail);
    return { response: 1 };
  });
  assert.match(consent[1], /underlying model provider/);
});

test('game platform and code tool type reach the builder and survive reopen', () => withBackend(async ({ boot, invoke }) => {
  await invoke('save-preferences', { builderQuestions: 'decide' }); // counts build requests; the question step is in safety.test.mjs
  await invoke('save-builder-settings', { url: 'http://127.0.0.1:18600/v1', model: 'test' });
  const inputs = [];
  globalThis.fetch = async (_url, request) => {
    inputs.push(JSON.parse(JSON.parse(request.body).messages[1].content));
    return Response.json({ choices: [{ message: { content: '<!doctype html><html><head></head><body>Prototype</body></html>' } }] });
  };
  for (const spec of [
    { name: 'Paddle game', kind: 'game', gamePlatform: 'Linux', codeToolType: 'Calculator' },
    { name: 'Text counter', kind: 'code', gamePlatform: 'Linux', codeToolType: 'Text tool' },
  ]) {
    const result = await invoke('save', { ...brief, ...spec, builder: 'local-ai' });
    assert.equal(result.built, true);
  }
  await boot();
  const [tool, game] = await invoke('briefs');
  for (const [saved, input] of [[game, inputs[0]], [tool, inputs[1]]]) {
    assert.equal(saved.gamePlatform, input.gamePlatform);
    assert.equal(saved.codeToolType, input.codeToolType);
  }
  assert.equal(game.gamePlatform, 'Linux');
  assert.equal(game.codeToolType, undefined);
  assert.equal(tool.codeToolType, 'Text tool');
  assert.equal(tool.gamePlatform, undefined);
}));

test('missing storage starts empty and an automatic build persists across reopen', () => withBackend(async ({ boot, invoke, store }) => {
  assert.deepEqual(await invoke('briefs'), []);
  const project = await invoke('save', { ...brief, builder: 'automatic' });
  assert.equal(project.built, true);
  const [saved] = JSON.parse(await readFile(store, 'utf8'));
  assert.match(saved.html, /<html/i);
  await boot();
  const [reopened] = await invoke('briefs');
  assert.equal(reopened.id, project.id);
  assert.equal(reopened.built, true);
}));

test('rate limiting preserves the checkpoint and retry builds the same project', () => withBackend(async ({ boot, invoke, store }) => {
  await invoke('save-preferences', { builderQuestions: 'decide' }); // counts build requests; the question step is in safety.test.mjs
  await invoke('save-builder-settings', { url: 'http://127.0.0.1:18600/v1', model: 'test' });
  let attempts = 0;
  globalThis.fetch = async (_url, request) => {
    const [checkpoint] = JSON.parse(await readFile(store, 'utf8'));
    assert.equal(checkpoint.prompt, brief.prompt);
    assert.equal(checkpoint.appPlatform, 'Android');
    const { messages } = JSON.parse(request.body);
    assert.equal(JSON.parse(messages[1].content).appPlatform, 'Android');
    attempts++;
    if (attempts === 1) return new Response('', { status: 429 });
    return Response.json({ choices: [{ message: { content: '<!doctype html><html><head></head><body>Notes</body></html>' } }] });
  };
  const paused = await invoke('save', { ...brief, appPlatform: 'Android', builder: 'local-ai' });
  assert.match(paused.buildError, /429/);
  assert.equal(paused.built, false);
  await boot();
  const [reopened] = await invoke('briefs');
  assert.equal(reopened.id, paused.id);
  const retried = await invoke('retry-build', paused.id);
  assert.equal(retried.id, paused.id);
  assert.equal(retried.built, true);
  assert.equal(retried.buildError, undefined);
  assert.equal((await invoke('briefs')).length, 1);
  await invoke('retry-build', paused.id);
  assert.equal(attempts, 2);
}));

test('legacy builder settings survive migration and a paused project can switch models', () => withBackend(async ({ boot, invoke, store }) => {
  const primary = { model: 'first', url: 'http://127.0.0.1:18600/v1/chat/completions' };
  await writeFile(join(dirname(store), 'builder.json'), JSON.stringify(primary));
  await boot();
  await invoke('save-preferences', { builderQuestions: 'decide' }); // counts build requests; the question step is in safety.test.mjs
  assert.deepEqual(await invoke('builder-settings'), [{ id: 'local-ai', ...primary }]);
  const backup = await invoke('save-builder-settings', { model: 'second', url: 'http://127.0.0.1:8123/v1' });
  await boot();
  assert.equal((await invoke('builder-settings')).length, 2);
  const calls = [];
  globalThis.fetch = async (url, request) => {
    calls.push([url.port, JSON.parse(request.body).model]);
    if (calls.length === 1) return new Response('', { status: 429 });
    return Response.json({ choices: [{ message: { content: '<!doctype html><html><head></head><body>Notes</body></html>' } }] });
  };
  const paused = await invoke('save', { ...brief, builder: 'local-ai' });
  assert.equal(paused.built, false);
  await assert.rejects(invoke('retry-build', paused.id, 'unknown'), /unavailable/);
  const done = await invoke('retry-build', paused.id, backup.id);
  assert.equal(done.id, paused.id);
  assert.equal(done.builder, backup.id);
  assert.equal(done.built, true);
  assert.deepEqual(calls, [['18600', 'first'], ['8123', 'second']]);
}));

test('corrupt briefs fail without replacing the stored data', () => withBackend(async ({ invoke, store }) => {
  const broken = '{"unfinished":';
  await writeFile(store, broken);
  await assert.rejects(invoke('briefs'), SyntaxError);
  await assert.rejects(invoke('save', { ...brief, builder: 'automatic' }), SyntaxError);
  assert.equal(await readFile(store, 'utf8'), broken);
}));

test('cloud build saves first and sends only approved text', async () => {
  let approve = false;
  let requests = 0;
  await withBackend(async ({ boot, invoke, store }) => {
    await invoke('save-preferences', { builderQuestions: 'decide' }); // counts build requests; the question step is in safety.test.mjs
    const settings = await invoke('save-cloud-builder', { model: 'test-model', key: 'test-key' });
    assert.deepEqual(settings, { id: 'cloud-openai', model: 'test-model', provider: 'OpenAI' });
    assert.doesNotMatch(await readFile(join(dirname(store), 'openai-builder.json'), 'utf8'), /test-key/);
    globalThis.fetch = async (endpoint, request) => {
      requests++;
      assert.equal(endpoint, 'https://api.openai.com/v1/chat/completions');
      assert.equal(request.redirect, 'error');
      assert.equal(request.headers.Authorization, 'Bearer test-key');
      const body = JSON.parse(request.body);
      const details = JSON.parse(body.messages[1].content);
      assert.equal(details.prompt, brief.prompt);
      assert.equal(details.images, undefined);
      assert.equal(body.store, false);
      const [saved] = JSON.parse(await readFile(store, 'utf8'));
      assert.equal(saved.prompt, brief.prompt);
      return Response.json({ choices: [{ message: { content: '<!doctype html><html><head></head><body>Notes</body></html>' } }] });
    };
    const paused = await invoke('save', { ...brief, builder: 'cloud-openai', visualGoal: true });
    assert.equal(paused.built, false);
    assert.equal(requests, 0);
    await boot();
    approve = true;
    const built = await invoke('retry-build', paused.id);
    assert.equal(built.id, paused.id);
    assert.equal(built.built, true);
    assert.equal(requests, 1);
  }, async (_window, options) => {
    assert.match(options.detail, /api\.openai\.com/);
    assert.match(options.detail, /Make a field notes app/);
    assert.equal(options.defaultId, 0);
    return { response: Number(approve) };
  });
});

test('a rate-limited Gemini build switches to Anthropic only after consent', async () => {
  const approved = [1, 0, 1];
  const consentHosts = [];
  await withBackend(async ({ boot, invoke }) => {
    await invoke('save-preferences', { builderQuestions: 'decide' }); // counts build requests; the question step is in safety.test.mjs
    await invoke('save-cloud-builder', { id: 'cloud-gemini', model: 'gemini-test', key: 'test-key' });
    await invoke('save-cloud-builder', { id: 'cloud-anthropic', model: 'claude-test', key: 'test-key' });
    await boot();
    const builders = await invoke('cloud-builders');
    assert.deepEqual(builders.map(({ provider }) => provider).sort(), ['Anthropic', 'Gemini']);
    assert.ok(builders.every((builder) => !Object.hasOwn(builder, 'secret')));
    const calls = [];
    globalThis.fetch = async (endpoint, request) => {
      calls.push(endpoint);
      assert.equal(request.redirect, 'error');
      const body = JSON.parse(request.body);
      assert.equal(JSON.parse(body.messages.at(-1).content).prompt, brief.prompt);
      if (calls.length === 1) {
        assert.equal(body.model, 'gemini-test');
        return new Response('', { status: 429 });
      }
      assert.equal(body.model, 'claude-test');
      assert.equal(request.headers['anthropic-version'], '2026-10-21');
      assert.equal(body.messages.length, 1);
      return Response.json({ content: [{ type: 'text', text: '<!doctype html><html><head></head><body>Notes</body></html>' }] });
    };
    const paused = await invoke('save', { ...brief, builder: 'cloud-gemini' });
    assert.match(paused.buildError, /Gemini.*429/);
    const canceled = await invoke('retry-build', paused.id, 'cloud-anthropic');
    assert.equal(canceled.builder, 'cloud-gemini');
    assert.equal(calls.length, 1);
    const finished = await invoke('retry-build', paused.id, 'cloud-anthropic');
    assert.equal(finished.built, true);
    assert.equal(finished.id, paused.id);
    assert.equal(finished.builder, 'cloud-anthropic');
    assert.deepEqual(calls, [
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      'https://api.anthropic.com/v1/messages',
    ]);
  }, async (_window, { detail }) => {
    consentHosts.push(detail.match(/Destination: (\S+)/)?.[1]);
    return { response: approved.shift() };
  });
  assert.deepEqual(consentHosts, ['generativelanguage.googleapis.com', 'api.anthropic.com', 'api.anthropic.com']);
});

const page200 = (content, extra = {}) => Response.json({ choices: [{ message: { content }, ...extra }] });
const finished = '<!doctype html><html><head></head><body>Notes</body></html>';
const localBuilder = { url: 'http://127.0.0.1:18600/v1', model: 'test' };

test('canceling a running build leaves a saved brief that can be retried', () => withBackend(async ({ invoke, store }) => {
  await invoke('save-builder-settings', localBuilder);
  assert.equal(await invoke('cancel-build'), false);
  let started;
  const running = new Promise((resolve) => { started = resolve; });
  globalThis.fetch = (_url, request) => new Promise((_resolve, reject) => {
    assert.equal(JSON.parse(request.body).stream, true);
    request.signal.addEventListener('abort', () => reject(request.signal.reason));
    started();
  });
  const saving = invoke('save', { ...brief, builder: 'local-ai' });
  await running;
  // A long build must not hold up other saves.
  assert.equal((await invoke('save-preferences', { language: 'en' })).language, 'en');
  assert.equal(await invoke('cancel-build'), true);
  const paused = await saving;
  assert.equal(paused.built, false);
  assert.match(paused.buildError, /canceled/i);
  const [saved] = JSON.parse(await readFile(store, 'utf8'));
  assert.equal(saved.prompt, brief.prompt);
  assert.equal(saved.html, undefined);
  assert.equal(await invoke('cancel-build'), false);
  globalThis.fetch = async () => page200(finished);
  const retried = await invoke('retry-build', paused.id);
  assert.equal(retried.id, paused.id);
  assert.equal(retried.built, true);
  assert.equal(retried.buildError, undefined);
}));

test('the page is taken from a reply with a preamble, and a cut-off reply pauses the build', () => withBackend(async ({ invoke, store }) => {
  await invoke('save-builder-settings', localBuilder);
  const stored = async (id) => JSON.parse(await readFile(store, 'utf8')).find((item) => item.id === id);

  globalThis.fetch = async () => page200('Here is your page:\n\n```html\n<!DOCTYPE html>\n<HTML><body>Notes</body></HTML>\n```\nEnjoy!');
  const fenced = await invoke('save', { ...brief, builder: 'local-ai' });
  assert.equal(fenced.built, true);
  const { html } = await stored(fenced.id);
  assert.match(html, /^<!doctype html><meta http-equiv="Content-Security-Policy"[^>]*>\s*<HTML>/);
  assert.match(html, /<\/HTML>$/);
  assert.doesNotMatch(html, /Here is your page|Enjoy|```/);

  globalThis.fetch = async () => page200('<!doctype html><html><body><p>Half a pa');
  const open = await invoke('save', { ...brief, builder: 'local-ai' });
  assert.equal(open.built, false);
  assert.match(open.buildError, /closing <\/html>/);
  assert.equal((await stored(open.id)).html, undefined);

  globalThis.fetch = async () => page200(finished, { finish_reason: 'length' });
  const limited = await invoke('save', { ...brief, builder: 'local-ai' });
  assert.equal(limited.built, false);
  assert.match(limited.buildError, /output limit/);

  globalThis.fetch = async () => page200('I cannot help with that.');
  assert.match((await invoke('save', { ...brief, builder: 'local-ai' })).buildError, /did not return an HTML document/);

  // A streamed reply, split in awkward places, gives the same result.
  const events = ['Sure.\n<!doctype html><html><bo', 'dy>Streamed</body></ht', 'ml> Done.'].map((content) => 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\n\n').join('')
    + ': keep-alive\n\ndata: ' + JSON.stringify({ choices: [{ delta: {}, finish_reason: 'stop' }] }) + '\n\ndata: [DONE]\n\n';
  const bytes = new TextEncoder().encode(events);
  const stream = () => new Response(new ReadableStream({
    start(controller) {
      for (let index = 0; index < bytes.length; index += 37) controller.enqueue(bytes.subarray(index, index + 37));
      controller.close();
    },
  }), { headers: { 'Content-Type': 'text/event-stream; charset=utf-8' } });
  globalThis.fetch = async () => stream();
  const streamed = await invoke('retry-build', open.id);
  assert.equal(streamed.built, true);
  assert.match((await stored(open.id)).html, /<html><body>Streamed<\/body><\/html>$/);

  const cut = new TextEncoder().encode('data: ' + JSON.stringify({ choices: [{ delta: { content: '<html><body>Cut' }, finish_reason: 'length' }] }) + '\n\n');
  globalThis.fetch = async () => new Response(cut, { headers: { 'Content-Type': 'text/event-stream' } });
  assert.match((await invoke('retry-build', limited.id)).buildError, /output limit/);
}));

test('the Saved list is the union of every store, and a listed project works from whichever store holds it', async () => {
  const saveFolder = await mkdtemp(join(tmpdir(), 'twinstudio-test-new-'));
  const listFolder = await mkdtemp(join(tmpdir(), 'twinstudio-test-list-'));
  const folders = [saveFolder, listFolder];
  try {
    await withBackend(async ({ boot, invoke, store, preview }) => {
      const first = await invoke('save', { ...brief, builder: 'automatic' });
      await invoke('project-folder-setting', 'newProjectsFolder');
      await invoke('project-folder-setting', 'listProjectsFolder');
      const prefs = await invoke('preferences');
      assert.equal(prefs.newProjectsFolder, saveFolder);
      assert.equal(prefs.listProjectsFolder, listFolder);
      const created = await invoke('save', { ...brief, name: 'In the save folder', builder: 'automatic' });
      await invoke('choose', 'folder');
      const continued = await invoke('save', { name: 'Existing work', prompt: 'Tidy the menu.', mode: 'project', builder: 'automatic' });
      const shared = { id: 'shared-1', name: 'From the list folder', prompt: 'Make a page.', mode: 'create', kind: 'website', builder: 'automatic', tags: [], images: [], created: '2020-01-01T00:00:00.000Z' };
      // The same id in two stores is listed once.
      await writeFile(join(listFolder, 'twinstudio-briefs.json'), JSON.stringify([shared, { ...first, name: 'Duplicate' }]));
      await boot();
      const listed = await invoke('briefs');
      assert.deepEqual(listed.map(({ id }) => id).sort(), [first.id, created.id, continued.id, shared.id].sort());
      assert.equal(JSON.parse(await readFile(join(saveFolder, 'twinstudio-briefs.json'), 'utf8'))[0].id, created.id);
      assert.deepEqual(JSON.parse(await readFile(store, 'utf8')).map(({ id }) => id), [continued.id, first.id]);
      assert.equal(listed.find(({ id }) => id === continued.id).mode, 'project');
      // Retry, preview and export find each project in its own store.
      const built = await invoke('retry-build', shared.id);
      assert.equal(built.built, true);
      assert.match(JSON.parse(await readFile(join(listFolder, 'twinstudio-briefs.json'), 'utf8'))[0].html, /From the list folder/);
      for (const id of [created.id, shared.id]) await invoke('preview-project', id);
      assert.equal(preview.pages.length, 2);
      await assert.rejects(invoke('preview-project', continued.id), /no generated project/);
    }, undefined, (options) => ({ filePaths: [options.properties.includes('openDirectory') && folders.length ? folders.shift() : saveFolder] }));
  } finally {
    for (const folder of [saveFolder, listFolder]) await rm(folder, { recursive: true, force: true });
  }
});

test('a null or malformed entry is skipped, and a damaged store is named while the others still list', async () => {
  const listFolder = await mkdtemp(join(tmpdir(), 'twinstudio-test-list-'));
  try {
    await withBackend(async ({ boot, invoke, store }) => {
      const good = { id: 'good-1', name: 'Kept', prompt: 'Make a page.', mode: 'create', builder: 'automatic', created: '2020-01-01T00:00:00.000Z' };
      await writeFile(store, JSON.stringify([null, 42, 'text', { id: 7, name: 'Bad id', mode: 'create' }, { id: 'no-mode', name: 'No mode' }, good]));
      assert.deepEqual((await invoke('briefs')).map(({ id }) => id), ['good-1']);
      assert.deepEqual(await invoke('notices'), []);
      const added = await invoke('save', { ...brief, builder: 'automatic' });
      const onDisk = JSON.parse(await readFile(store, 'utf8'));
      assert.equal(onDisk.length, 7);
      assert.equal(onDisk[1], null);
      assert.deepEqual((await invoke('briefs')).map(({ id }) => id), [added.id, 'good-1']);

      await invoke('project-folder-setting', 'listProjectsFolder');
      const damaged = join(listFolder, 'twinstudio-briefs.json');
      await writeFile(damaged, '{"unfinished":');
      assert.deepEqual((await invoke('briefs')).map(({ id }) => id), [added.id, 'good-1']);
      const [notice] = await invoke('notices');
      assert.ok(notice.includes(damaged));
      await invoke('project-folder-setting', 'newProjectsFolder');
      await assert.rejects(invoke('save', { ...brief, builder: 'automatic' }), (error) => error instanceof SyntaxError && error.message.includes(damaged));
      assert.equal(await readFile(damaged, 'utf8'), '{"unfinished":');

      // Unreadable settings: a copy is kept, the renderer is told, and folder choices that can be read survive.
      const settings = join(dirname(store), 'settings.json');
      await writeFile(settings, JSON.stringify({ localOnly: 'yes', listProjectsFolder: listFolder }));
      await boot();
      const reread = await invoke('preferences');
      assert.equal(reread.localOnly, true);
      assert.equal(reread.listProjectsFolder, listFolder);
      const copies = (await readdir(dirname(store))).filter((name) => name.startsWith('settings.json.bad-'));
      assert.equal(copies.length, 1);
      assert.ok((await invoke('notices')).some((text) => text.includes('settings file') && text.includes(copies[0])));
      await writeFile(settings, '{broken');
      await boot();
      assert.equal((await invoke('preferences')).localOnly, true);
      assert.equal((await invoke('preferences')).listProjectsFolder, '');
      for (const name of await readdir(dirname(store))) if (name.startsWith('settings.json.bad-')) await unlink(join(dirname(store), name));
    }, undefined, () => ({ filePaths: [listFolder] }));
  } finally {
    await rm(listFolder, { recursive: true, force: true });
  }
});

test('one invalid saved local builder does not drop the others', () => withBackend(async ({ boot, invoke, store }) => {
  await writeFile(join(dirname(store), 'builder.json'), JSON.stringify([
    { id: 'local-ai', model: 'first', url: 'http://127.0.0.1:18600/v1/chat/completions' },
    { id: 'local-ai:00000000-0000-4000-8000-000000000001', model: 'elsewhere', url: 'http://192.0.2.1/v1' },
    null,
    { id: 'local-ai:00000000-0000-4000-8000-000000000002', model: 'second', url: 'http://127.0.0.1:8123/v1/chat/completions' },
  ]));
  await boot();
  assert.deepEqual((await invoke('builder-settings')).map(({ model }) => model), ['first', 'second']);
  await invoke('save-preferences', { defaultBuilder: 'local-ai' });
  assert.equal((await invoke('remove-builder-settings', 'local-ai')).defaultBuilder, 'automatic');
  await assert.rejects(invoke('remove-builder-settings', 'local-ai'), /no longer available/);
  await boot();
  assert.deepEqual((await invoke('builder-settings')).map(({ model }) => model), ['second']);
}));

test('forgetting a cloud builder deletes its saved key file', () => withBackend(async ({ boot, invoke, store }) => {
  await invoke('save-cloud-builder', { id: 'cloud-nvidia', key: 'test-key', model: 'test-model' });
  await invoke('save-preferences', { defaultBuilder: 'cloud-nvidia' });
  await assert.rejects(invoke('forget-cloud-builder', 'cloud-unknown'), /supported cloud provider/);
  assert.equal((await invoke('forget-cloud-builder', 'cloud-nvidia')).defaultBuilder, 'automatic');
  await assert.rejects(readFile(join(dirname(store), 'nvidia-builder.json')), { code: 'ENOENT' });
  assert.deepEqual(await invoke('cloud-builders'), []);
  await boot();
  assert.deepEqual(await invoke('cloud-builders'), []);
}));

test('deleting a project asks first and removes it from the store that holds it', async () => {
  const saveFolder = await mkdtemp(join(tmpdir(), 'twinstudio-test-new-'));
  const answers = [];
  const asked = [];
  try {
    await withBackend(async ({ invoke, store }) => {
      const kept = await invoke('save', { ...brief, name: 'Default store', builder: 'automatic' });
      await invoke('project-folder-setting', 'newProjectsFolder');
      const moved = await invoke('save', { ...brief, name: 'Folder store', builder: 'automatic' });
      const other = await invoke('save', { ...brief, name: 'Folder neighbour', builder: 'automatic' });
      const folderStore = join(saveFolder, 'twinstudio-briefs.json');
      const ids = async (path) => JSON.parse(await readFile(path, 'utf8')).map(({ id }) => id);
      answers.push(0);
      assert.equal(await invoke('delete-project', moved.id), false);
      assert.deepEqual(await ids(folderStore), [other.id, moved.id]);
      answers.push(1);
      assert.equal(await invoke('delete-project', moved.id), true);
      assert.match(asked.at(-1).message, /Folder store/);
      assert.ok(asked.at(-1).detail.includes(folderStore));
      assert.equal(asked.at(-1).defaultId, 0);
      assert.deepEqual(await ids(folderStore), [other.id]);
      assert.deepEqual(await ids(store), [kept.id]);
      assert.deepEqual((await invoke('briefs')).map(({ id }) => id).sort(), [kept.id, other.id].sort());
      await assert.rejects(invoke('delete-project', moved.id), /no longer in your saved list/);
      await assert.rejects(readFile(folderStore + '.pending'), { code: 'ENOENT' });
    }, async (_window, options) => {
      asked.push(options);
      return { response: answers.shift() };
    }, () => ({ filePaths: [saveFolder] }));
  } finally {
    await rm(saveFolder, { recursive: true, force: true });
  }
});

test('preview applies the page policy again and image paths from a briefs file are not read', async () => {
  const pictures = await mkdtemp(join(tmpdir(), 'twinstudio-test-images-'));
  try {
    await withBackend((backend) => previewChecks(backend, join(pictures, 'secret.png')), undefined, () => ({ filePaths: [join(pictures, 'secret.png'), join(pictures, 'moving.gif')] }));
  } finally {
    await rm(pictures, { recursive: true, force: true });
  }
});

async function previewChecks({ invoke, store, preview }, picture) {
  await invoke('save-builder-settings', localBuilder);
  await writeFile(picture, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]));
  const base = { prompt: 'Make a page.', mode: 'create', kind: 'website', tags: [], created: '2020-01-01T00:00:00.000Z' };
  await writeFile(store, JSON.stringify([
    { ...base, id: 'foreign-html', name: 'Unguarded', builder: 'automatic', images: [], html: '<html><body><script>new RTCPeerConnection()</script></body></html>' },
    { ...base, id: 'lax-policy', name: 'Lax', builder: 'automatic', images: [], html: '<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src *"><html><body>Lax</body></html>' },
    { ...base, id: 'foreign-images', name: 'Planted path', builder: 'local-ai', visualGoal: true, images: [{ id: 'not-issued', name: 'secret.png', path: picture }, null] },
  ]));
  const shown = async (id) => {
    await invoke('preview-project', id);
    const url = preview.pages.at(-1);
    assert.ok(url.startsWith('data:text/html;charset=utf-8;base64,'));
    return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64').toString('utf8');
  };
  const guarded = await shown('foreign-html');
  assert.match(guarded, /^<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src 'none';[^"]*webrtc 'block'"><html>/);
  const replaced = await shown('lax-policy');
  assert.equal(replaced.match(/Content-Security-Policy/g).length, 1);
  assert.doesNotMatch(replaced, /default-src \*/);
  assert.match(replaced, /default-src 'none'/);
  assert.deepEqual(preview.webrtc, ['disable_non_proxied_udp', 'disable_non_proxied_udp']);
  assert.equal(preview.checks.at(-1)(), false);
  let answer;
  preview.requests.at(-1)(null, 'media', (allowed) => { answer = allowed; });
  assert.equal(answer, false);

  const [listed] = (await invoke('briefs')).filter(({ id }) => id === 'foreign-images');
  assert.deepEqual(listed.images, [{ name: 'secret.png' }]);
  let content;
  globalThis.fetch = async (_url, request) => {
    content = JSON.parse(request.body).messages[1].content;
    return page200(finished);
  };
  assert.equal((await invoke('retry-build', 'foreign-images')).built, true);
  assert.equal(typeof content, 'string');
  assert.doesNotMatch(JSON.stringify(content), /base64/);

  // GIF is refused when attaching; an image picked in this session is still sent as a visual goal.
  await assert.rejects(invoke('attach-images'), /GIF/);
  return content;
}

test('an image attached in this session is sent to a local model as a visual goal', async () => {
  const pictures = await mkdtemp(join(tmpdir(), 'twinstudio-test-images-'));
  const picture = join(pictures, 'goal.png');
  try {
    await writeFile(picture, Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]));
    await withBackend(async ({ invoke }) => {
      await invoke('save-builder-settings', localBuilder);
      const [attached] = await invoke('attach-images');
      assert.deepEqual(Object.keys(attached).sort(), ['id', 'name']);
      let content;
      globalThis.fetch = async (_url, request) => {
        content = JSON.parse(request.body).messages[1].content;
        return page200(finished);
      };
      const built = await invoke('save', { ...brief, builder: 'local-ai', images: [attached.id], visualGoal: true });
      assert.equal(built.built, true);
      assert.deepEqual(built.images, [{ name: 'goal.png' }]);
      assert.equal(content.length, 2);
      assert.match(content[1].image_url.url, /^data:image\/png;base64,/);
    }, undefined, () => ({ filePaths: [picture] }));
  } finally {
    await rm(pictures, { recursive: true, force: true });
  }
});

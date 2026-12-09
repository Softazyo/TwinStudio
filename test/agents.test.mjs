// Coding agents as builders: detection, the exact command lines and permission switches, the minimal environment,
// a first build into a folder version, Change it / Keep / Discard and Just ask on a folder, Undo, the folder
// limits, links that point outside, timeout and Cancel, cloud consent on every run, Local only, the preview scheme
// and the history whitelist. Every agent here is test/fixtures/agents/fake-agent.mjs behind a .cmd file in a
// temporary folder: no real agent runs and nothing leaves this PC.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { lstat, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { folderFingerprint, agentFailLimit,
  agentCommand, agentDestination, agentEnv, agentErrors, agentEvents, agentPlaces, agentProgram, checkTree, claudeDeniedTools, copyTree, detectAgent, agentCatalogue,
  exportName, hostPlace, isAgentId, openCodePermission, parseClaudeAliases, parseJsonc, parseOpenCodeModels, runAgent, treeLimits,
} from '../agents.mjs';
import { createSiteRegistry, sitePath, sitePolicy, siteResponse } from '../site-serve.mjs';
import { historyEntry, detailEntry } from '../project-history.mjs';
import { draftRecord } from '../ask-change.mjs';
import { publicVersions } from '../compare-build.mjs';
import { dialogText } from '../languages.mjs';

const main = new URL('../main.mjs', import.meta.url);
const page = new URL('../index.html', import.meta.url).href;
const source = await readFile(main, 'utf8');
const fake = fileURLToPath(new URL('./fixtures/agents/fake-agent.mjs', import.meta.url));
const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const en = JSON.parse(await read('../assets/i18n/en.json'));
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const waitFor = async (check, ms = 15000) => {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await check()) return true; await new Promise((done) => setTimeout(done, 50)); }
  return false;
};

// A fake agent program: <folder>\<name>.cmd starting fake-agent.mjs, with its control.json and calls.jsonl beside it.
async function fakeAgent(folder, kind, control = {}) {
  const home = join(folder, 'fake-' + kind);
  await mkdir(home, { recursive: true });
  const program = join(home, kind + '.cmd');
  await writeFile(program, '@node "' + fake + '" ' + kind + ' "%~dp0." %*\r\n');
  await writeFile(join(home, 'control.json'), JSON.stringify(control));
  return {
    program, home,
    control: (value) => writeFile(join(home, 'control.json'), JSON.stringify(value)),
    calls: async () => { try { return (await readFile(join(home, 'calls.jsonl'), 'utf8')).trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)); } catch { return []; } },
  };
}

async function withBackend(run, { before } = {}) {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-agents-test-'));
  const handlers = new Map();
  const opened = [];
  const consents = [];
  const sent = [];
  let answer = 1;
  let openFile = '';
  let openFolder = '';
  const previewSession = { setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, webRequest: { onBeforeRequest: (handler) => { previewSession.before = handler; } }, protocol: { handle: (scheme, handler) => { previewSession.scheme = scheme; previewSession.handler = handler; } } };
  const closers = [];
  const contents = { setWindowOpenHandler() {}, on() {}, send: (channel, value) => sent.push({ channel, value }), setWebRTCIPHandlingPolicy() {}, session: previewSession };
  const sessions = new Map();
  const sessionFor = (partition) => {
    if (!sessions.has(partition)) {
      const ses = {
        setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, setDevicePermissionHandler() {},
        getUserAgent: () => 'Mozilla/5.0 Electron/45.3.2', setUserAgent() {}, on() {}, removeListener() {},
        webRequest: { onBeforeRequest: (handler) => { ses.before = handler; }, onCompleted: (handler) => { ses.completed = handler; }, onErrorOccurred() {} },
        protocol: { handle: (_scheme, handler) => { ses.handler = handler; } },
        closeAllConnections: async () => {}, clearStorageData: async () => {}, clearCache: async () => {}, fetch: async () => new Response(''),
      };
      sessions.set(partition, ses);
    }
    return sessions.get(partition);
  };
  const shot = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), Buffer.from('shot')]);
  const loads = [];
  class FakeWindow {
    constructor(options = {}) {
      const partition = options.webPreferences?.partition ?? '';
      this.on = (name, fn) => { if (name === 'closed') closers.push(fn); };
      if (!/^(?:study|compare)-/.test(partition)) {
        this.webContents = contents;
        if (partition === 'twinstudio-preview') this.loadURL = async (url) => { opened.push(url); };
        return;
      }
      const ses = sessionFor(partition);
      let current = '';
      let destroyed = false;
      this.setContentSize = () => {};
      this.isDestroyed = () => destroyed;
      this.destroy = () => { destroyed = true; };
      this.webContents = {
        setWindowOpenHandler() {}, setWebRTCIPHandlingPolicy() {}, setAudioMuted() {}, setFrameRate() {}, stop() {}, on() {},
        getURL: () => current,
        debugger: { attach() {}, detach() {}, sendCommand: async (method) => (method === 'Page.captureScreenshot' ? { data: shot.toString('base64') } : {}) },
        loadURL: async (url) => {
          const allowed = await new Promise((resolve) => ses.before({ url, resourceType: 'mainFrame', id: 1 }, ({ cancel }) => resolve(!cancel)));
          if (!allowed) throw new Error('ERR_BLOCKED_BY_CLIENT');
          current = url;
          // The page's own files come through TwinStudio's scheme, as in a real window.
          if (ses.handler && url.startsWith('twinstudio-site:')) {
            const response = await ses.handler(new Request(url));
            const css = await ses.handler(new Request(new URL('css/style.css', url).href));
            loads.push({ url, status: response.status, html: await response.text(), css: css.status === 200 ? await css.text() : '' });
          }
          ses.completed?.({ id: 1, url: url.slice(0, 40), resourceType: 'mainFrame', method: 'GET', statusCode: 200 });
        },
        executeJavaScriptInIsolatedWorld: async () => ({ title: 'Build', page: { w: 1440, h: 900 }, viewport: { w: 1440, h: 900 }, design: {}, outline: [], headings: [], links: [], forms: [], text: '' }),
      };
    }
  }
  globalThis.twinStudioTestElectron = {
    app: { getPath: () => folder, requestSingleInstanceLock: () => true, whenReady: () => Promise.resolve(), on() {}, quit() {} },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    dialog: {
      showErrorBox: (_title, message) => { throw new Error(message); },
      showMessageBox: async (_window, options) => { consents.push(options); return { response: answer }; },
      showOpenDialog: async (_window, options) => {
        const path = options.properties.includes('openDirectory') ? openFolder : openFile;
        return path ? { canceled: false, filePaths: [path] } : { canceled: true, filePaths: [] };
      },
    },
    safeStorage: { isAsyncEncryptionAvailable: async () => true, encryptStringAsync: async () => Buffer.from('ciphertext'), decryptStringAsync: async () => ({ result: 'test-key' }) },
    session: { fromPartition: (partition) => sessionFor(partition) },
    nativeImage: { createFromBuffer: () => ({ isEmpty: () => false, getSize: () => ({ width: 144, height: 90 }), crop: () => ({ getSize: () => ({ width: 144, height: 90 }), toBitmap: () => Buffer.alloc(144 * 90 * 4) }), toBitmap: () => Buffer.alloc(144 * 90 * 4), resize() { return this; }, toPNG: () => shot, toJPEG: () => shot }) },
    shell: { openPath: async () => '' },
    BrowserWindow: class extends FakeWindow { async loadFile() { ready(); } },
  };
  let ready;
  // The agents' own settings files: XDG_CONFIG_HOME points at a test config with one MCP server, and two keys sit in
  // TwinStudio's own environment, so the tests can check that neither reaches an agent.
  const saved = { XDG_CONFIG_HOME: process.env.XDG_CONFIG_HOME, OPENAI_API_KEY: process.env.OPENAI_API_KEY, ANTHROPIC_API_KEY: process.env.ANTHROPIC_API_KEY };
  const xdg = join(folder, 'xdg');
  await mkdir(join(xdg, 'opencode'), { recursive: true });
  await writeFile(join(xdg, 'opencode', 'opencode.jsonc'), '{\n  // a comment\n  "mcp": { "demo": { "type": "local", "command": ["demo"], "enabled": true } },\n  "provider": { "homebox": { "options": { "baseURL": "http://192.168.1.20:1234/v1" } } },\n}\n');
  process.env.XDG_CONFIG_HOME = xdg;
  process.env.OPENAI_API_KEY = 'sk-leak-test-000000';
  process.env.ANTHROPIC_API_KEY = 'sk-ant-leak-test-000000';
  const opencode = await fakeAgent(folder, 'opencode');
  const claude = await fakeAgent(folder, 'claude');
  await writeFile(join(folder, 'agents.json'), JSON.stringify({ custom: { 'agent-opencode': opencode.program, 'agent-claude': claude.program }, models: { 'agent-opencode': 'ollama/qwen-test' } }));
  await before?.(folder);
  const adapter = 'data:text/javascript,' + encodeURIComponent('export const { app, ipcMain, dialog, BrowserWindow, safeStorage, session, nativeImage, shell } = globalThis.twinStudioTestElectron;') + '#' + encodeURIComponent(folder);
  const moduleSource = source.replace("from 'electron'", "from '" + adapter + "'")
    .replace(/from '\.\/([^']+)'/g, (_match, file) => "from '" + new URL(file, main).href + "'")
    .replaceAll('import.meta.url', JSON.stringify(main.href));
  const loaded = new Promise((resolve) => { ready = resolve; });
  await import('data:text/javascript,' + encodeURIComponent(moduleSource) + '#agents-' + folder);
  await loaded;
  const invoke = async (name, ...args) => handlers.get(name)({ sender: contents, senderFrame: { url: page } }, ...args);
  try {
    await run({
      invoke, folder, opened, consents, sent, loads, previewSession, closers, opencode, claude,
      answer: (value) => { answer = value; }, pickFile: (path) => { openFile = path; }, pickFolder: (path) => { openFolder = path; },
      briefs: async () => JSON.parse(await readFile(join(folder, 'briefs.json'), 'utf8')),
    });
  } finally {
    for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
    delete globalThis.twinStudioTestElectron;
    await rm(folder, { recursive: true, force: true, maxRetries: 5 });
  }
}
const brief = (builder, extra = {}) => ({ name: 'Tide Table', prompt: 'A small page that lists the tides.', mode: 'create', kind: 'app', builder, ...extra });
const versionSite = (folder, id, n) => join(folder, 'projects', id, 'versions', String(n), 'site');

// ── Detection ──
test('detection finds an agent on PATH, in a usual install place or as a picked program, and says when it is not found', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-agents-detect-'));
  try {
    const npm = join(folder, 'npm');
    await mkdir(join(npm, 'node_modules', 'opencode-ai', 'bin'), { recursive: true });
    await writeFile(join(npm, 'opencode.cmd'), '@ECHO off\r\n"%dp0%\\node_modules\\opencode-ai\\bin\\opencode.exe"   %*\r\n');
    await writeFile(join(npm, 'opencode.ps1'), '#!/usr/bin/env pwsh\n');
    await writeFile(join(npm, 'node_modules', 'opencode-ai', 'bin', 'opencode.exe'), 'MZ');
    const exe = join(npm, 'node_modules', 'opencode-ai', 'bin', 'opencode.exe');
    // An npm shim that only starts a bundled .exe is replaced by that .exe; the .ps1 leads to the .cmd first.
    assert.equal(await agentProgram(join(npm, 'opencode.cmd')), exe);
    assert.equal(await agentProgram(join(npm, 'opencode.ps1')), exe);
    assert.equal(await agentProgram(join(npm, 'opencode')), exe);
    assert.equal(await agentProgram('relative\\opencode.cmd'), undefined);
    const entry = agentCatalogue.find(({ id }) => id === 'agent-opencode');
    const viaPath = await detectAgent(entry, { where: async () => join(npm, 'opencode.ps1'), env: {} });
    assert.deepEqual([viaPath.found, viaPath.source, viaPath.program], [true, 'path', exe]);
    const known = await detectAgent(entry, { where: async () => '', env: { APPDATA: folder } });
    assert.deepEqual([known.found, known.source, known.path], [true, 'known', join(npm, 'opencode.cmd')]);
    assert.ok(agentPlaces('claude', { USERPROFILE: 'C:\\Users\\me' }).includes('C:\\Users\\me\\.local\\bin\\claude.exe'));
    assert.ok(agentPlaces('goose', { USERPROFILE: 'C:\\Users\\me' }).includes('C:\\Users\\me\\scoop\\shims\\goose.exe'));
    const missing = await detectAgent(agentCatalogue.find(({ id }) => id === 'agent-aider'), { where: async () => '', env: {} });
    assert.deepEqual(missing, { id: 'agent-aider', name: 'Aider', supported: false, found: false });
    const custom = await detectAgent(entry, { custom: join(folder, 'gone.exe'), where: async () => '', env: {} });
    assert.equal(custom.customMissing, true);
    const fakeOne = await fakeAgent(folder, 'claude');
    const picked = await detectAgent(agentCatalogue.find(({ id }) => id === 'agent-claude'), { custom: fakeOne.program, where: async () => exe, env: process.env, exec: (await import('node:child_process')).execFile });
    assert.deepEqual([picked.found, picked.source, picked.program, picked.version], [true, 'custom', fakeOne.program, '9.9.9']);
    // Only OpenCode and Claude Code can be run; the others are listed.
    assert.deepEqual(agentCatalogue.filter(({ supported }) => supported).map(({ id }) => id), ['agent-opencode', 'agent-claude']);
    assert.deepEqual(agentCatalogue.map(({ name }) => name), ['OpenCode', 'Claude Code', 'Codex CLI', 'Aider', 'Gemini CLI', 'Qwen Code', 'Goose', 'Cursor agent']);
  } finally { await rm(folder, { recursive: true, force: true }); }
});

test('models: OpenCode lists its models with where each sends the project, and Claude Code offers its aliases', () => {
  const text = 'ollama/qwen\n{\n  "api": { "url": "" },\n  "name": "Qwen"\n}\nhomebox/m\n{\n  "api": { "url": "http://192.168.1.20:1234/v1" }\n}\nlmstudio/x\nopencode/big-pickle\n{\n  "api": { "url": "https://opencode.ai/zen/v1" }\n}\n';
  const models = parseOpenCodeModels(text, { ollama: 'http://127.0.0.1:11434/v1' });
  assert.deepEqual(models.map(({ id, place }) => [id, place]), [['ollama/qwen', 'local'], ['homebox/m', 'home'], ['lmstudio/x', 'cloud'], ['opencode/big-pickle', 'cloud']]);
  assert.equal(models[0].name, 'Qwen');
  assert.deepEqual([hostPlace('http://localhost:1/'), hostPlace('http://[::1]:2/'), hostPlace('http://10.0.0.5/'), hostPlace('http://nas.local/'), hostPlace('https://api.example.com/'), hostPlace('nonsense')], ['local', 'local', 'home', 'home', 'cloud', 'cloud']);
  const help = "  --model <model>                       Model for the current session. Provide\n                                        an alias for the latest model (e.g.\n                                        'fable', 'opus', or 'sonnet') or a\n                                        model's full name.\n  -n, --name <name>                     Set a display name";
  assert.deepEqual(parseClaudeAliases(help), ['fable', 'opus', 'sonnet']);
  assert.deepEqual(parseJsonc('{ // x\n "a": "b//c", /* y */ "d": [1,], }'), { a: 'b//c', d: [1] });
  // Where a run sends the project: Claude Code always to Anthropic; OpenCode by the chosen model.
  assert.equal(agentDestination('agent-claude', 'opus').cloud, true);
  assert.equal(agentDestination('agent-opencode', 'ollama/qwen', models).cloud, false);
  assert.equal(agentDestination('agent-opencode', 'homebox/m', models).place, 'home');
  assert.equal(agentDestination('agent-opencode', 'opencode/big-pickle', models).cloud, true);
  assert.equal(agentDestination('agent-opencode', 'not/listed', models).cloud, true, 'an unknown model counts as the cloud');
});

// ── The command lines ──
test('Claude Code runs headless with only file tools, edits auto-accepted, no MCP, no user settings and stream JSON', () => {
  const change = agentCommand({ agent: 'agent-claude', mode: 'change', model: 'sonnet', tempDir: 'C:\\T' });
  assert.deepEqual(change.args, ['-p', '--output-format', 'stream-json', '--verbose', '--tools', 'Read,Edit,Write,Glob,Grep', '--allowedTools', 'Read(./**),Edit(./**)',
    '--disallowedTools', 'Bash,PowerShell,WebFetch,WebSearch,Task,Agent,NotebookEdit', '--permission-mode', 'acceptEdits', '--permission-prompts', 'none', '--restricted',
    '--strict-mcp-config', '--mcp-config', 'C:\\T\\mcp.json', '--settings', 'C:\\T\\settings.json', '--disable-slash-commands', '--no-session-persistence', '--no-chrome', '--model', 'sonnet']);
  assert.deepEqual(change.files.map(({ path }) => path), ['C:\\T\\mcp.json', 'C:\\T\\settings.json']);
  assert.deepEqual(JSON.parse(change.files[0].content), { mcpServers: {} });
  assert.deepEqual(JSON.parse(change.files[1].content), { disableAllHooks: true, permissions: { deny: [...claudeDeniedTools] } });
  const ask = agentCommand({ agent: 'agent-claude', mode: 'ask', tempDir: 'C:\\T' });
  assert.equal(ask.args[ask.args.indexOf('--tools') + 1], 'Read,Glob,Grep');
  assert.equal(ask.args[ask.args.indexOf('--permission-mode') + 1], 'dontAsk');
  assert.ok(!ask.args.includes('--model'), 'Default leaves the model to Claude Code');
  assert.ok(JSON.parse(ask.files[1].content).permissions.deny.includes('Write'));
  for (const flag of ['--dangerously-skip-permissions', '--allow-dangerously-skip-permissions', 'bypassPermissions', '--add-dir', '--chrome']) assert.ok(!change.args.includes(flag), flag);
});

test('OpenCode runs headless with edit allowed, bash, web and every other tool denied, the MCP servers off and the chosen model', () => {
  const run = agentCommand({ agent: 'agent-opencode', mode: 'build', model: 'ollama/qwen-test', tempDir: 'C:\\T', mcp: { rea: 'local', web: 'remote' } });
  assert.deepEqual(run.args, ['run', '--format', 'json', '--pure', '--model', 'ollama/qwen-test', '--title', 'TwinStudio']);
  const permission = JSON.parse(run.env.OPENCODE_PERMISSION);
  assert.equal(Object.keys(permission)[0], '*', 'deny everything first: later rules win');
  assert.deepEqual([permission['*'], permission.edit, permission.bash, permission.webfetch, permission.websearch, permission.external_directory, permission.task, permission.read], ['deny', 'allow', 'deny', 'deny', 'deny', 'deny', 'deny', 'allow']);
  assert.deepEqual(JSON.parse(run.env.OPENCODE_CONFIG_CONTENT), { mcp: { rea: { type: 'local', command: ['twinstudio-off'], enabled: false }, web: { type: 'remote', url: 'http://127.0.0.1:9/', enabled: false } } });
  for (const name of ['OPENCODE_DISABLE_PROJECT_CONFIG', 'OPENCODE_DISABLE_CLAUDE_CODE', 'OPENCODE_DISABLE_EXTERNAL_SKILLS', 'OPENCODE_DISABLE_AUTOUPDATE', 'OPENCODE_DISABLE_LSP_DOWNLOAD']) assert.equal(run.env[name], '1', name);
  assert.equal(openCodePermission(false).edit, 'deny', 'Just ask cannot edit');
  assert.ok(!run.args.includes('--auto'), 'nothing is auto-approved');
  assert.equal(agentCommand({ agent: 'agent-opencode', mode: 'ask', tempDir: 'C:\\T' }).env.OPENCODE_CONFIG_CONTENT, undefined, 'no MCP servers, nothing to switch off');
  assert.throws(() => agentCommand({ agent: 'agent-codex', mode: 'build', tempDir: 'C:\\T' }), { message: agentErrors.notSupported });
});

test('an agent gets the minimal environment and its own config folders, never a key from TwinStudio', () => {
  const parent = { SystemRoot: 'C:\\Windows', PATH: 'C:\\bin', USERPROFILE: 'C:\\Users\\me', APPDATA: 'C:\\A', LOCALAPPDATA: 'C:\\L', TEMP: 'C:\\T', OPENAI_API_KEY: 'sk-x', ANTHROPIC_API_KEY: 'sk-y', CLAUDE_CONFIG_DIR: 'C:\\c', XDG_CONFIG_HOME: 'C:\\x', SECRET_TOKEN: 'z' };
  const claude = agentEnv('agent-claude', parent, { DISABLE_AUTOUPDATER: '1' }, 'win32');
  assert.deepEqual(Object.keys(claude).sort(), ['APPDATA', 'CLAUDE_CONFIG_DIR', 'DISABLE_AUTOUPDATER', 'LOCALAPPDATA', 'PATH', 'SystemRoot', 'TEMP', 'USERPROFILE']);
  const opencode = agentEnv('agent-opencode', parent, {}, 'win32');
  assert.deepEqual(Object.keys(opencode).sort(), ['APPDATA', 'LOCALAPPDATA', 'PATH', 'SystemRoot', 'TEMP', 'USERPROFILE', 'XDG_CONFIG_HOME']);
});

test('progress lines are text only: a tool and a short relative path, or a short line of the agent\'s words', () => {
  const cwd = 'C:\\work';
  assert.deepEqual(agentEvents('agent-claude', JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: 'C:\\work\\css\\style.css', content: '<script>x</script>' } }] } }), cwd), [{ kind: 'write', tool: 'Write', path: 'css/style.css' }]);
  assert.deepEqual(agentEvents('agent-opencode', JSON.stringify({ type: 'tool_use', part: { tool: 'edit', state: { status: 'completed', input: { filePath: 'C:\\work\\index.html' } } } }), cwd), [{ kind: 'edit', tool: 'edit', path: 'index.html' }]);
  assert.deepEqual(agentEvents('agent-claude', JSON.stringify({ type: 'result', subtype: 'success', result: 'Done.' }), cwd), [{ kind: 'done', final: 'Done.' }]);
  assert.deepEqual(agentEvents('agent-claude', 'not json', cwd), []);
});

// ── The folder, checked by TwinStudio ──
test('checkTree removes links that point outside, drops node_modules and .git, and refuses a folder over the limits', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-agents-tree-'));
  try {
    const work = join(folder, 'work');
    const outside = join(folder, 'outside');
    await mkdir(join(work, 'css'), { recursive: true });
    await mkdir(join(work, 'node_modules', 'x'), { recursive: true });
    await mkdir(join(work, '.git'), { recursive: true });
    await mkdir(outside, { recursive: true });
    await writeFile(join(outside, 'secret.txt'), 'outside');
    await writeFile(join(work, 'index.html'), '<h1>x</h1>');
    await writeFile(join(work, 'css', 'a.css'), 'a{}');
    await writeFile(join(work, 'node_modules', 'x', 'i.js'), '1');
    await symlink(outside, join(work, 'escape'), 'junction');
    let fileLink = true;
    try { await symlink(join(outside, 'secret.txt'), join(work, 'secret.txt'), 'file'); } catch { fileLink = false; }
    const result = await checkTree(work);
    assert.deepEqual([result.files, result.index], [2, true]);
    assert.deepEqual(result.removed.map(({ reason }) => reason).sort(), ['link', 'skipped', 'skipped', ...(fileLink ? ['link'] : [])].sort());
    assert.equal(existsSync(join(work, 'escape')), false, 'the junction is gone');
    assert.equal(await readFile(join(outside, 'secret.txt'), 'utf8'), 'outside', 'what it pointed at is untouched');
    await assert.rejects(checkTree(work, { limits: { files: 1, bytes: treeLimits.bytes } }), { message: agentErrors.tooManyFiles });
    await assert.rejects(checkTree(work, { limits: { files: 10, bytes: 5 } }), { message: agentErrors.tooLarge });
    const copy = await copyTree(work, join(folder, 'copy'));
    assert.deepEqual(copy, { files: 2, bytes: 13 });
    assert.deepEqual(treeLimits, { files: 2000, bytes: 50 * 1024 * 1024 });
    assert.equal(exportName('A/B: C?'), 'A B C');
    assert.equal(exportName('con'), 'TwinStudio project');
  } finally { await rm(folder, { recursive: true, force: true }); }
});

// ── Timeout and Cancel ──
test('a run that goes over its time is stopped, and so is one that is canceled, with everything it started', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-agents-run-'));
  try {
    const agent = await fakeAgent(folder, 'claude', { behavior: 'hang' });
    const pids = async () => JSON.parse(await readFile(join(agent.home, 'pids.json'), 'utf8'));
    const env = agentEnv('agent-claude', process.env);
    await assert.rejects(runAgent({ agent: 'agent-claude', program: agent.program, args: ['-p'], env, cwd: folder, input: 'x', timeout: 3000 }), { message: agentErrors.timeout });
    const [first, grandchild] = await pids();
    assert.ok(await waitFor(() => !alive(first) && !alive(grandchild)), 'the agent and its child are gone after the timeout');
    await rm(join(agent.home, 'pids.json'));
    const controller = new AbortController();
    const running = runAgent({ agent: 'agent-claude', program: agent.program, args: ['-p'], env, cwd: folder, input: 'x', signal: controller.signal });
    assert.ok(await waitFor(() => existsSync(join(agent.home, 'pids.json'))));
    controller.abort();
    await assert.rejects(running, { message: agentErrors.canceled });
    const [second, child] = await pids();
    assert.ok(await waitFor(() => !alive(second) && !alive(child)), 'Cancel kills the process tree');
    await agent.control({ behavior: 'crash' });
    await assert.rejects(runAgent({ agent: 'agent-claude', program: agent.program, args: ['-p'], env, cwd: folder, input: 'x' }), (error) => error.message === agentErrors.failed && /Fake failure/.test(error.detail));
  } finally { await rm(folder, { recursive: true, force: true, maxRetries: 5 }); }
});

test('an agent that keeps repeating steps is stopped after agentStepLimit tool calls', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-agents-loop-'));
  try {
    const agent = await fakeAgent(folder, 'opencode', { behavior: 'loop' });
    const env = agentEnv('agent-opencode', process.env);
    await assert.rejects(runAgent({ agent: 'agent-opencode', program: agent.program, args: ['run'], env, cwd: folder, input: 'x', timeout: 60000 }), { message: agentErrors.tooManySteps });
    const [first, grandchild] = JSON.parse(await readFile(join(agent.home, 'pids.json'), 'utf8'));
    assert.ok(await waitFor(() => !alive(first) && !alive(grandchild)), 'the looping agent and its child are gone');
  } finally { await rm(folder, { recursive: true, force: true, maxRetries: 5 }); }
});

test('a folder fingerprint changes with any file and ignores node_modules', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-agents-print-'));
  try {
    await writeFile(join(folder, 'index.html'), '<h1>a</h1>');
    const first = await folderFingerprint(folder);
    await mkdir(join(folder, 'node_modules'));
    await writeFile(join(folder, 'node_modules', 'x.js'), 'x');
    assert.equal(await folderFingerprint(folder), first);
    await writeFile(join(folder, 'index.html'), '<h1>b</h1>');
    assert.notEqual(await folderFingerprint(folder), first);
  } finally { await rm(folder, { recursive: true, force: true, maxRetries: 5 }); }
});

test('an agent whose edits keep failing is stopped after agentFailLimit failures in a row, with its process tree', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-agents-stuck-'));
  try {
    const agent = await fakeAgent(folder, 'opencode', { behavior: 'stuck' });
    const env = agentEnv('agent-opencode', process.env);
    const seen = [];
    await assert.rejects(runAgent({ agent: 'agent-opencode', program: agent.program, args: ['run'], env, cwd: folder, input: 'x', timeout: 60000, onProgress: (event) => seen.push(event) }), { message: agentErrors.stuck });
    assert.ok(agentFailLimit >= 3 && agentFailLimit <= 20);
    const [first, grandchild] = JSON.parse(await readFile(join(agent.home, 'pids.json'), 'utf8'));
    assert.ok(await waitFor(() => !alive(first) && !alive(grandchild)), 'the stuck agent and its child are gone');
  } finally { await rm(folder, { recursive: true, force: true, maxRetries: 5 }); }
});

// ── The preview scheme ──
test('the preview scheme serves a version folder only: no "..", no absolute paths, no links, and the content policy on every file', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-agents-site-'));
  try {
    const root = join(folder, 'site');
    await mkdir(join(root, 'css'), { recursive: true });
    await writeFile(join(root, 'index.html'), '<h1>x</h1>');
    await writeFile(join(root, 'css', 'style.css'), 'h1{}');
    await writeFile(join(folder, 'secret.txt'), 'outside');
    await symlink(folder, join(root, 'up'), 'junction');
    for (const path of ['/../secret.txt', '/%2e%2e/secret.txt', '/css/..%2f..%2fsecret.txt', '/C:/Windows/win.ini', '/C%3A%5CWindows', '//secret.txt', '/css/%5c..%5csecret.txt', '/a%00b', '/./index.html']) assert.equal(sitePath(root, path), undefined, path);
    assert.equal(sitePath(root, '/'), join(root, 'index.html'));
    assert.equal(sitePath(root, '/css/style.css'), join(root, 'css', 'style.css'));
    const sites = createSiteRegistry();
    const token = sites.add(root);
    const get = (path) => sites.respond(new Request('twinstudio-site://' + token + path));
    const css = await get('/css/style.css');
    assert.equal(css.status, 200);
    assert.equal(css.headers.get('content-type'), 'text/css; charset=utf-8');
    assert.equal(css.headers.get('content-security-policy'), sitePolicy);
    assert.match(sitePolicy, /default-src 'none'/);
    assert.match(sitePolicy, /webrtc 'block'/);
    assert.doesNotMatch(sitePolicy, /https?:|\*/, 'no other origin is allowed');
    assert.equal((await get('/index.html')).status, 200);
    assert.equal((await get('/../secret.txt')).status, 404, 'the address is read inside the folder: there is no secret.txt there');
    assert.equal((await get('/%2e%2e/secret.txt')).status, 404, 'an encoded ".." is read as a folder step and stays inside too');
    assert.equal((await get('/css/%5c..%5csecret.txt')).status, 403);
    assert.equal((await get('/up/secret.txt')).status, 403, 'a link inside the folder is never followed');
    assert.equal((await get('/missing.css')).status, 404);
    assert.equal((await sites.respond(new Request('twinstudio-site://' + 'f'.repeat(32) + '/index.html'))).status, 403, 'an unknown token');
    assert.equal((await siteResponse(root, 'https://example.com/index.html', token)).status, 403);
    sites.remove(token);
    assert.equal((await get('/index.html')).status, 403, 'a closed preview serves nothing');
  } finally { await rm(folder, { recursive: true, force: true }); }
});

// ── History, drafts and versions keep only these fields ──
test('history keeps an agent step\'s model and file count, never the request body, files or keys', () => {
  const entry = historyEntry({ type: 'build', ok: true, builder: 'agent-opencode', model: 'ollama/qwen-test', files: 3, prompt: 'secret prompt', html: '<html>', key: 'sk-abc', startedAt: '2026-11-27T10:00:00Z', endedAt: '2026-11-27T10:01:00Z' });
  assert.deepEqual(entry, { type: 'build', ok: true, endedAt: '2026-11-27T10:01:00.000Z', startedAt: '2026-11-27T10:00:00.000Z', builder: 'agent-opencode', model: 'ollama/qwen-test', files: 3 });
  assert.deepEqual(detailEntry(entry).model, 'ollama/qwen-test');
  assert.equal(historyEntry({ type: 'build', ok: true, builder: 'local-ai', model: 'x', files: 3 }).model, undefined, 'only agent steps carry a model');
  assert.equal(historyEntry({ type: 'build', ok: true, builder: 'agent-claude', model: '../../evil path' }).model, undefined);
  assert.equal(isAgentId('agent-claude'), true);
  assert.equal(isAgentId('agent-unknown'), false);
  const record = draftRecord({ id: '11111111-1111-4111-8111-111111111111', request: 'x', builder: 'agent-claude', tree: true, files: 4, bytes: 100, model: 'opus', html: '<p>' });
  assert.deepEqual([record.builder, record.tree, record.files, record.bytes, record.model, record.html], ['agent-claude', true, 4, 100, 'opus', undefined]);
  const versions = publicVersions({ html: '<p>', versions: [{ n: 1, builder: 'agent-opencode', tree: true, files: 4, bytes: 9, model: 'ollama/qwen-test', path: 'C:\\x' }], activeVersion: 1 });
  assert.deepEqual(versions.versions[0], { n: 1, builder: 'agent-opencode', createdAt: '', likeness: undefined, tree: true, files: 4, model: 'ollama/qwen-test' });
});

test('every agent message has its English text in en.json, and the consent dialog strings exist in Arabic', () => {
  const english = new Set(Object.entries(en).filter(([key]) => key.startsWith('error.')).map(([, text]) => text));
  for (const [key, text] of Object.entries(agentErrors)) assert.ok(english.has(text), key);
  for (const key of ['agentTitle', 'agentMessage', 'agentDestination', 'agentSends', 'agentCharges', 'agentEveryTime', 'agentClaudeDestination']) assert.equal(typeof dialogText('ar')[key], typeof dialogText('en')[key], key);
  assert.doesNotMatch(dialogText('en').agentEveryTime, /^Always/);
});

// ── The whole flow, in main ──
test('a first build by OpenCode on a local model becomes a folder version 1 with no consent; preview loads it from its folder', () => withBackend(async ({ invoke, folder, consents, opened, previewSession, closers, opencode, sent, briefs }) => {
  const agents = await invoke('agents-status');
  const oc = agents.find(({ id }) => id === 'agent-opencode');
  assert.deepEqual([oc.found, oc.supported, oc.source, oc.version, oc.model, oc.custom], [true, true, 'custom', '1.99.9', 'ollama/qwen-test', true]);
  assert.deepEqual(oc.models.map(({ id, place }) => [id, place]), [['ollama/qwen-test', 'local'], ['homebox/lan-model', 'home'], ['opencode/cloud-free', 'cloud']]);
  assert.ok(!('mcp' in oc), 'the MCP list stays in main');
  assert.equal(agents.find(({ id }) => id === 'agent-gemini').supported, false);
  const built = await invoke('save', brief('agent-opencode'));
  assert.equal(built.built, true, built.buildError);
  assert.equal(consents.length, 0, 'a local model needs no consent');
  assert.deepEqual(built.versions.map(({ n, tree, files }) => [n, tree, files]), [[1, true, 3]]);
  const site = versionSite(folder, built.id, 1);
  assert.deepEqual((await readdir(site)).sort(), ['css', 'index.html', 'js'], 'node_modules was dropped');
  assert.ok(existsSync(join(folder, 'projects', built.id, 'versions', '1', 'page.html')));
  assert.equal(existsSync(join(folder, 'projects', built.id, 'agent-work')), false);
  const [call] = await opencode.calls();
  assert.equal(call.cwd, join(folder, 'projects', built.id, 'agent-work'), 'the agent works in the work folder');
  assert.deepEqual(call.args, ['run', '--format', 'json', '--pure', '--model', 'ollama/qwen-test', '--title', 'TwinStudio']);
  assert.match(call.input, /A small page that lists the tides\./);
  assert.match(call.input, /index\.html at the top of this folder is the entry page/);
  assert.deepEqual(JSON.parse(call.values.OPENCODE_CONFIG_CONTENT).mcp.demo.enabled, false, 'the owner\'s MCP server is off for this run');
  assert.equal(call.values.XDG_CONFIG_HOME, join(folder, 'xdg'));
  const allowed = new Set(['SYSTEMROOT', 'PATH', 'PATHEXT', 'TEMP', 'TMP', 'USERPROFILE', 'APPDATA', 'LOCALAPPDATA', 'HOMEDRIVE', 'HOMEPATH', 'COMSPEC', 'XDG_CONFIG_HOME', 'NO_COLOR',
    'OPENCODE_PERMISSION', 'OPENCODE_CONFIG_CONTENT', 'OPENCODE_DISABLE_PROJECT_CONFIG', 'OPENCODE_DISABLE_CLAUDE_CODE', 'OPENCODE_DISABLE_EXTERNAL_SKILLS', 'OPENCODE_DISABLE_AUTOUPDATE', 'OPENCODE_DISABLE_LSP_DOWNLOAD']);
  // Windows, cmd.exe and node add a few of their own (PROMPT, WINDIR, USERNAME, =C: and the like); none of
  // TwinStudio's keys come through.
  const extra = call.env.filter((name) => !allowed.has(name.toUpperCase()) && !/^(?:PROMPT|=.*|NODE_.*|WINDIR|SYSTEMDRIVE|USERNAME|USERDOMAIN|USERDOMAIN_ROAMINGPROFILE|LOGONSERVER)$/i.test(name));
  assert.deepEqual(extra, []);
  assert.ok(!call.env.some((name) => /API_KEY/i.test(name)));
  // Progress went to the window as text-only lines.
  const lines = sent.filter(({ channel }) => channel === 'agent-progress').map(({ value }) => value);
  assert.ok(lines.some(({ kind, path, id }) => kind === 'write' && path === 'css/style.css' && id === built.id));
  // History: the builder, the model and the file count.
  const step = built.history.at(-1);
  assert.deepEqual([step.type, step.ok, step.builder, step.model, step.files], ['build', true, 'agent-opencode', 'ollama/qwen-test', 3]);
  assert.doesNotMatch(JSON.stringify(await briefs()), /A small page that lists the tides\.[\s\S]*index\.html at the top/, 'the agent request is not stored');
  // Preview: TwinStudio's own scheme, serving that folder.
  await invoke('preview-project', built.id);
  const url = opened.at(-1);
  assert.match(url, /^twinstudio-site:\/\/[0-9a-f]{32}\/index\.html$/);
  assert.equal(previewSession.scheme, 'twinstudio-site');
  const css = await previewSession.handler(new Request(new URL('css/style.css', url).href));
  assert.equal(css.status, 200);
  assert.match(await css.text(), /#123456/);
  assert.equal((await previewSession.handler(new Request(new URL('%5c..%5cpage.html', url).href))).status, 403);
  assert.equal((await previewSession.handler(new Request(new URL('../page.html', url).href))).status, 404, 'the address stays inside the folder: the version page.html beside it is not served');
  let blocked;
  previewSession.before({ url: 'https://cdn.example.com/x.js' }, (value) => { blocked = value.cancel; });
  assert.equal(blocked, true, 'the network stays closed');
  previewSession.before({ url }, (value) => { blocked = value.cancel; });
  assert.equal(blocked, false);
  closers.at(-1)();
  assert.equal((await previewSession.handler(new Request(url))).status, 403, 'closing the preview ends its folder token');
}));

test('Change it works on a copy in the draft; Keep makes the whole folder the next version, Undo brings the old folder back, Discard deletes', () => withBackend(async ({ invoke, folder, opencode, loads, opened, previewSession, pickFolder }) => {
  await invoke('agents-status');
  const built = await invoke('save', brief('agent-opencode'));
  await opencode.control({ behavior: 'change', marker: 'second' });
  const changed = await invoke('change-project', built.id, 'Make the heading say second.', 'change');
  const draft = join(folder, 'projects', built.id, 'draft');
  assert.deepEqual([changed.draft.tree, changed.draft.files, changed.draft.model, changed.draft.builder], [true, 4, 'ollama/qwen-test', 'agent-opencode']);
  assert.deepEqual(changed.versions.map(({ n }) => n), [1], 'nothing changes until Keep');
  assert.match(await readFile(join(versionSite(folder, built.id, 1), 'index.html'), 'utf8'), /<h1>first<\/h1>/);
  assert.match(await readFile(join(draft, 'new', 'site', 'index.html'), 'utf8'), /<h1>second<\/h1>/);
  assert.equal((await opencode.calls()).at(-1).cwd, join(draft, 'new', 'site'));
  // Both sides were photographed from their folders, CSS included.
  assert.ok(loads.some(({ html, css }) => /first/.test(html) && /#123456/.test(css)));
  assert.ok(loads.some(({ html }) => /second/.test(html)));
  for (const side of ['old', 'new']) assert.match(await invoke('draft-image', built.id, side, 1440), /^data:image\/png;base64,/);
  await invoke('preview-draft', built.id);
  assert.match(opened.at(-1), /^twinstudio-site:/);
  assert.match(await (await previewSession.handler(new Request(opened.at(-1)))).text(), /second/);
  const kept = await invoke('keep-draft', built.id);
  assert.deepEqual(kept.versions.map(({ n, tree, files }) => [n, tree, files]), [[1, true, 3], [2, true, 4]]);
  assert.equal(kept.activeVersion, 2);
  assert.equal(existsSync(join(versionSite(folder, built.id, 2), 'assets', 'note.txt')), true);
  const keptStep = kept.history.at(-1);
  assert.deepEqual([keptStep.type, keptStep.kept, keptStep.version, keptStep.model, keptStep.files], ['change', true, 2, 'ollama/qwen-test', 4]);
  // Undo: version 1 is in use again, with its whole folder.
  const undone = await invoke('use-version', built.id, 1);
  assert.equal(undone.activeVersion, 1);
  await invoke('preview-project', built.id);
  const page = await (await previewSession.handler(new Request(opened.at(-1)))).text();
  assert.match(page, /<h1>first<\/h1>/);
  assert.equal((await previewSession.handler(new Request(new URL('assets/note.txt', opened.at(-1)).href))).status, 404, 'the newer folder\'s files are not part of version 1');
  // Export copies the whole folder into a new folder named after the project.
  const target = join(folder, 'export');
  await mkdir(target);
  pickFolder(target);
  assert.equal(await invoke('export-project', built.id), 'folder');
  assert.deepEqual((await readdir(join(target, 'Tide Table'))).sort(), ['css', 'index.html', 'js']);
  // Discard deletes the draft and keeps the versions.
  await invoke('use-version', built.id, 2);
  await opencode.control({ behavior: 'change', marker: 'third' });
  await invoke('change-project', built.id, 'Third heading.', 'change');
  const discarded = await invoke('discard-draft', built.id);
  assert.equal(existsSync(draft), false);
  assert.deepEqual(discarded.versions.map(({ n }) => n), [1, 2]);
  assert.equal(discarded.history.at(-1).kept, false);
  // Duplicate copies the folder of the version in use.
  const copy = await invoke('duplicate-project', built.id, 'Tide Table copy');
  assert.match(await readFile(join(versionSite(folder, copy.id, 1), 'index.html'), 'utf8'), /second/);
  assert.equal(copy.versions[0].tree, true);
  // A change run that writes nothing gets no review: the step stops with "made no changes" and nothing waits.
  await opencode.control({ behavior: 'answer', answer: 'Done.' });
  await assert.rejects(invoke('change-project', built.id, 'Make it nicer.', 'change'), new RegExp(agentErrors.unchanged.replace(/[.]/g, '[.]')));
  assert.equal(existsSync(draft), false, 'no draft is left for a change that changed nothing');
  // Just ask: read-only, on a copy; the answer goes into What happened.
  await opencode.control({ behavior: 'answer', answer: 'It lists the tides.' });
  const asked = await invoke('change-project', built.id, 'What does it show?', 'ask');
  const answer = asked.history.at(-1);
  assert.deepEqual([answer.type, answer.answer, answer.model], ['ask', 'It lists the tides.', 'ollama/qwen-test']);
  const askCall = (await opencode.calls()).at(-1);
  assert.equal(JSON.parse(askCall.values.OPENCODE_PERMISSION).edit, 'deny');
  assert.equal(askCall.cwd, join(folder, 'projects', built.id, 'agent-ask'));
  assert.equal(existsSync(askCall.cwd), false, 'the copy is deleted');
  // A model AI cannot change a folder project, and Refine is refused for it.
  await assert.rejects(invoke('refine-project', built.id), /Refine works on single-page projects|Compare needs/);
}));

test('Claude Code asks for consent before every build, change and question, with no Always; declining sends nothing; Local only blocks it', () => withBackend(async ({ invoke, consents, claude, answer }) => {
  await invoke('agents-status');
  const built = await invoke('save', brief('agent-claude', { agentModel: 'opus' }));
  assert.equal(built.built, true, built.buildError);
  assert.equal(consents.length, 1);
  assert.equal(consents[0].buttons.length, 2, 'Do not send and Send: no Always for this project');
  assert.ok(!consents[0].buttons.some((label) => /Always/.test(label)));
  assert.match(consents[0].message, /Claude Code/);
  assert.match(consents[0].detail, /Anthropic/);
  assert.match(consents[0].detail, /opus/);
  assert.match(consents[0].detail, /work folder/);
  const [call] = await claude.calls();
  for (const flag of ['-p', '--restricted', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence']) assert.ok(call.args.includes(flag), flag);
  assert.equal(call.args[call.args.indexOf('--model') + 1], 'opus');
  assert.equal(call.args[call.args.indexOf('--tools') + 1], 'Read,Edit,Write,Glob,Grep', 'commas survive cmd.exe');
  await claude.control({ behavior: 'change', marker: 'b' });
  await invoke('change-project', built.id, 'Change it.', 'change');
  assert.equal(consents.length, 2, 'asked again for the change');
  await invoke('discard-draft', built.id);
  answer(0);
  const declined = await invoke('change-project', built.id, 'Change it again.', 'change');
  assert.equal(declined.change.stop, 'declined');
  assert.equal(consents.length, 3);
  assert.equal((await claude.calls()).length, 2, 'declining sent nothing');
  assert.equal(declined.history.at(-1).stop, 'declined');
  answer(1);
  await invoke('save-preferences', { localOnly: true });
  await assert.rejects(invoke('change-project', built.id, 'Once more.', 'ask'), /Local only is on/);
  const blocked = await invoke('save', brief('agent-claude'));
  assert.equal(blocked.built, false);
  assert.match(blocked.buildError, /Local only is on/);
  assert.equal(consents.length, 3, 'Local only never asks');
}));

test('OpenCode on a cloud model asks every time; a home-network model does not', () => withBackend(async ({ invoke, consents }) => {
  await invoke('agents-status');
  const cloud = await invoke('save', brief('agent-opencode', { agentModel: 'opencode/cloud-free' }));
  assert.equal(cloud.built, true, cloud.buildError);
  assert.equal(consents.length, 1);
  assert.match(consents[0].detail, /opencode\.ai/);
  const home = await invoke('save', brief('agent-opencode', { agentModel: 'homebox/lan-model' }));
  assert.equal(home.built, true, home.buildError);
  assert.equal(consents.length, 1, 'home network: no consent');
  await assert.rejects(invoke('agents-model', 'agent-opencode', 'not/listed'), { message: agentErrors.model });
  const status = await invoke('agents-model', 'agent-opencode', 'homebox/lan-model');
  assert.equal(status.find(({ id }) => id === 'agent-opencode').model, 'homebox/lan-model');
}));

test('Cancel stops a running agent and its children, links inside the result are removed, and a folder over 2,000 files is refused', () => withBackend(async ({ invoke, folder, opencode, briefs }) => {
  await invoke('agents-status');
  const outside = join(folder, 'outside');
  await mkdir(outside);
  await writeFile(join(outside, 'secret.txt'), 'outside');
  await opencode.control({ behavior: 'junction', outside });
  const built = await invoke('save', brief('agent-opencode'));
  assert.equal(built.built, true, built.buildError);
  const site = versionSite(folder, built.id, 1);
  assert.equal(existsSync(join(site, 'escape')), false, 'the junction to outside was removed');
  assert.equal(await readFile(join(outside, 'secret.txt'), 'utf8'), 'outside');
  await opencode.control({ behavior: 'hang' });
  const running = invoke('change-project', built.id, 'Wait forever.', 'change');
  assert.ok(await waitFor(() => existsSync(join(opencode.home, 'pids.json'))));
  assert.equal(await invoke('cancel-build', built.id), true);
  await assert.rejects(running, /Canceled\. Nothing was changed\./);
  const pids = JSON.parse(await readFile(join(opencode.home, 'pids.json'), 'utf8'));
  assert.ok(await waitFor(() => pids.every((pid) => !alive(pid))), 'the agent and its child are gone');
  assert.equal(existsSync(join(folder, 'projects', built.id, 'draft')), false, 'a canceled change leaves no draft');
  const after = (await briefs()).find(({ id }) => id === built.id);
  assert.equal(after.history.at(-1).canceled, true);
  await opencode.control({ behavior: 'many' });
  const many = await invoke('save', brief('agent-opencode'));
  assert.equal(many.built, false);
  assert.equal(many.buildError, agentErrors.tooManyFiles);
  assert.equal(existsSync(join(folder, 'projects', many.id, 'versions')), false, 'no version was made');
  await opencode.control({ behavior: 'crash' });
  const crashed = await invoke('save', brief('agent-opencode'));
  assert.match(crashed.buildError, /^The coding agent stopped with an error\. Nothing was changed\. Fake failure/);
}));

test('a picked program is used and can be cleared; single-page projects are unchanged', () => withBackend(async ({ invoke, folder, opened, pickFile }) => {
  const other = await fakeAgent(join(folder, 'other'), 'claude');
  pickFile(other.program);
  const chosen = await invoke('agents-choose', 'agent-claude');
  assert.equal(chosen.find(({ id }) => id === 'agent-claude').path, other.program);
  assert.deepEqual(JSON.parse(await readFile(join(folder, 'agents.json'), 'utf8')).custom['agent-claude'], other.program);
  pickFile(join(folder, 'notes.txt'));
  await writeFile(join(folder, 'notes.txt'), 'x');
  await assert.rejects(invoke('agents-choose', 'agent-claude'), { message: agentErrors.notFolder });
  await assert.rejects(invoke('agents-choose', 'agent-nope'), /Choose a coding agent from the list\./);
  const cleared = await invoke('agents-clear', 'agent-codex');
  assert.equal(cleared.find(({ id }) => id === 'agent-codex').custom, false);
  // Automatic: one page, previewed as before (a data: address), exported as one file.
  const single = await invoke('save', brief('automatic'));
  assert.equal(single.built, true);
  assert.equal(single.versions[0].tree, undefined);
  await invoke('preview-project', single.id);
  assert.match(opened.at(-1), /^data:text\/html/);
  // A coding agent cannot be the refining AI.
  await assert.rejects(invoke('save-preferences', { refineBuilder: 'agent-claude' }), /Choose an available AI for refining\./);
  assert.equal((await invoke('save-preferences', { defaultBuilder: 'agent-claude' })).defaultBuilder, 'agent-claude');
}));

test('main keeps one sender-checked handle and registers the agent IPC through it', () => {
  assert.equal(source.split('ipcMain.handle').length - 1, 1);
  for (const name of ['agents-status', 'agents-detect', 'agents-choose', 'agents-clear', 'agents-model']) assert.match(source, new RegExp("handle\\('" + name + "'"), name);
  assert.match(source, /registerSchemesAsPrivileged/);
});

test('program and shortcut files an agent wrote are removed from the folder; web files stay', async () => {
  const root = await mkdtemp(join(tmpdir(), 'twinstudio-launcher-'));
  try {
    for (const name of ['index.html', 'app.js', 'run.bat', 'x.lnk', 'share.url', 'tool.exe', 'a.HTA']) await writeFile(join(root, name), 'x');
    const result = await checkTree(root);
    assert.deepEqual((await readdir(root)).sort(), ['app.js', 'index.html']);
    assert.equal(result.removed.filter(({ reason }) => reason === 'launcher').length, 5);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test('a hard link in an agent folder becomes a plain copy, so the file outside never changes', async () => {
  const { link } = await import('node:fs/promises');
  const base = await mkdtemp(join(tmpdir(), 'twinstudio-hardlink-'));
  try {
    const root = join(base, 'work');
    await mkdir(root);
    const outside = join(base, 'outside.txt');
    await writeFile(outside, 'original');
    await link(outside, join(root, 'page.txt'));
    await checkTree(root);
    await writeFile(join(root, 'page.txt'), 'changed inside');
    assert.equal(await readFile(outside, 'utf8'), 'original');
    assert.equal(await readFile(join(root, 'page.txt'), 'utf8'), 'changed inside');
  } finally { await rm(base, { recursive: true, force: true }); }
});

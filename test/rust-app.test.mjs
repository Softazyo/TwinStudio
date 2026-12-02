// Rust games, the whole flow in main: save, build, check, fix, version, card, Play, a change, Keep, Duplicate and the
// kit download. main.mjs runs with stand-ins: rust.mjs finds a fake toolchain, linker, SDK and kit, and its checks and
// builds use a fake cargo (it fails while src/main.rs says BROKEN) instead of the safety box; godot.mjs records Play
// instead of starting it. No Rust, no network, no safety box.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { kitTemplate, rustErrors, rustLimits } from '../rust.mjs';
import { dialogText } from '../languages.mjs';

const mainUrl = new URL('../main.mjs', import.meta.url);
const pageUrl = new URL('../index.html', import.meta.url).href;
const mainSource = await readFile(mainUrl, 'utf8');
const fakeAgentFile = fileURLToPath(new URL('./fixtures/agents/fake-agent.mjs', import.meta.url));
const jsonLines = (path) => readFile(path, 'utf8').then((text) => text.trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)), () => []);
const exists = (path) => stat(path).then(() => true, () => false);
const windowsOnly = { skip: process.platform !== 'win32' && 'Rust games need the Windows safety box' };

async function fakeToolchain() {
  const root = await mkdtemp(join(tmpdir(), 'twinstudio-rust-tools-'));
  await mkdir(join(root, 'bin'), { recursive: true });
  await writeFile(join(root, 'bin', 'cargo.exe'), 'MZ');
  return { root, toolchain: { path: root, name: 'stable-x86_64-pc-windows-msvc', cargo: join(root, 'bin', 'cargo.exe') }, linker: { bin: 'C:\\msvc\\bin', lib: 'C:\\msvc\\lib' }, sdk: { um: 'C:\\sdk\\um', ucrt: 'C:\\sdk\\ucrt' } };
}
// The fake cargo and game: a build fails while src/main.rs says BROKEN, else it writes the game program; the game exits 0.
function appCargo() {
  const runs = [];
  const spawn = (file, args, options) => {
    const child = new EventEmitter();
    child.stdout = new EventEmitter();
    child.stderr = new EventEmitter();
    child.stdout.setEncoding = () => {};
    child.stderr.setEncoding = () => {};
    const isBuild = args.includes('build');
    runs.push({ file, args, cwd: options.cwd, env: options.env, isBuild });
    setImmediate(async () => {
      let code = 0;
      let output = '';
      if (isBuild) {
        if (readFileSync(join(options.cwd, 'src', 'main.rs'), 'utf8').includes('BROKEN')) {
          code = 101;
          output = 'src\\main.rs:3:1: error: expected item, found `BROKEN`\nerror: could not compile `twinstudio_game`';
        } else {
          await mkdir(join(options.env.CARGO_TARGET_DIR, 'debug'), { recursive: true });
          await writeFile(join(options.env.CARGO_TARGET_DIR, 'debug', 'twinstudio_game.exe'), 'MZ');
        }
      }
      child.stderr.emit('data', output);
      child.emit('close', code);
    });
    return child;
  };
  return { runs, spawn, kill: (child) => setImmediate(() => child.emit('close', null)) };
}

async function withRustApp(run, { ready = true } = {}) {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-rust-main-'));
  const handlers = new Map();
  const consents = [];
  const launches = [];
  const contents = { setWindowOpenHandler() {}, on() {}, send() {}, setWebRTCIPHandlingPolicy() {}, session: { setPermissionRequestHandler() {}, setPermissionCheckHandler() {}, webRequest: { onBeforeRequest() {} }, protocol: { handle() {} } } };
  const cargo = appCargo();
  const tools = await fakeToolchain();
  const state = { toolchain: ready ? tools.toolchain : undefined, linker: tools.linker, sdk: tools.sdk, kit: { ready, packages: 48, bytes: 1000 }, setups: [], boxes: [], spawn: cargo.spawn, kill: cargo.kill, tools };
  globalThis.twinStudioRustTest = state;
  globalThis.twinStudioGodotLaunches = launches;
  let loadedWindow;
  globalThis.twinStudioTestElectron = {
    app: { getPath: () => folder, requestSingleInstanceLock: () => true, whenReady: () => Promise.resolve(), on() {}, quit() {} },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    dialog: { showErrorBox: (_title, message) => { throw new Error(message); }, showMessageBox: async (_window, options) => { consents.push(options); return { response: 1 }; }, showOpenDialog: async (_window, options) => { consents.push(options); return { canceled: true, filePaths: [] }; } },
    safeStorage: { isAsyncEncryptionAvailable: async () => true, encryptStringAsync: async () => Buffer.from('x'), decryptStringAsync: async () => ({ result: 'x' }) },
    session: { fromPartition: () => contents.session },
    nativeImage: { createFromBuffer: () => ({ isEmpty: () => true }) },
    shell: { openPath: async () => '' },
    BrowserWindow: class { constructor() { this.webContents = contents; this.on = () => {}; } isDestroyed() { return false; } async loadFile() { loadedWindow(); } async loadURL() {} },
  };
  const agentHome = join(folder, 'fake-claude');
  await mkdir(agentHome, { recursive: true });
  const program = join(agentHome, 'claude.cmd');
  await writeFile(program, '@node "' + fakeAgentFile + '" claude "%~dp0." %*\r\n');
  const agent = {
    control: (value) => writeFile(join(agentHome, 'control.json'), JSON.stringify({ behavior: 'rust', ...value })),
    calls: () => jsonLines(join(agentHome, 'calls.jsonl')),
  };
  await agent.control({ marker: 'first' });
  await writeFile(join(folder, 'agents.json'), JSON.stringify({ custom: { 'agent-claude': program }, models: {} }));
  const realRust = pathToFileURL(fileURLToPath(new URL('../rust.mjs', import.meta.url))).href;
  const rustShim = join(folder, 'rust-shim.mjs');
  await writeFile(rustShim, [
    "export * from '" + realRust + "';",
    "import * as real from '" + realRust + "';",
    'const s = () => globalThis.twinStudioRustTest;',
    'export async function findToolchain() { return s().toolchain; }',
    'export async function findLinker() { return s().linker; }',
    'export async function findSdk() { return s().sdk; }',
    'export async function kitStatus() { return s().kit; }',
    'export async function setupKit(options) { s().setups.push(options.folder); s().kit = { ready: true, packages: 48, bytes: 2000 }; return s().kit; }',
    'export function checkRustProject(options) { s().boxes.push(options.sandbox); return real.checkRustProject({ ...options, sandbox: undefined, spawn: s().spawn, kill: s().kill }); }',
    'export function buildRustGame(options) { s().boxes.push(options.sandbox); return real.buildRustGame({ ...options, sandbox: undefined, spawn: s().spawn, kill: s().kill }); }',
  ].join('\n') + '\n');
  const realGodot = pathToFileURL(fileURLToPath(new URL('../godot.mjs', import.meta.url))).href;
  const godotShim = join(folder, 'godot-shim.mjs');
  await writeFile(godotShim, "export * from '" + realGodot + "';\nexport async function launchGodot(options) { globalThis.twinStudioGodotLaunches.push(options); return true; }\n");
  const adapter = 'data:text/javascript,' + encodeURIComponent('export const { app, ipcMain, dialog, BrowserWindow, safeStorage, session, nativeImage, shell } = globalThis.twinStudioTestElectron;') + '#' + encodeURIComponent(folder);
  const moduleSource = mainSource.replace("from 'electron'", "from '" + adapter + "'")
    .replace("from './rust.mjs'", "from '" + pathToFileURL(rustShim).href + "'")
    .replace("from './godot.mjs'", "from '" + pathToFileURL(godotShim).href + "'")
    .replace(/from '\.\/([^']+)'/g, (_match, file) => "from '" + new URL(file, mainUrl).href + "'")
    .replaceAll('import.meta.url', JSON.stringify(mainUrl.href));
  const loaded = new Promise((resolve) => { loadedWindow = resolve; });
  await import('data:text/javascript,' + encodeURIComponent(moduleSource) + '#rust-' + folder);
  await loaded;
  const invoke = async (name, ...args) => handlers.get(name)({ sender: contents, senderFrame: { url: pageUrl } }, ...args);
  try {
    await run({ invoke, folder, consents, launches, agent, cargo, state, briefs: async () => JSON.parse(await readFile(join(folder, 'briefs.json'), 'utf8')) });
  } finally {
    delete globalThis.twinStudioTestElectron;
    delete globalThis.twinStudioGodotLaunches;
    delete globalThis.twinStudioRustTest;
    await rm(folder, { recursive: true, force: true, maxRetries: 5 });
    await rm(tools.root, { recursive: true, force: true });
    // The projects' short build folders in the temporary folder (main.mjs rustBuildDir).
    for (const target of new Set(cargo.runs.map(({ env }) => env.CARGO_TARGET_DIR).filter((path) => path?.includes('twinstudio-rust')))) {
      await rm(target, { recursive: true, force: true });
      await rm(target + '-data', { recursive: true, force: true });
    }
  }
}
const rustGame = (extra = {}) => ({ name: 'Star Catcher', prompt: 'Catch the falling stars.', mode: 'create', kind: 'game', builder: 'agent-claude', gameEngine: 'rust', ...extra });
const versionSite = (folder, id, n) => join(folder, 'projects', id, 'versions', String(n), 'site');

test('without Rust, a Rust game is not saved, and Settings → Engines says what is missing; the kit downloads only after OK', windowsOnly, () => withRustApp(async ({ invoke, briefs, agent, consents, state }) => {
  await invoke('agents-status');
  await assert.rejects(invoke('save', rustGame()), { message: rustErrors.noToolchain });
  await assert.rejects(briefs(), /ENOENT/, 'nothing was saved');
  assert.deepEqual(await agent.calls(), []);
  let row = (await invoke('engines-status')).games.find(({ id }) => id === 'rust');
  assert.deepEqual([row.found, row.rust.toolchain, row.rust.linker, row.rust.sdk, row.rust.kit], [false, false, true, true, false]);
  await assert.rejects(invoke('engines-rust-kit'), { message: rustErrors.noToolchain }, 'no kit without the toolchain');
  // With the toolchain, Set up game kit asks first, and downloads only on OK.
  state.toolchain = state.tools.toolchain;
  const status = await invoke('engines-rust-kit');
  assert.equal(consents.at(-1).title, dialogText('en').rustKitTitle);
  assert.match(consents.at(-1).detail, /48 packages .* crates\.io/);
  assert.equal(state.setups.length, 1);
  assert.match(state.setups[0], /engines[\\/]rust-game-kit$/);
  row = status.games.find(({ id }) => id === 'rust');
  assert.deepEqual([row.found, row.rust.kit], [true, true]);
  // A web App with the same agent is unchanged.
  const page = await invoke('save', rustGame({ kind: 'app' }));
  assert.equal(page.engine, undefined);
}, { ready: false }));

test('a first Rust build: the check finds a build error, the agent fixes it, and the checked folder is a Rust version 1', windowsOnly, () => withRustApp(async ({ invoke, folder, consents, agent, cargo, state, launches }) => {
  await invoke('agents-status');
  await agent.control({ marker: 'first', broken: true });
  const built = await invoke('save', rustGame());
  assert.equal(built.built, true, built.buildError);
  assert.equal(built.engine, 'rust');
  assert.match(consents[0].detail, /Rust game/, 'the cloud consent says the errors may go back to the agent');
  const version = built.versions[0];
  assert.deepEqual([version.tree, version.engine, version.rust], [true, 'rust', { ok: true, rounds: 1 }]);
  const calls = await agent.calls();
  assert.equal(calls.length, 2, 'a build and one fix round');
  assert.match(calls[0].input, /macroquad 0\.4/);
  assert.match(calls[1].input, /TwinStudio built and ran it\./);
  assert.match(calls[1].input, /src\/main\.rs:3:1: error: expected item/);
  const checks = built.history.filter(({ type }) => type === 'check');
  assert.deepEqual(checks.map(({ ok, round, fix }) => [ok, round, fix === true]), [[false, 1, false], [true, 1, true], [true, 2, false]]);
  // Every check asked for the safety box; the game ran with the frame limit once the build passed.
  assert.ok(state.boxes.length >= 2 && state.boxes.every((box) => /twinstudio-sandbox\.exe$/.test(String(box))));
  assert.deepEqual(cargo.runs.map(({ isBuild }) => isBuild), [true, true, false]);
  assert.equal(cargo.runs.at(-1).env.TWINSTUDIO_CHECK_FRAMES, '300');
  // The version keeps the agent's code and TwinStudio's own Cargo files; the agent's Cargo.toml, target and .cargo are gone.
  const site = versionSite(folder, built.id, 1);
  assert.deepEqual((await readdir(site)).sort(), ['Cargo.lock', 'Cargo.toml', 'src']);
  assert.equal(await readFile(join(site, 'Cargo.toml'), 'utf8'), await readFile(join(kitTemplate, 'Cargo.toml'), 'utf8'));
  assert.doesNotMatch(await readFile(join(site, 'src', 'main.rs'), 'utf8'), /BROKEN/);
  // No web preview, no Compare; the card says Rust is ready.
  await assert.rejects(invoke('preview-project', built.id));
  await assert.rejects(invoke('compare-project', built.id));
  const card = await invoke('godot-project', built.id, 'active');
  assert.deepEqual([card.engine, card.godot.found], ['rust', true]);
  assert.ok(card.files.some(({ path }) => path === 'src/main.rs'));
  // Play: built again, then the game itself in the safety box, reading its own folder, with its saves in rust-data.
  await invoke('godot-play', built.id, 'active');
  const play = launches.at(-1);
  assert.match(play.program, /twinstudio-sandbox\.exe$/);
  assert.deepEqual(play.args.slice(0, 4), ['--processes', '1', '--memory', String(rustLimits.gameMemory)]);
  assert.equal(play.args[play.args.indexOf('--read') + 1], site);
  // The game is built in a short folder (the linker fails over 260 characters), then started from the one fixed
  // program in the temporary folder, so one graphics-driver setting covers every Rust game (or from its build
  // folder while another game still runs from there).
  assert.match(play.args.at(-1), /twinstudio-rust[\\/](play|[0-9a-f]{16}[\\/]debug)[\\/]twinstudio_game\.exe$/);
  assert.ok(play.args.at(-1).startsWith(tmpdir()));
  assert.ok(play.args.at(-1).length < tmpdir().length + 70);
  assert.equal(play.cwd, site);
  assert.equal(play.env.TWINSTUDIO_SAVE_DIR, join(folder, 'projects', built.id, 'rust-data', 'saves'));
  assert.equal(play.env.TWINSTUDIO_CHECK_FRAMES, undefined);
  assert.equal(play.env.USERPROFILE, undefined);
  assert.equal(await exists(join(site, '.cargo')), false, 'Play removes its build files again');
  await assert.rejects(invoke('godot-open', built.id, 'active'), 'a Rust game has no editor');
  // A version edited into something unsafe is refused before anything is built.
  await writeFile(join(site, 'src', 'main.rs'), 'fn main() { std::process::Command::new("cmd"); }\n');
  const before = [launches.length, cargo.runs.length];
  await assert.rejects(invoke('godot-play', built.id, 'active'), (error) => error.message.startsWith(rustErrors.unsafe));
  assert.deepEqual([launches.length, cargo.runs.length], before);
}));

test('a Rust change is checked the same way, waits as a draft with its check, and stays a Rust game when kept and copied', windowsOnly, () => withRustApp(async ({ invoke, folder, agent, consents }) => {
  await invoke('agents-status');
  const built = await invoke('save', rustGame());
  assert.deepEqual(built.versions[0].rust, { ok: true, rounds: 0 });
  await agent.control({ marker: 'second' });
  const changed = await invoke('change-project', built.id, 'Make the stars blue.', 'change');
  assert.deepEqual([changed.draft.engine, changed.draft.rust.ok, changed.draft.tree], ['rust', true, true]);
  assert.equal(changed.draft.widths, undefined, 'no screenshots of a Rust change');
  await assert.rejects(invoke('preview-draft', built.id));
  const kept = await invoke('keep-draft', built.id);
  assert.deepEqual(kept.versions.map(({ n, engine, rust }) => [n, engine, rust?.ok]), [[1, 'rust', true], [2, 'rust', true]]);
  assert.match(await readFile(join(versionSite(folder, built.id, 2), 'src', 'main.rs'), 'utf8'), /second/);
  const copy = await invoke('duplicate-project', built.id, 'Star Catcher copy');
  assert.deepEqual([copy.engine, copy.versions[0].engine], ['rust', 'rust']);
  // A Rust game cannot load 3D models: Add files does not offer them, and Make with AI does not make one.
  await invoke('game-files-add', built.id);
  const picker = consents.at(-1);
  assert.equal(picker.filters[0].name, dialogText('en').filterGameFilesRust);
  assert.ok(picker.filters[0].extensions.includes('png') && picker.filters[0].extensions.includes('ogg') && picker.filters[0].extensions.includes('ttf'));
  assert.ok(!picker.filters[0].extensions.some((type) => ['glb', 'gltf', 'bin'].includes(type)));
  await assert.rejects(invoke('game-asset-make', built.id, { kind: 'model', description: 'a small blue spaceship' }), /Choose a picture or a 3D model/);
  // An agent that writes something unsafe: refused by the scan, nothing built, and the errors go back as fix rounds.
  await agent.control({ marker: 'third', evil: true });
  const unsafe = await invoke('change-project', built.id, 'Open a terminal.', 'change');
  assert.equal(unsafe.draft.rust.ok, false);
  assert.match(unsafe.draft.rust.errors, /starts other programs/);
}));

test('the window: the engine choice, the Rust card and the Rust row, with every new string in all 18 catalogues', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  const script = await readFile(new URL('../studio.js', import.meta.url), 'utf8');
  assert.match(html, /<select name="gameEngine"[^>]*disabled>/);
  assert.match(html, /<option value="rust" data-i18n="brief.gameEngine.rust">/);
  assert.match(script, /function rustRow\(game\)/);
  assert.match(script, /window\.studio\.setupRustKit\(\)/);
  const en = JSON.parse(await readFile(new URL('../assets/i18n/en.json', import.meta.url), 'utf8'));
  const keys = Object.keys(en).filter((key) => /^(rust\.|brief\.gameEngine|error\.rust)/.test(key));
  assert.ok(keys.length >= 46);
  for (const key of keys.filter((key) => !key.startsWith('error.'))) assert.ok(html.includes('"' + key + '"') || script.includes("'" + key + "'") || script.includes("'" + key.replace(/^rust\./, '').replace(/^(card|engines|check|act)\..*$/, '') + "'") || /rust\.' \+|\(rust \? 'rust\.' : 'godot\.'\) \+ key|p \+ '\.check\./.test(script), 'used: ' + key);
  const folder = new URL('../assets/i18n/', import.meta.url);
  for (const file of (await readdir(folder)).filter((name) => name.endsWith('.json'))) {
    const catalogue = JSON.parse(await readFile(new URL(file, folder), 'utf8'));
    for (const key of keys) {
      assert.equal(typeof catalogue[key], 'string', file + ' ' + key);
      if (file !== 'en.json' && !/^brief\.gameEngine\.(godot|rust|unreal|unity)$/.test(key) && key !== 'rust.card.engine') assert.notEqual(catalogue[key], en[key], file + ' ' + key + ' is translated');
    }
  }
});

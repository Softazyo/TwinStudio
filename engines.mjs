// TwinStudio Settings → Engines. Finds REA, the analysis tools REA can use and the game engines on this PC, and
// downloads the tools that publish GitHub releases into the engines folder.
//
// Detection never runs a found tool. The one exception is `java -version`, a documented, harmless version flag,
// and only when the Java folder has no `release` file to read the version from. Every other version comes from a
// file or folder name or from a properties file.
//
// Downloads: all network goes through this module, with an injectable fetch so tests use a stand-in. One GET to the
// GitHub REST API for the latest release (no token, User-Agent "TwinStudio"), then the asset itself over https,
// following redirects only to GitHub's own download hosts. The asset must publish a SHA-256 digest; without one the
// download is refused. The file is checked against the digest before it is unpacked, and a ZIP is unpacked by the
// small extractor below, which refuses the whole archive if any entry could land outside its folder. The downloaded
// tool is never run.
import { createHash, randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, open, readdir, rename, rm, stat, unlink } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createInflateRaw } from 'node:zlib';

// ── The tools ──
// pick: what Choose… asks for. home(file): the tool's folder for a file found on PATH. marker: a file that must be
// in the folder for it to count. doctor: the name of REA doctor's check that names the tool's folder.
export const analysisTools = Object.freeze([
  { id: 'ghidra', name: 'Ghidra', pick: 'folder', where: ['ghidraRun'], home: (file) => dirname(file), markers: ['Ghidra/application.properties', 'support/analyzeHeadless.bat'], doctor: 'ghidra', known: [], managed: 'ghidra' },
  { id: 'java', name: 'Java (JDK)', pick: 'folder', where: ['java'], home: (file) => dirname(dirname(file)), markers: ['bin/java.exe'], doctor: 'ghidra-java', known: [{ dir: 'C:\\Program Files\\Eclipse Adoptium', prefix: 'jdk' }], managed: 'java' },
  { id: 'jadx', name: 'JADX', pick: 'folder', where: ['jadx'], home: (file) => dirname(dirname(file)), markers: ['bin/jadx.bat', 'bin/jadx'], doctor: 'jadx', known: [], managed: 'jadx' },
  { id: 'apktool', name: 'Apktool', pick: 'folder', where: ['apktool'], home: (file) => dirname(file), markers: ['apktool.bat', 'apktool.jar', /^apktool_[\d.]+\.jar$/i], doctor: 'apktool', known: [], managed: 'apktool' },
  { id: 'rizin', name: 'rizin', pick: 'folder', where: ['rizin'], home: (file) => dirname(dirname(file)), markers: ['bin/rizin.exe'], doctor: 'rizin', known: [], managed: 'rizin' },
  { id: 'adb', name: 'adb', pick: 'folder', where: ['adb'], home: (file) => dirname(file), markers: ['adb.exe'], doctor: 'adb', known: [] },
  { id: 'frida', name: 'Frida', pick: 'file', where: ['frida'], doctor: 'frida', known: [] },
  { id: 'gdb', name: 'GDB', pick: 'file', where: ['gdb'], doctor: 'gdb', known: [] },
  { id: 'mitmdump', name: 'mitmdump', pick: 'file', where: ['mitmdump'], doctor: 'mitmdump', known: [] },
  { id: 'binwalk', name: 'Binwalk', pick: 'file', where: ['binwalk'], doctor: 'binwalk', known: [] },
  { id: 'ilspy', name: 'ILSpy (ilspycmd)', pick: 'file', where: ['ilspycmd'], doctor: 'ilspy', known: [] },
]);
// Game engines TwinStudio can download, find in a folder you choose and use: Godot 4 for Game projects built by a
// coding agent (godot.mjs). Shown under Game engines, with the same Download, Choose and Clear as the tools above.
// The folder must hold a Godot program (Godot_v4.x.y-stable_win64.exe, with its _console.exe beside it).
export const godotTool = Object.freeze({ id: 'godot', name: 'Godot', pick: 'folder', where: ['godot'], home: (file) => dirname(file), markers: [/^godot[\w.+-]*\.exe$/i], doctor: '', known: [], managed: 'godot' });
export const gameTools = Object.freeze([godotTool]);
// Coding agents TwinStudio can install itself (Settings → AI Builders → Coding agents → Install): OpenCode's own
// Windows program (opencode.exe), so no Node.js, npm or PowerShell is needed. agents.mjs finds it there.
export const openCodeTool = Object.freeze({ id: 'opencode', name: 'OpenCode', pick: 'folder', where: [], home: (file) => dirname(file), markers: ['opencode.exe'], doctor: '', known: [], managed: 'opencode' });
export const agentInstallTools = Object.freeze([openCodeTool]);
// Every tool with a saved folder or download in engines.json.
export const settingsTools = Object.freeze([...analysisTools, ...gameTools, ...agentInstallTools]);
export const isToolId = (value) => typeof value === 'string' && settingsTools.some(({ id }) => id === value);
export const toolById = (id) => settingsTools.find((tool) => tool.id === id);

// The tools TwinStudio can download, the strict name of the Windows x64 file in their release, and the official page
// offered when a release cannot be checked. Only these https pages are ever opened from Settings → Engines.
export const downloadSources = Object.freeze({
  ghidra: { repo: 'NationalSecurityAgency/ghidra', asset: /^ghidra_\d+(?:\.\d+){1,3}_PUBLIC_\d{8}\.zip$/, page: 'https://github.com/NationalSecurityAgency/ghidra/releases', kind: 'zip' },
  // Ghidra 12.2 and later need JDK 25 or newer (checked 2026-11-26), so the managed Java is Temurin 25.
  java: { repo: 'adoptium/temurin25-binaries', asset: /^OpenJDK25U-jdk_x64_windows_hotspot_25[\d._]*\.zip$/, page: 'https://adoptium.net/temurin/releases/?version=25', kind: 'zip' },
  jadx: { repo: 'skylot/jadx', asset: /^jadx-\d+(?:\.\d+){1,3}\.zip$/, page: 'https://github.com/skylot/jadx/releases', kind: 'zip' },
  apktool: { repo: 'iBotPeaches/Apktool', asset: /^apktool_\d+(?:\.\d+){1,3}\.jar$/, page: 'https://github.com/iBotPeaches/Apktool/releases', kind: 'jar' },
  rizin: { repo: 'rizinorg/rizin', asset: /^rizin-windows-static-v\d+(?:\.\d+){1,3}\.zip$/, page: 'https://github.com/rizinorg/rizin/releases', kind: 'zip' },
  // Godot: the standard Windows x64 build (Godot_v4.7.2-stable_win64.exe.zip, checked 2026-11-27), never the .NET
  // (mono), 32-bit or arm64 one. GitHub publishes a SHA-256 digest for every asset of its releases.
  godot: { repo: 'godotengine/godot', asset: /^Godot_v\d+(?:\.\d+){1,3}-stable_win64\.exe\.zip$/, page: 'https://github.com/godotengine/godot/releases', kind: 'zip' },
  // OpenCode: the standard Windows x64 build (opencode-windows-x64.zip, one opencode.exe), never the arm64 or
  // -baseline one. The project moved from sst/opencode to anomalyco/opencode. tag: only the 1.x line, whose command
  // line agents.mjs was checked against (v1.19.6, 2026-12-09); OpenCode 2 changed its flags (no --pure, a background
  // service), and 1.x is still released beside it.
  opencode: { repo: 'anomalyco/opencode', asset: /^opencode-windows-x64\.zip$/, page: 'https://github.com/anomalyco/opencode/releases', kind: 'zip', tag: /^v1\.\d+\.\d+$/ },
});
export const isDownloadable = (id) => Object.hasOwn(downloadSources, id);
export const officialPages = Object.freeze(Object.values(downloadSources).map(({ page }) => page));
export const downloadHosts = Object.freeze(['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com']);
export const releaseLimit = 2 * 1024 * 1024 * 1024;
export const extractLimit = 6 * 1024 * 1024 * 1024;

// The places REA is looked for, after a folder you chose.
export const reaPlaces = (env = process.env) => [
  ...(env.APPDATA ? [join(env.APPDATA, 'npm', 'node_modules', 'rea-agents')] : []),
];

// Text from a file or a tool, made safe to show: no control or direction-override characters, and short.
export const clip = (value, limit = 200) => (typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, limit) : '');

const exists = (path) => stat(path).then(() => true, () => false);
const isDir = (path) => stat(path).then((entry) => entry.isDirectory(), () => false);
const isFile = (path) => stat(path).then((entry) => entry.isFile(), () => false);
async function hasMarker(folder, markers) {
  for (const marker of markers) {
    if (typeof marker === 'string') { if (await exists(join(folder, ...marker.split('/')))) return true; }
    else {
      let names;
      try { names = await readdir(folder); } catch { continue; }
      if (names.some((name) => marker.test(name))) return true;
    }
  }
  return false;
}
// A tool counts as found at a path when the path is its folder (with its marker) or, for a file tool, the file.
export async function usable(tool, path) {
  if (typeof path !== 'string' || !path || !isAbsolute(path)) return false;
  return tool.pick === 'file' ? isFile(path) : (await isDir(path)) && hasMarker(path, tool.markers);
}

// ── Versions, read from files ──
async function readSmall(path, limit = 64 * 1024) {
  const file = await open(path);
  try {
    const buffer = Buffer.alloc(limit);
    const { bytesRead } = await file.read(buffer, 0, limit, 0);
    return buffer.subarray(0, bytesRead).toString('utf8');
  } finally { await file.close(); }
}
const versionPattern = /\d+(?:\.\d+){1,3}(?:[._+-]\d+)?/;
const versionIn = (text) => clip(String(text ?? '').match(versionPattern)?.[0] ?? '', 40);
export async function toolVersion(tool, path, { exec } = {}) {
  try {
    if (tool.id === 'ghidra') {
      const text = await readSmall(join(path, 'Ghidra', 'application.properties'));
      return clip(text.match(/^application\.version=(.+)$/m)?.[1] ?? '', 40) || versionIn(basename(path));
    }
    if (tool.id === 'java') {
      const release = await readSmall(join(path, 'release')).catch(() => '');
      const fromFile = clip(release.match(/^JAVA_VERSION="([^"]+)"/m)?.[1] ?? '', 40);
      if (fromFile) return fromFile;
      // The only tool TwinStudio ever starts to read a version: `java -version`, no shell, two seconds.
      if (!exec) return versionIn(basename(path));
      const output = await new Promise((done) => {
        try {
          exec(join(path, 'bin', 'java.exe'), ['-version'], { timeout: 2000, windowsHide: true, shell: false }, (_error, stdout, stderr) => done(String(stderr ?? '') + String(stdout ?? '')));
        } catch { done(''); }
      });
      return clip(output.match(/version "([^"]+)"/)?.[1] ?? '', 40);
    }
    if (tool.id === 'adb') {
      const text = await readSmall(join(path, 'source.properties')).catch(() => '');
      return clip(text.match(/^Pkg\.Revision=(.+)$/m)?.[1] ?? '', 40);
    }
    if (tool.id === 'apktool') {
      const jar = (await readdir(path)).find((name) => /^apktool_[\d.]+\.jar$/i.test(name));
      return jar ? versionIn(jar) : '';
    }
    if (tool.id === 'godot') {
      // From the program's name (Godot_v4.7.2-stable_win64.exe), else from the folder's (godot-4.7.2).
      const exe = (await readdir(path)).filter((name) => /^godot[\w.+-]*\.exe$/i.test(name) && !/_console\.exe$/i.test(name)).sort().at(-1);
      return versionIn(exe ?? '') || versionIn(basename(path));
    }
    if (tool.id === 'jadx') {
      const jar = (await readdir(join(path, 'lib')).catch(() => [])).find((name) => /^jadx-[\d.]+-all\.jar$/i.test(name));
      return versionIn(jar ?? basename(path));
    }
    return versionIn(basename(path));
  } catch { return ''; }
}

// ── REA doctor's report ──
// Ready and missing engines, by REA's own check names (no sub-checks, client registrations or host lines).
const doctorSkip = /^(node|host)$|^registration|-(platform|architecture|installation|version|headless|native_decompiler|native_authority|temp_directory|java)$/;
export function doctorSummary(report) {
  const checks = Array.isArray(report?.scope_checks) ? report.scope_checks : Array.isArray(report?.checks) ? report.checks : [];
  const ready = [];
  const missing = [];
  for (const check of checks.slice(0, 400)) {
    const name = clip(check?.name, 60);
    if (!name || doctorSkip.test(name)) continue;
    const engine = name.replace(/-(registration|installation)$/, '');
    if (check.ok === true) { if (!ready.includes(engine)) ready.push(engine); }
    else if (check.classification === 'missing_analysis_engine' && !missing.includes(engine)) missing.push(engine);
  }
  const inspections = Array.isArray(report?.providerInspections) ? report.providerInspections : [];
  const versions = Object.fromEntries(inspections.filter((entry) => entry?.available === true).map((entry) => [clip(entry.id, 40), clip(entry.providerVersion, 40)]).filter(([id]) => id));
  // Ghidra's Java, as REA doctor reports it: "21.0.13; 64-bit; JDK; <folder>; ...".
  const java = checks.find((check) => check?.name === 'ghidra-java' && check.ok === true);
  return {
    healthy: report?.healthy === true, ghidraJava: java ? versionIn(String(java.detail ?? '').split(';')[0]) : '',
    ready: ready.slice(0, 30), missing: missing.slice(0, 30), versions,
    version: clip(report?.identity?.cli_package_version, 40),
  };
}
// The folders REA doctor names for a tool: a check that passed and whose detail is, or starts with, a path.
const pathIn = (text) => clip(String(text ?? '').match(/[A-Za-z]:\\[^;\n]*?(?=$|;|\s+reports\s)/)?.[0] ?? '', 400).replace(/[\\ ]+$/, '');
export function doctorPaths(report) {
  const checks = Array.isArray(report?.scope_checks) ? report.scope_checks : Array.isArray(report?.checks) ? report.checks : [];
  const paths = {};
  for (const check of checks.slice(0, 400)) {
    if (check?.ok !== true || typeof check.name !== 'string') continue;
    const path = pathIn(check.detail);
    if (!path) continue;
    for (const tool of analysisTools) if (tool.doctor === check.name && !paths[tool.id]) paths[tool.id] = path;
  }
  return paths;
}

// ── Finding a tool: your folder, then PATH, then REA doctor's report, then known folders ──
async function knownFolders(tool, enginesFolder, installed) {
  const list = [];
  if (installed?.path) list.push(installed.path);
  const roots = [...tool.known, ...(tool.managed && enginesFolder ? [{ dir: enginesFolder, prefix: tool.managed + '-' }] : [])];
  for (const { dir, prefix } of roots) {
    let names;
    try { names = await readdir(dir, { withFileTypes: true }); } catch { continue; }
    for (const entry of names.filter((item) => item.isDirectory() && item.name.toLowerCase().startsWith(prefix.toLowerCase())).sort((a, b) => b.name.localeCompare(a.name, 'en', { numeric: true }))) {
      list.push(join(dir, entry.name));
    }
  }
  return list;
}
// The environment for REA: a Ghidra or Java the owner chose or TwinStudio downloaded is handed to REA through the
// variables REA reads (GHIDRA_INSTALL_DIR, JAVA_HOME); otherwise REA keeps its own setting.
export const engineVariables = Object.freeze({ ghidra: 'GHIDRA_INSTALL_DIR', java: 'JAVA_HOME' });
// Variables that look like secrets (API keys, tokens, passwords) in the owner's own environment are not passed on.
export const secretName = /KEY|TOKEN|SECRET|PASSW|CREDENTIAL|AUTH|COOKIE/i;
export function engineEnv(tools = {}, base = {}) {
  const env = Object.fromEntries(Object.entries(base ?? {}).filter(([name]) => !secretName.test(name)));
  for (const [id, name] of Object.entries(engineVariables)) {
    const saved = tools?.[id];
    const path = typeof saved?.custom === 'string' && isAbsolute(saved.custom) ? saved.custom
      : typeof saved?.installed?.path === 'string' && isAbsolute(saved.installed.path) ? saved.installed.path : '';
    if (path) env[name] = path;
  }
  return env;
}
// Returns { id, name, found, source: custom | path | doctor | known, path, version } or { id, name, found: false }.
export async function detectTool(tool, { custom, where, doctor = {}, enginesFolder, installed, exec } = {}) {
  const result = (source, path) => ({ id: tool.id, name: tool.name, found: true, source, path });
  let hit;
  if (custom && await usable(tool, custom)) hit = result('custom', custom);
  // A version TwinStudio downloaded comes next: the owner asked for it, so it wins over PATH and REA's own setting.
  if (!hit && installed?.path && await usable(tool, installed.path)) hit = result('known', installed.path);
  if (!hit && where) {
    for (const name of tool.where) {
      let file = '';
      try { file = await where(name); } catch {}
      if (!file) continue;
      const home = tool.pick === 'file' ? file : tool.home(file);
      if (await usable(tool, home)) { hit = result('path', home); break; }
    }
  }
  if (!hit && doctor[tool.id] && await usable(tool, doctor[tool.id])) hit = result('doctor', doctor[tool.id]);
  if (!hit) {
    for (const folder of await knownFolders(tool, enginesFolder, installed)) {
      if (await usable(tool, folder)) { hit = result('known', folder); break; }
    }
  }
  if (!hit) return { id: tool.id, name: tool.name, found: false, ...(custom ? { customMissing: true } : {}) };
  const version = tool.pick === 'folder' ? await toolVersion(tool, hit.path, { exec }) : '';
  return { ...hit, ...(version ? { version } : {}) };
}

// ── REA itself ──
// The folder may be the rea-agents package itself, or a folder where it was installed with npm (the package is then
// in node_modules\rea-agents).
export async function readRea(folder, nested = true) {
  if (typeof folder !== 'string' || !isAbsolute(folder)) return undefined;
  const inner = () => (nested ? readRea(join(folder, 'node_modules', 'rea-agents'), false) : undefined);
  try {
    const manifest = JSON.parse(await readSmall(join(folder, 'package.json'), 256 * 1024));
    if (manifest?.name !== 'rea-agents') return inner();
    const script = join(folder, 'scripts', 'rea.mjs');
    if (!(await isFile(script))) return undefined;
    return { path: folder, script, version: clip(manifest.version, 40) };
  } catch { return inner(); }
}
// Your folder first, then a global `rea` on PATH, then %APPDATA%\npm.
export async function detectRea({ custom, where, env = process.env, places = reaPlaces(env) } = {}) {
  if (custom) {
    const found = await readRea(custom);
    if (found) return { found: true, source: 'custom', ...found };
  }
  const candidates = [places[0]];
  if (where) {
    let file = '';
    try { file = await where('rea'); } catch {}
    if (file) candidates.push(join(dirname(file), 'node_modules', 'rea-agents'));
  }
  candidates.push(...places.slice(1));
  for (const folder of candidates) {
    const found = await readRea(folder);
    if (found) return { found: true, source: folder === places[0] || places.includes(folder) ? 'known' : 'path', ...found };
  }
  return { found: false, ...(custom ? { customMissing: true } : {}) };
}

// ── Game engines (status only) ──
export async function detectGameEngines({ where, programFiles = 'C:\\Program Files', env = process.env } = {}) {
  const engines = [];
  const list = async (dir) => { try { return await readdir(dir, { withFileTypes: true }); } catch { return []; } };
  // Unreal Engine: C:\Program Files\Epic Games\UE_<version>
  const unreal = (await list(join(programFiles, 'Epic Games'))).filter((entry) => entry.isDirectory() && /^UE_\d+(?:\.\d+)*$/.test(entry.name))
    .map((entry) => ({ path: join(programFiles, 'Epic Games', entry.name), version: entry.name.slice(3) }));
  engines.push({ id: 'unreal', name: 'Unreal Engine', found: unreal.length > 0, installs: unreal });
  // Unity: the editors Unity Hub installed, C:\Program Files\Unity\Hub\Editor\<version>\Editor\Unity.exe
  const unityRoot = join(programFiles, 'Unity', 'Hub', 'Editor');
  const unity = [];
  for (const entry of await list(unityRoot)) {
    if (entry.isDirectory() && /^\d+\.\d+[\w.]*$/.test(entry.name) && await isFile(join(unityRoot, entry.name, 'Editor', 'Unity.exe'))) unity.push({ path: join(unityRoot, entry.name), version: entry.name });
  }
  engines.push({ id: 'unity', name: 'Unity', found: unity.length > 0, installs: unity });
  // Godot: on PATH, or a Godot folder in Program Files. The version comes from the file name.
  const godot = [];
  for (const name of ['godot', 'Godot*']) {
    let file = '';
    try { file = where ? await where(name) : ''; } catch {}
    if (file && /godot[^\\/]*\.exe$/i.test(file) && !godot.some((entry) => entry.path === file)) godot.push({ path: file, version: versionIn(basename(file)) });
  }
  for (const entry of await list(programFiles)) {
    if (!entry.isDirectory() || !/^godot/i.test(entry.name)) continue;
    const exe = (await list(join(programFiles, entry.name))).find((item) => item.isFile() && /^godot.*\.exe$/i.test(item.name) && !/console/i.test(item.name));
    if (exe) godot.push({ path: join(programFiles, entry.name, exe.name), version: versionIn(exe.name) });
  }
  engines.push({ id: 'godot', name: 'Godot', found: godot.length > 0, installs: godot.slice(0, 6) });
  // Rust: cargo on PATH, or in rustup's usual folder.
  let cargo = '';
  try { cargo = where ? await where('cargo') : ''; } catch {}
  const rustup = env.USERPROFILE ? join(env.USERPROFILE, '.cargo', 'bin', 'cargo.exe') : '';
  if (!cargo && rustup && await isFile(rustup)) cargo = rustup;
  engines.push({ id: 'rust', name: 'Rust', found: Boolean(cargo), installs: cargo ? [{ path: cargo, version: '' }] : [] });
  return engines;
}

// The bytes of every file under a folder, not following links. Stops counting after 200,000 entries.
export async function folderBytes(folder) {
  let total = 0;
  let seen = 0;
  const walk = async (dir) => {
    let entries;
    try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (++seen > 200000) return;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) await walk(path);
      else if (entry.isFile()) { try { total += (await stat(path)).size; } catch {} }
    }
  };
  await walk(folder);
  return total;
}

// ── Downloads ──
export class EngineError extends Error {
  constructor(message, code, extra = {}) { super(message); this.code = code; Object.assign(this, extra); }
}
async function readJsonLimited(response, limit) {
  const reader = response.body?.getReader();
  if (!reader) throw new EngineError('GitHub sent an answer TwinStudio could not read.', 'release');
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) throw new EngineError('GitHub sent an answer TwinStudio could not read.', 'release');
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new EngineError('GitHub sent an answer TwinStudio could not read.', 'release'); }
}
const safeVersion = (tag) => clip(String(tag ?? ''), 60).replace(/[^\w.+-]/g, '').replace(/^\.+/, '').slice(0, 40);
// The version number inside a release tag, which also names the install folder: "Ghidra_12.2_build" -> "12.2",
// "v1.5.1" -> "1.5.1", "jdk-25.0.5.1+2" -> "25.0.5.1+2". A tag without a number is kept as safeVersion makes it.
export const releaseVersion = (tag) => safeVersion(String(tag ?? '').match(/\d+(?:\.\d+)+(?:\+\d+)?/)?.[0] ?? tag);
// What would be downloaded: the latest release's Windows x64 file, its size and its SHA-256 digest.
export async function planDownload(id, { fetchImpl = globalThis.fetch, signal } = {}) {
  if (!isDownloadable(id)) throw new EngineError('TwinStudio cannot download this tool.', 'tool');
  const source = downloadSources[id];
  const ask = async (address) => {
    let response;
    try {
      response = await fetchImpl(address, { method: 'GET', redirect: 'error', headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'TwinStudio' }, signal: signal ?? AbortSignal.timeout(15000) });
    } catch { throw new EngineError('GitHub could not be reached. Check your connection and try again.', 'release'); }
    if (!response.ok) { await response.body?.cancel().catch(() => {}); throw new EngineError('GitHub could not be reached. Check your connection and try again.', 'release'); }
    return readJsonLimited(response, 8 * 1024 * 1024);
  };
  let release;
  if (source.tag) {
    // The newest full release of the allowed line: up to five pages of 30 releases, newest first.
    for (let page = 1; page <= 5 && !release; page++) {
      const list = await ask('https://api.github.com/repos/' + source.repo + '/releases?per_page=30&page=' + page);
      if (!Array.isArray(list) || !list.length) break;
      release = list.find((entry) => entry?.draft !== true && entry?.prerelease !== true && typeof entry?.tag_name === 'string' && source.tag.test(entry.tag_name));
    }
    if (!release) throw new EngineError('The latest release has no Windows download TwinStudio recognizes. Use the official download page.', 'no-asset', { page: source.page });
  } else release = await ask('https://api.github.com/repos/' + source.repo + '/releases/latest');
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const asset = assets.find((entry) => typeof entry?.name === 'string' && source.asset.test(entry.name));
  if (!asset) throw new EngineError('The latest release has no Windows download TwinStudio recognizes. Use the official download page.', 'no-asset', { page: source.page });
  const prefix = 'https://github.com/' + source.repo + '/releases/download/';
  const url = typeof asset.browser_download_url === 'string' ? asset.browser_download_url : '';
  if (!url.startsWith(prefix) || !url.endsWith('/' + encodeURIComponent(asset.name)) || url.length > 1000) {
    throw new EngineError('The latest release has no Windows download TwinStudio recognizes. Use the official download page.', 'no-asset', { page: source.page });
  }
  const digest = typeof asset.digest === 'string' ? asset.digest.match(/^sha256:([0-9a-f]{64})$/i)?.[1] : undefined;
  if (!digest) throw new EngineError('This release does not publish a checksum, so TwinStudio will not download it. Use the official download page instead.', 'no-digest', { page: source.page });
  if (!Number.isInteger(asset.size) || asset.size <= 0 || asset.size > releaseLimit) throw new EngineError('The download is larger than TwinStudio accepts.', 'size');
  const tool = toolById(id);
  return { id, name: tool.name, version: releaseVersion(release.tag_name) || 'latest', file: asset.name, bytes: asset.size, url, sha256: digest.toLowerCase(), host: new URL(url).host, page: source.page, kind: source.kind };
}

// Downloads plan.url to a temporary file in folder, checking every redirect, the size and the SHA-256.
// onProgress({ received, total }). Returns the temporary file's path; the caller removes it.
export async function downloadFile(plan, folder, { fetchImpl = globalThis.fetch, signal, onProgress = () => {} } = {}) {
  await mkdir(folder, { recursive: true });
  let url = plan.url;
  let response;
  for (let hop = 0; ; hop++) {
    let address;
    try { address = new URL(url); } catch { throw new EngineError('The download was sent to an address TwinStudio does not trust.', 'host'); }
    if (address.protocol !== 'https:' || !downloadHosts.includes(address.hostname) || address.username || address.password || address.port) {
      throw new EngineError('The download was sent to an address TwinStudio does not trust.', 'host');
    }
    response = await fetchImpl(address.href, { method: 'GET', redirect: 'manual', headers: { 'User-Agent': 'TwinStudio' }, signal });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel().catch(() => {});
      if (hop >= 5) throw new EngineError('The download was sent to an address TwinStudio does not trust.', 'host');
      const next = response.headers.get('location');
      if (!next) throw new EngineError('The download was sent to an address TwinStudio does not trust.', 'host');
      url = new URL(next, address).href;
      continue;
    }
    break;
  }
  if (!response.ok || !response.body) { await response.body?.cancel().catch(() => {}); throw new EngineError('The download failed. Try again later.', 'http'); }
  const part = join(folder, '.download-' + randomUUID() + '.part');
  const hash = createHash('sha256');
  let received = 0;
  const counter = new Transform({
    transform(chunk, _encoding, done) {
      received += chunk.length;
      if (received > plan.bytes) return done(new EngineError('The download does not match the size the release gives. It was removed.', 'size'));
      hash.update(chunk);
      onProgress({ received, total: plan.bytes });
      done(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(response.body), counter, createWriteStream(part, { flags: 'wx' }), { signal });
    if (received !== plan.bytes) throw new EngineError('The download does not match the size the release gives. It was removed.', 'size');
    if (hash.digest('hex') !== plan.sha256) throw new EngineError('The fingerprint (SHA-256) of this download is not the one its publisher lists, so TwinStudio deleted it.', 'checksum');
    return part;
  } catch (error) {
    await rm(part, { force: true });
    if (signal?.aborted) throw new EngineError('Download canceled.', 'canceled');
    if (error instanceof EngineError) throw error;
    throw new EngineError('The download failed. Try again later.', 'http');
  }
}

// ── A small ZIP reader. Stored and deflated entries only; refuses encryption, links and any entry name that could
// land outside the destination (absolute paths, drive letters, "..", colons, reserved device names). The whole
// archive is checked before one byte is written. ──
const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  return table;
})();
const crc32 = (crc, chunk) => { let c = ~crc >>> 0; for (const byte of chunk) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8); return ~c >>> 0; };
const reserved = /^(con|prn|aux|nul|com\d|lpt\d|conin\$|conout\$)(\..*)?$/i;
// The checked relative path of an entry, or undefined when the name is unsafe.
export function safeEntryName(name) {
  if (typeof name !== 'string' || !name || name.length > 1024 || /[\u0000-\u001f]/.test(name)) return undefined;
  const text = name.replace(/\\/g, '/');
  if (text.startsWith('/') || /^[a-zA-Z]:/.test(text) || text.includes(':')) return undefined;
  const parts = text.replace(/\/$/, '').split('/');
  if (!parts.length || parts.some((part) => !part || part === '.' || part === '..' || /[<>"|?*]/.test(part) || /[. ]$/.test(part) || reserved.test(part))) return undefined;
  return parts.join('/');
}
async function readAt(file, length, position) {
  const buffer = Buffer.alloc(length);
  const { bytesRead } = await file.read(buffer, 0, length, position);
  return buffer.subarray(0, bytesRead);
}
// The entries of a ZIP file from its central directory, checked. Throws EngineError('unsafe') on a bad entry.
export async function zipEntries(path, { maxEntries = 200000, maxBytes = extractLimit } = {}) {
  const file = await open(path);
  try {
    const { size } = await file.stat();
    const tailLength = Math.min(size, 65557);
    const tail = await readAt(file, tailLength, size - tailLength);
    let eocd = -1;
    for (let i = tail.length - 22; i >= 0; i--) if (tail.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) throw new EngineError('The archive is damaged or uses a format TwinStudio cannot unpack, so it was refused and removed.', 'zip');
    let count = tail.readUInt16LE(eocd + 10);
    let cdSize = tail.readUInt32LE(eocd + 12);
    let cdOffset = tail.readUInt32LE(eocd + 16);
    // ZIP64: the locator sits just before the end record.
    if ((count === 0xffff || cdOffset === 0xffffffff || cdSize === 0xffffffff) && eocd >= 20 && tail.readUInt32LE(eocd - 20) === 0x07064b50) {
      const record = await readAt(file, 56, Number(tail.readBigUInt64LE(eocd - 20 + 8)));
      if (record.length < 56 || record.readUInt32LE(0) !== 0x06064b50) throw new EngineError('The archive is damaged or uses a format TwinStudio cannot unpack, so it was refused and removed.', 'zip');
      count = Number(record.readBigUInt64LE(32));
      cdSize = Number(record.readBigUInt64LE(40));
      cdOffset = Number(record.readBigUInt64LE(48));
    }
    if (count > maxEntries || cdOffset + cdSize > size || cdSize > 512 * 1024 * 1024) throw new EngineError('The archive is damaged or uses a format TwinStudio cannot unpack, so it was refused and removed.', 'zip');
    const directory = await readAt(file, cdSize, cdOffset);
    const entries = [];
    const names = new Set();
    let total = 0;
    let at = 0;
    for (let index = 0; index < count; index++) {
      if (at + 46 > directory.length || directory.readUInt32LE(at) !== 0x02014b50) throw new EngineError('The archive is damaged or uses a format TwinStudio cannot unpack, so it was refused and removed.', 'zip');
      const flags = directory.readUInt16LE(at + 8);
      const method = directory.readUInt16LE(at + 10);
      const crc = directory.readUInt32LE(at + 16);
      let compressed = directory.readUInt32LE(at + 20);
      let uncompressed = directory.readUInt32LE(at + 24);
      const nameLength = directory.readUInt16LE(at + 28);
      const extraLength = directory.readUInt16LE(at + 30);
      const commentLength = directory.readUInt16LE(at + 32);
      const madeBy = directory.readUInt16LE(at + 4) >>> 8;
      const external = directory.readUInt32LE(at + 38);
      let offset = directory.readUInt32LE(at + 42);
      const raw = directory.subarray(at + 46, at + 46 + nameLength);
      const name = flags & 0x800 ? raw.toString('utf8') : raw.toString('latin1');
      const extra = directory.subarray(at + 46 + nameLength, at + 46 + nameLength + extraLength);
      for (let e = 0; e + 4 <= extra.length;) {
        const id = extra.readUInt16LE(e);
        const length = extra.readUInt16LE(e + 2);
        if (id === 0x0001) {
          let p = e + 4;
          if (uncompressed === 0xffffffff && p + 8 <= e + 4 + length) { uncompressed = Number(extra.readBigUInt64LE(p)); p += 8; }
          if (compressed === 0xffffffff && p + 8 <= e + 4 + length) { compressed = Number(extra.readBigUInt64LE(p)); p += 8; }
          if (offset === 0xffffffff && p + 8 <= e + 4 + length) { offset = Number(extra.readBigUInt64LE(p)); }
        }
        e += 4 + length;
      }
      at += 46 + nameLength + extraLength + commentLength;
      const relative = safeEntryName(name);
      if (!relative) throw new EngineError('The archive contains a file that would be written outside its folder, so it was refused and removed.', 'unsafe');
      const unixMode = madeBy === 3 ? external >>> 16 : 0;
      if ((unixMode & 0o170000) === 0o120000 || (external & 0x400) /* Windows reparse point */) {
        throw new EngineError('The archive contains a link, an encrypted file or a repeated name, so it was refused and removed.', 'unsafe');
      }
      if (flags & 0x1) throw new EngineError('The archive contains a link, an encrypted file or a repeated name, so it was refused and removed.', 'unsafe');
      const directoryEntry = name.endsWith('/') || name.endsWith('\\');
      if (!directoryEntry && ![0, 8].includes(method)) throw new EngineError('The archive is damaged or uses a format TwinStudio cannot unpack, so it was refused and removed.', 'zip');
      const key = relative.toLowerCase();
      if (names.has(key) && !directoryEntry) throw new EngineError('The archive contains a link, an encrypted file or a repeated name, so it was refused and removed.', 'unsafe');
      names.add(key);
      total += uncompressed;
      if (total > maxBytes) throw new EngineError('The download is larger than TwinStudio accepts.', 'size');
      if (offset + compressed > size) throw new EngineError('The archive is damaged or uses a format TwinStudio cannot unpack, so it was refused and removed.', 'zip');
      entries.push({ name: relative, directory: directoryEntry, method, crc, compressed, uncompressed, offset });
    }
    return entries;
  } finally { await file.close(); }
}
// Unpacks a checked ZIP into destination (which must not exist yet). Throws on any check; the caller cleans up.
export async function extractZip(path, destination, { signal, maxEntries, maxBytes } = {}) {
  const entries = await zipEntries(path, { maxEntries, maxBytes });
  const root = resolve(destination);
  await mkdir(root, { recursive: false });
  const file = await open(path);
  try {
    for (const entry of entries) {
      if (signal?.aborted) throw new EngineError('Download canceled.', 'canceled');
      const target = resolve(root, ...entry.name.split('/'));
      if (!target.startsWith(root + sep)) throw new EngineError('The archive contains a file that would be written outside its folder, so it was refused and removed.', 'unsafe');
      if (entry.directory) { await mkdir(target, { recursive: true }); continue; }
      await mkdir(dirname(target), { recursive: true });
      const header = await readAt(file, 30, entry.offset);
      if (header.length !== 30 || header.readUInt32LE(0) !== 0x04034b50) throw new EngineError('The archive is damaged or uses a format TwinStudio cannot unpack, so it was refused and removed.', 'zip');
      const start = entry.offset + 30 + header.readUInt16LE(26) + header.readUInt16LE(28);
      let written = 0;
      let crc = 0;
      const check = new Transform({
        transform(chunk, _encoding, done) {
          written += chunk.length;
          if (written > entry.uncompressed) return done(new EngineError('The archive is damaged or uses a format TwinStudio cannot unpack, so it was refused and removed.', 'zip'));
          crc = crc32(crc, chunk);
          done(null, chunk);
        },
      });
      const source = entry.compressed ? file.createReadStream({ start, end: start + entry.compressed - 1, autoClose: false }) : Readable.from([]);
      const steps = entry.method === 8 && entry.compressed ? [source, createInflateRaw(), check] : [source, check];
      await pipeline(...steps, createWriteStream(target, { flags: 'wx' }), ...(signal ? [{ signal }] : []));
      if (written !== entry.uncompressed || crc !== entry.crc) throw new EngineError('The archive is damaged or uses a format TwinStudio cannot unpack, so it was refused and removed.', 'zip');
    }
  } finally { await file.close(); }
  return entries.length;
}

// After unpacking: a ZIP with one top folder (ghidra_11.4_PUBLIC\, jdk-21…\) is that folder; otherwise the staging
// folder itself is the tool's folder.
async function unpackedHome(staging) {
  const entries = await readdir(staging, { withFileTypes: true });
  return entries.length === 1 && entries[0].isDirectory() ? join(staging, entries[0].name) : staging;
}
// Installs a downloaded, checked file into <folder>\<id>-<version>. Returns { path, version }. Never runs it.
export async function installDownload(plan, part, folder, { signal } = {}) {
  const tool = toolById(plan.id);
  const final = join(folder, plan.id + '-' + plan.version);
  if (await exists(final)) throw new EngineError('This version is already in the engines folder.', 'exists');
  const staging = join(folder, '.staging-' + randomUUID());
  try {
    if (plan.kind === 'jar') {
      await mkdir(staging);
      await rename(part, join(staging, basename(plan.file)));
    } else await extractZip(part, staging, { signal });
    const home = await unpackedHome(staging);
    if (!(await hasMarker(home, tool.markers))) throw new EngineError('The download does not contain ' + tool.name + '. It was removed.', 'content');
    await rename(home, final);
    return { path: final, version: plan.version };
  } finally {
    await rm(staging, { recursive: true, force: true });
    await unlink(part).catch(() => {});
  }
}

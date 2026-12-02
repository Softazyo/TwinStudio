// Inspect software with REA. The main process runs REA's CLI as a child process of Electron's own Node, one command
// at a time, on the file or folder you picked in TwinStudio's own picker. The window can only ask for a mode
// (Skimmed or Full); which commands that means is decided here, from the fixed lists below.
//
// Skimmed: identification and inventory only. Every command reads headers, tables and directory listings without
// running, loading, decompiling or dumping the target (checked against each command's --help in REA 6.9.0):
//   inspect-artifact             what the file is: format, size, digest, container inventory, suggested next probes
//   inspect-binary-hardening     PE/ELF/Mach-O header flags (ASLR, DEP, CFG, signature table present)
//   inspect-pe-imports           PE import and delay-load DLL names and function names (the import table)
//   inspect-pe-certificates      Authenticode certificate table identities (who signed it); does not verify
//   inspect-electron-fuses       Electron fuse bytes in the executable; does not launch it
//   inspect-desktop-application  (folders) runtime candidates from directory listing and bounded header reads
// Full: everything in Skimmed, plus
//   analyze                      REA's overview of the program, which may open it in a deep-analysis engine such as
//                                Ghidra: function and string counts and the engine used. It decompiles internally.
// Never allowed from TwinStudio: commands that launch, debug, instrument or capture a program (capture-*, debug-*,
// observe-*, *-frida*, *-adb-*), touch a phone, use the network, or decompile one function at a time (decompile).
// The one exception is the Inspect workbench (Advanced mode, Full only): decompile-all with the fixed arguments of
// workbenchArguments() below, writing into TwinStudio's own cache folder. It is not part of any inspection plan.
import { spawn as nodeSpawn, execFile } from 'node:child_process';
import { clip } from './engines.mjs';

// A known deep-analysis engine named anywhere in REA's overview: { name, version } objects under any key, or a
// plain string. Bounded walk; returns "Ghidra 12.1.4"-style text or ''.
const knownEngines = [['ghidra', 'Ghidra'], ['rizin', 'rizin'], ['hopper', 'Hopper'], ['binary ninja', 'Binary Ninja'], ['binaryninja', 'Binary Ninja'], ['ida', 'IDA']];
export function findEngine(value) {
  const seen = new Set();
  let found = '';
  const nameOf = (raw) => {
    const lower = String(raw).toLowerCase();
    return knownEngines.find(([key]) => (key === 'ida' ? /\bida\b/.test(lower) : lower.includes(key)))?.[1];
  };
  const walk = (node, depth) => {
    if (found || depth > 10 || node === null || typeof node !== 'object' || seen.has(node)) return;
    seen.add(node);
    if (!Array.isArray(node) && typeof node.name === 'string') {
      const name = nameOf(node.name);
      if (name) {
        const version = typeof node.version === 'string' && /^[\w.+-]{1,30}$/.test(node.version) ? ' ' + node.version : '';
        found = name + version;
        return;
      }
    }
    for (const item of Array.isArray(node) ? node.slice(0, 200) : Object.values(node).slice(0, 200)) walk(item, depth + 1);
  };
  walk(value, 0);
  return found;
}

export const reaCommands = Object.freeze({
  clean: Object.freeze({
    file: Object.freeze(['inspect-artifact', 'inspect-binary-hardening', 'inspect-pe-imports', 'inspect-pe-certificates', 'inspect-electron-fuses']),
    folder: Object.freeze(['inspect-desktop-application']),
  }),
  deep: Object.freeze({
    file: Object.freeze(['inspect-artifact', 'inspect-binary-hardening', 'inspect-pe-imports', 'inspect-pe-certificates', 'inspect-electron-fuses', 'analyze']),
    folder: Object.freeze(['inspect-desktop-application', 'analyze']),
  }),
});
export const isInspectMode = (value) => value === 'clean' || value === 'deep';
export const allowedCommand = (mode, kind, command) => isInspectMode(mode) && ['file', 'folder'].includes(kind) && reaCommands[mode][kind].includes(command);
// The PE-only commands are skipped for a file that inspect-artifact did not call a PE.
const peOnly = new Set(['inspect-pe-imports', 'inspect-pe-certificates']);
const nativeOnly = new Set(['inspect-binary-hardening', 'inspect-electron-fuses']);
// Read budgets: large Electron and game executables are bigger than REA's 64 MiB default. REA accepts at most
// 512 MiB (536,870,912 bytes); a larger number makes it refuse the whole command.
const fileBytes = String(512 * 1024 * 1024);

// The arguments for one command. Fixed flags; the target is the picked path, passed as one array element.
export function reaArguments(command, target) {
  if (typeof target !== 'string' || !target || target.includes('\0')) throw new Error('Choose a file or folder first.');
  const extra = {
    'inspect-binary-hardening': ['--max-file-bytes', fileBytes],
    'inspect-pe-imports': ['--max-file-bytes', fileBytes],
    'inspect-pe-certificates': ['--max-file-bytes', fileBytes],
    'inspect-desktop-application': ['--max_entries', '5000'],
  }[command] ?? [];
  // "--" is not used: REA's parser takes the first positional as the path; a path starting with "-" is refused.
  if (target.startsWith('-')) throw new Error('Choose a file or folder first.');
  return [command, target, ...extra, '--format', 'json'];
}

export const reaTimeout = 120000;
export const reaOutputLimit = 8 * 1024 * 1024;

// Stops a child and everything it started (REA may start Ghidra's Java). By process id, never by image name.
export function killTree(child, run = execFile) {
  try { child.kill(); } catch {}
  if (process.platform === 'win32' && Number.isInteger(child.pid)) {
    try { run('taskkill.exe', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true, shell: false }, () => {}); } catch {}
  }
}

// Starts REA with Electron's own Node (ELECTRON_RUN_AS_NODE), no shell, arguments as an array. Resolves
// { code, json }; rejects on timeout, cancel, output over the cap, or output that is not JSON.
export function spawnRea({ script, args, spawn = nodeSpawn, execPath = process.execPath, env = process.env, timeout = reaTimeout, limit = reaOutputLimit, signal, kill = killTree }) {
  return new Promise((resolvePromise, reject) => {
    if (signal?.aborted) { reject(new Error('Inspection canceled.')); return; }
    const child = spawn(execPath, [script, ...args], { env: { ...env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true, shell: false, stdio: ['ignore', 'pipe', 'pipe'] });
    const chunks = [];
    let length = 0;
    let settled = false;
    const finish = (fn, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
      fn(value);
    };
    const stop = (message) => { kill(child); finish(reject, new Error(message)); };
    const timer = setTimeout(() => stop('REA did not finish within ' + Math.round(timeout / 1000) + ' seconds, so it was stopped.'), timeout);
    const onAbort = () => stop('Inspection canceled.');
    signal?.addEventListener('abort', onAbort, { once: true });
    child.stdout?.on('data', (chunk) => {
      if (settled) return;
      length += chunk.length;
      if (length > limit) { stop('REA sent more than 8 MB for one step, so it was stopped.'); return; }
      chunks.push(chunk);
    });
    // Stderr is read and dropped, so a chatty command cannot block on a full pipe.
    child.stderr?.on('data', () => {});
    child.on('error', () => finish(reject, new Error('REA could not be started.')));
    child.on('close', (code) => {
      if (settled) return;
      let json;
      try { json = JSON.parse(Buffer.concat(chunks).toString('utf8').replace(/^﻿/, '')); }
      catch { finish(reject, new Error('REA sent output TwinStudio could not read.')); return; }
      finish(resolvePromise, { code, json });
    });
  });
}

// REA doctor: which engines are ready. It exits with 1 when something is missing, and still reports.
export async function runReaDoctor(options) {
  const { json } = await spawnRea({ ...options, args: ['doctor', '--format', 'json'] });
  if (!json || typeof json !== 'object' || !(Array.isArray(json.scope_checks) || Array.isArray(json.checks))) throw new Error('REA sent output TwinStudio could not read.');
  return json;
}

// Runs one REA command. Resolves { ok: true, json } or { ok: false, error: { code, message } }; rejects on timeout,
// cancel, output over the cap, or output that is not JSON.
export async function runReaCommand({ command, target, ...options }) {
  const { code, json } = await spawnRea({ ...options, args: reaArguments(command, target) });
  const failed = !json || typeof json !== 'object' || (typeof json.code === 'string' && typeof json.message === 'string' && !json.evidence_id);
  if (code === 0 && !failed) return { ok: true, json };
  return { ok: false, error: { code: clip(json?.code, 60) || 'failed', message: reaMessage(json) } };
}
// ── The Inspect workbench: decompile-all, and nothing else, with fixed arguments ──
// decompile-all <program> --output <cache folder> [--resume] --format json. The program is the file picked in
// TwinStudio's own dialog; the output is <userData>\workbench\<sha256>, made in main. A first run needs the folder
// absent; --resume continues one (REA never overwrites a function file). No --limit: every run opens the program in
// Ghidra again (minutes), so the whole program is done in one run, and Cancel plus --resume replaces batches.
export const workbenchCommand = 'decompile-all';
// A run may take long: Ghidra's analysis alone took about 3 minutes on notepad.exe. Six hours at most.
export const workbenchTimeout = 6 * 60 * 60 * 1000;
const isLocalFolder = (value) => typeof value === 'string' && /^[A-Za-z]:\\/.test(value) && value.length <= 1024 && !value.includes('\0') && !/[\\/]\.\.?(?:[\\/]|$)/.test(value);
export function workbenchArguments(target, output, resume = false) {
  if (typeof target !== 'string' || !target || target.includes('\0') || target.startsWith('-')) throw new Error('Choose a file or folder first.');
  if (!isLocalFolder(output) || typeof resume !== 'boolean') throw new Error('Choose a file or folder first.');
  return [workbenchCommand, target, '--output', output, ...(resume ? ['--resume'] : []), '--format', 'json'];
}
// The allow-list: exactly the shape workbenchArguments makes.
export function isWorkbenchArguments(args) {
  if (!Array.isArray(args) || !args.every((value) => typeof value === 'string')) return false;
  const resume = args.length === 7;
  if (args.length !== 6 && !resume) return false;
  const [command, target, output, folder, ...rest] = args;
  if (command !== workbenchCommand || output !== '--output' || !target || target.includes('\0') || target.startsWith('-') || !isLocalFolder(folder)) return false;
  return resume ? rest[0] === '--resume' && rest[1] === '--format' && rest[2] === 'json' : rest[0] === '--format' && rest[1] === 'json';
}
// Runs decompile-all once. Resolves { ok: true, json } or { ok: false, error: { code, message } }; rejects on
// timeout, cancel, output over the cap, or output that is not JSON (see spawnRea).
// REA's message, plus its own suggested fix when it gives one (for example: install a newer Ghidra).
export function reaMessage(json) {
  const message = clip(json?.message, 400) || 'REA could not inspect this target.';
  const fix = clip(json?.remediation?.action, 300);
  return fix && !message.includes(fix) ? message + ' ' + fix : message;
}
export async function runWorkbench({ script, target, output, resume = false, spawnFn = spawnRea, ...options }) {
  const args = workbenchArguments(target, output, resume);
  if (!isWorkbenchArguments(args)) throw new Error('Choose a file or folder first.');
  const { code, json } = await spawnFn({ ...options, script, args, timeout: options.timeout ?? workbenchTimeout });
  const failed = !json || typeof json !== 'object' || (typeof json.code === 'string' && typeof json.message === 'string' && !json.evidence_id);
  if (code === 0 && !failed) return { ok: true, json };
  return { ok: false, error: { code: clip(json?.code, 60) || 'failed', message: reaMessage(json) } };
}

// ── The workbench panels (Strings, Imports, Hex, Graph): four read-only REA commands, fixed arguments each ──
//   strings     search <program> --mode regex --pattern . --kind strings --format json   (every Ghidra-defined string)
//   imports     inspect-pe-imports <program> --max-file-bytes 536870912 --format json     (the import table, no Ghidra)
//   offset      address-to-file-offset <program> <address> --format json                  (one function's file offset)
//   references  procedure-references <program> <address> --direction incoming|outgoing --format json
// The program is the file picked in TwinStudio's own dialog; the address is one from REA's own function list. No
// snapshot, output file or provider flag is ever passed, so none of them writes anything.
export const panelCommands = Object.freeze({ strings: 'search', imports: 'inspect-pe-imports', offset: 'address-to-file-offset', references: 'procedure-references' });
const panelTimeout = 30 * 60 * 1000;
const isPanelTarget = (value) => typeof value === 'string' && !!value && value.length <= 1024 && !value.includes('\0') && !value.startsWith('-');
const isPanelAddress = (value) => typeof value === 'string' && value.length <= 80 && /^(?:[A-Za-z0-9%._-]{1,40}:)?0x[0-9a-f]{1,16}$/i.test(value) && !value.startsWith('-');
export function panelArguments(kind, target, address, direction) {
  if (!isPanelTarget(target)) throw new Error('Choose a file or folder first.');
  if (kind === 'strings') return ['search', target, '--mode', 'regex', '--pattern', '.', '--kind', 'strings', '--format', 'json'];
  if (kind === 'imports') return ['inspect-pe-imports', target, '--max-file-bytes', fileBytes, '--format', 'json'];
  if (!isPanelAddress(address)) throw new Error('This REA command is not allowed.');
  if (kind === 'offset') return ['address-to-file-offset', target, address, '--format', 'json'];
  if (kind === 'references' && (direction === 'incoming' || direction === 'outgoing')) return ['procedure-references', target, address, '--direction', direction, '--format', 'json'];
  throw new Error('This REA command is not allowed.');
}
// The allow-list: exactly the shapes panelArguments makes, nothing more.
export function isPanelArguments(args) {
  if (!Array.isArray(args) || !args.every((value) => typeof value === 'string')) return false;
  const [command, target, ...rest] = args;
  if (!isPanelTarget(target)) return false;
  const same = (expected) => rest.length === expected.length && expected.every((value, index) => rest[index] === value);
  if (command === 'search') return same(['--mode', 'regex', '--pattern', '.', '--kind', 'strings', '--format', 'json']);
  if (command === 'inspect-pe-imports') return same(['--max-file-bytes', fileBytes, '--format', 'json']);
  if (command === 'address-to-file-offset') return rest.length === 3 && isPanelAddress(rest[0]) && rest[1] === '--format' && rest[2] === 'json';
  if (command === 'procedure-references') return rest.length === 5 && isPanelAddress(rest[0]) && rest[1] === '--direction' && ['incoming', 'outgoing'].includes(rest[2]) && rest[3] === '--format' && rest[4] === 'json';
  return false;
}
// Runs one panel command. Resolves { ok: true, json } or { ok: false, error: { code, message } } (REA's message via
// reaMessage); rejects on timeout, cancel, output over the cap, or output that is not JSON.
export async function runPanelCommand({ script, kind, target, address, direction, spawnFn = spawnRea, ...options }) {
  const args = panelArguments(kind, target, address, direction);
  if (!isPanelArguments(args)) throw new Error('This REA command is not allowed.');
  const { code, json } = await spawnFn({ ...options, script, args, timeout: options.timeout ?? panelTimeout });
  const failed = !json || typeof json !== 'object' || (typeof json.code === 'string' && typeof json.message === 'string' && !json.evidence_id);
  if (code === 0 && !failed) return { ok: true, json };
  return { ok: false, error: { code: clip(json?.code, 60) || 'failed', message: reaMessage(json) } };
}

// Runs the commands of a mode in order and collects their JSON. onStep({ command, index, count }) reports progress.
export async function inspectWithRea({ script, target, kind, mode, signal, onStep = () => {}, run = runReaCommand, ...options }) {
  if (!isInspectMode(mode)) throw new Error('Choose Skimmed or Full.');
  if (!['file', 'folder'].includes(kind)) throw new Error('Choose a file or folder first.');
  const plan = reaCommands[mode][kind];
  const results = {};
  let format;
  for (const [index, command] of plan.entries()) {
    if (!allowedCommand(mode, kind, command)) throw new Error('This REA command is not allowed.');
    if (kind === 'file' && format && format !== 'pe' && peOnly.has(command)) { results[command] = { ok: false, skipped: true }; continue; }
    if (kind === 'file' && format && !['pe', 'elf', 'macho', 'mach-o'].includes(format) && nativeOnly.has(command)) { results[command] = { ok: false, skipped: true }; continue; }
    onStep({ command, index: index + 1, count: plan.length });
    // A step that times out, floods or answers nonsense is a failed step; Cancel stops the whole inspection.
    // The Full overview may open the program in Ghidra, so it gets five minutes instead of two.
    try { results[command] = await run({ script, command, target, signal, ...(command === 'analyze' ? { timeout: 5 * 60 * 1000 } : {}), ...options }); }
    catch (error) {
      if (signal?.aborted) throw error;
      results[command] = { ok: false, error: { code: 'failed', message: clip(error?.message, 300) } };
    }
    if (command === 'inspect-artifact' && results[command].ok) format = clip(results[command].json?.subject?.format, 20).toLowerCase() || undefined;
  }
  return results;
}

// ── The readable summary. REA output comes from the target: every value here is plain text, cleaned of control and
// direction characters, clipped, and counted; nothing is HTML and nothing in it is ever followed. ──
const list = (value, limit) => (Array.isArray(value) ? value.slice(0, limit) : []);
const text = (value, limit = 200) => clip(typeof value === 'number' ? String(value) : value, limit);
const count = (value) => (Number.isSafeInteger(value) && value >= 0 ? value : undefined);
function findNumber(value, key, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 6) return undefined;
  if (count(value[key]) !== undefined) return value[key];
  for (const child of Object.values(value).slice(0, 60)) {
    const found = findNumber(child, key, depth + 1);
    if (found !== undefined) return found;
  }
  return undefined;
}
// REA 7 (evidence format 2) keeps the file type and SHA-256 under subject.identity; REA 6 had subject.format and
// subject.digest.sha256. Read either.
export const subjectFormat = (evidence) => evidence?.subject?.identity?.format ?? evidence?.subject?.format;
export function subjectSha256(evidence) {
  const value = evidence?.subject?.identity?.sha256 ?? evidence?.subject?.digest?.sha256;
  return typeof value === 'string' && /^[a-f0-9]{64}$/i.test(value) ? value.toLowerCase() : '';
}

export function summarizeRea(results) {
  const ok = (command) => (results?.[command]?.ok ? results[command].json : undefined);
  const summary = { format: '', architecture: '', bits: undefined, bytes: undefined, sha256: '', runtime: [], signer: '', signed: undefined,
    hardening: { enabled: [], disabled: [] }, imports: undefined, functions: undefined, procedures: undefined, strings: undefined, engine: '',
    notable: [], nextSteps: [], steps: [] };
  for (const [command, result] of Object.entries(results ?? {})) {
    summary.steps.push({ command: text(command, 60), ok: result?.ok === true, skipped: result?.skipped === true, error: result?.ok === false && !result.skipped ? text(result.error?.message, 300) : '' });
  }
  const artifact = ok('inspect-artifact');
  if (artifact) {
    summary.format = text(subjectFormat(artifact), 30);
    summary.sha256 = subjectSha256(artifact);
    const root = list(artifact.normalized_result?.substeps, 8).flatMap((step) => list(step?.evidence?.normalized_result?.nodes, 1))[0];
    summary.bytes = count(root?.size);
    for (const hypothesis of list(artifact.normalized_result?.hypotheses, 6)) { const line = text(hypothesis?.statement, 300); if (line) summary.notable.push(line); }
    for (const probe of list(artifact.normalized_result?.next_probes, 6)) {
      const operation = text(probe?.operation, 80);
      if (operation) summary.nextSteps.push({ operation, why: text(probe?.rationale, 300) });
    }
  }
  const hardening = ok('inspect-binary-hardening');
  if (hardening) {
    const image = list(hardening.normalized_result?.images, 4).find((entry) => entry?.status === 'parsed');
    if (image) {
      summary.architecture = text(image.architecture, 30) || summary.architecture;
      summary.bits = count(image.bits);
      for (const row of list(image.rows, 40)) {
        const property = text(row?.property, 60);
        if (!property) continue;
        if (property === 'authenticode_present') summary.signed = row.state === 'enabled';
        else if (row.state === 'enabled') summary.hardening.enabled.push(property);
        else if (row.state === 'disabled') summary.hardening.disabled.push(property);
      }
    }
  }
  const imports = ok('inspect-pe-imports');
  if (imports) {
    const tables = [...list(imports.normalized_result?.imports, 512), ...list(imports.normalized_result?.delay_imports, 512)];
    summary.imports = { dlls: tables.length, functions: tables.reduce((sum, entry) => sum + (Array.isArray(entry?.functions) ? entry.functions.length : 0), 0),
      names: tables.slice(0, 12).map((entry) => text(entry?.name, 80)).filter(Boolean) };
    summary.architecture ||= text(imports.normalized_result?.architecture, 30);
    summary.bits ??= count(imports.normalized_result?.bits);
  }
  const certificates = ok('inspect-pe-certificates');
  if (certificates) {
    const entries = list(certificates.normalized_result?.entries, 8);
    if (!entries.length) summary.signed = false;
    for (const entry of entries) {
      const signer = list(entry?.pkcs7?.signers, 4)[0];
      const certificate = list(entry?.pkcs7?.certificates, 16).find((item) => signer?.serial_hex && item?.serial_hex === signer.serial_hex);
      const name = certificate ? list(certificate.subject?.attributes, 20).find((attribute) => attribute?.oid === '2.5.4.3')?.value ?? certificate.subject?.text : undefined;
      if (name) { summary.signer = text(name, 160); summary.signed = true; break; }
    }
  }
  const fuses = ok('inspect-electron-fuses');
  if (fuses) {
    const sentinels = list(fuses.normalized_result?.slices, 4).flatMap((slice) => list(slice?.sentinels, 4));
    if (sentinels.length) {
      summary.runtime.push('Electron');
      for (const fuse of list(sentinels[0]?.fuses, 16)) {
        if (fuse?.state === 'enabled' && ['RunAsNode', 'EnableNodeCliInspectArguments', 'EnableNodeOptionsEnvironmentVariable'].includes(fuse.name)) summary.notable.push('Electron fuse ' + text(fuse.name, 60) + ' is on.');
        if (fuse?.state === 'disabled' && ['EnableEmbeddedAsarIntegrityValidation', 'OnlyLoadAppFromAsar'].includes(fuse.name)) summary.notable.push('Electron fuse ' + text(fuse.name, 60) + ' is off.');
      }
    }
  }
  const desktop = ok('inspect-desktop-application');
  if (desktop) {
    for (const candidate of list(desktop.normalized_result?.candidates, 8)) {
      const family = text(candidate?.family, 40);
      const label = family ? family[0].toUpperCase() + family.slice(1) : '';
      if (label && !summary.runtime.some((name) => name.toLowerCase() === label.toLowerCase())) summary.runtime.push(label);
      const why = text(candidate?.rationale, 300);
      if (why) summary.notable.push(why);
    }
    summary.files = count(desktop.normalized_result?.coverage?.entries_examined);
    for (const probe of list(desktop.normalized_result?.next_probes, 6)) {
      const operation = text(probe?.operation, 80);
      if (operation) summary.nextSteps.push({ operation, why: text(probe?.rationale, 300) });
    }
  }
  const overview = ok('analyze');
  if (overview) {
    // The analysis engine REA used for the overview, such as Ghidra. REA's top-level provider can be its own
    // workflow ("REA composed investigation workflow"), so look through the result for a known engine's name and
    // leave the line out when none is named.
    const engine = findEngine(overview);
    if (engine) summary.engine = engine;
    summary.procedures = count(findNumber(overview.normalized_result, 'procedure_count'));
    summary.strings = count(findNumber(overview.normalized_result, 'string_count'));
  }
  summary.notable = [...new Set(summary.notable)].slice(0, 10);
  summary.nextSteps = summary.nextSteps.slice(0, 8);
  summary.hardening.enabled = summary.hardening.enabled.slice(0, 20);
  summary.hardening.disabled = summary.hardening.disabled.slice(0, 20);
  return summary;
}

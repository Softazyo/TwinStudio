// Simple / Advanced mode, the project page's Details and Full log, and the Inspect workbench (REA decompile-all,
// the Functions list, the code view and Ask the AI). Stubbed Electron, temporary folders, a stand-in REA script that
// copies a small fixture (made from a real decompile-all run on notepad.exe), and a stubbed fetch: no real network,
// no Ghidra and no real AI.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, unlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { ContextLimitError } from '../build-project.mjs';
import { detailHistory } from '../project-history.mjs';
import { allowedCommand, isWorkbenchArguments, reaCommands, runWorkbench, workbenchArguments } from '../rea-run.mjs';
import {
  cacheFolder, checkQuestion, checkWorkbenchBuilder, displayCode, filterFunctions, findFunction, fitWorkbenchQuestion, functionPath, functionRecord,
  isUiMode, isWorkbenchBuilder, pageLimit, parseCitations, parseIndex, parseJournal, readManifest, runCounts, uiModeFrom, workbenchMarker,
} from '../workbench.mjs';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const fixture = fileURLToPath(new URL('./fixtures/workbench/', import.meta.url));
const journal = await readFile(join(fixture, 'decompile-journal.jsonl'), 'utf8');
const index = JSON.parse(await readFile(join(fixture, 'decompile-index.json'), 'utf8'));

// ── Pure logic ──

test('uiMode: Simple by default, only simple or advanced, anything else falls back to Simple', () => {
  assert.equal(uiModeFrom(undefined), 'simple');
  assert.equal(uiModeFrom('advanced'), 'advanced');
  for (const value of ['ADVANCED', 'expert', 1, null, {}, '']) { assert.equal(isUiMode(value), false); assert.equal(uiModeFrom(value), 'simple'); }
  assert.equal(isUiMode('simple'), true);
});

test('the REA allow-list takes decompile-all with fixed arguments only; inspections still never decompile', () => {
  const out = 'C:\\Users\\me\\AppData\\Roaming\\TwinStudio\\workbench\\' + 'a'.repeat(64);
  assert.deepEqual(workbenchArguments('C:\\Windows\\System32\\notepad.exe', out), ['decompile-all', 'C:\\Windows\\System32\\notepad.exe', '--output', out, '--format', 'json']);
  assert.deepEqual(workbenchArguments('C:\\p.exe', out, true), ['decompile-all', 'C:\\p.exe', '--output', out, '--resume', '--format', 'json']);
  assert.equal(isWorkbenchArguments(workbenchArguments('C:\\p.exe', out)), true);
  assert.equal(isWorkbenchArguments(workbenchArguments('C:\\p.exe', out, true)), true);
  for (const bad of [
    ['decompile', 'C:\\p.exe', '--output', out, '--format', 'json'],
    ['analyze', 'C:\\p.exe', '--output', out, '--format', 'json'],
    ['decompile-all', 'C:\\p.exe', '--output', out, '--limit', '5', '--format', 'json'],
    ['decompile-all', 'C:\\p.exe', '--output', out, '--snapshot', 'x', '--format', 'json'],
    ['decompile-all', 'C:\\p.exe', '--output', out, '--format', 'md'],
    ['decompile-all', 'C:\\p.exe', '--output', 'relative\\dir', '--format', 'json'],
    ['decompile-all', 'C:\\p.exe', '--output', 'C:\\a\\..\\b', '--format', 'json'],
    ['decompile-all', '--help', '--output', out, '--format', 'json'],
    ['decompile-all', 'C:\\p.exe', '--output', out, '--format', 'json', '--resume'],
    ['decompile-all', 'C:\\p.exe', '--output', out, '--format', 'json', 'extra'],
    ['decompile-all', 'C:\\p.exe', '--out', out, '--format', 'json'],
    'decompile-all C:\\p.exe', undefined,
  ]) assert.equal(isWorkbenchArguments(bad), false, JSON.stringify(bad));
  assert.throws(() => workbenchArguments('-x', out), /Choose a file or folder first/);
  assert.throws(() => workbenchArguments('C:\\a\0b', out), /Choose a file or folder first/);
  assert.throws(() => workbenchArguments('C:\\p.exe', 'workbench'), /Choose a file or folder first/);
  assert.throws(() => workbenchArguments('C:\\p.exe', out, 'yes'), /Choose a file or folder first/);
  for (const mode of ['clean', 'deep']) for (const kind of ['file', 'folder']) {
    assert.equal(allowedCommand(mode, kind, 'decompile-all'), false);
    assert.equal(reaCommands[mode][kind].includes('decompile-all'), false);
  }
});

test('runWorkbench spawns only the allowed arguments with a long time limit, and reads REA errors', async () => {
  const seen = [];
  const out = 'C:\\cache\\' + 'b'.repeat(64);
  const ok = await runWorkbench({ script: 'C:\\rea\\scripts\\rea.mjs', target: 'C:\\p.exe', output: out, spawnFn: async (options) => { seen.push(options); return { code: 0, json: { evidence_id: 'ev_1', normalized_result: { counts: {} } } }; } });
  assert.equal(ok.ok, true);
  assert.deepEqual(seen[0].args, ['decompile-all', 'C:\\p.exe', '--output', out, '--format', 'json']);
  assert.equal(seen[0].script, 'C:\\rea\\scripts\\rea.mjs');
  assert.ok(seen[0].timeout >= 60 * 60 * 1000, 'hours, not the two minutes of an inspection');
  const failed = await runWorkbench({ script: 's', target: 'C:\\p.exe', output: out, resume: true, spawnFn: async () => ({ code: 1, json: { code: 'invalid_request', message: 'Resume requires an existing export directory.' } }) });
  assert.deepEqual(failed, { ok: false, error: { code: 'invalid_request', message: 'Resume requires an existing export directory.' } });
  await assert.rejects(runWorkbench({ script: 's', target: '--help', output: out, spawnFn: async () => { throw new Error('must not run'); } }), /Choose a file or folder first/);
});

test('the journal and index are read defensively: latest outcome per address, sizes, junk and traversal left out', () => {
  const manifest = readManifest({ journal, index });
  assert.deepEqual(manifest.functions.map(({ id, status }) => [id, status]), [['0x140001008', 'written'], ['0x140001094', 'written'], ['0x140001260', 'failed'], ['0x140040000', 'external']]);
  assert.equal(manifest.written, 2);
  assert.equal(manifest.engine, 'Ghidra 12.1.4');
  assert.match(manifest.sha256, /^[a-f0-9]{64}$/);
  const first = manifest.functions[0];
  assert.deepEqual(first, { id: '0x140001008', address: '0x140001008', name: 'FUN_140001008', status: 'written', file: 'functions/0x140001008.c', size: 0x14000108c - 0x140001008 + 1 });
  assert.equal(manifest.functions[2].reason, 'Ghidra could not decompile this function.');
  assert.equal(manifest.functions[3].file, undefined);
  // The index alone, when there is no journal yet; the journal alone while a run goes.
  assert.equal(readManifest({ index }).functions.length, 4);
  assert.equal(readManifest({ journal }).functions.length, 4);
  // Junk: not JSON, no header, wrong kinds, bad addresses, paths out of functions/, names with control characters.
  const header = journal.split('\n')[0];
  const line = (value) => JSON.stringify({ kind: 'function', status: 'written', body: { available: false, reason: 'x' }, ...value });
  const junk = [header, 'not json', '{"kind":"function"', line({ address: 'C:\\x', name: 'a', relative_path: 'functions/a.c' }),
    line({ address: '0x10', name: 'traversal', relative_path: 'functions/../../settings.json' }), line({ address: '0x11', name: 'backslash', relative_path: 'functions\\b.c' }),
    line({ address: '0x12', name: 'outside', relative_path: '../x.c' }), line({ address: '0x13', name: 'no file' }), line({ address: '0x14', status: 'maybe', relative_path: 'functions/c.c' }),
    line({ address: '0x15', name: 'evil\u202ename\u0007\nnext', relative_path: 'functions/0x15.c' }), JSON.stringify({ kind: 'header', version: 2 }), '[]', 'null'].join('\n');
  const parsed = [...parseJournal(junk).values()];
  assert.deepEqual(parsed.map(({ id }) => id), ['0x15']);
  assert.equal(parsed[0].name, 'evilname next');
  assert.equal(parseJournal(junk.split('\n').slice(1).join('\n')).size, 0, 'no header, nothing');
  assert.equal(parseJournal(undefined).size, 0);
  // A later failure keeps a file that was written before it.
  const again = [header, line({ address: '0x20', name: 'f', relative_path: 'functions/0x20.c', sha256: 'a'.repeat(64) }), JSON.stringify({ kind: 'function', address: '0x20', name: 'f', status: 'failed', failure: { code: 'x', message: 'later' }, body: { available: false, reason: 'x' } })].join('\n');
  assert.equal(parseJournal(again).get('0x20').file, 'functions/0x20.c');
  for (const value of [undefined, null, [], { version: 2, functions: [] }, { version: 1 }, { version: 1, functions: 'x' }]) assert.deepEqual(parseIndex(value), []);
  assert.equal(functionRecord({ address: '0x1', status: 'written', relative_path: 'functions/x.c', body: { available: true, ranges: [{ start: '0x10', end: '0x1' }] } }).size, undefined, 'a backwards range has no size');
  assert.equal(functionRecord({ address: 'ram:0x1000', name: null, status: 'external' }).name, '');
  assert.deepEqual(runCounts({ normalized_result: { counts: { selected: 853, excluded: 0, requested: 5, written: 5, failed: 0, external: 0, skipped: 0, remaining: 848 } } }), { selected: 853, requested: 5, written: 5, failed: 0, external: 0, skipped: 0, remaining: 848 });
  assert.equal(runCounts({ normalized_result: { counts: { selected: -1 } } }), undefined);
  assert.equal(runCounts(undefined), undefined);
});

test('a function is named by its address from the list only; its file must stay inside the cache folder', () => {
  const { functions } = readManifest({ journal, index });
  assert.equal(findFunction(functions, '0x140001094').name, 'FUN_140001094');
  for (const id of ['0x999', '../settings.json', 'functions/0x140001008.c', 'C:\\Windows\\win.ini', '0x140001008/../../x', '', undefined, 5, { id: '0x140001008' }]) {
    assert.throws(() => findFunction(functions, id), /not in this program's list/, String(id));
  }
  const folder = cacheFolder('C:\\data\\workbench', 'c'.repeat(64));
  assert.equal(folder, join('C:\\data\\workbench', 'c'.repeat(64)));
  assert.equal(functionPath(folder, functions[0]), join(folder, 'functions', '0x140001008.c'));
  assert.throws(() => functionPath(folder, { file: 'functions/../../x.c' }), /no readable code/);
  assert.throws(() => functionPath(folder, functions[2]), /no readable code/, 'a failed function has no file');
  assert.throws(() => cacheFolder('C:\\data', '../x'), /Open a program/);
  assert.throws(() => cacheFolder('C:\\data', 'C'.repeat(64)), /Open a program/, 'lowercase digest only');
});

test('the Functions list filters by name or address and pages at most 300 rows', () => {
  const functions = Array.from({ length: 700 }, (_, n) => ({ id: '0x' + (0x1000 + n).toString(16), address: '0x' + (0x1000 + n).toString(16), name: n % 7 ? 'FUN_' + n : 'WinMain_' + n, status: 'written', size: n + 1 }));
  const first = filterFunctions(functions);
  assert.equal(first.items.length, pageLimit);
  assert.deepEqual([first.total, first.matched, first.offset], [700, 700, 0]);
  assert.deepEqual(Object.keys(first.items[0]).sort(), ['address', 'id', 'name', 'size', 'status']);
  const last = filterFunctions(functions, '', 600, 300);
  assert.deepEqual([last.offset, last.items.length], [600, 100]);
  assert.equal(filterFunctions(functions, '', 5000, 300).offset, 600, 'past the end goes to the last page');
  assert.equal(filterFunctions(functions, 'winmain').matched, 100);
  assert.equal(filterFunctions(functions, '  0X10A  ').matched, 16, 'addresses match too, case and spaces ignored');
  assert.deepEqual(filterFunctions(functions, 'nothing here'), { total: 700, matched: 0, offset: 0, items: [] });
  for (const [filter, offset, limit] of [['x'.repeat(201), 0, 10], [5, 0, 10], ['', -1, 10], ['', 1.5, 10], ['', 0, 301], ['', 0, 0], ['', '0', 10]]) {
    assert.throws(() => filterFunctions(functions, filter, offset, limit), /at most 200 characters/);
  }
});

test('the code view drops REA\'s header and unsafe characters; questions and AIs are checked', () => {
  const text = '// rea decompile_all\r\n// name: f\r\n// address: 0x1\r\n// pseudocode: provider-specific; not original source\r\n\r\n\r\nvoid f(void)\r\n{\r\n  x = 1;\u202e // hidden\u0000\r\n}\r\n\r\n';
  assert.deepEqual(displayCode(text), { code: 'void f(void)\n{\n  x = 1; // hidden\n}', lines: 4 });
  assert.deepEqual(displayCode('int a;\n'), { code: 'int a;', lines: 1 });
  assert.deepEqual(displayCode(''), { code: '', lines: 0 });
  assert.equal(checkQuestion('  What does it do?\u0007 '), 'What does it do?');
  for (const value of ['', '   ', 'x'.repeat(2001), undefined, 42]) assert.throws(() => checkQuestion(value), /at most 2,000 characters/);
  const saved = [{ id: 'local-ai' }, { id: 'local-ai:0f8e8a8e-1111-4222-8333-444455556666' }];
  assert.equal(isWorkbenchBuilder('local-ai', saved), true);
  assert.equal(isWorkbenchBuilder('local-ai:0f8e8a8e-1111-4222-8333-444455556666', saved), true);
  for (const id of ['cloud-openai', 'cloud-anthropic', 'cloud-gemini', 'cloud-nvidia', 'cloud-openrouter', 'automatic', 'local-ai:1234', 'local-ai:0f8e8a8e-1111-4222-8333-000000000000', '', undefined]) {
    assert.equal(isWorkbenchBuilder(id, saved), false, String(id));
    assert.throws(() => checkWorkbenchBuilder(id, saved), /only a local or home-network AI/);
  }
});

test('Ask the AI fits the code to the context by keeping its first lines, and says when nothing fits', () => {
  const code = Array.from({ length: 4000 }, (_, n) => '  value_' + n + ' = compute(value_' + (n + 1) + ');').join('\n');
  const roomy = fitWorkbenchQuestion({ question: 'What?', name: 'f', address: '0x1', code: 'int a;\nint b;' }, { context: 32768, name: 'Model' });
  assert.equal(roomy.trimmed, false);
  assert.equal(roomy.linesSent, 2);
  assert.ok(roomy.instruction.startsWith(workbenchMarker + ':'));
  const body = JSON.parse(roomy.text);
  assert.equal(body.question, 'What?');
  assert.equal(body.code, '1| int a;\n2| int b;');
  const small = fitWorkbenchQuestion({ question: 'Explain', name: 'f', address: '0x1', code }, { context: 8192, name: 'Model' });
  assert.equal(small.trimmed, true);
  assert.ok(small.linesSent > 10 && small.linesSent < 4000, String(small.linesSent));
  assert.ok(small.tokens <= 8192 - small.budget, 'leaves room for the answer');
  assert.ok(JSON.parse(small.text).code.startsWith('1|   value_0 = '), 'line numbers count from the first line');
  assert.equal(JSON.parse(small.text).codeTruncated, true);
  assert.throws(() => fitWorkbenchQuestion({ question: 'q'.repeat(2000) + 'ق'.repeat(4000), code }, { context: 1024, name: 'Tiny' }), (error) => error instanceof ContextLimitError && /Tiny can read 1,024 tokens/.test(error.message));
});

test('line citations: [L12], ranges, lists and plain words, only real lines, at most 60', () => {
  assert.deepEqual(parseCitations('It sets a flag [L3] and loops over [L5-L7]. See also [L9, L11-12].', 20), [3, 5, 6, 7, 9, 11, 12]);
  assert.deepEqual(parseCitations('Lines 2 to 4 read the file; line 10 closes it.', 12), [2, 3, 4, 10]);
  assert.deepEqual(parseCitations('السطر 4 يقرأ الملف، والأسطر 6-7 تغلقه.', 10), [4, 6, 7]);
  assert.deepEqual(parseCitations('[L0] [L99] [L-3] line 1000', 50), [], 'out of range or not a line');
  assert.deepEqual(parseCitations('[L9-L2]', 20), [2, 3, 4, 5, 6, 7, 8, 9], 'a backwards range is turned around');
  assert.equal(parseCitations('[L1-L500]', 1000).length, 41, 'a range is at most 40 lines past its start');
  assert.equal(parseCitations(Array.from({ length: 100 }, (_, n) => '[L' + (n + 1) + ']').join(' '), 200).length, 60);
  assert.deepEqual(parseCitations(undefined, 10), []);
  assert.deepEqual(parseCitations('[L3]', undefined), []);
});

test('Full log entries carry numbers only: no request, question, answer or message text', () => {
  const item = { history: [
    { type: 'build', ok: true, builder: 'local-ai', startedAt: '2026-11-26T10:00:00.000Z', endedAt: '2026-11-26T10:01:00.000Z', tokensIn: 1200, tokensOut: 3400, estimated: true },
    { type: 'ask', ok: true, builder: 'local-ai', question: 'secret question', answer: 'an answer', tokensIn: 10, tokensOut: 20 },
    { type: 'change', ok: false, message: 'HTTP 500 sk-abcdefghijk', request: 'make it blue' },
    { type: 'refine', ok: true, round: 2, likeness: 87.4, version: 3, auto: true },
  ] };
  const log = detailHistory(item);
  assert.equal(log.length, 4);
  assert.deepEqual(log[0], { type: 'build', ok: true, startedAt: '2026-11-26T10:00:00.000Z', endedAt: '2026-11-26T10:01:00.000Z', tokensIn: 1200, tokensOut: 3400, estimated: true, builder: 'local-ai' });
  assert.deepEqual(log[3], { type: 'refine', ok: true, likeness: 87, round: 2, version: 3, auto: true });
  assert.doesNotMatch(JSON.stringify(log), /secret|an answer|blue|HTTP 500|sk-/);
});

// ── The main process, with stubbed Electron ──

const main = new URL('../main.mjs', import.meta.url);
const page = new URL('../index.html', import.meta.url).href;
const mainSource = await readFile(main, 'utf8');
// A stand-in REA: decompile-all copies the fixture into --output (refusing an existing folder without --resume,
// as REA does), logs its arguments, and prints a manifest. Anything else is refused.
// The panels' commands print the trimmed real samples in fixtures/workbench-rea/ (a slow.flag file beside the calls log
// makes them wait, so a test can see the job running and stop it).
const samples = fileURLToPath(new URL('./fixtures/workbench-rea/', import.meta.url));
const fakeRea = (calls, source) => `import { appendFileSync, cpSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
const args = process.argv.slice(2);
appendFileSync(${JSON.stringify(calls)}, JSON.stringify(args) + '\\n');
const fail = (message) => { process.stdout.write(JSON.stringify({ error: 'Analysis failed', code: 'invalid_request', message })); process.exit(1); };
const sample = (name) => JSON.parse(readFileSync(join(${JSON.stringify(samples)}, name + '.json'), 'utf8'));
const panels = { search: 'search-strings', 'inspect-pe-imports': 'inspect-pe-imports', 'address-to-file-offset': 'address-to-file-offset', 'procedure-references': 'procedure-references' };
if (panels[args[0]]) {
  if (existsSync(join(dirname(${JSON.stringify(calls)}), 'slow.flag'))) await new Promise((done) => setTimeout(done, 20000));
  let json;
  if (args[0] === 'procedure-references') {
    // The real sample, pointed at functions of the fixture: caller 0x140001008, callee 0x140001260.
    json = sample('procedure-references-' + args[4]);
    json.normalized_result.procedure.address = args[2];
    for (const ref of json.normalized_result.references) {
      if (args[4] === 'incoming' && ref.source_procedure) ref.source_procedure.address = '0x140001008';
      if (args[4] === 'outgoing' && ref.target_procedure && ref.kind.call) ref.target_procedure.address = '0x140001260';
    }
  } else json = sample(panels[args[0]]);
  if (args[0] === 'address-to-file-offset') json.normalized_result = { address: args[2], file_offset: 3 };
  if (args[0] === 'search') json.normalized_result.push({ address: '0x14002b210', value: 'demo text', string: { encoding: 'UTF-16', byte_length: 20 } });
  process.stdout.write(JSON.stringify(json));
  process.exit(0);
}
if (args[0] !== 'decompile-all' || args[2] !== '--output') fail('not allowed');
const output = args[3];
const resume = args.includes('--resume');
if (!resume && existsSync(output)) fail('Output directory already exists.');
if (resume && !existsSync(output)) fail('Resume requires an existing export directory.');
if (!resume) cpSync(${JSON.stringify(source)}, output, { recursive: true });
process.stdout.write(JSON.stringify({ evidence_id: 'ev_test', normalized_result: { counts: { selected: 4, excluded: 0, requested: resume ? 0 : 4, written: resume ? 0 : 2, failed: resume ? 0 : 1, external: resume ? 0 : 1, skipped: resume ? 4 : 0, remaining: 0 } } }));
`;

async function withBackend(run) {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-advanced-'));
  const handlers = new Map();
  const sent = [];
  const asked = [];
  const contents = { setWindowOpenHandler() {}, on() {}, send: (channel, value) => sent.push([channel, value]), session: { setPermissionRequestHandler() {} } };
  // The program the native dialog "picks", and a stand-in REA in a folder TwinStudio is told about.
  const program = join(folder, 'demo.exe');
  await writeFile(program, Buffer.from('MZ demo program for the workbench test'));
  const rea = join(folder, 'rea');
  const calls = join(folder, 'rea-calls.jsonl');
  await mkdir(join(rea, 'scripts'), { recursive: true });
  await writeFile(join(rea, 'package.json'), JSON.stringify({ name: 'rea-agents', version: '6.9.0-test' }));
  await writeFile(join(rea, 'scripts', 'rea.mjs'), fakeRea(calls, fixture));
  await writeFile(join(folder, 'engines.json'), JSON.stringify({ reaPath: rea, tools: {} }));
  const originalFetch = globalThis.fetch;
  let ready;
  globalThis.twinStudioTestElectron = {
    app: { getPath: () => folder, getLocale: () => 'en-US', requestSingleInstanceLock: () => true, whenReady: () => Promise.resolve(), on() {}, quit() {} },
    ipcMain: { handle: (name, handler) => handlers.set(name, handler) },
    dialog: {
      showErrorBox: (_title, message) => { throw new Error(message); },
      showMessageBox: async (_window, options) => { asked.push(options); return { response: 1 }; },
      showOpenDialog: async () => ({ canceled: false, filePaths: [program] }),
    },
    safeStorage: { isAsyncEncryptionAvailable: async () => true, encryptStringAsync: async (text) => Buffer.from('sealed:' + text.length), decryptStringAsync: async () => ({ result: 'k' }) },
    session: { fromPartition: () => ({}) },
    nativeImage: { createFromBuffer: () => ({ isEmpty: () => true }) },
    BrowserWindow: class { constructor() { this.webContents = contents; } async loadFile() { ready(); } },
  };
  const adapter = 'data:text/javascript,' + encodeURIComponent('export const { app, ipcMain, dialog, BrowserWindow, safeStorage, session, nativeImage, shell } = globalThis.twinStudioTestElectron;') + '#' + encodeURIComponent(folder);
  const moduleSource = mainSource.replace("from 'electron'", "from '" + adapter + "'")
    .replace(/from '\.\/([^']+)'/g, (_match, file) => "from '" + new URL(file, main).href + "'")
    .replaceAll('import.meta.url', JSON.stringify(main.href));
  let bootCount = 0;
  const boot = async () => {
    const loaded = new Promise((resolve) => { ready = resolve; });
    await import('data:text/javascript,' + encodeURIComponent(moduleSource) + '#advanced-' + folder + '-' + bootCount++);
    await loaded;
  };
  const invoke = async (name, ...args) => handlers.get(name)({ sender: contents, senderFrame: { url: page } }, ...args);
  const posts = [];
  const network = { reply: () => Response.json({ choices: [{ message: { content: 'It fills an event descriptor [L4] and writes it with FUN_1400012dc on line 23. Lines 17-18 set sizes.' }, finish_reason: 'stop' }], usage: { prompt_tokens: 900, completion_tokens: 40 } }) };
  globalThis.fetch = async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    const method = input instanceof Request ? input.method : init?.method ?? 'GET';
    if (method === 'GET') return new Response('not found', { status: 404 });
    posts.push({ url, body: JSON.parse(init.body) });
    return network.reply();
  };
  const settled = async () => {
    for (let n = 0; n < 200; n++) {
      const last = sent.filter(([channel]) => channel === 'workbench-progress').at(-1)?.[1];
      if (last && last.state !== 'running') return last;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error('the workbench run did not end');
  };
  try {
    await boot();
    await run({ invoke, boot, folder, sent, asked, posts, program, calls, settled, network });
  } finally {
    globalThis.fetch = originalFetch;
    delete globalThis.twinStudioTestElectron;
    await rm(folder, { recursive: true, force: true });
  }
}
const readCalls = async (calls) => { try { return (await readFile(calls, 'utf8')).trim().split('\n').filter(Boolean).map((line) => JSON.parse(line)); } catch { return []; } };

test('uiMode is a preference: Simple by default, validated on save, kept in settings.json, and a bad saved value falls back', () => withBackend(async ({ invoke, boot, folder }) => {
  assert.equal((await invoke('preferences')).uiMode, 'simple');
  for (const uiMode of ['ADVANCED', 'expert', 1, null, true]) await assert.rejects(invoke('save-preferences', { uiMode }), /Choose Simple or Advanced/);
  assert.equal((await invoke('save-preferences', { uiMode: 'advanced' })).uiMode, 'advanced');
  assert.equal(JSON.parse(await readFile(join(folder, 'settings.json'), 'utf8')).uiMode, 'advanced');
  assert.equal((await invoke('save-preferences', { language: 'ar' })).uiMode, 'advanced', 'other saves keep it');
  await boot();
  assert.equal((await invoke('preferences')).uiMode, 'advanced');
  const saved = JSON.parse(await readFile(join(folder, 'settings.json'), 'utf8'));
  await writeFile(join(folder, 'settings.json'), JSON.stringify({ ...saved, uiMode: 'expert' }));
  await boot();
  const reread = await invoke('preferences');
  assert.equal(reread.uiMode, 'simple');
  assert.equal(reread.language, 'ar', 'the rest of the file is kept');
}));

test('the workbench: Advanced and a picked file first, the Full question, one decompile-all into the cache, list, code and a local AI', () => withBackend(async ({ invoke, boot, folder, sent, asked, posts, program, calls, settled }) => {
  await assert.rejects(invoke('workbench-open'), /part of Advanced mode/);
  await invoke('save-preferences', { uiMode: 'advanced' });
  await assert.rejects(invoke('workbench-open'), /Choose a program file first/);
  await assert.rejects(invoke('workbench-functions', '', 0, 300), /Open a program in the workbench first/);
  // A cloud AI, Automatic or an AI that is not saved is refused before anything else, and nothing is sent.
  for (const builder of ['cloud-openai', 'cloud-anthropic', 'automatic', 'local-ai']) await assert.rejects(invoke('workbench-ask', '0x140001008', 'What?', builder), /only a local or home-network AI/);
  await assert.rejects(invoke('workbench-ask', '0x140001008', '', 'cloud-openai'), /at most 2,000 characters/);
  assert.equal(posts.length, 0);
  assert.equal(await invoke('choose', 'file'), program);
  const opened = await invoke('workbench-open');
  assert.equal(opened.state, 'running');
  assert.equal(opened.name, 'demo.exe');
  assert.equal(asked.length, 1, 'the one-time Full confirmation');
  assert.match(asked[0].detail, /allowed to study/);
  assert.equal((await invoke('preferences')).deepConfirmed, true);
  const done = await settled();
  assert.equal(done.state, 'ready', JSON.stringify(done));
  assert.deepEqual([done.functions, done.done, done.total], [4, 2, 4]);
  const sha = createHash('sha256').update(await readFile(program)).digest('hex');
  const cache = join(folder, 'workbench', sha);
  assert.deepEqual(await readCalls(calls), [['decompile-all', program, '--output', cache, '--format', 'json']]);
  assert.equal(JSON.parse(await readFile(join(folder, 'workbench', sha + '.json'), 'utf8')).complete, true);
  // The Functions list, filtered and paged.
  const list = await invoke('workbench-functions', '', 0, 300);
  assert.deepEqual([list.total, list.matched, list.offset, list.state], [4, 4, 0, 'ready']);
  assert.deepEqual(list.items.map(({ name }) => name), ['FUN_140001008', 'FUN_140001094', 'FUN_140001260', 'GetProcAddress']);
  assert.equal((await invoke('workbench-functions', 'getproc', 0, 300)).matched, 1);
  await assert.rejects(invoke('workbench-functions', '', 0, 301), /at most 200 characters/);
  // The code, by address only: REA's header is gone; a path or an unknown address is refused.
  const code = await invoke('workbench-code', '0x140001008');
  assert.equal(code.name, 'FUN_140001008');
  assert.equal(code.size, 133);
  assert.match(code.code, /^\/\* WARNING: Function: __security_check_cookie/);
  assert.doesNotMatch(code.code, /rea decompile_all|analysis_profile/);
  assert.equal(code.lines, code.code.split('\n').length);
  for (const id of ['../settings.json', 'functions/0x140001008.c', join(folder, 'settings.json'), '0x1']) await assert.rejects(invoke('workbench-code', id), /not in this program's list/);
  const failedCode = await invoke('workbench-code', '0x140001260');
  assert.deepEqual([failedCode.code, failedCode.reason], ['', 'Ghidra could not decompile this function.']);
  await assert.rejects(invoke('workbench-ask', '0x140001260', 'Why?', 'cloud-openai'), /only a local or home-network AI/);
  // Ask the AI: a saved local AI. The system message carries the marker; the code goes with line numbers.
  const local = await invoke('save-builder-settings', { url: 'http://127.0.0.1:18999/v1', model: 'stand-in', contextTokens: '8192' });
  await assert.rejects(invoke('workbench-ask', '0x140001260', 'Why?', local.id), /no readable code/);
  const answer = await invoke('workbench-ask', '0x140001008', 'What does it do?', local.id);
  assert.equal(posts.length, 1);
  assert.equal(posts[0].url, 'http://127.0.0.1:18999/v1/chat/completions');
  const [system, user] = posts[0].body.messages;
  assert.ok(system.content.startsWith('TWINSTUDIO-WORKBENCH:'));
  const request = JSON.parse(user.content);
  assert.equal(request.question, 'What does it do?');
  assert.deepEqual(request.function, { name: 'FUN_140001008', address: '0x140001008' });
  assert.match(request.code, /^1\| \/\* WARNING/);
  assert.equal(request.code.split('\n').length, code.lines);
  assert.ok(Number.isInteger(posts[0].body.max_tokens));
  assert.deepEqual(answer.lines, [4, 17, 18, 23]);
  assert.match(answer.answer, /event descriptor/);
  assert.deepEqual([answer.tokensIn, answer.tokensOut, answer.estimated, answer.trimmed, answer.builder], [900, 40, undefined, false, local.id]);
  assert.ok(sent.some(([channel, list]) => channel === 'build-queue' && list.some((job) => job.id === 'workbench' && job.kind === 'ask')), 'it waits for a build slot like Just ask');
  // Reopening the same program is instant: no second REA run.
  await boot();
  await invoke('choose', 'file');
  const reopened = await invoke('workbench-open');
  assert.equal(reopened.state, 'ready');
  assert.equal(reopened.functions, 4);
  assert.equal((await readCalls(calls)).length, 1);
  // A run that did not finish continues with --resume.
  await unlink(join(folder, 'workbench', sha + '.json'));
  await boot();
  await invoke('choose', 'file');
  sent.length = 0;
  assert.equal((await invoke('workbench-open')).state, 'running');
  assert.equal((await settled()).state, 'ready');
  assert.deepEqual((await readCalls(calls)).at(-1), ['decompile-all', program, '--output', cache, '--resume', '--format', 'json']);
  assert.equal(await invoke('workbench-cancel'), false, 'nothing is running now');
}));

test('the workbench panels: Strings, Imports, Hex and Graph through REA, checked, cached, one job at a time, and Stop', () => withBackend(async ({ invoke, boot, folder, sent, posts, program, calls, settled }) => {
  const panelSettled = async () => {
    for (let n = 0; n < 400; n++) {
      const last = sent.filter(([channel]) => channel === 'workbench-panel-progress').at(-1)?.[1];
      if (last && last.state !== 'running') return last;
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    throw new Error('the panel job did not end');
  };
  await invoke('save-preferences', { uiMode: 'advanced' });
  await assert.rejects(invoke('workbench-panel', 'strings'), /Open a program in the workbench first/);
  await invoke('choose', 'file');
  await invoke('workbench-open');
  await settled();
  const cache = join(folder, 'workbench', createHash('sha256').update(await readFile(program)).digest('hex'));
  const before = (await readCalls(calls)).length;
  for (const kind of ['x', 'hex', '', undefined, { kind: 'strings' }]) await assert.rejects(invoke('workbench-panel', kind), /Choose Strings or Imports/);
  await assert.rejects(invoke('workbench-strings', '', 0, 300), /Load this list first/);
  await assert.rejects(invoke('workbench-imports', ''), /Load this list first/);
  // Strings: one REA search, then from the cache.
  assert.equal((await invoke('workbench-panel', 'strings')).state, 'running');
  assert.equal((await panelSettled()).state, 'ready');
  assert.deepEqual((await readCalls(calls)).at(-1), ['search', program, '--mode', 'regex', '--pattern', '.', '--kind', 'strings', '--format', 'json']);
  assert.equal((await invoke('workbench-panel', 'strings')).state, 'ready');
  const strings = await invoke('workbench-strings', '', 0, 300);
  assert.equal(strings.total, 12);
  const demo = strings.items.find((entry) => entry.text === 'demo text');
  assert.equal(demo.users, 1, 'its DAT_ label is in the code of 0x140001094');
  assert.equal((await invoke('workbench-strings', 'unknown exc', 0, 300)).matched, 1);
  const detail = await invoke('workbench-string', demo.id);
  assert.deepEqual(detail.users.items.map(({ id }) => id), ['0x140001094']);
  for (const args of [['x'.repeat(201), 0, 300], ['', -1, 300], ['', 0, 301], [5, 0, 300]]) await assert.rejects(invoke('workbench-strings', ...args), /at most 200 characters/);
  for (const id of ['../x', '0x1', 5, undefined]) await assert.rejects(invoke('workbench-string', id), /That string is not in this program's list/);
  assert.ok(JSON.parse(await readFile(join(cache, 'panels', 'strings.json'), 'utf8')).items.length === 12, 'kept in the cache folder');
  // Imports: the import table, no Ghidra.
  await invoke('workbench-panel', 'imports');
  assert.equal((await panelSettled()).state, 'ready');
  assert.deepEqual((await readCalls(calls)).at(-1), ['inspect-pe-imports', program, '--max-file-bytes', '536870912', '--format', 'json']);
  const imports = await invoke('workbench-imports', 'gdi32');
  assert.deepEqual([imports.matched, imports.libraries[0].name, imports.libraries[0].count], [4, 'GDI32.dll', 4]);
  assert.equal((await invoke('workbench-import', 'GDI32.dll!SetMapMode')).dll, 'GDI32.dll');
  for (const id of ['GDI32.dll!Nope', 5]) await assert.rejects(invoke('workbench-import', id), /That import is not in this program's list/);
  await assert.rejects(invoke('workbench-imports', 'x'.repeat(201)), /at most 200 characters/);
  // Hex: REA only when asked; the bytes read in main, inside the file.
  assert.deepEqual(await invoke('workbench-hex', '0x140001008', 0), { state: 'needed', id: '0x140001008' });
  assert.equal((await invoke('workbench-hex', '0x140001008', 0, true)).state, 'running');
  assert.equal((await panelSettled()).state, 'ready');
  assert.deepEqual((await readCalls(calls)).at(-1), ['address-to-file-offset', program, '0x140001008', '--format', 'json']);
  const bytes = await invoke('workbench-hex', '0x140001008', 0);
  const size = (await readFile(program)).length;
  assert.deepEqual([bytes.state, bytes.start, bytes.pages, bytes.total], ['ready', 3, 1, size - 3], 'the function is longer than the file: cut at its end');
  assert.equal(bytes.rows[0].offset, 3);
  assert.equal(bytes.rows[0].ascii, 'demo program for');
  assert.equal(bytes.rows.reduce((sum, row) => sum + row.hex.length, 0), size - 3);
  for (const page of [-1, 1, 1.5, 2 ** 40, '0']) await assert.rejects(invoke('workbench-hex', '0x140001008', page), /outside this program file/, String(page));
  await assert.rejects(invoke('workbench-hex', '0x140001008', 0, 'yes'), /outside this program file/);
  await assert.rejects(invoke('workbench-hex', '0x140040000', 0, true), /no bytes in the program file/, 'an external function');
  for (const id of ['../x', 'C:\\Windows\\win.ini', 5]) await assert.rejects(invoke('workbench-hex', id, 0), /not in this program's list/);
  // Graph: from the decompiled code first; Check with REA asks procedure-references both ways.
  const fromCode = await invoke('workbench-graph', '0x140001094');
  assert.deepEqual([fromCode.source, fromCode.center.id, fromCode.callers, fromCode.callees], ['code', '0x140001094', [], []]);
  await invoke('workbench-references', '0x140001094');
  assert.equal((await panelSettled()).state, 'ready');
  assert.deepEqual((await readCalls(calls)).slice(-2), [
    ['procedure-references', program, '0x140001094', '--direction', 'incoming', '--format', 'json'],
    ['procedure-references', program, '0x140001094', '--direction', 'outgoing', '--format', 'json'],
  ]);
  const exact = await invoke('workbench-graph', '0x140001094');
  assert.deepEqual([exact.source, exact.callers.map(({ id }) => id), exact.callees.map(({ id }) => id)], ['rea', ['0x140001008'], ['0x140001260']]);
  for (const id of ['../x', '0x1', undefined]) { await assert.rejects(invoke('workbench-graph', id), /not in this program's list/); await assert.rejects(invoke('workbench-references', id), /not in this program's list/); }
  // One REA job at a time; Stop ends it and keeps nothing.
  await writeFile(join(folder, 'slow.flag'), '1');
  assert.equal((await invoke('workbench-references', '0x140001008')).state, 'running');
  await assert.rejects(invoke('workbench-hex', '0x140001094', 0, true), /busy with REA/);
  await assert.rejects(invoke('workbench-open'), /busy with REA/);
  for (let n = 0; n < 200 && (await readCalls(calls)).length - before < 6; n++) await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(await invoke('workbench-cancel'), true);
  assert.equal((await panelSettled()).state, 'canceled');
  await unlink(join(folder, 'slow.flag'));
  assert.equal((await invoke('workbench-graph', '0x140001008')).source, 'code', 'nothing was kept');
  const runs = (await readCalls(calls)).length;
  assert.equal(runs - before, 6, 'search, imports, one offset, two references, and the stopped one');
  // Reopening is instant: every panel comes from the cache folder, no REA run.
  await boot();
  await invoke('choose', 'file');
  assert.equal((await invoke('workbench-open')).state, 'ready');
  assert.equal((await invoke('workbench-panel', 'strings')).state, 'ready');
  assert.equal((await invoke('workbench-panel', 'imports')).state, 'ready');
  assert.equal((await invoke('workbench-strings', '', 0, 300)).total, 12);
  assert.equal((await invoke('workbench-hex', '0x140001008', 0)).state, 'ready');
  assert.equal((await invoke('workbench-graph', '0x140001094')).source, 'rea');
  assert.equal((await readCalls(calls)).length, runs);
  // Ask the AI with the selected string: looked up in the list, sent to the same local AI only.
  const local = await invoke('save-builder-settings', { url: 'http://127.0.0.1:18999/v1', model: 'stand-in', contextTokens: '8192' });
  await invoke('workbench-ask', '0x140001094', 'Where is this text used?', local.id, { kind: 'string', id: '0x14002b210' });
  assert.deepEqual(JSON.parse(posts.at(-1).body.messages[1].content).selected, { kind: 'string', address: '0x14002b210', text: 'demo text' });
  await invoke('workbench-ask', '0x140001094', 'And this?', local.id, { kind: 'import', id: 'GDI32.dll!SetMapMode' });
  assert.deepEqual(JSON.parse(posts.at(-1).body.messages[1].content).selected, { kind: 'import', library: 'GDI32.dll', name: 'SetMapMode' });
  for (const selected of [{ kind: 'string', id: '0x14002b210', extra: 1 }, { kind: 'file', id: 'C:\\x' }, 'string', [], { kind: 'string' }]) {
    await assert.rejects(invoke('workbench-ask', '0x140001094', 'Q?', local.id, selected), /Choose a string or an import from this program/, JSON.stringify(selected));
  }
  await assert.rejects(invoke('workbench-ask', '0x140001094', 'Q?', local.id, { kind: 'string', id: '0x1' }), /That string is not in this program's list/);
  await assert.rejects(invoke('workbench-ask', '0x140001094', 'Q?', 'cloud-openai', { kind: 'string', id: '0x14002b210' }), /only a local or home-network AI/);
  assert.equal(posts.length, 2);
}));

test('Full log: every stored step of a project, numbers only, by project id', () => withBackend(async ({ invoke }) => {
  const item = await invoke('save', { name: 'Log test', prompt: 'A small page.', mode: 'create', kind: 'website', builder: 'automatic' });
  const log = await invoke('project-log', item.id);
  assert.ok(log.length >= 1);
  assert.equal(log.at(-1).type, 'build');
  assert.ok(log.every((entry) => !('question' in entry) && !('answer' in entry) && !('message' in entry) && !('request' in entry)));
  for (const id of ['../x', 42, undefined, '00000000-0000-4000-8000-000000000000']) await assert.rejects(invoke('project-log', id), /no longer in your saved list/);
}));

test('the window: the switch beside Skimmed / Full with its card, Settings → General, Advanced-only extras, and the preload calls', async () => {
  const html = await read('../index.html');
  const bar = html.slice(html.indexOf('<header class="topbar'), html.indexOf('</header>'));
  assert.ok(bar.indexOf('id="study-default"') < bar.indexOf('id="ui-mode"') && bar.indexOf('id="ui-mode"') < bar.indexOf('topbar-space'), 'next to Skimmed / Full');
  assert.match(bar, /id="ui-mode-toggle" role="switch"[^>]*aria-describedby="ui-mode-card"/);
  assert.match(bar, /id="ui-mode-card" role="tooltip"[\s\S]*ui\.card\.simple[\s\S]*ui\.card\.advanced/);
  const general = html.slice(html.indexOf('<section id="general"'), html.indexOf('</section>', html.indexOf('<section id="general"')));
  assert.match(general, /<select id="ui-mode-setting"[\s\S]*value="simple"[\s\S]*value="advanced"/);
  for (const id of ['project-details', 'workbench-offer']) assert.match(html, new RegExp('id="' + id + '" class="[^"]*advanced-only'));
  assert.match(html, /id="workbench-code" class="wb-code" dir="ltr"/, 'code stays left to right');
  const css = await read('../studio.css');
  assert.match(css, /body:not\(\[data-ui-mode=advanced\]\) \.advanced-only \{ display:none !important; \}/);
  const script = await read('../studio.js');
  assert.match(script, /document\.body\.dataset\.uiMode = ui/);
  assert.match(script, /el\('shortcut-button'\)\.hidden = ui === 'advanced'/, 'Advanced hides the Shortcuts button');
  assert.match(script, /if \(shortcuts\.shortcutQuery\(el\('change-input'\)\.value\) !== undefined\) openShortcuts\('slash'\)/, 'typing / still opens the list');
  assert.doesNotMatch(script, /innerHTML|outerHTML|insertAdjacentHTML|\beval\(|new Function\(|\.style\./);
  assert.match(script, /const workbenchAis = \(\) => localBuilders\.filter/, 'the picker lists local AIs only');
  const preload = await read('../preload.cjs');
  for (const channel of ['workbench-open', 'workbench-status', 'workbench-cancel', 'workbench-functions', 'workbench-code', 'workbench-ask', 'project-log']) assert.match(preload, new RegExp("'" + channel + "'"));
  const source = await read('../main.mjs');
  assert.equal(source.match(/ipcMain\.handle/g).length, 1, 'one sender-checked handle()');
  for (const channel of ['workbench-open', 'workbench-status', 'workbench-cancel', 'workbench-functions', 'workbench-code', 'workbench-ask', 'project-log']) assert.match(source, new RegExp("handle\\('" + channel + "'"));
  assert.match(await read('../package-windows.mjs'), /'workbench\.mjs'/);
  // The panels beside Readable code: tabs, a left-to-right hex view, the graph drawn with createElementNS, and the calls.
  const tabs = html.slice(html.indexOf('class="wb-tabs" role="tablist"'), html.indexOf('</div>', html.indexOf('class="wb-tabs" role="tablist"')));
  assert.deepEqual([...tabs.matchAll(/id="workbench-tab-(\w+)" aria-controls="workbench-panel-(\w+)"/g)].filter(([, tab, panel]) => tab === panel).map(([, tab]) => tab), ['code', 'strings', 'imports', 'hex', 'graph']);
  for (const tab of ['strings', 'imports', 'hex', 'graph']) assert.match(html, new RegExp('id="workbench-panel-' + tab + '" class="wb-panel" role="tabpanel" aria-labelledby="workbench-tab-' + tab + '" hidden'));
  assert.match(html, /id="workbench-hex" class="wb-hex" dir="ltr"/, 'hex stays left to right');
  assert.match(css, /\.wb-hex \{[^}]*var\(--mono\)[^}]*direction:ltr/);
  assert.match(script, /createElementNS\(svgNS, tag\)/);
  assert.match(script, /const rtl = I18N\.dir === 'rtl';/, 'the graph mirrors in Arabic');
  for (const channel of ['workbench-panel', 'workbench-panel-status', 'workbench-strings', 'workbench-string', 'workbench-imports', 'workbench-import', 'workbench-hex', 'workbench-graph', 'workbench-references']) {
    assert.match(preload, new RegExp("'" + channel + "'"), channel);
    assert.match(source, new RegExp("handle\\('" + channel + "'"), channel);
  }
  assert.match(preload, /'workbench-panel-progress'/);
  assert.match(await read('../package-windows.mjs'), /'workbench-panels\.mjs'/);
  // Every message the new module throws has an English catalogue entry, so the window can translate it.
  const en = JSON.parse(await read('../assets/i18n/en.json'));
  const english = new Set(Object.entries(en).filter(([key]) => key.startsWith('error.')).map(([, text]) => text));
  const thrown = [...(await read('../workbench.mjs')).matchAll(/new Error\('((?:[^'\\]|\\.)+)'\)/g)].map(([, text]) => text.replace(/\\'/g, "'"));
  assert.ok(thrown.length >= 5);
  assert.deepEqual(thrown.filter((text) => !english.has(text)), []);
});

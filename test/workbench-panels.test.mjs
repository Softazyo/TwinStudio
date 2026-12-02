// The workbench panels' pure logic: the REA allow-list for Strings, Imports, Hex and Graph, parsing REA's real JSON
// (small trimmed samples from REA 6.10.1 runs on notepad.exe in test/fixtures/workbench-rea/), the code index, the
// graph's node limit, the hex reader's bounds, and the panels' text in all 18 catalogues. No REA, no Ghidra.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { isPanelArguments, isWorkbenchArguments, panelArguments, panelCommands, runPanelCommand } from '../rea-run.mjs';
import {
  askContext, buildCodeIndex, cachedImports, cachedStrings, callersOf, filterImports, filterStrings, findImport, findString, functionRows, graphSide, graphView,
  hexPage, hexRange, hexRows, importUsers, indexFits, parseFileOffset, parseImports, parseReferences, parseStrings, stringUsers,
} from '../workbench-panels.mjs';
import { fitWorkbenchQuestion } from '../workbench.mjs';

const sample = async (name) => JSON.parse(await readFile(new URL('./fixtures/workbench-rea/' + name + '.json', import.meta.url), 'utf8'));
const target = 'C:\\Windows\\System32\\notepad.exe';

test('the panels\' REA allow-list: four commands with fixed arguments, nothing free-form', () => {
  assert.deepEqual(panelCommands, { strings: 'search', imports: 'inspect-pe-imports', offset: 'address-to-file-offset', references: 'procedure-references' });
  const good = [
    panelArguments('strings', target),
    panelArguments('imports', target),
    panelArguments('offset', target, '0x140001094'),
    panelArguments('references', target, '0x140001094', 'incoming'),
    panelArguments('references', target, 'ram:0x1000', 'outgoing'),
  ];
  assert.deepEqual(good[0], ['search', target, '--mode', 'regex', '--pattern', '.', '--kind', 'strings', '--format', 'json']);
  assert.deepEqual(good[1], ['inspect-pe-imports', target, '--max-file-bytes', '536870912', '--format', 'json']);
  assert.deepEqual(good[2], ['address-to-file-offset', target, '0x140001094', '--format', 'json']);
  assert.deepEqual(good[3], ['procedure-references', target, '0x140001094', '--direction', 'incoming', '--format', 'json']);
  for (const args of good) { assert.equal(isPanelArguments(args), true, args.join(' ')); assert.equal(isWorkbenchArguments(args), false, 'not a decompile-all shape'); }
  for (const bad of [
    ['search', target, '--mode', 'regex', '--pattern', 'secret', '--kind', 'strings', '--format', 'json'],
    ['search', target, '--mode', 'regex', '--pattern', '.', '--kind', 'procedures', '--format', 'json'],
    ['search', target, '--mode', 'regex', '--pattern', '.', '--kind', 'strings', '--format', 'json', '--snapshot', 'C:\\x'],
    ['inspect-pe-imports', target, '--max-file-bytes', '999999999999', '--format', 'json'],
    ['address-to-file-offset', target, '--help', '--format', 'json'],
    ['address-to-file-offset', target, '0x1', '--format', 'md'],
    ['address-to-file-offset', target, '0x1', '--provider', 'ghidra', '--format', 'json'],
    ['procedure-references', target, '0x1', '--direction', 'both', '--format', 'json'],
    ['procedure-references', target, '0x1', '--direction', 'incoming', '--detail', 'summary', '--evidence_output', 'C:\\x', '--format', 'json'],
    ['procedure-references', '--help', '0x1', '--direction', 'incoming', '--format', 'json'],
    ['read-bytes', target, '0x1', '--length', '4096', '--format', 'json'],
    ['xrefs', target, '0x1', '--format', 'json'],
    ['decompile-all', target, '--output', 'C:\\x', '--format', 'json'],
    ['search', 'C:\\a\0b', '--mode', 'regex', '--pattern', '.', '--kind', 'strings', '--format', 'json'],
    'search notepad.exe', undefined, [1, 2],
  ]) assert.equal(isPanelArguments(bad), false, JSON.stringify(bad));
  assert.throws(() => panelArguments('strings', '-x'), /Choose a file or folder first/);
  assert.throws(() => panelArguments('offset', target, '-0x1'), /not allowed/);
  assert.throws(() => panelArguments('offset', target, 'C:\\Windows'), /not allowed/);
  assert.throws(() => panelArguments('references', target, '0x1', 'both'), /not allowed/);
  assert.throws(() => panelArguments('read-bytes', target, '0x1'), /not allowed/);
});

test('runPanelCommand spawns only allowed arguments and reports REA\'s own message', async () => {
  const seen = [];
  const ok = await runPanelCommand({ script: 'C:\\rea\\scripts\\rea.mjs', kind: 'offset', target, address: '0x140001094', spawnFn: async (options) => { seen.push(options); return { code: 0, json: await sample('address-to-file-offset') }; } });
  assert.equal(ok.ok, true);
  assert.deepEqual(seen[0].args, ['address-to-file-offset', target, '0x140001094', '--format', 'json']);
  assert.ok(seen[0].timeout >= 10 * 60 * 1000, 'Ghidra needs minutes');
  const failed = await runPanelCommand({ script: 's', kind: 'strings', target, spawnFn: async () => ({ code: 1, json: { code: 'unsupported_target', message: 'Managed targets are unsupported.', remediation: { action: 'Use inspect-managed-members.' } } }) });
  assert.deepEqual(failed, { ok: false, error: { code: 'unsupported_target', message: 'Managed targets are unsupported. Use inspect-managed-members.' } });
  await assert.rejects(runPanelCommand({ script: 's', kind: 'references', target, address: '0x1', direction: 'sideways', spawnFn: async () => { throw new Error('must not run'); } }), /not allowed/);
});

test('strings from REA\'s search JSON: address, text, encoding, bytes; junk and control characters left out', async () => {
  const json = await sample('search-strings');
  const strings = parseStrings(json);
  assert.equal(strings.length, json.normalized_result.length);
  assert.deepEqual(strings[0], { id: '0x14002a7c0', address: '0x14002a7c0', text: 'Unknown exception', encoding: 'US-ASCII', bytes: 18 });
  assert.ok(strings.some((entry) => entry.encoding === 'UTF-16'));
  assert.ok(strings.some((entry) => entry.text.length > 300), 'a long string is kept whole');
  const junk = parseStrings({ normalized_result: [{ address: '0x2', value: 'line\none\u202e\u0007', string: { encoding: 'UTF-16', byte_length: 9 } }, { address: '../x', value: 'a' }, { address: '0x3', value: 5 }, null, { address: '0x1', value: 'first', string: { encoding: '<b>', byte_length: -1 } }, { address: '0x2', value: 'duplicate' }] });
  assert.deepEqual(junk, [{ id: '0x1', address: '0x1', text: 'first', encoding: '' }, { id: '0x2', address: '0x2', text: 'line\\none', encoding: 'UTF-16', bytes: 9 }]);
  assert.deepEqual(parseStrings({ code: 'x' }), []);
  assert.deepEqual(cachedStrings({ items: junk }), junk, 'the cache reads back the same, checked again');
  assert.equal(cachedStrings({ items: 'x' }), undefined);
  // Pages of 300, text clipped to 200 characters, filter by text or address.
  const many = Array.from({ length: 650 }, (_, n) => ({ id: '0x' + (0x1000 + n).toString(16), address: '0x' + (0x1000 + n).toString(16), text: (n % 5 ? 'text ' : 'Error ') + n + 'x'.repeat(n === 3 ? 400 : 0), encoding: 'US-ASCII' }));
  const first = filterStrings(many, '', 0, 300, () => 2);
  assert.deepEqual([first.total, first.matched, first.offset, first.items.length], [650, 650, 0, 300]);
  assert.equal(first.items[3].text.length, 200);
  assert.equal(first.items[3].clipped, true);
  assert.equal(first.items[0].users, 2);
  assert.equal(filterStrings(many, '', 9000, 300).offset, 600, 'past the end goes to the last page');
  assert.equal(filterStrings(many, 'error').matched, 130);
  assert.equal(filterStrings(many, '0x100a').matched, 1);
  for (const [filter, offset, limit] of [['x'.repeat(201), 0, 10], [7, 0, 10], ['', -1, 10], ['', 0, 301], ['', 0.5, 10], ['', '0', 10]]) assert.throws(() => filterStrings(many, filter, offset, limit), /at most 200 characters/);
  assert.equal(findString(many, '0x1001').text, 'text 1');
  for (const id of ['0x9', '../x', '', undefined, { id: '0x1001' }]) assert.throws(() => findString(many, id), /That string is not in this program's list/);
});

test('imports from inspect-pe-imports: grouped by DLL, delay-loaded marked, ordinals kept, filtered', async () => {
  const imports = parseImports(await sample('inspect-pe-imports'));
  assert.deepEqual(imports.libraries.map(({ name, delay, functions }) => [name, delay, functions.length]), [['GDI32.dll', false, 4], ['USER32.dll', false, 4], ['api-ms-win-crt-string-l1-1-0.dll', false, 3], ['ADVAPI32.dll', true, 2]]);
  assert.deepEqual(imports.libraries[0].functions[0], { id: 'GDI32.dll!SetMapMode', name: 'SetMapMode' });
  assert.equal(imports.count, 13);
  const ordinal = parseImports({ normalized_result: { imports: [{ name: 'WS2_32.dll', functions: [{ name: null, ordinal: 115 }, { name: 'bad "name"', ordinal: null }, { name: 'connect', ordinal: null }] }, { name: '..\\evil', functions: [{ name: 'x' }] }] } });
  assert.deepEqual(ordinal.libraries, [{ name: 'WS2_32.dll', delay: false, functions: [{ id: 'WS2_32.dll#115', name: '', ordinal: 115 }, { id: 'WS2_32.dll!connect', name: 'connect' }] }]);
  assert.deepEqual(cachedImports({ libraries: imports.libraries }), imports);
  const list = filterImports(imports, 'gdi32', () => 1);
  assert.deepEqual([list.matched, list.libraries.length, list.libraries[0].count, list.libraries[0].functions[0].users], [4, 1, 4, 1]);
  assert.equal(filterImports(imports, 'decryptfile').libraries[0].name, 'ADVAPI32.dll');
  assert.equal(filterImports(imports, 'nothing').libraries.length, 0);
  assert.deepEqual([filterImports(imports).total, filterImports(imports).dlls], [13, 4]);
  assert.throws(() => filterImports(imports, 'x'.repeat(201)), /at most 200 characters/);
  assert.equal(findImport(imports, 'ADVAPI32.dll!DecryptFileW').delay, true);
  for (const id of ['GDI32.dll!Nope', 'x'.repeat(500), 5, undefined]) assert.throws(() => findImport(imports, id), /That import is not in this program's list/);
});

test('file offsets and exact call references from REA\'s real JSON', async () => {
  assert.equal(parseFileOffset(await sample('address-to-file-offset'), '0x140001094'), 4244);
  assert.equal(parseFileOffset(await sample('address-to-file-offset'), '0x140001008'), undefined, 'the answer must be for the address asked');
  for (const value of [-1, 1.5, '4244', 2 ** 41, null]) assert.equal(parseFileOffset({ normalized_result: { address: '0x1', file_offset: value } }, '0x1'), undefined, String(value));
  // Call references only: jumps inside the function and data references are left out.
  assert.deepEqual(parseReferences(await sample('procedure-references-incoming'), 'incoming'), ['0x140023308', '0x14002346c']);
  assert.deepEqual(parseReferences(await sample('procedure-references-outgoing'), 'outgoing'), ['0x1400012dc', '0x1400019f0']);
  assert.equal(parseReferences(await sample('procedure-references-outgoing'), 'incoming'), undefined, 'the direction must match');
  assert.equal(parseReferences({ code: 'x' }, 'incoming'), undefined);
});

// A small program as Ghidra writes it: names with the address in them, imports as <DLL>::<name> externals.
const program = [
  { id: '0x1000', address: '0x1000', name: 'entry', status: 'written', file: 'functions/0x1000.c' },
  { id: '0x1100', address: '0x1100', name: 'FUN_00001100', status: 'written', file: 'functions/0x1100.c' },
  { id: '0x1200', address: '0x1200', name: 'show_error', status: 'written', file: 'functions/0x1200.c' },
  { id: '0x1300', address: '0x1300', name: 'FUN_00001300', status: 'failed' },
  { id: 'EXTERNAL:0x1', address: 'EXTERNAL:0x1', name: 'USER32.DLL::MessageBoxW', status: 'external' },
];
const code = {
  '0x1000': '// rea decompile_all\n// pseudocode: x\nvoid entry(void)\n{\n  FUN_00001100(0x00002000);\n  show_error(L"Notepad");\n  if (x) { FUN_00001300(); }\n  return;\n}\n',
  '0x1100': 'int FUN_00001100(int a)\n{\n  puts(s_Unknown_exception_00002000);\n  return show_error ( (wchar_t *)&DAT_00002100 );\n}\n',
  '0x1200': 'void show_error(wchar_t *text)\n{\n  MessageBoxW((HWND)0x0,text,L"Notepad",0);\n  show_error(text);\n}\n',
};

test('the code index: calls by name, strings by address label or literal, imports through Ghidra\'s externals', async () => {
  const index = await buildCodeIndex(program, async (entry) => code[entry.id]);
  assert.equal(indexFits(index, program), true);
  assert.equal(indexFits(index, program.slice(1)), false, 'a changed function list builds again');
  assert.deepEqual(index.calls['0x1000'].sort(), ['0x1100', '0x1200', '0x1300']);
  assert.deepEqual(index.calls['0x1200'], ['EXTERNAL:0x1'], 'a call to itself is not a callee; MessageBoxW is the external');
  const callers = callersOf(index);
  assert.deepEqual(callers.get('0x1200').sort(), ['0x1000', '0x1100']);
  assert.deepEqual(stringUsers(index, { address: '0x2000', text: 'Unknown exception' }).sort(), ['0x1000', '0x1100'], 's_..._<hex> and a 0x number');
  assert.deepEqual(stringUsers(index, { address: '0x2100', text: 'other' }), ['0x1100'], 'DAT_<hex>');
  assert.deepEqual(stringUsers(index, { address: '0x9999', text: 'Notepad' }).sort(), ['0x1000', '0x1200'], 'the same text as a literal');
  assert.deepEqual(stringUsers(index, { address: '0x9999', text: 'constructor' }), [], 'object keys are not strings');
  assert.deepEqual(importUsers(index, program, 'MessageBoxW', callers, 'user32.dll'), ['0x1200']);
  assert.deepEqual(importUsers(index, program, 'MessageBoxW', callers, 'KERNEL32.dll'), [], 'another DLL of the same name');
  assert.deepEqual(importUsers(index, program, '', callers), []);
  // A function that cannot be read is passed over; a cancel stops the build.
  const partial = await buildCodeIndex(program, async (entry) => { if (entry.id === '0x1100') throw new Error('gone'); return code[entry.id]; });
  assert.equal(partial.written, 2);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(buildCodeIndex(program, async () => '', { signal: controller.signal }), /canceled/);
  const rows = functionRows(program, ['0x1200', '0x1000', '0x9999'], 1);
  assert.deepEqual(rows, { items: [{ id: '0x1000', name: 'entry', address: '0x1000', status: 'written' }], more: 1 });
});

test('the graph: callers and callees, at most 30 a side with "+n more", unknown ids left out', () => {
  const functions = Array.from({ length: 80 }, (_, n) => ({ id: '0x' + (0x1000 + n * 16).toString(16), address: '0x' + (0x1000 + n * 16).toString(16), name: 'FUN_' + n, status: 'written' }));
  const center = functions[0].id;
  const view = graphView(functions, center, { callers: functions.slice(1, 46).map(({ id }) => id).concat(['0xdead', center]), callees: functions.slice(46, 50).map(({ id }) => id) });
  assert.equal(graphSide, 30);
  assert.equal(view.callers.length, 30);
  assert.equal(view.callersMore, 15);
  assert.deepEqual([view.callees.length, view.calleesMore], [4, 0]);
  assert.deepEqual(Object.keys(view.center).sort(), ['address', 'id', 'name', 'status']);
  assert.ok(!view.callers.some(({ id }) => id === center), 'the function itself is in the middle only');
  assert.deepEqual(graphView(functions, center, {}), { center: view.center, callers: [], callersMore: 0, callees: [], calleesMore: 0 });
  assert.equal(graphView(functions, center, { callers: functions.map(({ id }) => id) }, 5).callersMore, 74);
  for (const id of ['0x9', '../x', undefined]) assert.throws(() => graphView(functions, id), /not in this program's list/);
});

test('the hex reader stays inside the file: no negative offset, nothing past the end, at most 4 KB a page', () => {
  assert.equal(hexPage, 4096);
  assert.deepEqual(hexRange({ start: 0x494, length: 288, page: 0, size: 360448 }), { offset: 0x494, length: 288, page: 0, pages: 1, total: 288 });
  // A long function pages by 4 KB; the last page is what is left.
  assert.deepEqual(hexRange({ start: 100, length: 10000, page: 2, size: 1e6 }), { offset: 100 + 8192, length: 10000 - 8192, page: 2, pages: 3, total: 10000 });
  // Near the end of the file: never past it.
  assert.deepEqual(hexRange({ start: 990, length: 500, page: 0, size: 1000 }), { offset: 990, length: 10, page: 0, pages: 1, total: 10 });
  // Unknown size: one page.
  assert.equal(hexRange({ start: 0, page: 0, size: 1e6 }).length, 4096);
  const bad = [
    { start: -1, length: 10, page: 0, size: 100 },
    { start: 100, length: 10, page: 0, size: 100 },
    { start: 1e9, length: 10, page: 0, size: 100 },
    { start: 0, length: 10, page: -1, size: 100 },
    { start: 0, length: 10, page: 1, size: 100 },
    { start: 0, length: 2 ** 60, page: 5000, size: 100 },
    { start: 0, length: 10, page: 0.5, size: 100 },
    { start: '0', length: 10, page: 0, size: 100 },
    { start: 0, length: 10, page: 0, size: -5 },
    { start: 1.5, length: 10, page: 0, size: 100 },
  ];
  for (const range of bad) assert.throws(() => hexRange(range), /outside this program file/, JSON.stringify(range));
  const huge = hexRange({ start: 0, length: Number.MAX_SAFE_INTEGER, page: 0, size: 50000 });
  assert.deepEqual([huge.length, huge.pages, huge.total], [4096, 13, 50000], 'a huge length is cut to the file and to 4 KB a page');
  const rows = hexRows(Buffer.from('MZ\x90\x00Hello, world!\x7f\x00ABC', 'latin1'), 0x400);
  assert.deepEqual(rows[0], { offset: 0x400, hex: ['4d', '5a', '90', '00', '48', '65', '6c', '6c', '6f', '2c', '20', '77', '6f', '72', '6c', '64'], ascii: 'MZ..Hello, world' });
  assert.deepEqual(rows[1], { offset: 0x410, hex: ['21', '7f', '00', '41', '42', '43'], ascii: '!..ABC' });
});

test('Ask the AI can carry the selected string or import as data', () => {
  const string = askContext('string', { address: '0x2000', text: 'x'.repeat(5000) });
  assert.deepEqual([string.kind, string.address, string.text.length], ['string', '0x2000', 2000]);
  assert.deepEqual(askContext('import', { dll: 'WS2_32.dll', name: '', ordinal: 115 }), { kind: 'import', library: 'WS2_32.dll', name: '#115' });
  const fitted = fitWorkbenchQuestion({ question: 'Why?', name: 'f', address: '0x1', code: 'int a;', extra: string }, { context: 32768, name: 'M' });
  assert.equal(JSON.parse(fitted.text).selected.address, '0x2000');
  assert.match(fitted.instruction, /"selected"[^.]*data too/);
  assert.equal(JSON.parse(fitWorkbenchQuestion({ question: 'Why?', code: 'int a;' }, { context: 32768, name: 'M' }).text).selected, undefined);
});

const panelKeys = ['wb.tabs', 'wb.tab.code', 'wb.tab.strings', 'wb.tab.imports', 'wb.tab.hex', 'wb.tab.graph', 'wb.jobStop', 'wb.job.strings', 'wb.job.imports', 'wb.job.offset', 'wb.job.references', 'wb.job.failed', 'wb.job.canceled',
  'wb.strings.note', 'wb.strings.load', 'wb.strings.filter', 'wb.strings.none', 'wb.strings.empty', 'wb.strings.pick', 'wb.uses', 'wb.bytes', 'wb.usedBy', 'wb.usedByNone', 'wb.usersMore',
  'wb.imports.note', 'wb.imports.load', 'wb.imports.filter', 'wb.imports.summary', 'wb.imports.none', 'wb.imports.empty', 'wb.imports.lib', 'wb.imports.delay', 'wb.imports.ordinal', 'wb.calls', 'wb.imports.pick', 'wb.calledBy', 'wb.calledByNone',
  'wb.hex.note', 'wb.hex.load', 'wb.hex.label', 'wb.hex.pick', 'wb.hex.meta', 'wb.hex.offset', 'wb.hex.page',
  'wb.graph.note', 'wb.graph.exact', 'wb.graph.callers', 'wb.graph.callees', 'wb.graph.label', 'wb.graph.more', 'wb.graph.fromCode', 'wb.graph.fromRea', 'wb.graph.pick', 'wb.graph.noCallers', 'wb.graph.noCallees', 'wb.askSelected',
  'error.wbBusyRea', 'error.wbPanelKind', 'error.wbLoadList', 'error.wbString', 'error.wbImport', 'error.wbHexBounds', 'error.wbHexNone', 'error.wbContext'];
const codes = ['en', 'ar', 'de', 'ka', 'fr', 'it', 'ja', 'zh-CN', 'zh-TW', 'ru', 'ko', 'cs', 'es', 'vi', 'pt', 'tr', 'th', 'et'];

test('the panels\' text is in all 18 catalogues and translated; Arabic keeps Hex, REA and DLL in English', async () => {
  const catalogues = Object.fromEntries(await Promise.all(codes.map(async (code) => [code, JSON.parse(await readFile(new URL('../assets/i18n/' + code + '.json', import.meta.url), 'utf8'))])));
  const same = new Set(['wb.tab.hex']);
  for (const key of panelKeys) {
    for (const code of codes) assert.ok(typeof catalogues[code][key] === 'string' && catalogues[code][key].trim(), code + ' ' + key);
    if (!same.has(key)) assert.notEqual(catalogues.ar[key], catalogues.en[key], 'ar ' + key + ' is translated');
  }
  assert.equal(catalogues.ar['wb.tab.hex'], 'Hex');
  assert.equal(catalogues.ar['wb.tab.strings'], 'النصوص');
  assert.match(catalogues.ar['wb.imports.note'], /DLL/);
  assert.match(catalogues.ar['wb.strings.load'], /REA/);
  assert.match(catalogues.ar['error.wbBusyRea'], /منضدة العمل/);
  // Every message the panels module throws has its English catalogue entry, so the window can translate it.
  const english = new Set(Object.entries(catalogues.en).filter(([key]) => key.startsWith('error.')).map(([, text]) => text));
  const source = await readFile(new URL('../workbench-panels.mjs', import.meta.url), 'utf8');
  const thrown = [...source.matchAll(/new Error\('((?:[^'\\]|\\.)+)'\)/g)].map(([, text]) => text.replace(/\\'/g, "'"));
  assert.ok(thrown.length >= 4);
  assert.deepEqual(thrown.filter((text) => !english.has(text)), []);
});

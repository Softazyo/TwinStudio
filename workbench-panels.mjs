// The workbench's read-only panels beside Readable code: Strings, Imports, Hex and Graph. Plain JavaScript without
// Electron, so it can be tested on its own. Everything here came from the program through REA (or from REA's own
// decompile-all output): it is cleaned text and numbers only, never HTML, and nothing in it is followed.
//
// Where the data comes from (REA 6.10.1, checked on notepad.exe):
//   Strings  rea search <program> --mode regex --pattern . --kind strings --format json
//            normalized_result: [{ address, value, string: { encoding, byte_length } }] (Ghidra-defined string data)
//   Imports  rea inspect-pe-imports <program> --max-file-bytes 536870912 --format json (reads the import table only)
//            normalized_result.imports / .delay_imports: [{ name: 'GDI32.dll', functions: [{ name | null, ordinal, hint }] }]
//   Hex      rea address-to-file-offset <program> <address> --format json gives the file offset of a function's start;
//            the bytes are then read from the file in main, never by the window.
//   Graph    the code index below; for one function REA's procedure-references can be asked for exact references.
// Every REA call opens the program in Ghidra again (a few minutes for notepad.exe), so each result is cached in
// <cache folder>\panels\ and never asked for twice.
//
// The code index: who uses what, read from the pseudo-C that decompile-all wrote. A function calls another when the
// other's name is followed by "(" in its code; it uses a string when its code names the string's address (Ghidra's
// s_..._<hex>, u_..._<hex>, DAT_<hex> labels or a 0x<hex> number) or holds the same text as a literal. Indirect calls
// and code Ghidra could not decompile are missed, so the panels say "found in the decompiled code".
import { cleanLine, displayCode, isAddress } from './workbench.mjs';

// ── The panels' cache files, inside the workbench cache folder ──
export const panelFolderName = 'panels';
export const panelFiles = Object.freeze({ strings: 'strings.json', imports: 'imports.json', index: 'code-index.json', offsets: 'offsets.json', references: 'references.json' });
export const panelKinds = Object.freeze(['strings', 'imports']);
export const isPanelKind = (value) => panelKinds.includes(value);

// ── Strings ──
export const stringLimit = 200000;
export const stringTextLimit = 65536;
export const stringClip = 200;
const unsafe = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f‎‏‪-‮⁦-⁩]/g;
// A string's text as shown in full: line breaks and tabs kept as \n, \r, \t escapes so one string is one line;
// control and direction characters removed.
export const stringText = (value) => String(value ?? '').replace(/\r/g, '\\r').replace(/\n/g, '\\n').replace(/\t/g, '\\t').replace(unsafe, '').slice(0, stringTextLimit);
const encodings = new Set(['US-ASCII', 'UTF-8', 'UTF-16', 'UTF-16LE', 'UTF-16BE', 'UTF-32', 'ISO-8859-1', 'windows-1252']);

// REA's search result as a clean list sorted by address, or [] when it is not REA's.
export function parseStrings(json) {
  const list = Array.isArray(json?.normalized_result) ? json.normalized_result : [];
  const seen = new Set();
  const out = [];
  for (const entry of list.slice(0, stringLimit)) {
    if (!entry || typeof entry !== 'object' || !isAddress(entry.address) || typeof entry.value !== 'string' || seen.has(entry.address)) continue;
    seen.add(entry.address);
    const text = stringText(entry.value);
    const encoding = typeof entry.string?.encoding === 'string' && encodings.has(entry.string.encoding) ? entry.string.encoding : '';
    const bytes = Number.isSafeInteger(entry.string?.byte_length) && entry.string.byte_length >= 0 ? entry.string.byte_length : undefined;
    out.push({ id: entry.address, address: entry.address, text, encoding, ...(bytes !== undefined ? { bytes } : {}) });
  }
  return out.sort(addressOrder);
}

// The cached list as TwinStudio wrote it ({ items }), checked again on reading.
export function cachedStrings(saved) {
  if (!Array.isArray(saved?.items)) return undefined;
  return parseStrings({ normalized_result: saved.items.map((entry) => ({ address: entry?.address, value: entry?.text, string: { encoding: entry?.encoding, byte_length: entry?.bytes } })) });
}

// ── Imports ──
export const importLimit = 20000;
const dllName = (value) => (typeof value === 'string' && /^[\w .+~$@()-]{1,120}$/.test(value) ? value : '');
const importName = (value) => (typeof value === 'string' && /^[\w?@$.:<>~,`'-]{1,300}$/.test(value) ? value : '');
// One import id: <dll>!<name>, or <dll>#<ordinal> for an import by number. The window names imports by this id only.
export const importId = (dll, name, ordinal) => (name ? dll + '!' + name : dll + '#' + ordinal);
// REA's import table as libraries with their functions, or { libraries: [] } when it is not REA's.
export function parseImports(json) {
  const result = json?.normalized_result;
  const libraries = [];
  const ids = new Set();
  let count = 0;
  for (const [delay, tables] of [[false, result?.imports], [true, result?.delay_imports]]) {
    for (const table of Array.isArray(tables) ? tables.slice(0, 512) : []) {
      const dll = dllName(table?.name);
      if (!dll) continue;
      const functions = [];
      for (const fn of Array.isArray(table.functions) ? table.functions : []) {
        if (count >= importLimit) break;
        const name = importName(fn?.name);
        const ordinal = Number.isSafeInteger(fn?.ordinal) && fn.ordinal >= 0 && fn.ordinal <= 0xffff ? fn.ordinal : undefined;
        if (!name && ordinal === undefined) continue;
        const id = importId(dll, name, ordinal);
        if (ids.has(id)) continue;
        ids.add(id);
        functions.push({ id, name, ...(ordinal !== undefined ? { ordinal } : {}) });
        count++;
      }
      libraries.push({ name: dll, delay, functions });
    }
  }
  return { libraries, count };
}

// The cached table as TwinStudio wrote it ({ libraries: [{ name, delay, functions: [{ name, ordinal }] }] }).
export function cachedImports(saved) {
  if (!Array.isArray(saved?.libraries)) return undefined;
  const imports = saved.libraries.filter((library) => library && typeof library === 'object').map((library) => ({ name: library.name, functions: library.functions }));
  const parsed = parseImports({ normalized_result: { imports: imports.filter((_, n) => saved.libraries[n].delay !== true), delay_imports: imports.filter((_, n) => saved.libraries[n].delay === true) } });
  return parsed;
}

// ── The code index ──
export const indexVersion = 1;
const callPattern = /([A-Za-z_~][\w:~$@?]*)\s*\(/g;
const labelPattern = /(?:\b0x|_)([0-9a-fA-F]{6,16})\b/g;
const literalPattern = /L?"((?:[^"\\\n]|\\.){3,300})"/g;
const unescapeLiteral = (text) => text.replace(/\\(.)/g, (_match, next) => ({ n: '\\n', r: '\\r', t: '\\t' }[next] ?? next));
const push = (map, key, value, limit = 5000) => {
  let list = map.get(key);
  if (!list) { list = []; map.set(key, list); }
  if (list.length < limit && list.at(-1) !== value) list.push(value);
};
// Builds the index from the function list and a reader of one function's code (async (entry) => text). Returns
// { version, functions, written, calls: { id: [ids] }, addresses: { '0x...': [ids] }, literals: { text: [ids] } }.
export async function buildCodeIndex(functions, readCode, { signal } = {}) {
  const list = Array.isArray(functions) ? functions : [];
  const byName = new Map();
  for (const entry of list) {
    if (!entry.name) continue;
    push(byName, entry.name, entry.id, 8);
    // Ghidra names an imported function <DLL>::<name> (GDI32.DLL::SetMapMode); its code calls it by the bare name.
    const bare = entry.status === 'external' ? entry.name.slice(entry.name.lastIndexOf('::') + 2) : '';
    if (bare && bare !== entry.name) push(byName, bare, entry.id, 8);
  }
  const calls = {};
  const addresses = new Map();
  const literals = new Map();
  let written = 0;
  for (const entry of list) {
    if (signal?.aborted) throw new Error('Inspection canceled.');
    if (entry.status !== 'written') continue;
    let text;
    try { text = await readCode(entry); } catch { continue; }
    written++;
    const { code } = displayCode(text);
    const callees = new Set();
    for (const [, name] of code.matchAll(callPattern)) for (const id of byName.get(name) ?? []) if (id !== entry.id) callees.add(id);
    if (callees.size) calls[entry.id] = [...callees].slice(0, 2000);
    const seen = new Set();
    for (const [, hex] of code.matchAll(labelPattern)) {
      const address = '0x' + hex.toLowerCase().replace(/^0+(?=.)/, '');
      if (!seen.has(address)) { seen.add(address); push(addresses, address, entry.id); }
    }
    const texts = new Set();
    for (const [, literal] of code.matchAll(literalPattern)) texts.add(unescapeLiteral(literal));
    for (const literal of texts) push(literals, literal, entry.id);
  }
  return { version: indexVersion, functions: list.length, written, calls, addresses: Object.fromEntries(addresses), literals: Object.fromEntries(literals) };
}
// A saved index is used while it matches the function list it was built from.
export const indexFits = (index, functions) => index?.version === indexVersion && Array.isArray(functions) && index.functions === functions.length
  && index.written === functions.filter((entry) => entry.status === 'written').length && index.calls && typeof index.calls === 'object';

// Callers of each function: the index turned around. Map id → [caller ids].
export function callersOf(index) {
  const callers = new Map();
  for (const [caller, callees] of Object.entries(index?.calls ?? {})) for (const callee of Array.isArray(callees) ? callees : []) push(callers, callee, caller, 100000);
  return callers;
}
// The functions that use a string: its address named in their code, or its text as a literal.
export function stringUsers(index, string) {
  const named = index?.addresses?.[string.address.toLowerCase()];
  const ids = new Set(Array.isArray(named) ? named : []);
  const same = string.text.length >= 3 && Object.hasOwn(index?.literals ?? {}, string.text) ? index.literals[string.text] : undefined;
  if (Array.isArray(same)) for (const id of same) ids.add(id);
  return [...ids];
}
// The functions that call an import: callers of the external function Ghidra made for it (<DLL>::<name>, the DLL
// name in any case), or of a function with the bare name when there is no such external one.
const namesOf = new WeakMap();
function functionNames(functions) {
  let names = namesOf.get(functions);
  if (names) return names;
  names = { full: new Map(), bare: new Map(), plain: new Map() };
  for (const entry of functions) {
    if (entry.status === 'external' && entry.name.includes('::')) {
      push(names.full, entry.name.toUpperCase(), entry.id, 100);
      push(names.bare, entry.name.slice(entry.name.lastIndexOf('::') + 2), entry.id, 100);
    }
    push(names.plain, entry.name, entry.id, 100);
  }
  namesOf.set(functions, names);
  return names;
}
export function importUsers(index, functions, name, callers = callersOf(index), dll = '') {
  if (!name || !Array.isArray(functions)) return [];
  const names = functionNames(functions);
  const targets = (dll ? names.full.get((dll + '::' + name).toUpperCase()) : names.bare.get(name)) ?? names.plain.get(name) ?? [];
  const ids = new Set();
  for (const target of targets) for (const id of callers.get(target) ?? []) ids.add(id);
  return [...ids];
}

// ── Lists: filter and pages ──
export const pageLimit = 300;
const filterError = 'Enter at most 200 characters to filter.';
function checkPage(filter, offset, limit) {
  if (filter !== undefined && (typeof filter !== 'string' || filter.length > 200)) throw new Error(filterError);
  const start = offset === undefined ? 0 : offset;
  const size = limit === undefined ? pageLimit : limit;
  if (!Number.isInteger(start) || start < 0 || start > stringLimit) throw new Error(filterError);
  if (!Number.isInteger(size) || size < 1 || size > pageLimit) throw new Error(filterError);
  return { query: (filter ?? '').trim().toLowerCase(), start, size };
}
// One page of the Strings list: the text clipped to 200 characters, with how many functions use it.
export function filterStrings(strings, filter, offset, limit, users = () => 0) {
  const list = Array.isArray(strings) ? strings : [];
  const { query, start, size } = checkPage(filter, offset, limit);
  const matched = query ? list.filter((entry) => entry.text.toLowerCase().includes(query) || entry.address.includes(query)) : list;
  const from = Math.min(start, Math.max(0, matched.length - 1 - ((matched.length - 1) % size)));
  return {
    total: list.length, matched: matched.length, offset: matched.length ? from : 0,
    items: matched.slice(from, from + size).map((entry) => ({ id: entry.id, address: entry.address, text: entry.text.slice(0, stringClip), clipped: entry.text.length > stringClip, encoding: entry.encoding, users: users(entry) })),
  };
}
// The Imports list, filtered by library or function name, grouped by library. At most 2,000 functions are sent.
export const importRowLimit = 2000;
export function filterImports(imports, filter, users = () => 0) {
  const { query } = checkPage(filter, 0, 1);
  const libraries = [];
  let matched = 0;
  let sent = 0;
  for (const library of imports?.libraries ?? []) {
    const whole = query && library.name.toLowerCase().includes(query);
    const functions = library.functions.filter((fn) => !query || whole || fn.name.toLowerCase().includes(query) || ('#' + fn.ordinal) === query);
    if (!functions.length && query) continue;
    matched += functions.length;
    const rows = functions.slice(0, Math.max(0, importRowLimit - sent)).map((fn) => ({ id: fn.id, name: fn.name, ...(fn.ordinal !== undefined ? { ordinal: fn.ordinal } : {}), users: users(fn, library) }));
    sent += rows.length;
    libraries.push({ name: library.name, delay: library.delay, count: library.functions.length, functions: rows, more: functions.length - rows.length });
  }
  return { libraries, total: imports?.count ?? 0, matched, dlls: imports?.libraries?.length ?? 0 };
}
export function findString(strings, id) {
  const entry = isAddress(id) && Array.isArray(strings) ? strings.find((item) => item.id === id) : undefined;
  if (!entry) throw new Error('That string is not in this program\'s list.');
  return entry;
}
export function findImport(imports, id) {
  let found;
  if (typeof id === 'string' && id.length <= 430) for (const library of imports?.libraries ?? []) {
    const fn = library.functions.find((item) => item.id === id);
    if (fn) { found = { ...fn, dll: library.name, delay: library.delay }; break; }
  }
  if (!found) throw new Error('That import is not in this program\'s list.');
  return found;
}
// Function ids as short rows for the window: id, name, address. At most limit, plus how many more there are.
export function functionRows(functions, ids, limit = 300) {
  const byId = new Map((functions ?? []).map((entry) => [entry.id, entry]));
  const known = [...new Set(ids)].filter((id) => byId.has(id)).map((id) => byId.get(id)).sort(addressOrder);
  return { items: known.slice(0, limit).map(({ id, name, address, status }) => ({ id, name, address, status })), more: Math.max(0, known.length - limit) };
}

// ── The graph ──
export const graphSide = 30;
// Callers on one side, callees on the other, at most 30 each, and how many more there are.
export function graphView(functions, id, { callees = [], callers = [] } = {}, limit = graphSide) {
  const byId = new Map((functions ?? []).map((entry) => [entry.id, entry]));
  const center = byId.get(id);
  if (!center) throw new Error('That function is not in this program\'s list.');
  const side = (ids) => {
    const known = [...new Set(ids)].filter((item) => byId.has(item) && item !== id).map((item) => byId.get(item)).sort(addressOrder);
    return { nodes: known.slice(0, limit).map(({ id: nodeId, name, address, status }) => ({ id: nodeId, name, address, status })), more: Math.max(0, known.length - limit) };
  };
  const left = side(callers);
  const right = side(callees);
  return { center: { id: center.id, name: center.name, address: center.address, status: center.status }, callers: left.nodes, callersMore: left.more, callees: right.nodes, calleesMore: right.more };
}

// ── REA's exact references for one function (procedure-references incoming / outgoing) ──
// normalized_result: { procedure: { address }, direction, references: [{ source_address, target_address,
// source_procedure: { address, name } | null, target_procedure: ... | null, kind: { call, flow, type, ... } }] }.
// Only call references count: incoming gives the callers (source_procedure), outgoing the callees
// (target_procedure). Jumps inside the function and data references are left out.
export function parseReferences(json, direction) {
  const result = json?.normalized_result;
  if (!result || result.direction !== direction || !Array.isArray(result.references)) return undefined;
  const self = isAddress(result.procedure?.address) ? result.procedure.address : '';
  const ids = new Set();
  for (const ref of result.references.slice(0, 50000)) {
    if (ref?.kind?.call !== true) continue;
    const address = (direction === 'incoming' ? ref.source_procedure : ref.target_procedure)?.address;
    if (isAddress(address) && address !== self) ids.add(address);
  }
  return [...ids];
}

// ── Hex ──
export const hexPage = 4096;
export const hexRow = 16;
export const fileOffsetLimit = 2 ** 40;
// REA's address-to-file-offset result: the file offset of the address, or undefined when the address has none (it is
// not backed by the file, such as an external function).
// normalized_result: { address: '0x140001094', file_offset: 4244 }.
export function parseFileOffset(json, address) {
  const result = json?.normalized_result;
  if (!result || (address !== undefined && result.address !== address)) return undefined;
  const value = result.file_offset;
  return Number.isSafeInteger(value) && value >= 0 && value < fileOffsetLimit ? value : undefined;
}
// The byte range of one page, checked against the file's size: never negative, never past the end, never more than
// 4 KB. start is the function's file offset; length its size (or undefined: up to 4 KB); page counts from 0.
export function hexRange({ start, length, page, size }) {
  const bad = () => { throw new Error('Those bytes are outside this program file.'); };
  if (!Number.isSafeInteger(size) || size < 0) bad();
  if (!Number.isSafeInteger(start) || start < 0 || start >= size) bad();
  if (!Number.isInteger(page) || page < 0 || page > 1e6) bad();
  const total = Math.min(Number.isSafeInteger(length) && length > 0 ? length : hexPage, size - start);
  const pages = Math.max(1, Math.ceil(total / hexPage));
  if (page >= pages) bad();
  const offset = start + page * hexPage;
  const count = Math.min(hexPage, start + total - offset);
  if (count <= 0 || offset < 0 || offset + count > size) bad();
  return { offset, length: count, page, pages, total };
}
// Rows of 16 bytes: the file offset, the bytes as two-digit hex, and printable ASCII (a dot for anything else).
export function hexRows(bytes, offset) {
  const rows = [];
  for (let at = 0; at < bytes.length; at += hexRow) {
    const chunk = [...bytes.subarray(at, at + hexRow)];
    rows.push({ offset: offset + at, hex: chunk.map((byte) => byte.toString(16).padStart(2, '0')), ascii: chunk.map((byte) => (byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : '.')).join('') });
  }
  return rows;
}

// ── Ask the AI: the selected string or import as extra context ──
export function askContext(kind, entry) {
  if (kind === 'string') return { kind, address: entry.address, text: entry.text.slice(0, 2000) };
  if (kind === 'import') return { kind, library: entry.dll, name: entry.name || '#' + entry.ordinal };
  return undefined;
}
export const isContextKind = (value) => value === 'string' || value === 'import';

function addressOrder(a, b) {
  const key = (address) => { const at = address.indexOf('0x'); return [address.slice(0, at), BigInt(address.slice(at))]; };
  const [spaceA, numberA] = key(a.address);
  const [spaceB, numberB] = key(b.address);
  if (spaceA !== spaceB) return spaceA < spaceB ? -1 : 1;
  return numberA < numberB ? -1 : numberA > numberB ? 1 : 0;
}
export const cleanName = (value) => cleanLine(value, 300);

import { createHash } from 'node:crypto';
import { open, readdir } from 'node:fs/promises';

async function readAt(file, size, offset) {
  const buffer = Buffer.alloc(size);
  const { bytesRead } = await file.read(buffer, 0, size, offset);
  return buffer.subarray(0, bytesRead);
}

function cleanName(bytes) {
  const text = bytes.toString('ascii').split('\0', 1)[0];
  return /^[a-zA-Z0-9._+-]+$/.test(text) ? text : null;
}

async function inspectPE(file, size, offset) {
  if (offset > size - 24) return;
  const coff = await readAt(file, 24, offset);
  if (coff.length !== 24 || coff.readUInt32LE() !== 0x4550) return;
  const machine = coff.readUInt16LE(4);
  const count = coff.readUInt16LE(6);
  const optionalSize = coff.readUInt16LE(20);
  const tableOffset = offset + 24 + optionalSize;
  const architecture = ({ 332: 'x86', 34404: 'x64', 43620: 'ARM64' })[machine] ?? 'Machine ' + machine;
  const layout = { sectionCount: count, sections: [], imports: [] };
  if (count > 96 || tableOffset + count * 40 > size) return { architecture, layout };
  const optional = await readAt(file, optionalSize, offset + 24);
  const table = await readAt(file, count * 40, tableOffset);
  if (table.length !== count * 40) return { architecture, layout };
  for (let i = 0; i < count; i++) {
    const section = table.subarray(i * 40, (i + 1) * 40);
    layout.sections.push({
      name: cleanName(section.subarray(0, 8)) ?? '(unnamed)',
      virtualSize: section.readUInt32LE(8), rva: section.readUInt32LE(12),
      bytes: section.readUInt32LE(16), offset: section.readUInt32LE(20),
    });
  }
  if (optional.length < 2) return { architecture, layout };
  const magic = optional.readUInt16LE();
  const directory = magic === 0x20b ? 112 : magic === 0x10b ? 96 : 0;
  if (!directory || optional.length < directory + 16 || optional.readUInt32LE(directory - 4) < 2) return { architecture, layout };
  const importRva = optional.readUInt32LE(directory + 8);
  const importBytes = optional.readUInt32LE(directory + 12);
  function locate(rva, needed) {
    for (const section of layout.sections) {
      const delta = rva - section.rva;
      if (delta >= 0 && delta + needed <= section.bytes && section.offset + delta + needed <= size) {
        return { offset: section.offset + delta, available: Math.min(section.bytes - delta, size - section.offset - delta) };
      }
    }
  }
  if (!importRva) return { architecture, layout };
  for (let delta = 0; delta + 20 <= Math.min(importBytes, 256 * 20); delta += 20) {
    const located = locate(importRva + delta, 20);
    if (!located) break;
    const entry = await readAt(file, 20, located.offset);
    if (entry.length !== 20) break;
    const nameRva = entry.readUInt32LE(12);
    if (!nameRva) break;
    const name = locate(nameRva, 1);
    if (!name) continue;
    const bytes = await readAt(file, Math.min(256, name.available), name.offset);
    const dll = bytes.includes(0) && cleanName(bytes);
    if (dll && !layout.imports.includes(dll)) layout.imports.push(dll);
  }
  return { architecture, layout };
}

export async function inspectFile(path) {
  const file = await open(path);
  try {
    const info = await file.stat();
    if (!info.isFile()) throw new Error('Choose a regular file.');
    const header = Buffer.alloc(64);
    const { bytesRead } = await file.read(header, 0, header.length, 0);
    let format = 'Unrecognized';
    let architecture;
    let layout;
    if (bytesRead >= 64 && header.toString('ascii', 0, 2) === 'MZ') {
      const result = await inspectPE(file, info.size, header.readUInt32LE(60));
      if (result) {
        format = 'Windows Portable Executable';
        ({ architecture, layout } = result);
      }
    } else if (bytesRead >= 16 && header.subarray(0, 4).equals(Buffer.from([127, 69, 76, 70]))) {
      format = 'ELF';
      architecture = ({ 1: '32-bit', 2: '64-bit' })[header[4]];
    } else if (bytesRead >= 4 && [0x04034b50, 0x06054b50, 0x08074b50].includes(header.readUInt32LE())) {
      format = 'ZIP container';
    }
    const hash = createHash('sha256');
    for await (const chunk of file.createReadStream({ start: 0, autoClose: false })) hash.update(chunk);
    return { path, bytes: info.size, format, architecture, layout, sha256: hash.digest('hex') };
  } finally { await file.close(); }
}

export async function inspectFolder(path) {
  const entries = await readdir(path, { withFileTypes: true });
  const relevant = entries.filter((entry) => !entry.isSymbolicLink());
  return {
    path, files: relevant.filter((entry) => entry.isFile()).length,
    folders: relevant.filter((entry) => entry.isDirectory()).length,
    entries: relevant.map((entry) => entry.name).sort().slice(0, 100),
    omitted: Math.max(0, relevant.length - 100),
  };
}

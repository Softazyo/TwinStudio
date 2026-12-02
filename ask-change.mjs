// Ask for a change, from the project page: the rules for a request and the waiting draft. Plain JavaScript, so it
// can be tested without Electron.
//
// Change it asks the project's AI for a complete new page. The page is not a version yet: it waits as the project's
// one draft until the owner keeps it (it becomes the next version and the one in use) or discards it (it is deleted).
// A draft lives in the project's own folder, projects\<id>\draft (or <folder>\twinstudio-projects\<id>\draft), so it
// survives a restart and studying the site again, and Delete project removes it with the rest of that folder:
//   draft\draft.json        the record below, plus the comparison of the new page when the project is comparable
//   draft\new\page.html     the new page, with shot-<width>.png (and capture.json, compare.json when compared):
//                           the same files as a version folder, so Keep moves this folder into versions\<n>
//   draft\old\shot-<width>.png  the page in use, photographed the same way, for the side-by-side review
// The brief keeps a copy of the record in its "draft" field, so the project list knows a draft waits.
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { changeRequestLimit, isChangeMode } from './build-project.mjs';
import { toolCalls } from './plugins.mjs';
import { agentIdSource, isModelName } from './agents.mjs';
import { godotCheckRecord } from './godot.mjs';

export { changeRequestLimit, isChangeMode };
export const draftSides = Object.freeze(['old', 'new']);
export const isDraftSide = (value) => draftSides.includes(value);
export const draftFolder = (projectHome) => join(projectHome, 'draft');
const widthsAllowed = [1440, 768, 390];
const builderPattern = new RegExp('^(?:local-ai(?::[0-9a-f-]{36})?|cloud-(?:openai|anthropic|gemini|nvidia|openrouter)|' + agentIdSource + ')$');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

// The owner's request: a string of 1 to 4,000 characters after trimming, without control characters.
export function checkChangeRequest(value) {
  const text = typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim() : '';
  if (!text || text.length > changeRequestLimit) throw new Error('Enter a request of 1 to 4,000 characters.');
  return text;
}

const count = (value) => (Number.isInteger(value) && value >= 0 && value < 1e10 ? value : undefined);
const score = (value) => (Number.isFinite(value) && value >= 0 && value <= 100 ? Math.round(value) : undefined);
const time = (value) => (typeof value === 'string' && value.length <= 40 && !Number.isNaN(Date.parse(value)) ? new Date(Date.parse(value)).toISOString() : undefined);

// The record of a draft, as stored in the brief and in draft.json: only these fields, each checked.
export function draftRecord(value) {
  if (!value || typeof value !== 'object' || typeof value.id !== 'string' || !uuid.test(value.id)) return undefined;
  const request = typeof value.request === 'string' ? value.request.slice(0, changeRequestLimit) : '';
  if (!request) return undefined;
  const record = { id: value.id, request };
  if (typeof value.builder === 'string' && builderPattern.test(value.builder)) record.builder = value.builder;
  for (const key of ['createdAt', 'startedAt', 'endedAt']) { const entry = time(value[key]); if (entry) record[key] = entry; }
  if (Number.isInteger(value.base) && value.base >= 1 && value.base <= 1e6) record.base = value.base;
  const widths = Array.isArray(value.widths) ? [...new Set(value.widths.filter((width) => widthsAllowed.includes(width)))] : [];
  if (widths.length) record.widths = widths.sort((a, b) => b - a);
  const tokensIn = count(value.tokensIn);
  const tokensOut = count(value.tokensOut);
  if (tokensIn !== undefined || tokensOut !== undefined) {
    Object.assign(record, { tokensIn: tokensIn ?? 0, tokensOut: tokensOut ?? 0 });
    if (value.estimated === true) record.estimated = true;
  }
  const before = score(value.oldLikeness);
  const after = score(value.newLikeness);
  if (before !== undefined) record.oldLikeness = before;
  if (after !== undefined) record.newLikeness = after;
  // The plugin tools the AI called for this change, names only (Settings → Plugins).
  const tools = toolCalls(value.tools);
  if (tools) record.tools = tools;
  // A coding agent's change is a folder of files (draft\new\site): how many files and bytes, and the model.
  if (value.tree === true) {
    record.tree = true;
    const files = count(value.files);
    const bytes = count(value.bytes);
    if (files !== undefined) record.files = files;
    if (bytes !== undefined) record.bytes = bytes;
    // A Godot game (godot.mjs), a Rust game (rust.mjs) an Unreal game (unreal.mjs) or a Unity game (unity.mjs): the engine and the result of
    // its check, errors included.
    if (value.engine === 'godot' || value.engine === 'rust' || value.engine === 'unreal' || value.engine === 'unity') {
      record.engine = value.engine;
      const check = godotCheckRecord(value[value.engine]);
      if (check) record[value.engine] = check;
    }
  }
  if (isModelName(value.model)) record.model = value.model;
  return record;
}

// What the window sees of a draft: the record and how long the AI took, never the page or a path.
export function publicDraft(value) {
  const record = draftRecord(value);
  if (!record) return undefined;
  const ms = record.startedAt && record.endedAt ? Date.parse(record.endedAt) - Date.parse(record.startedAt) : NaN;
  return { ...record, ...(Number.isFinite(ms) && ms >= 0 ? { ms } : {}) };
}

// draft.json, or undefined when it is missing, damaged or belongs to another draft.
export async function readDraft(folder, id) {
  let saved;
  try { saved = JSON.parse(await readFile(join(folder, 'draft.json'), 'utf8')); } catch { return undefined; }
  const record = draftRecord(saved);
  if (!record || (id !== undefined && record.id !== id)) return undefined;
  const comparison = saved.comparison && typeof saved.comparison === 'object' ? saved.comparison : undefined;
  return { record, comparison };
}

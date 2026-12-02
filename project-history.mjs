// The activity history of a project: what TwinStudio did for it and how long each step took. It is saved with the
// brief (the "history" field) and shown on the project page. An entry holds only the kind of step, its times, whether
// it worked, token counts, a likeness score, a round number, the AI's id and, for a step that stopped, the English
// error message (shown translated in the window). Never an API key, a request body, a prompt or page HTML.
//
// Entry: { type, startedAt?, endedAt?, ok, canceled?, stop?, tokensIn?, tokensOut?, estimated?, likeness?, round?,
//          builder?, model?, files?, message?, widths?, mode?, request?, question?, answer?, version?, kept?, qa?, decided?, auto?, derived?, tools? }
//   type      'study' | 'build' | 'compare' | 'refine' | 'change' | 'ask' | 'questions' | 'version' | 'check'
//   startedAt, endedAt  ISO times; a step without startedAt shows no duration (old projects)
//   ok        true when the step finished; false when it failed or was stopped
//   canceled  true when you stopped it (Cancel, or a declined cloud request); stop: 'declined' for the latter
//   tokensIn, tokensOut  as the AI reported them (usage); estimated: true when TwinStudio estimated them instead
//   likeness  0–100 (compare, refine); round 1–6 (refine); builder: 'automatic', 'local-ai…' or 'cloud-…'
//   widths, mode  for a study: the screenshot widths and Skimmed / Full
//   request   for a change: what the owner asked for (plain text, at most 2,000 characters); version: the version
//             it became when kept; kept: true when kept, false when discarded
//   question, answer  for Just ask: the question and the AI's answer, plain text, at most 2,000 characters each.
//             The answer is model output: the window shows it as text only.
//   qa, decided  for the builder's questions (Settings → Safety): the questions and the owner's answers, at most 3
//             pairs { question (at most 200 characters), answer? (at most 80; absent when the AI decides) };
//             decided: true when the owner let the AI decide all of them
//   auto      true for a compare or refine step that Auto mode ran by itself; version: for a refine round, the
//             version it made
//   version, from  for 'version' (Undo, or Use on the versions list): the version now in use and the one before it
//   derived   true for lines worked out from an old project that has no history yet; never stored
//   tools     for an ask or change: the plugin tools the AI called, at most 8 { plugin, tool, ok, declined? }, names
//             only (Settings → Plugins); never the arguments or the results
//   model, files  for a build, change or ask by a coding agent (builder 'agent-…'): the model name it used, and the
//             number of files in the project folder it left (never the files, their names or their contents)
//   check     a Godot game's check (godot.mjs): round 1-4; fix: true for the agent's fix run between two checks
//             (with its builder and model); a check that found errors is ok: false, with Godot's error text as
//             message (at most 400 characters here; the whole report stays with the version or the draft)

import { toolCalls } from './plugins.mjs';
import { agentIdSource, isModelName } from './agents.mjs';

export const historyLimit = 200;
export const historyShown = 60;
export const historyTypes = Object.freeze(['study', 'build', 'compare', 'refine', 'change', 'ask', 'questions', 'version', 'check']);
// Ask for a change: the request, question and answer kept with a step are clipped to this many characters.
export const historyTextLimit = 2000;
const builderPattern = new RegExp('^(?:automatic|local-ai(?::[0-9a-f-]{36})?|cloud-(?:openai|anthropic|gemini|nvidia|openrouter)|' + agentIdSource + ')$');
const stops = ['declined'];
const dayMs = 24 * 60 * 60 * 1000;

const count = (value) => (Number.isInteger(value) && value >= 0 && value < 1e10 ? value : undefined);
const time = (value) => (typeof value === 'string' && value.length <= 40 && !Number.isNaN(Date.parse(value)) ? new Date(Date.parse(value)).toISOString() : undefined);

// A message kept with a stopped step: plain text, at most 400 characters. Anything that looks like page markup or a
// key is cut out, so a message can never carry HTML or a secret even if a server put one in its error text.
export function historyMessage(value) {
  if (typeof value !== 'string') return undefined;
  let text = value.replace(/<!doctype[\s\S]*$/i, '').replace(/<(?:html|head|body|script|style)\b[\s\S]*$/i, '');
  text = text.replace(/\b(?:sk|pk|rk|key|nvapi|AIza)[-_][\w-]{6,}/g, '…').replace(/\bBearer\s+\S+/gi, 'Bearer …').replace(/[\u0000-\u0008\u000b-\u001f]/g, '');
  text = text.trim().slice(0, 400);
  return text || undefined;
}

// The owner's request or question, or the AI's answer: plain text without control characters, anything that looks
// like a key cut out, at most historyTextLimit characters. It may hold markup characters; it is never shown as HTML.
export function historyText(value) {
  if (typeof value !== 'string') return undefined;
  let text = value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '');
  text = text.replace(/\b(?:sk|pk|rk|key|nvapi|AIza)[-_][\w-]{6,}/g, '…').replace(/\bBearer\s+\S+/gi, 'Bearer …').trim();
  if (text.length > historyTextLimit) text = text.slice(0, historyTextLimit - 1) + '…';
  return text || undefined;
}

// A clean copy of one entry, or undefined when it is not a usable step.
export function historyEntry(value) {
  if (!value || typeof value !== 'object' || !historyTypes.includes(value.type)) return undefined;
  const entry = { type: value.type, ok: value.ok === true };
  const startedAt = time(value.startedAt);
  const endedAt = time(value.endedAt);
  if (endedAt) entry.endedAt = endedAt;
  // A start is kept only with an end after it and less than a day before it.
  if (startedAt && endedAt && Date.parse(endedAt) >= Date.parse(startedAt) && Date.parse(endedAt) - Date.parse(startedAt) < dayMs) entry.startedAt = startedAt;
  if (!entry.ok && value.canceled === true) entry.canceled = true;
  if (!entry.ok && stops.includes(value.stop)) entry.stop = value.stop;
  const tokensIn = count(value.tokensIn);
  const tokensOut = count(value.tokensOut);
  if (tokensIn !== undefined || tokensOut !== undefined) {
    entry.tokensIn = tokensIn ?? 0;
    entry.tokensOut = tokensOut ?? 0;
    if (value.estimated === true) entry.estimated = true;
  }
  if (Number.isFinite(value.likeness) && value.likeness >= 0 && value.likeness <= 100) entry.likeness = Math.round(value.likeness);
  if (value.type === 'refine' && Number.isInteger(value.round) && value.round >= 1 && value.round <= 6) entry.round = value.round;
  if (typeof value.builder === 'string' && builderPattern.test(value.builder)) entry.builder = value.builder;
  if (value.type === 'check') {
    if (Number.isInteger(value.round) && value.round >= 1 && value.round <= 4) entry.round = value.round;
    if (value.fix === true) entry.fix = true;
  }
  if (entry.builder?.startsWith('agent-') && ['build', 'change', 'ask', 'check'].includes(value.type)) {
    if (isModelName(value.model)) entry.model = value.model;
    if (Number.isInteger(value.files) && value.files >= 0 && value.files <= 1e6) entry.files = value.files;
  }
  if (!entry.ok) {
    const message = historyMessage(value.message);
    if (message) entry.message = message;
  }
  if (value.type === 'study') {
    if (Array.isArray(value.widths)) {
      const widths = [...new Set(value.widths.filter((width) => [1440, 768, 390].includes(width)))];
      if (widths.length) entry.widths = widths;
    }
    if (value.mode === 'clean' || value.mode === 'deep') entry.mode = value.mode;
  }
  if (value.type === 'change') {
    const request = historyText(value.request);
    if (request) entry.request = request;
    if (entry.ok && typeof value.kept === 'boolean') entry.kept = value.kept;
    if (entry.ok && value.kept === true && Number.isInteger(value.version) && value.version >= 1 && value.version <= 1e6) entry.version = value.version;
  }
  if (value.type === 'questions') {
    const qa = [];
    for (const pair of Array.isArray(value.qa) ? value.qa.slice(0, 3) : []) {
      const question = historyText(pair?.question)?.slice(0, 200);
      if (!question) continue;
      const answer = historyText(pair?.answer)?.slice(0, 80);
      qa.push(answer ? { question, answer } : { question });
    }
    if (qa.length) entry.qa = qa;
    if (entry.ok && value.decided === true) entry.decided = true;
  }
  if ((value.type === 'compare' || value.type === 'refine') && value.auto === true) entry.auto = true;
  if (value.type === 'refine' && Number.isInteger(value.version) && value.version >= 1 && value.version <= 1e6) entry.version = value.version;
  if (value.type === 'version' && entry.ok) {
    if (Number.isInteger(value.version) && value.version >= 1 && value.version <= 1e6) entry.version = value.version;
    if (Number.isInteger(value.from) && value.from >= 1 && value.from <= 1e6) entry.from = value.from;
  }
  if (value.type === 'ask' || value.type === 'change') {
    const tools = toolCalls(value.tools);
    if (tools) entry.tools = tools;
  }
  if (value.type === 'ask') {
    const question = historyText(value.question);
    if (question) entry.question = question;
    const answer = entry.ok ? historyText(value.answer) : undefined;
    if (answer) entry.answer = answer;
  }
  return entry;
}

const stored = (item) => (Array.isArray(item?.history) ? item.history.map(historyEntry).filter(Boolean) : []);

// Adds one step to the project's history and keeps the newest historyLimit. Returns the entry that was kept.
export function appendHistory(item, value) {
  const entry = historyEntry(value);
  if (!entry || !item || typeof item !== 'object') return undefined;
  const list = stored(item);
  list.push(entry);
  item.history = list.slice(-historyLimit);
  return entry;
}

const hasHtml = (item) => typeof item?.html === 'string' && item.html !== '';

// The steps of a project. One saved before TwinStudio kept a history gets the lines that can be worked out: its
// study, "Built", the likeness of the version in use, or the reason its build paused. None of them has a duration.
// A project whose history began after it was built keeps its older study and "Built" lines in front.
export function historyOf(item) {
  const list = stored(item);
  if (!item || typeof item !== 'object') return list;
  const older = derivedSteps(item).filter((entry) => !list.length || (entry.ok && ['study', 'build'].includes(entry.type) && !list.some((kept) => kept.type === entry.type)));
  return [...older.map((entry) => ({ ...entry, derived: true })), ...list];
}
function derivedSteps(item) {
  const derived = [];
  const study = item.study;
  if (item.kind === 'website' && study && typeof study === 'object') {
    derived.push(historyEntry({ type: 'study', ok: true, endedAt: study.captured, widths: study.widths, mode: study.mode }));
  }
  if (hasHtml(item)) {
    const versions = Array.isArray(item.versions) ? item.versions.filter((entry) => Number.isInteger(entry?.n)) : [];
    const first = versions.find((entry) => entry.n === 1) ?? versions[0];
    derived.push(historyEntry({ type: 'build', ok: true, builder: first?.builder ?? item.builder, endedAt: first?.createdAt ?? item.created }));
    const active = versions.find((entry) => entry.n === item.activeVersion) ?? versions.at(-1);
    if (Number.isFinite(active?.likeness)) derived.push(historyEntry({ type: 'compare', ok: true, likeness: active.likeness }));
  } else if (typeof item.buildError === 'string' && item.buildError) {
    derived.push(historyEntry({ type: 'build', ok: false, builder: item.builder, message: item.buildError, canceled: /canceled/i.test(item.buildError) }));
  }
  return derived.filter(Boolean);
}

// What the window gets: the newest historyShown steps.
export const publicHistory = (item) => historyOf(item).slice(-historyShown);

// Advanced mode's Full log: every stored step, numbers only. No request, question, answer or message text (those
// stay in What happened), and never a prompt, key or HTML.
const detailFields = ['type', 'ok', 'startedAt', 'endedAt', 'canceled', 'stop', 'tokensIn', 'tokensOut', 'estimated', 'likeness', 'round', 'builder', 'model', 'files', 'version', 'from', 'kept', 'auto', 'decided', 'widths', 'mode', 'derived', 'tools'];
export const detailEntry = (entry) => Object.fromEntries(detailFields.filter((key) => entry?.[key] !== undefined).map((key) => [key, entry[key]]));
export const detailHistory = (item) => historyOf(item).map(detailEntry);

export function stepMs(entry) {
  if (!entry?.startedAt || !entry.endedAt) return undefined;
  const ms = Date.parse(entry.endedAt) - Date.parse(entry.startedAt);
  return Number.isFinite(ms) && ms >= 0 ? ms : undefined;
}

// The AI cost of the steps. priceFor(builder) says what an AI costs: { free: true } for Automatic, local and
// home-network AIs; { in, out } in US dollars per million tokens for a cloud AI with prices entered in Settings;
// undefined for a cloud AI without them. Result: { kind: 'free' } | { kind: 'unknown' } | { kind: 'amount', amount, estimated }.
export function aiCost(entries, priceFor) {
  let paid = false;
  let known = true;
  let amount = 0;
  let estimated = false;
  let plan = false;
  for (const entry of Array.isArray(entries) ? entries : []) {
    // A coding agent that sent the project to the cloud is paid through the agent's own sign-in (a plan or an API
    // key) and reports no tokens, so it is neither free nor priced: { plan: true }.
    // A step you declined in the consent question sent nothing, so it does not count.
    if (entry?.builder?.startsWith('agent-')) {
      if (entry.stop !== 'declined' && priceFor(entry.builder, entry)?.plan === true) plan = true;
      continue;
    }
    const tokensIn = entry?.tokensIn ?? 0;
    const tokensOut = entry?.tokensOut ?? 0;
    if (!entry?.builder || (!tokensIn && !tokensOut)) continue;
    const price = priceFor(entry.builder);
    if (price?.free === true) continue;
    paid = true;
    if (!Number.isFinite(price?.in) || !Number.isFinite(price?.out)) { known = false; continue; }
    amount += (tokensIn * price.in + tokensOut * price.out) / 1e6;
    if (entry.estimated) estimated = true;
  }
  if (!paid) return plan ? { kind: 'plan' } : { kind: 'free' };
  if (!known) return { kind: 'unknown' };
  return { kind: 'amount', amount: Math.round(amount * 1e6) / 1e6, estimated };
}

// The four numbers on the project card, over the whole stored history.
//   ms: the sum of the step durations (steps without times add nothing); timed: how many steps had times
//   tokens: in + out over every step that has counts; estimated: true when any of them is an estimate
//   cost: aiCost()
export function projectStats(entries, priceFor) {
  let ms = 0;
  let timed = 0;
  let tokens = 0;
  let counted = 0;
  let estimated = false;
  for (const entry of Array.isArray(entries) ? entries : []) {
    const duration = stepMs(entry);
    if (duration !== undefined) { ms += duration; timed++; }
    if (entry.tokensIn !== undefined || entry.tokensOut !== undefined) {
      tokens += (entry.tokensIn ?? 0) + (entry.tokensOut ?? 0);
      counted++;
      if (entry.estimated) estimated = true;
    }
  }
  return { ms, timed, tokens: counted ? tokens : undefined, estimated, cost: aiCost(entries, priceFor) };
}

// Duplicate: a new project with the same brief and the page in use as its version 1. Copied: name (given), prompt,
// kind and platform fields, reference URL and notes, builder, tags, attached picture references, study mode and the
// visual-goal switch where it still applies. Not copied: the website study and its folder, other versions, their
// screenshots and scores, the history, any paused-build message, a cloud approval and waiting questions.
export function duplicateBrief(item, { id, name, now }) {
  const copy = {
    id, name, prompt: item.prompt, mode: item.mode, kind: item.kind, appPlatform: item.appPlatform, gamePlatform: item.gamePlatform,
    codeToolType: item.codeToolType, referenceUrl: item.referenceUrl ?? (typeof item.study?.url === 'string' ? item.study.url : undefined),
    target: item.target, builder: item.builder, tags: Array.isArray(item.tags) ? item.tags.filter((tag) => typeof tag === 'string') : [],
    images: Array.isArray(item.images) ? item.images.filter((image) => typeof image?.name === 'string').map(({ id: image, name: label, path }) => ({ id: image, name: label, path })) : [],
    studyMode: item.studyMode, created: now,
  };
  // A Godot game stays one (godot.mjs), and a Rust game (rust.mjs), an Unreal game (unreal.mjs) and a Unity game (unity.mjs) too.
  if (item.engine === 'godot') {
    copy.engine = 'godot';
    if (typeof item.godotVersion === 'string' && item.godotVersion) copy.godotVersion = item.godotVersion.slice(0, 40);
  }
  if (item.engine === 'rust' || item.engine === 'unreal' || item.engine === 'unity') copy.engine = item.engine;
  // The project's own Safety choices go with the copy; a cloud approval ("Always for this project"), waiting
  // questions and the owner's answers do not.
  if (item.questions === 'ask' || item.questions === 'decide') copy.questions = item.questions;
  if (typeof item.autoMode === 'boolean') copy.autoMode = item.autoMode;
  copy.visualGoal = item.visualGoal === true && item.kind !== 'website' && copy.images.length > 0;
  if (hasHtml(item)) {
    const versions = Array.isArray(item.versions) ? item.versions : [];
    const active = versions.find((entry) => entry?.n === item.activeVersion) ?? versions.at(-1);
    // A coding agent's version is a folder of files: the copy's version 1 is a folder too (main copies the files).
    const tree = active?.tree === true ? { tree: true, files: active.files, bytes: active.bytes, ...(['godot', 'rust', 'unreal', 'unity'].includes(active.engine) ? { engine: active.engine, ...(active[active.engine] ? { [active.engine]: active[active.engine] } : {}) } : {}) } : {};
    const model = typeof active?.model === 'string' && active.model ? { model: active.model } : {};
    Object.assign(copy, { html: item.html, versions: [{ n: 1, builder: typeof active?.builder === 'string' ? active.builder : item.builder, createdAt: now, ...tree, ...model }], activeVersion: 1 });
    if (typeof item.agentModel === 'string') copy.agentModel = item.agentModel;
  }
  return copy;
}

// Settings → Safety: when TwinStudio stops to ask the owner, and what it may do by itself. Plain JavaScript, so it
// can be tested without Electron.
//
// Builder's questions ('ask' | 'decide', app-wide default 'ask'; a project may override it with its own
// "questions" field). With Check with me, a model build first sends the builder one short request asking whether anything
// important is unclear. The builder answers with strict JSON: at most 3 questions, each with 2 to 4 short choices.
// When it has questions, the build waits for the owner's answers: the questions are kept with the project in its
// "pendingQuestions" field, so they survive a restart, and Cancel build clears them. The answers go into the build
// request as "The owner answered: …" lines (the brief's "ownerAnswers" field). With Go ahead, no question is
// sent and the build request asks the builder to make sensible choices itself.
//
// Auto mode (app-wide default off; a project may override it with its own "autoMode" field): after a successful
// build or retry, Compare and Refine run by themselves, as if the owner pressed Refine.
//
// Cloud sending: the cloud consent questions offer "Always for this project", stored on the project as
// cloudApproved: { provider, at }. It is per provider; another provider still asks. Local only blocks every cloud
// request whatever was approved. Duplicate never copies an approval.

import { agentIdSource } from './agents.mjs';

export const questionModes = Object.freeze(['ask', 'decide']);
export const isQuestionMode = (value) => questionModes.includes(value);
export const questionLimit = 3;
export const questionTextLimit = 200;
export const choiceTextLimit = 80;
export const choicesMin = 2;
export const choicesMax = 4;
// How long the question request may take: short for a local model, which may still be loading. A cloud builder
// keeps the normal limits of a build (it stops when no data arrives for two minutes).
export const localQuestionTimeout = 60000;
// One owner answer line in the build request, at most this long.
export const answerLineLimit = 320;
export const decideNote = 'The owner asked you to make sensible choices yourself for anything the brief leaves open.';
export const safetyDefaults = Object.freeze({ builderQuestions: 'ask', autoMode: false });

const cloudPattern = /^cloud-(?:openai|anthropic|gemini|nvidia|openrouter)$/;
const builderPattern = new RegExp('^(?:local-ai(?::[0-9a-f-]{36})?|cloud-(?:openai|anthropic|gemini|nvidia|openrouter)|' + agentIdSource + ')$');
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const isCloudId = (value) => typeof value === 'string' && cloudPattern.test(value);
const time = (value) => (typeof value === 'string' && value.length <= 40 && !Number.isNaN(Date.parse(value)) ? new Date(Date.parse(value)).toISOString() : undefined);
const count = (value) => (Number.isInteger(value) && value >= 0 && value < 1e10 ? value : undefined);

// ── Preferences ──
// The two Safety preferences from a settings file: each kept when valid, otherwise its default.
export function safetyPreferences(saved) {
  return {
    builderQuestions: isQuestionMode(saved?.builderQuestions) ? saved.builderQuestions : safetyDefaults.builderQuestions,
    autoMode: typeof saved?.autoMode === 'boolean' ? saved.autoMode : safetyDefaults.autoMode,
  };
}
// save-preferences: throws on a value that is not allowed.
export function checkSafetyPreferences({ builderQuestions, autoMode }) {
  if (!isQuestionMode(builderQuestions)) throw new Error('Choose Check with me or Go ahead.');
  if (typeof autoMode !== 'boolean') throw new Error('Choose whether Auto mode is on.');
  return { builderQuestions, autoMode };
}

// ── A project's own choices ──
// The overrides a project holds, as stored: questions 'ask' | 'decide', autoMode true | false; absent means the
// app-wide default.
export function projectSafety(item) {
  const fields = {};
  if (isQuestionMode(item?.questions)) fields.questions = item.questions;
  if (typeof item?.autoMode === 'boolean') fields.autoMode = item.autoMode;
  return fields;
}
export const effectiveQuestions = (item, preferences) => projectSafety(item).questions ?? safetyPreferences(preferences).builderQuestions;
export const effectiveAutoMode = (item, preferences) => projectSafety(item).autoMode ?? safetyPreferences(preferences).autoMode;
// project-safety(id, { questions, autoMode }): questions 'ask' | 'decide' | 'default', autoMode true | false |
// 'default'; a field left out is not changed. Returns the changes, with null meaning "use the default".
export function checkProjectSafety(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Choose Check with me, Go ahead or Use default.');
  const changes = {};
  if (value.questions !== undefined) {
    if (value.questions !== 'default' && !isQuestionMode(value.questions)) throw new Error('Choose Check with me, Go ahead or Use default.');
    changes.questions = value.questions === 'default' ? null : value.questions;
  }
  if (value.autoMode !== undefined) {
    if (value.autoMode !== 'default' && typeof value.autoMode !== 'boolean') throw new Error('Choose On, Off or Use default for Auto mode.');
    changes.autoMode = value.autoMode === 'default' ? null : value.autoMode;
  }
  if (!Object.keys(changes).length) throw new Error('Choose Check with me, Go ahead or Use default.');
  return changes;
}
export function applyProjectSafety(item, changes) {
  for (const key of ['questions', 'autoMode']) {
    if (!(key in changes)) continue;
    if (changes[key] === null) delete item[key];
    else item[key] = changes[key];
  }
  return item;
}

// ── The builder's questions ──
// Plain text for a question or a choice: no control characters, white space collapsed, at most limit characters.
function clean(value, limit) {
  if (typeof value !== 'string') return '';
  const text = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
  return text.length > limit ? text.slice(0, limit - 1).trimEnd() + '…' : text;
}
// The JSON object in a reply: thinking blocks and code fences removed, from the first "{" or "[" to the last
// matching bracket. Undefined when there is none or it does not parse.
function replyJson(text) {
  const value = String(text ?? '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```(?:json)?/gi, '').trim();
  // The bracket that opens first is tried first, so a bare list of questions is read as a list.
  const pairs = [['{', '}'], ['[', ']']].sort(([a], [b]) => (value.indexOf(a) + 1 || Infinity) - (value.indexOf(b) + 1 || Infinity));
  for (const [open, close] of pairs) {
    const start = value.indexOf(open);
    const end = value.lastIndexOf(close);
    if (start === -1 || end <= start) continue;
    try { return JSON.parse(value.slice(start, end + 1)); } catch {}
  }
  return undefined;
}
// The questions in the builder's reply: at most 3, each with 2 to 4 distinct choices. Malformed questions are
// dropped, long text is cut, and a reply that is not JSON (or says nothing is unclear) gives none. Never throws.
export function parseQuestions(text) {
  const data = replyJson(text);
  const list = Array.isArray(data) ? data : Array.isArray(data?.questions) ? data.questions : [];
  const questions = [];
  for (const entry of list) {
    if (questions.length >= questionLimit) break;
    if (!entry || typeof entry !== 'object') continue;
    const question = clean(entry.question ?? entry.text ?? entry.q, questionTextLimit);
    const given = Array.isArray(entry.choices) ? entry.choices : Array.isArray(entry.options) ? entry.options : Array.isArray(entry.answers) ? entry.answers : [];
    const choices = [];
    for (const choice of given) {
      const label = clean(typeof choice === 'string' ? choice : choice?.label ?? choice?.text, choiceTextLimit);
      if (label && !choices.includes(label)) choices.push(label);
      if (choices.length >= choicesMax) break;
    }
    if (!question || choices.length < choicesMin || questions.some((kept) => kept.question === question)) continue;
    questions.push({ question, choices });
  }
  return questions;
}
// The waiting questions of a project, as stored in its pendingQuestions field: only these fields, each checked.
export function questionsRecord(value) {
  if (!value || typeof value !== 'object' || typeof value.id !== 'string' || !uuid.test(value.id)) return undefined;
  const questions = [];
  for (const entry of Array.isArray(value.questions) ? value.questions.slice(0, questionLimit) : []) {
    const question = clean(entry?.question, questionTextLimit);
    const choices = (Array.isArray(entry?.choices) ? entry.choices : []).map((choice) => clean(choice, choiceTextLimit)).filter(Boolean).slice(0, choicesMax);
    if (question && choices.length >= choicesMin) questions.push({ question, choices });
  }
  if (!questions.length) return undefined;
  const record = { id: value.id, questions };
  if (typeof value.builder === 'string' && builderPattern.test(value.builder)) record.builder = value.builder;
  for (const key of ['askedAt', 'startedAt', 'endedAt']) { const entry = time(value[key]); if (entry) record[key] = entry; }
  // The cloud consent already covered the build: answering does not ask again (unless Local only is on by then).
  if (value.consented === true) record.consented = true;
  const tokensIn = count(value.tokensIn);
  const tokensOut = count(value.tokensOut);
  if (tokensIn !== undefined || tokensOut !== undefined) {
    Object.assign(record, { tokensIn: tokensIn ?? 0, tokensOut: tokensOut ?? 0 });
    if (value.estimated === true) record.estimated = true;
  }
  return record;
}
// What the window sees of waiting questions: the questions, their choices and who asked; never tokens or consent.
export function publicQuestions(value) {
  const record = questionsRecord(value);
  if (!record) return undefined;
  return { id: record.id, questions: record.questions, ...(record.builder ? { builder: record.builder } : {}), ...(record.askedAt ? { askedAt: record.askedAt } : {}) };
}
export const ownerAnswerLine = (question, answer) => ('The owner answered: ' + question + ' — ' + answer).slice(0, answerLineLimit);
export const ownerDecidesLine = (question) => ('The owner let you decide: ' + question).slice(0, answerLineLimit);
// answer-questions(id, answers): answers is null or 'decide' (let the AI decide everything), or one entry per
// question: the index of the chosen answer, or null to let the AI decide that one. Returns the lines for the build
// request, the question-and-answer pairs for What happened, and whether the AI decides all of them.
export function checkAnswers(record, answers) {
  const checked = questionsRecord(record);
  if (!checked) throw new Error('There are no questions waiting for this project.');
  const all = answers === null || answers === 'decide';
  if (!all && (!Array.isArray(answers) || answers.length !== checked.questions.length)) throw new Error('Choose one answer for each question, or let the AI decide.');
  const qa = [];
  const lines = [];
  checked.questions.forEach(({ question, choices }, index) => {
    const pick = all ? null : answers[index];
    if (pick !== null && !(Number.isInteger(pick) && pick >= 0 && pick < choices.length)) throw new Error('Choose one answer for each question, or let the AI decide.');
    if (pick === null) {
      qa.push({ question });
      lines.push(ownerDecidesLine(question));
    } else {
      qa.push({ question, answer: choices[pick] });
      lines.push(ownerAnswerLine(question, choices[pick]));
    }
  });
  return { lines, qa, decided: qa.every(({ answer }) => answer === undefined) };
}
// The owner's answers kept on a brief (ownerAnswers): plain lines, at most 3, each capped.
export function ownerAnswers(value) {
  if (!Array.isArray(value)) return undefined;
  const lines = value.filter((line) => typeof line === 'string' && line.trim()).slice(0, questionLimit).map((line) => clean(line, answerLineLimit));
  return lines.length ? lines : undefined;
}
// The safety fields a build request carries: the owner's answers, and the note that the builder decides itself
// (Go ahead, or an answer the owner left to the AI).
export function safetyBrief(item, preferences) {
  const answers = ownerAnswers(item?.ownerAnswers);
  const decides = effectiveQuestions(item, preferences) === 'decide' || Boolean(answers?.some((line) => line.startsWith('The owner let you decide: ')));
  return { ownerAnswers: answers, builderDecides: decides || undefined };
}
// Whether a build should send the question request first: a model builder, Check with me in effect, and no answers yet.
export const asksQuestions = ({ item, preferences, model }) => Boolean(model) && effectiveQuestions(item, preferences) === 'ask' && !ownerAnswers(item?.ownerAnswers);

// ── Cloud sending: "Always for this project" ──
// The approval stored on a project: the cloud provider it covers and when it was given.
export function cloudApproval(value) {
  if (!value || typeof value !== 'object' || !isCloudId(value.provider)) return undefined;
  const at = time(value.at);
  return { provider: value.provider, ...(at ? { at } : {}) };
}
export const approvalFor = (provider, at) => cloudApproval({ provider, at });
// Before a cloud request for a project: 'blocked' while Local only is on (whatever was approved), 'skip' when the
// project has Always for this provider, otherwise 'ask'. A builder that is not a cloud provider never asks here.
export function consentStep({ item, builder, localOnly }) {
  if (!isCloudId(builder)) return 'skip';
  if (localOnly) return 'blocked';
  return cloudApproval(item?.cloudApproved)?.provider === builder ? 'skip' : 'ask';
}

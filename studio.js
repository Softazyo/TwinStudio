const el = (id) => document.getElementById(id);
// Every visible string comes from the catalogue (assets/i18n.js). Text that can be on screen when the language
// changes is drawn by a function kept in shown/view, so it can be drawn again in the new language.
const t = (key, vars) => I18N.t(key, vars);
// The English text of a catalogue entry. Errors are thrown in English, like the main process's, and shown through
// friendly(), which translates them when they are drawn.
const english = (key) => window.TWINSTUDIO_I18N.en[key];
const info = {
  inspect: ['mode.inspect.title', 'mode.inspect.description'],
  create: ['mode.create.title', 'mode.create.description'],
  project: ['mode.project.title', 'mode.project.description'],
};
let mode = 'create';
let source = 'local';
let selected = false;
let selectedPath = '';
let busy = false;
let images = [];
let builtProject;
let shownBrief;
let shownNotice = '';
let referenceSummary;
let lastBriefs = [];
let view;
// Website study: the one made from the create form (attached when the brief is saved), the one made under
// Inspect software, and the screenshot width shown in the panel.
let pendingStudy;
let pendingStudyInput = '';
let inspectStudy;
let studyRunning = false;
let studyWidth = 1440;
let studyPage = 1;
let shownStudyId;
const studyShots = new Map();
let localBuilders = [];
let cloudBuilders = [];
let preferences = { localOnly: false, defaultBuilder: 'automatic', language: 'system', likenessGoal: 85, refineRounds: 3, extraPages: 0, matchPictures: false, parallelBuilds: 1, refineBuilder: '', disabledBuilders: [], studyMode: 'clean', builderQuestions: 'ask', autoMode: false, uiMode: 'simple' };
// What each saved local or home-network AI can read at once (Settings → AI Builders): id -> { tokens, source }.
let contexts = new Map();
// Settings → Plugins: the plugins as the main process lists them (never a saved secret), and the tool calls waiting
// for the owner's answer: id -> { id, where, plugin, tool, args, always }.
let pluginList = [];
const pluginAsks = new Map();
// "Shortened the request to fit …" for a build or refinement, added to its closing status line: id -> render.
const fitNotes = new Map();
const withFit = (id, render) => {
  const note = fitNotes.get(id);
  fitNotes.delete(id);
  return note ? () => render() + ' ' + note() : render;
};
const isCloudBuilder = (id) => ['cloud-openai', 'cloud-anthropic', 'cloud-gemini', 'cloud-nvidia', 'cloud-openrouter'].includes(id);
const isLocalBuilder = (id) => id === 'local-ai' || /^local-ai:[0-9a-f-]{36}$/.test(id);
const usesModel = (id) => isLocalBuilder(id) || isCloudBuilder(id);
// Coding agents (Settings → AI Builders → Coding agents), as the main process lists them: found or not, version,
// models and where each model sends the project. The main process decides everything; the window reflects it.
const isAgentBuilder = (id) => typeof id === 'string' && /^agent-(?:opencode|claude|codex|aider|gemini|qwen|goose|cursor)$/.test(id);
const agentNames = { 'agent-opencode': 'OpenCode', 'agent-claude': 'Claude Code', 'agent-codex': 'Codex CLI', 'agent-aider': 'Aider', 'agent-gemini': 'Gemini CLI', 'agent-qwen': 'Qwen Code', 'agent-goose': 'Goose', 'agent-cursor': 'Cursor agent' };
let agentBuilders = [];
const agentLog = new Map();
const agentEntry = (id) => agentBuilders.find((entry) => entry.id === id);
const agentUsable = (id) => Boolean(agentEntry(id)?.found && agentEntry(id).supported);
// Claude Code always uses the cloud, so Local only blocks it; OpenCode depends on its model (main checks each run).
const agentBlocked = (id) => preferences.localOnly && agentEntry(id)?.cloud === 'always';
const usableAgents = () => agentBuilders.filter(({ id }) => agentUsable(id));
// A project whose version in use is a folder of files (a coding agent's project).
const activeVersionEntry = (item) => (item?.versions ?? []).find(({ n }) => n === item.activeVersion) ?? item?.versions?.at(-1);
const treeProject = (item) => activeVersionEntry(item)?.tree === true;
// A Godot game (a Game project built by a coding agent): its version in use is a Godot 4 project folder. It has no
// web preview; the Godot card on the project page plays it and opens it in Godot.
const godotProject = (item) => Boolean(item?.built) && activeVersionEntry(item)?.tree === true && ['godot', 'rust', 'unreal', 'unity'].includes(activeVersionEntry(item)?.engine);
// A Rust game (rust.mjs), an Unreal game (unreal.mjs) and a Unity game (unity.mjs) use the same card: Play builds the
// game and runs it in the safety box; there is no editor.
const rustProject = (item) => godotProject(item) && activeVersionEntry(item)?.engine === 'rust';
const unrealProject = (item) => godotProject(item) && activeVersionEntry(item)?.engine === 'unreal';
// The prefix of an engine's own text keys: 'rust.', 'unreal.' or 'unity.' for those games, 'godot.' otherwise.
const enginePrefix = (engine) => (engine === 'rust' || engine === 'unreal' || engine === 'unity' ? engine : 'godot');
// Each engine's own text keys, written out in full so every key can be found in the code.
const engineTexts = Object.freeze({
  godot: { 'act.checkOk': 'godot.act.checkOk', 'act.checkErrors': 'godot.act.checkErrors', 'check.none': 'godot.check.none', 'check.fixed': 'godot.check.fixed', 'check.ok': 'godot.check.ok', 'check.errors': 'godot.check.errors', 'missingHere': 'godot.missingHere', 'starting': 'godot.starting', 'started': 'godot.started', 'card.title': 'godot.card.title', 'card.note': 'godot.card.note', 'card.engine': 'godot.card.engine', 'review.note': 'godot.review.note', 'note.build': 'godot.note.build' },
  rust: { 'act.checkOk': 'rust.act.checkOk', 'act.checkErrors': 'rust.act.checkErrors', 'check.none': 'rust.check.none', 'check.fixed': 'rust.check.fixed', 'check.ok': 'rust.check.ok', 'check.errors': 'rust.check.errors', 'missingHere': 'rust.missingHere', 'starting': 'rust.starting', 'started': 'rust.started', 'card.title': 'rust.card.title', 'card.note': 'rust.card.note', 'card.engine': 'rust.card.engine', 'review.note': 'rust.review.note', 'note.build': 'rust.note.build' },
  unreal: { 'act.checkOk': 'unreal.act.checkOk', 'act.checkErrors': 'unreal.act.checkErrors', 'check.none': 'unreal.check.none', 'check.fixed': 'unreal.check.fixed', 'check.ok': 'unreal.check.ok', 'check.errors': 'unreal.check.errors', 'missingHere': 'unreal.missingHere', 'starting': 'unreal.starting', 'started': 'unreal.started', 'card.title': 'unreal.card.title', 'card.note': 'unreal.card.note', 'card.engine': 'unreal.card.engine', 'review.note': 'unreal.review.note', 'note.build': 'unreal.note.build' },
  unity: { 'act.checkOk': 'unity.act.checkOk', 'act.checkErrors': 'unity.act.checkErrors', 'check.none': 'unity.check.none', 'check.fixed': 'unity.check.fixed', 'check.ok': 'unity.check.ok', 'check.errors': 'unity.check.errors', 'missingHere': 'unity.missingHere', 'starting': 'unity.starting', 'started': 'unity.started', 'card.title': 'unity.card.title', 'card.note': 'unity.card.note', 'card.engine': 'unity.card.engine', 'review.note': 'unity.review.note', 'note.build': 'unity.note.build' },
});
const engineKey = (engine, suffix) => engineTexts[enginePrefix(engine)][suffix];
// Settings → AI roles. The main process enforces them; the window only reflects them.
const isTurnedOff = (id) => (preferences.disabledBuilders ?? []).includes(id);
const savedAi = (id) => localBuilders.some((entry) => entry.id === id) || cloudBuilders.some((entry) => entry.id === id) || agentUsable(id);
const refinerFor = (item) => {
  const id = preferences.refineBuilder;
  return id && !isTurnedOff(id) && savedAi(id) ? id : item.builder;
};
// Ask for a change on a folder project goes to the agent that made the version in use, as in main.
const changerFor = (item) => {
  const active = activeVersionEntry(item);
  return active?.tree === true && isAgentBuilder(active.builder) ? active.builder : refinerFor(item);
};
// Settings → Safety: a project's own choice, or else the app-wide one. The main process decides; the window reflects it.
const questionsOf = (item) => (item?.questions === 'ask' || item?.questions === 'decide' ? item.questions : preferences.builderQuestions === 'decide' ? 'decide' : 'ask');
const autoModeOf = (item) => (typeof item?.autoMode === 'boolean' ? item.autoMode : preferences.autoMode === true);
// A build that may run long: a model build, or one that Auto mode refines afterwards. It runs in the background.
const longBuild = (item, builder) => usesModel(builder) || isAgentBuilder(builder) || autoModeOf(item);
// Builds and refinements in progress or waiting for a build slot, from the main process.
let queueJobs = [];
const jobStages = new Map();
const hasJob = (id) => queueJobs.some((job) => job.id === id);
// Every change of what the output panel shows bumps this, so a build that finishes later knows whether the
// person moved on in the meantime.
let viewToken = 0;
// Errors from the main process arrive wrapped by Electron, and file errors arrive as Node codes.
function friendly(error) {
  const text = String(error?.message ?? error).replace(/^Error invoking remote method '[^']*': (?:[A-Za-z]*Error: )?/, '');
  const code = text.match(/\b(ENOENT|EACCES|EPERM|EEXIST|ENOSPC|EBUSY)\b/)?.[1];
  if (code) return t('error.' + (code === 'EPERM' ? 'EACCES' : code));
  return I18N.error(text);
}
// A status line, remembered with the function that draws it.
const shown = new Map();
function show(node, render) {
  if (typeof render === 'function') shown.set(node, render);
  else shown.delete(node);
  node.textContent = typeof render === 'function' ? render() : (render ?? '');
}
const say = (render) => show(el('status'), render);
const sayKey = (key, vars) => say(() => t(key, vars));
// The output panel's content, drawn again when the language changes.
function setView(render) {
  view = render;
  viewToken++;
  render();
}
const briefForm = el('brief');
const fields = briefForm.elements;
const ideas = {
  website: ['idea.website.sky', 'idea.website.studio'],
  app: ['idea.app.notes', 'idea.app.inventory'],
  game: ['idea.game.signal', 'idea.game.orbit'],
  code: ['idea.code.json', 'idea.code.compare'],
};
const promptHints = { website: 'hint.website', app: 'hint.app', game: 'hint.game', code: 'hint.code', fresh: 'hint.fresh' };
const kindNames = { website: 'kind.website', app: 'kind.app', game: 'kind.game', code: 'kind.code', fresh: 'kind.fresh', other: 'kind.other' };
const toolNames = { Calculator: 'tool.calculator', 'Text tool': 'tool.text', 'Data formatter': 'tool.formatter', Other: 'tool.other' };
const platformName = (platform) => (platform === 'Web browser' ? t('platform.web') : platform);
const studyModeName = (study) => t(study?.mode === 'deep' ? 'study.deep' : 'study.clean');

function output(title, details) {
  shownBrief = undefined;
  setProjectPage(undefined);
  el('project-actions').hidden = true;
  el('use-evidence').hidden = true;
  el('workbench').hidden = true;
  el('ideas').hidden = true;
  el('output').hidden = false;
  el('output-title').textContent = title;
  const value = document.createElement('pre');
  value.textContent = details;
  el('output').replaceChildren(value);
  renderStudy();
  renderCompare();
}

// The study that belongs to what is on screen: a saved brief's, the create form's, or the Inspect result.
function currentStudy() {
  if (mode === 'inspect') return source === 'website' ? inspectStudy : undefined;
  if (mode !== 'create') return undefined;
  if (shownBrief) return shownBrief.study;
  return fields.kind.value === 'website' ? pendingStudy : undefined;
}

const svgNS = 'http://www.w3.org/2000/svg';
function renderStudy() {
  const study = currentStudy();
  el('study').hidden = !study;
  // In the create flow, a pending website study replaces the idea-list heading ("Start with an idea").
  const panelTitle = el('output-title');
  // Only swap the two create-flow headings; a project's own name (set by showBrief) is never replaced.
  const ideaHeadings = [t('output.ideas'), t('study.panelTitle')];
  if (mode === 'create' && !shownBrief && ideaHeadings.includes(panelTitle.textContent)) panelTitle.textContent = t(study ? 'study.panelTitle' : 'output.ideas');
  if (!study) {
    shownStudyId = undefined;
    return;
  }
  const widths = Array.isArray(study.widths) && study.widths.length ? study.widths : [1440, 768, 390];
  if (shownStudyId !== study.id || !widths.includes(studyWidth)) studyWidth = widths.includes(1440) ? 1440 : widths[0];
  // Extra pages of the same site: a small picker shows each page's screenshots and counts.
  const pages = Array.isArray(study.pages) && study.pages.length > 1 ? study.pages : [];
  if (shownStudyId !== study.id || !pages.some(({ n }) => n === studyPage)) studyPage = 1;
  shownStudyId = study.id;
  const pageEntry = pages.find(({ n }) => n === studyPage);
  el('study-page-row').hidden = !pages.length;
  const picker = el('study-page');
  picker.replaceChildren(...pages.map((entry) => new Option(t('study.pageOption', { n: entry.n, title: entry.title || pagePath(entry.url) }), String(entry.n))));
  if (pages.length) picker.value = String(studyPage);
  el('study-heading').textContent = (studyPage > 1 ? pageEntry?.title : study.title) || t('study.untitled');
  el('study-url').textContent = studyPage > 1 ? pageEntry?.url ?? '' : study.url;
  const badge = el('study-mode-badge');
  badge.textContent = studyModeName(study);
  badge.dataset.studyMode = study.mode === 'deep' ? 'deep' : 'clean';
  badge.title = t(study.mode === 'deep' ? 'study.badge.deep' : 'study.badge.clean');
  for (const button of document.querySelectorAll('[data-study-width]')) {
    const width = Number(button.dataset.studyWidth);
    button.hidden = !widths.includes(width);
    button.setAttribute('aria-pressed', String(width === studyWidth));
  }
  const colours = (Array.isArray(study.colors) ? study.colors : []).filter((colour) => /^#[0-9a-f]{6}$/.test(colour)).slice(0, 8);
  const swatches = el('study-swatches');
  swatches.replaceChildren(...colours.map((colour, index) => {
    const circle = document.createElementNS(svgNS, 'circle');
    circle.setAttribute('cx', String(14 + index * 29));
    circle.setAttribute('cy', '14');
    circle.setAttribute('r', '11');
    circle.setAttribute('fill', colour);
    const label = document.createElementNS(svgNS, 'title');
    label.textContent = colour;
    circle.append(label);
    return circle;
  }));
  swatches.setAttribute('aria-label', colours.length ? t('study.swatches', { list: colours.join(', ') }) : t('study.noColours'));
  const counts = studyPage > 1 ? { ...(pageEntry?.counts ?? {}), imagesWithoutAlt: undefined, inputsWithoutLabel: undefined, headingOrderIssues: undefined } : study.counts ?? {};
  const captured = Date.parse(study.captured);
  const facts = [
    ['study.fact.colours', colours.join('  ') || t('study.noneFound')],
    ['study.fact.fonts', (study.fonts ?? []).join(', ') || t('study.noneFound')],
    ['study.fact.headings', counts.headings], ['study.fact.links', counts.links], ['study.fact.forms', counts.forms],
    ['study.fact.imagesWithoutAlt', counts.imagesWithoutAlt], ['study.fact.inputsWithoutLabel', counts.inputsWithoutLabel], ['study.fact.headingOrder', counts.headingOrderIssues],
    ['study.fact.captured', Number.isNaN(captured) ? '' : I18N.date(captured)],
  ];
  el('study-facts').replaceChildren(...facts.filter(([, value]) => value !== '' && value !== undefined).map(([name, value]) => {
    const row = document.createElement('div');
    const term = document.createElement('dt');
    const detail = document.createElement('dd');
    term.textContent = t(name);
    detail.textContent = typeof value === 'number' ? I18N.number(value) : String(value);
    row.append(term, detail);
    return row;
  }));
  void showStudyImage(study, studyWidth, studyPage);
}
const pagePath = (url) => { try { return decodeURI(new URL(url).pathname); } catch { return String(url ?? ''); } };
el('study-page').onchange = () => {
  studyPage = Number(el('study-page').value) || 1;
  renderStudy();
};

async function showStudyImage(study, width, page = 1) {
  const image = el('study-image');
  const key = study.id + ':' + page + ':' + width;
  image.alt = t('study.shotAlt', { name: study.title || study.url, width });
  if (!studyShots.has(key)) {
    image.removeAttribute('src');
    try {
      const url = await window.studio.studyImage(study.id, width, page);
      studyShots.set(key, url);
      if (studyShots.size > 6) studyShots.delete(studyShots.keys().next().value);
    } catch (error) {
      if (shownStudyId === study.id && studyWidth === width && studyPage === page) {
        image.alt = t('study.shotError', { error: friendly(error) });
        say(() => friendly(error));
      }
      return;
    }
  }
  if (shownStudyId === study.id && studyWidth === width && studyPage === page) image.src = studyShots.get(key);
}
for (const button of document.querySelectorAll('[data-study-width]')) button.onclick = () => {
  studyWidth = Number(button.dataset.studyWidth);
  renderStudy();
};

// Shows Cancel study beside the status while a study runs; progress lines come from the main process.
const studyStages = {
  open: () => t('study.stage.open'), settle: () => t('study.stage.settle'), capture: (width) => t('study.stage.capture', { width }),
  deep: () => t('study.stage.deep'), save: () => t('study.stage.save'),
};
window.studio.onStudyProgress((progress) => {
  if (!studyRunning || !studyStages[progress.stage]) return;
  const line = progress.pages > 1 ? () => t('study.pageStage', { page: progress.page, pages: progress.pages, stage: studyStages[progress.stage](progress.width) })
    : () => studyStages[progress.stage](progress.width);
  say(line);
  if (studyFor) {
    studyLine = line;
    if (shownBrief?.id === studyFor) renderProjectPage();
  }
});
async function studySite(request) {
  studyRunning = true;
  el('cancel-study').hidden = false;
  say(studyStages.open);
  try { return await window.studio.studyWebsite(request); }
  finally {
    studyRunning = false;
    el('cancel-study').hidden = true;
  }
}
el('cancel-study').onclick = () => {
  sayKey('study.canceling');
  void window.studio.cancelStudy().catch(() => {});
};

// Compare and refine, for a built Website project with a website study: the likeness score, the original and the
// build side by side, the ranked differences and the saved versions. The main process does the work; Cancel build
// stops a comparison or a refinement.
let compareWidth = 1440;
let comparePicture = 1;
let compareRunning = false;
const compareShots = new Map();
// Match my pictures: a built App or Game project with attached pictures compares against them.
const pictureMode = (item) => ['app', 'game'].includes(item?.kind) && Array.isArray(item.images) && item.images.length > 0;
const comparable = (item) => Boolean(mode === 'create' && item?.built && !godotProject(item) && ((item.kind === 'website' && item.study) || pictureMode(item)));
const clearCompareShots = (id) => {
  for (const key of [...compareShots.keys()]) if (key.startsWith('version:' + id + ':')) compareShots.delete(key);
  for (const key of [...thumbs.keys()]) if (key.startsWith(id + ':')) thumbs.delete(key);
};
function differenceLine({ key, vars = {} }) {
  const values = { ...vars };
  if (vars.section) values.section = t('compare.section.' + vars.section);
  for (const name of ['score', 'percent', 'original', 'build', 'fields', 'n']) if (typeof values[name] === 'number') values[name] = I18N.number(values[name]);
  return t(key, values);
}
// The versions list has its own panel, so every built project can go back to an earlier version,
// including a website built from a brief alone and a game, which have nothing to compare.
function renderVersions(item) {
  const panel = el('versions-panel');
  panel.hidden = !(mode === 'create' && item?.built && item.versions?.length);
  if (panel.hidden) return;
  el('versions').replaceChildren(...[...(item.versions ?? [])].reverse().map((version) => {
    const row = document.createElement('li');
    row.className = 'version-row';
    const active = version.n === item.activeVersion;
    row.dataset.active = String(active);
    const label = document.createElement('span');
    label.className = 'version-label';
    const name = document.createElement('strong');
    name.textContent = version.likeness === undefined ? t('versions.rowNew', { n: version.n }) : t('versions.row', { n: version.n, score: I18N.number(version.likeness) });
    const meta = document.createElement('small');
    const created = Date.parse(version.createdAt);
    // Each part in its own <bdi>, so an English model name does not turn an Arabic date around.
    const parts = [version.builder && builderName(version.builder), version.model, version.tree ? t(version.files === 1 ? 'versions.files.one' : 'versions.files', { n: I18N.number(version.files ?? 0) }) : '',
      Number.isNaN(created) ? '' : I18N.date(created)].filter(Boolean);
    meta.replaceChildren(...parts.flatMap((part, index) => {
      const piece = document.createElement('bdi');
      piece.textContent = part;
      return index ? [' · ', piece] : [piece];
    }));
    label.append(name, meta);
    row.append(label);
    const pin = document.createElement('button');
    pin.type = 'button';
    pin.className = 'version-pin';
    pin.textContent = t(version.pinned ? 'versions.unpin' : 'versions.pin');
    pin.setAttribute('aria-pressed', String(version.pinned === true));
    pin.setAttribute('aria-label', t(version.pinned ? 'versions.unpinAria' : 'versions.pinAria', { n: version.n }));
    pin.onclick = () => void run(async () => {
      const updated = await window.studio.pinVersion(item.id, version.n, !version.pinned);
      showBrief(updated);
      await refresh();
      sayKey(version.pinned ? 'versions.unpinned' : 'versions.pinned', { n: version.n });
      void showPinnedSize();
    });
    row.append(pin);
    if (active) {
      const badge = document.createElement('span');
      badge.className = 'version-badge';
      badge.textContent = t('versions.active');
      row.append(badge);
    } else {
      const use = document.createElement('button');
      use.type = 'button';
      use.textContent = t('versions.use');
      use.setAttribute('aria-label', t('versions.useAria', { n: version.n }));
      use.onclick = () => useVersionN(item, version.n);
      row.append(use);
    }
    return row;
  }));
}
function renderCompare() {
  const item = shownBrief;
  renderVersions(item);
  const section = el('compare');
  section.hidden = !comparable(item);
  if (section.hidden) return;
  const result = item.comparison;
  const pictures = pictureMode(item);
  // Refine uses the AI marked "Refines" when it is on, otherwise the project's own builder.
  const builder = refinerFor(item);
  // Refine needs one page: a folder project (a coding agent's) is changed through Ask for a change instead.
  const model = usesModel(builder) && !treeProject(item);
  const blocked = preferences.localOnly && isCloudBuilder(builder);
  const off = isTurnedOff(builder);
  const picturesOff = pictures && !preferences.matchPictures;
  const compareButton = el('compare-project');
  compareButton.dataset.i18n = pictures ? 'compare.runPictures' : 'compare.run';
  compareButton.textContent = t(compareButton.dataset.i18n);
  el('refine-project').hidden = picturesOff;
  el('refine-project').disabled = !model || blocked || off || picturesOff || hasJob(item.id);
  const vars = { rounds: I18N.number(preferences.refineRounds ?? 3), goal: I18N.number(preferences.likenessGoal ?? 85), name: builderName(builder) };
  el('refine-note').textContent = picturesOff ? t('refine.picturesOff') : !model ? t('refine.needsModel') : off ? t('refine.turnedOff') : blocked ? t('refine.localOnly')
    : !result ? t(pictures ? 'compare.notePictures' : 'compare.note')
    : builder !== item.builder ? t('refine.noteWith', vars) : t('refine.note', vars);
  el('compare-pages-note').hidden = pictures || !(item.study?.pages?.length > 1);
  el('compare-original-label').textContent = t(pictures ? 'compare.picture' : 'compare.original');
  el('compare-original-region').setAttribute('aria-label', t(pictures ? 'compare.picture' : 'compare.original'));
  el('likeness').hidden = !result;
  el('compare-findings').hidden = !result;
  if (result) {
    el('likeness-value').textContent = t('compare.percent', { score: I18N.number(result.likeness) });
    el('likeness-meter').value = result.likeness;
    el('likeness-widths').textContent = result.mode === 'pictures'
      ? (result.pictures ?? []).map(({ n, score }) => t('compare.pictureScore', { n: I18N.number(n), score: I18N.number(score) })).join('  ·  ')
      : result.widths.map(({ width, likeness }) => t('compare.widthScore', { width, score: I18N.number(likeness) })).join('  ·  ');
    const lines = result.differences.length ? result.differences.map(differenceLine) : [t('compare.noDiffs')];
    el('compare-diffs').replaceChildren(...lines.map((line) => {
      const entry = document.createElement('li');
      entry.dir = 'auto';
      entry.textContent = line;
      return entry;
    }));
    el('compare-diffs').classList.toggle('compare-none', !result.differences.length);
  }
  const widths = !pictures && Array.isArray(item.study.widths) && item.study.widths.length ? item.study.widths : [1440, 768, 390];
  if (!widths.includes(compareWidth)) compareWidth = widths.includes(1440) ? 1440 : widths[0];
  el('compare-widths').hidden = pictures;
  for (const button of document.querySelectorAll('[data-compare-width]')) {
    const width = Number(button.dataset.compareWidth);
    button.hidden = !widths.includes(width);
    button.setAttribute('aria-pressed', String(width === compareWidth));
  }
  // One button per attached picture; the build is shown at the width that matched that picture best.
  const numbers = pictures ? item.images.map((_image, index) => index + 1).slice(0, 8) : [];
  if (!numbers.includes(comparePicture)) comparePicture = 1;
  const pictureSwitch = el('compare-pictures');
  pictureSwitch.hidden = numbers.length < 2;
  pictureSwitch.replaceChildren(...numbers.map((n) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = I18N.number(n);
    button.title = item.images[n - 1]?.name ?? '';
    button.setAttribute('aria-label', t('compare.pictureN', { n: I18N.number(n) }));
    button.setAttribute('aria-pressed', String(n === comparePicture));
    button.onclick = () => { comparePicture = n; renderCompare(); };
    return button;
  }));
  void showCompareImages(item, result);
}
// Use version N (the versions list, and Undo in the change box's shortcuts). The main process keeps the page of
// the version that was in use, so this can always be switched back.
function useVersionN(item, n) {
  return run(async () => {
    const updated = await window.studio.useVersion(item.id, n);
    clearCompareShots(item.id);
    showBrief(updated);
    await refresh();
    sayKey('versions.used', { n });
  });
}
async function showCompareImages(item, result) {
  const pictures = pictureMode(item);
  const picture = comparePicture;
  const matched = result?.pictures?.find(({ n }) => n === picture);
  const width = pictures ? matched?.width ?? 1440 : compareWidth;
  const original = el('compare-original');
  const build = el('compare-build');
  original.alt = pictures ? t('compare.pictureAlt', { n: I18N.number(picture) }) : t('compare.originalAlt', { width });
  build.alt = t('compare.buildAlt', { width });
  build.hidden = !result;
  el('compare-build-empty').hidden = Boolean(result);
  const current = () => shownBrief?.id === item.id && (pictures ? comparePicture === picture : compareWidth === width);
  const load = async (key, fetch, image) => {
    if (!compareShots.has(key)) {
      image.removeAttribute('src');
      try {
        compareShots.set(key, await fetch());
        if (compareShots.size > 8) compareShots.delete(compareShots.keys().next().value);
      } catch (error) {
        if (current()) image.alt = t('study.shotError', { error: friendly(error) });
        return;
      }
    }
    if (current()) image.src = compareShots.get(key);
  };
  await Promise.all([
    pictures ? load('picture:' + item.id + ':' + picture, () => window.studio.projectPicture(item.id, picture), original)
      : load('study:' + item.study.id + ':' + width, () => window.studio.studyImage(item.study.id, width), original),
    result ? load('version:' + item.id + ':' + result.n + ':' + width, () => window.studio.versionImage(item.id, result.n, width), build) : undefined,
  ]);
}
for (const button of document.querySelectorAll('[data-compare-width]')) button.onclick = () => {
  compareWidth = Number(button.dataset.compareWidth);
  renderCompare();
};
window.studio.onCompareProgress((progress) => {
  // The request was shortened to fit the model's context: said in the status line, in the queue row, and again
  // when the build or refinement ends.
  if (progress.stage === 'fit') {
    const fit = () => t(progress.images ? 'fit.trimmedImages' : 'fit.trimmed', { name: builderName(progress.builder), limit: I18N.number(progress.limit ?? 0) });
    const job = queueJobs.find(({ id }) => id === progress.id);
    if (progress.id) fitNotes.set(progress.id, fit);
    if (job) {
      jobStages.set(job.id, fit);
      renderQueue();
    }
    say(!job || shownBrief?.id === progress.id ? fit : () => t('queue.named', { name: job.name, status: fit() }));
    return;
  }
  const line = progress.stage === 'ask' && progress.round ? () => t('refine.stage.ask', { round: progress.round, rounds: progress.rounds })
    : progress.stage === 'compare' && progress.round ? () => t('refine.stage.compare', { round: progress.round, rounds: progress.rounds })
    : progress.stage === 'capture' && progress.width ? () => t('compare.stage.capture', { width: progress.width })
    : progress.stage === 'score' ? () => t('compare.stage.score') : undefined;
  if (!line) return;
  if (progress.id && hasJob(progress.id)) {
    jobStages.set(progress.id, line);
    renderQueue();
  } else if (compareRunning && progress.id === compareFor) compareLine = line;
  if ((compareRunning || hasJob(progress.id)) && (!progress.id || shownBrief?.id === progress.id)) say(line);
  if (shownBrief?.id === progress.id) renderProjectPage();
});

// The build queue under the status line: each running or waiting build or refinement, with its own Cancel.
function jobLine(job) {
  if (job.state === 'waiting') return job.ahead ? t('queue.waiting', { ahead: I18N.number(job.ahead) }) : t('queue.waitingNext');
  return jobStages.get(job.id)?.() ?? t({ refine: 'queue.refining', change: 'queue.changing', ask: 'queue.asking' }[job.kind] ?? 'queue.building');
}
function renderQueue() {
  const list = el('build-queue');
  list.hidden = !queueJobs.length;
  list.replaceChildren(...queueJobs.map((job) => {
    const row = document.createElement('li');
    row.className = 'queue-row';
    row.dataset.state = job.state;
    const label = document.createElement('span');
    label.className = 'queue-label';
    const name = document.createElement('strong');
    name.dir = 'auto';
    name.textContent = job.name;
    const line = document.createElement('small');
    line.textContent = jobLine(job);
    label.append(name, line);
    const cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.textContent = t('queue.cancel');
    cancel.setAttribute('aria-label', t('queue.cancelAria', { name: job.name }));
    cancel.onclick = () => {
      cancel.disabled = true;
      void window.studio.cancelBuild(job.id).catch(() => {});
    };
    row.append(label, cancel);
    return row;
  }));
}
window.studio.onBuildQueue((list) => {
  const known = new Set(queueJobs.map(({ id }) => id));
  queueJobs = list;
  // A job that just started begins with an empty agent log.
  for (const { id } of list) if (!known.has(id)) agentLog.delete(id);
  for (const id of [...jobStages.keys()]) if (!hasJob(id) || queueJobs.find((job) => job.id === id)?.state === 'waiting') jobStages.delete(id);
  for (const id of [...runningSince.keys()]) if (!queueJobs.some((job) => job.id === id && job.state === 'running')) runningSince.delete(id);
  for (const job of queueJobs) if (job.state === 'running' && !runningSince.has(job.id)) runningSince.set(job.id, Date.now());
  renderQueue();
  // A build that just started is already in the saved list; show it there at once.
  if (list.some(({ id }) => !known.has(id))) void refresh().catch(() => {});
  if (shownBrief && comparable(shownBrief)) renderCompare();
  renderProjectPage();
});
// Model builds and refinements run in the background: the window stays free, and more can be started while
// they run or wait. done() receives the finished brief.
function background(work, done) {
  work().then(done, (error) => say(() => friendly(error))).finally(() => void refresh().catch(() => {}));
}
// The status line after a refinement, from the main process's reason for stopping.
function refineStatus(refine) {
  const vars = { n: refine?.version, score: I18N.number(refine?.likeness ?? 0), rounds: I18N.number(refine?.rounds ?? 0), round: I18N.number(refine?.rounds ?? 0) };
  switch (refine?.stop) {
    case 'declined': return () => t('refine.declined');
    case 'goal': return () => t(refine.rounds ? 'refine.done.goal' : 'refine.done.already', vars);
    case 'stalled': return () => t('refine.done.stalled', vars);
    case 'canceled': return () => t('refine.done.canceled', vars);
    case 'error': return () => t('refine.done.error', { ...vars, error: friendly(refine.error) });
    default: return () => t('refine.done.rounds', vars);
  }
}
el('compare-project').onclick = () => void run(async () => {
  const item = shownBrief;
  if (!comparable(item)) return;
  compareRunning = true;
  compareFor = item.id;
  compareSince = Date.now();
  compareLine = undefined;
  sayKey('compare.stage.score');
  renderProjectPage();
  try {
    const updated = await building(() => window.studio.compareProject(item.id));
    clearCompareShots(item.id);
    compareRunning = false;
    compareFor = undefined;
    showBrief(updated);
    await refresh();
    if (updated.comparison) sayKey('compare.done', { n: updated.comparison.n, score: I18N.number(updated.comparison.likeness) });
  } catch (error) {
    compareRunning = false;
    compareFor = undefined;
    // The stopped comparison is in the project's history: show it on the page, then the message.
    await reloadShown(item.id);
    throw error;
  } finally {
    compareRunning = false;
    compareFor = undefined;
  }
});
el('refine-project').onclick = () => void run(async () => {
  const item = shownBrief;
  if (!comparable(item) || el('refine-project').disabled) return;
  el('refine-project').disabled = true;
  sayKey('queue.refineStarted', { name: item.name });
  background(() => window.studio.refineProject(item.id).catch(async (error) => {
    await reloadShown(item.id);
    throw error;
  }), (updated) => {
    clearCompareShots(item.id);
    const status = withFit(updated.id, refineStatus(updated.refine));
    if (shownBrief?.id === updated.id) {
      showBrief(updated);
      say(status);
    } else say(() => t('queue.named', { name: updated.name, status: status() }));
  });
});

function renderHeading() {
  el('prompt-step').textContent = t(mode === 'create' ? 'brief.step.create' : 'brief.step.project');
  [el('title').textContent, el('description').textContent] = info[mode].map((key) => t(key));
}
const renderPath = () => { el('path').textContent = selectedPath || t('inspect.noTarget'); };

function reset(next, focus = true) {
  mode = next;
  selected = false;
  selectedPath = '';
  selectedKind = '';
  renderPath();
  el('inspect').disabled = true;
  el('file').hidden = mode !== 'inspect';
  updateSource();
  el('brief').hidden = mode === 'inspect';
  if (mode === 'create') fields.builder.value = effectiveBuilder();
  updateKind();
  el('project-kind').hidden = mode !== 'create';
  updateBuilder();
  el('export').hidden = true;
  say('');
  renderHeading();
  el('workspace').hidden = false;
  for (const button of document.querySelectorAll('button[data-mode]')) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  el('title').setAttribute('tabindex', '-1');
  if (focus) el('title').focus();
  showStart();
}

function showStart() {
  setView(() => {
    if (mode === 'inspect') output(t('output.findings'), t('output.chooseTarget'));
    else if (mode === 'create') {
      output(t('output.ideas'), '');
      el('ideas').hidden = false;
      el('output').hidden = true;
    } else output(t('output.brief'), t('output.savedBelow'));
  });
}

// Game engine: only for a Game a coding agent builds (Godot or Rust); any other builder makes a browser game.
function updateGameEngine() {
  const show = mode === 'create' && fields.kind.value === 'game' && isAgentBuilder(fields.builder.value);
  el('game-engine').hidden = !show;
  fields.gameEngine.disabled = !show;
  // A Game without any coding agent on this PC: say so, and offer to install OpenCode in one click.
  const hint = el('game-agent-hint');
  if (hint) hint.hidden = !(mode === 'create' && fields.kind.value === 'game' && !usableAgents().length && agentEntry('agent-opencode')?.installable);
}
el('game-agent-install').onclick = () => void installAgent('agent-opencode', 'game-agent-status');
fields.gameEngine.addEventListener('change', () => updateBuilder());
function updateKind() {
  const kind = fields.kind.value;
  updateGameEngine();
  for (const [type, id, field] of [
    ['app', 'app-platform', 'appPlatform'],
    ['game', 'game-platform', 'gamePlatform'],
    ['code', 'code-tool-type', 'codeToolType'],
  ]) {
    const control = el(id);
    control.hidden = mode !== 'create' || kind !== type;
    fields[field].disabled = control.hidden;
  }
  el('reference').hidden = mode !== 'create';
  el('reference-url').hidden = mode !== 'create' || kind === 'fresh';
  fields.referenceUrl.disabled = el('reference-url').hidden;
  el('read-reference').hidden = kind !== 'website';
  el('study-controls').hidden = kind !== 'website';
  fields.prompt.placeholder = t(mode === 'create' ? promptHints[kind] : 'hint.project');
  const categories = kind === 'fresh' ? Object.keys(ideas) : [kind];
  const labels = { website: 'kind.website', app: 'kind.app', game: 'kind.gameShort', code: 'kind.code' };
  el('idea-list').replaceChildren(...categories.flatMap((category) =>
    (kind === 'fresh' ? ideas[category].slice(0, 1) : ideas[category]).map((idea) => {
      const name = t(idea + '.name');
      const prompt = t(idea + '.prompt');
      const button = document.createElement('button');
      button.type = 'button';
      const thumbnail = document.createElement('span');
      thumbnail.className = 'idea-thumbnail idea-' + category;
      thumbnail.setAttribute('aria-hidden', 'true');
      for (let index = 0; index < 3; index++) thumbnail.append(document.createElement('i'));
      const label = document.createElement('span');
      label.className = 'idea-label';
      const title = document.createElement('strong');
      const type = document.createElement('small');
      title.textContent = name;
      type.textContent = t(labels[category]);
      label.append(title, type);
      button.append(thumbnail, label);
      button.onclick = () => {
        if (busy) return;
        if (fields.kind.value === category && fields.prompt.value.includes(prompt)) {
          fields.prompt.focus();
          return;
        }
        fields.kind.value = category;
        if (!fields.name.value.trim()) fields.name.value = name;
        fields.prompt.value = [fields.prompt.value.trim(), prompt].filter(Boolean).join('\n\n').slice(0, 8000);
        updateKind();
        fields.prompt.focus();
      };
      return button;
    }),
  ));
  renderStudy();
  updateBuilder();
}

function showImages() {
  el('attachments').replaceChildren(...images.map((image) => {
    const row = document.createElement('li');
    const name = document.createElement('span');
    name.dir = 'auto';
    name.textContent = image.name;
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = t('common.remove');
    remove.setAttribute('aria-label', t('brief.removeImage', { name: image.name }));
    remove.onclick = () => {
      if (busy) return;
      images = images.filter(({ id }) => id !== image.id);
      showImages();
    };
    row.append(name, remove);
    return row;
  }));
  updateVisualGoal();
}

function updateSource() {
  el('sources').hidden = mode !== 'inspect';
  el('picker').hidden = mode === 'create' || (mode === 'inspect' && source !== 'local');
  el('inspector').hidden = mode !== 'inspect' || source !== 'local';
  el('website').hidden = mode !== 'inspect' || source !== 'website';
  el('evidence').hidden = mode !== 'inspect' || source !== 'evidence';
  renderStudy();
  updateWorkbenchOffer();
}

// Findings are drawn by render(), which returns the title, the details and the notes for a new brief.
function showFindings(render, kind, study) {
  setView(() => {
    const { title, details, notes } = render();
    output(title, details);
    referenceSummary = { notes, kind, study };
    el('use-evidence').hidden = false;
    el('export').hidden = false;
  });
}

async function run(fn) {
  if (busy) return;
  busy = true;
  document.body.dataset.busy = 'true'; // assets/ui.js reads this so the view does not change under a click that is ignored
  say('');
  try { await fn(); }
  catch (error) { say(() => friendly(error)); }
  finally {
    busy = false;
    delete document.body.dataset.busy;
  }
}

// Shows Cancel build beside the status while a model build is running.
async function building(work) {
  el('cancel-build').hidden = false;
  try { return await work(); }
  finally { el('cancel-build').hidden = true; }
}
el('cancel-build').onclick = () => {
  sayKey('status.cancelingBuild');
  void window.studio.cancelBuild(shownBrief?.id).catch(() => {});
};

async function choose(kind) {
  const path = await window.studio.choose(kind);
  if (!path) return;
  selected = true;
  selectedPath = path;
  selectedKind = kind;
  updateWorkbenchOffer();
  el('inspect').disabled = false;
  el('export').hidden = true;
  show(el('inspect-engine'), '');
  renderPath();
  if (mode === 'inspect') setView(() => output(t('output.findings'), t('output.ready')));
}

// A local model is often named by its file path (E:\…\Model-Q4.gguf); show just the model's name.
const modelLabel = (model) => (typeof model === 'string' && /[\\/]/.test(model) ? model.split(/[\\/]/).pop().replace(/\.(gguf|bin|safetensors)$/i, '') : model);
const localName = (entry) => (entry?.kind === 'network' ? entry.name : modelLabel(entry?.model));
const builderName = (builder) => localName(localBuilders.find(({ id }) => id === builder))
  ?? cloudBuilders.find(({ id }) => id === builder)?.model
  ?? (isAgentBuilder(builder) ? t('builder.agentOption', { name: agentEntry(builder)?.name ?? agentNames[builder] })
    : isLocalBuilder(builder) ? t('builder.local') : builder === 'automatic' ? t('builder.automatic') : builder);
const builderOption = ({ id, model, provider, kind, name }) => (isAgentBuilder(id) ? t('builder.agentOption', { name }) : provider ? t('builder.cloudOption', { model, provider })
  : kind === 'network' ? t('builder.networkOption', { name }) : isLocalBuilder(id) ? t('builder.localOption', { model: modelLabel(model) }) : model);

function showBrief(item) {
  if (mode !== item.mode) reset(item.mode);
  el('export').hidden = true;
  // A finished message about another project would sit above this one: clear it unless work is still running.
  if (shownBrief?.id !== item.id && !busy && !studyRunning && !compareRunning && !queueJobs.length) say('');
  setView(() => drawBrief(item));
}
// The status line after a build: done, paused, waiting for answers to the builder's questions, or how Auto mode's
// refinement ended.
function buildDoneText(item) {
  if (item.pendingQuestions) return () => t('queue.questions', { name: item.name });
  if (item.refine?.auto) {
    const status = refineStatus(item.refine);
    return () => t('queue.named', { name: item.name, status: t('refine.auto', { status: status() }) });
  }
  return () => t(item.built ? 'queue.done' : 'queue.paused', { name: item.name });
}
// A background build finished: show it if it is the project on screen, otherwise say so in the status line.
function finishedBuild(item) {
  const text = withFit(item.id, buildDoneText(item));
  if (shownBrief?.id === item.id) showBrief(item);
  say(text);
}

function drawBrief(item) {
  const builder = builderName(item.builder);
  const platform = item.appPlatform || item.gamePlatform;
  output(item.name, [kindNames[item.kind] && t(kindNames[item.kind]), platform && t('brief.show.platform', { platform: platformName(platform) }),
    item.codeToolType && t('brief.show.toolType', { type: toolNames[item.codeToolType] ? t(toolNames[item.codeToolType]) : item.codeToolType }),
    // A game or app brief can keep the same text as its target and its prompt: show it once.
    item.referenceUrl, item.target, item.prompt !== item.target && item.prompt, builder &&t('brief.show.builder', { name: builder }),
    item.tags?.length && t('brief.show.tags', { tags: item.tags.join(', ') }), item.images?.length && t('brief.show.images', { names: item.images.map(({ name }) => name).join(', ') }),
    item.visualGoal && t('brief.show.visualGoal'), item.study && t('brief.show.study', { mode: studyModeName(item.study), url: item.study.url })].filter(Boolean).join('\n\n'));
  builtProject = item.built ? item.id : undefined;
  shownBrief = item;
  renderStudy();
  renderCompare();
  el('project-actions').hidden = false;
  el('preview-project').hidden = !builtProject || godotProject(item);
  el('export-project').hidden = !builtProject;
  el('export-project').textContent = t(godotProject(item) ? 'godot.export' : 'project.export');
  if (!item.built && !item.pendingQuestions && item.mode === 'create' && (item.builder === 'automatic' || isCloudBuilder(item.builder) || isLocalBuilder(item.builder) || isAgentBuilder(item.builder))) {
    const status = document.createElement('p');
    status.textContent = item.buildError ? t('build.paused', { error: friendly(item.buildError) }) : t('build.ready');
    const retry = document.createElement('button');
    retry.type = 'button';
    retry.textContent = t('build.retry');
    retry.disabled = preferences.localOnly && (isCloudBuilder(item.builder) || agentBlocked(item.builder));
    if (retry.disabled) status.textContent = t('build.pausedLocalOnly');
    retry.onclick = () => {
      if (busy) return;
      if (usesModel(item.builder) || isAgentBuilder(item.builder)) retry.disabled = true;
      void retrySaved(item);
    };
    el('output').append(status, retry);
    const alternatives = [{ id: 'automatic', model: t('builder.automaticStarter') }, ...localBuilders, ...(preferences.localOnly ? [] : cloudBuilders)].filter(({ id }) => id !== item.builder && !isTurnedOff(id));
    if (alternatives.length) {
      const label = document.createElement('label');
      label.textContent = t('build.switch');
      const select = document.createElement('select');
      select.append(new Option(t('build.choose'), ''), ...alternatives.map((entry) => new Option(builderOption(entry), entry.id)));
      label.append(select);
      const change = document.createElement('button');
      change.type = 'button';
      change.textContent = t('build.switchRetry');
      change.disabled = true;
      select.onchange = () => { change.disabled = !select.value; };
      change.onclick = () => {
        const next = alternatives.find(({ id }) => id === select.value);
        if (busy || !next || (isLocalBuilder(next.id) && !window.confirm(t('build.confirmLocal', { model: next.kind === 'network' ? next.name : modelLabel(next.model) })))) return;
        if (usesModel(next.id)) change.disabled = true;
        void retrySaved(item, next);
      };
      select.id = 'switch-builder';
      el('output').append(label, change);
    }
  }
  setProjectPage(item);
  renderProjectPage();
}
// Retry a paused build, with its own builder or with another one (next). A model build runs in the background.
function retrySaved(item, next) {
  return run(async () => {
    if (next) sayKey('build.retryingWith', { model: builderOption(next) });
    else sayKey('build.retrying');
    const retried = () => (next ? window.studio.retryBuild(item.id, next.id) : window.studio.retryBuild(item.id));
    if (longBuild(item, next ? next.id : item.builder)) {
      background(retried, finishedBuild);
      return;
    }
    showBrief(await retried());
    say('');
    await refresh();
  });
}

// ── Project page (Concept A · Side card) ──
// A saved project fills the workspace: the centre column says what happened (the steps from the project's history,
// the one running now, an error card for a step that stopped, the plan and a change box that is not working yet),
// and a side card holds a picture of the version in use, what it was built from and with, progress, four numbers
// and the actions. The main process keeps the history; the window only draws it. The Study and Compare-and-refine
// sections and the brief text stay in the centre column under the plan.
const thumbs = new Map();
// When the build or refinement of each project started running, and the comparison or study running from here.
const runningSince = new Map();
let compareFor;
let compareSince;
let compareLine;
let studyFor;
let studySince;
let studyLine;
let clockTimer;
// "Keep version N" hides a stopped step's card. Remembered between sessions by the step's end time.
const dismissedKey = 'twinstudio-dismissed-steps';
const dismissed = new Set((() => { try { const list = JSON.parse(localStorage.getItem(dismissedKey)); return Array.isArray(list) ? list.filter((entry) => typeof entry === 'string') : []; } catch { return []; } })());
const stepKey = (item, entry) => item.id + '|' + entry.type + '|' + (entry.endedAt ?? '');
function dismissStep(item, entry) {
  dismissed.add(stepKey(item, entry));
  try { localStorage.setItem(dismissedKey, JSON.stringify([...dismissed].slice(-100))); } catch {}
}
const projectKinds = ['website', 'app', 'game', 'code', 'fresh'];
function setProjectPage(item) {
  const on = Boolean(item);
  el('project-head').hidden = !on;
  el('project-feed').hidden = !on;
  el('project-card').hidden = !on;
  el('rename-form').hidden = true;
  el('project-name').hidden = false;
  if (on) {
    document.body.dataset.projectKind = item.mode === 'create' && projectKinds.includes(item.kind) ? item.kind : 'fresh';
    document.body.dataset.page = 'project';
  } else {
    delete document.body.dataset.page;
    delete document.body.dataset.projectKind;
    stopClock();
  }
}
const isWorking = (id) => hasJob(id) || (compareRunning && compareFor === id) || (studyRunning && studyFor === id);
// The step that stopped, when it is the newest one and you have not chosen to keep the version in use.
function projectFailure(item) {
  if (isWorking(item.id)) return undefined;
  const last = (item.history ?? []).at(-1);
  if (!last || last.ok || last.type === 'check' || dismissed.has(stepKey(item, last))) return undefined;
  return last;
}
const projectState = (item, failure) => (isWorking(item.id) ? 'working' : item.pendingQuestions ? 'questions' : failure ? 'stopped' : item.built ? 'ready' : 'notBuilt');
// The plan step a stopped step belongs to: the builder's questions are part of the build.
const failureStep = (failure) => (failure?.type === 'questions' ? 'build' : failure?.type);
const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return String(url ?? ''); } };
const clock = (ms) => { const seconds = Math.max(0, Math.round(ms / 1000)); return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0'); };
function durationText(ms) {
  const seconds = Math.max(0, Math.round(ms / 1000));
  if (seconds < 60) return t('pp.time.sec', { s: I18N.number(seconds) });
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return t('pp.time.min', { m: I18N.number(minutes), s: I18N.number(seconds % 60) });
  return t('pp.time.hour', { h: I18N.number(Math.floor(minutes / 60)), m: I18N.number(minutes % 60) });
}
const stepMs = (entry) => (entry?.startedAt && entry.endedAt ? Date.parse(entry.endedAt) - Date.parse(entry.startedAt) : NaN);
const tokensText = (entry) => {
  if (entry.tokensIn === undefined && entry.tokensOut === undefined) return '';
  return entry.estimated ? t('pp.act.tokensAbout', { n: I18N.number((entry.tokensIn ?? 0) + (entry.tokensOut ?? 0)) })
    : t('pp.act.tokens', { in: I18N.number(entry.tokensIn ?? 0), out: I18N.number(entry.tokensOut ?? 0) });
};
const firstSentence = (text) => String(text ?? '').split(/(?<=[.!?。؟])\s+/)[0];
function stoppedTitle(entry) {
  if (entry.type === 'refine' && entry.auto) return t('pp.act.autoStopped');
  if (entry.type === 'refine') return entry.round ? t('pp.act.refineStopped', { round: I18N.number(entry.round) }) : t('pp.act.refiningStopped');
  if (entry.auto && entry.type === 'compare') return t('pp.act.autoStopped');
  return t({ study: 'pp.act.studyStopped', build: 'pp.act.buildStopped', compare: 'pp.act.compareStopped', change: 'pp.act.changeStopped', ask: 'pp.act.askStopped', questions: 'pp.act.questionsStopped' }[entry.type]);
}
// A request shown on one line of What happened: the first 140 characters.
const requestLine = (text) => { const value = String(text ?? '').replace(/\s+/g, ' ').trim(); return value.length > 140 ? value.slice(0, 139) + '…' : value; };
// Why a step stopped, in the window's language: a declined cloud request, Cancel, or the main process's message.
function stoppedText(entry) {
  if (entry.stop === 'declined') return t('refine.declined');
  if (entry.message) return friendly(entry.message);
  return t(entry.canceled ? 'pp.err.canceled' : 'pp.err.generic');
}
// A Godot game's check (godot.mjs): each check with Godot and each fix round of the agent between two checks.
function checkTitle(entry, item) {
  if (entry.fix) return t(entry.ok ? 'godot.act.fix' : 'godot.act.fixStopped', { round: I18N.number(entry.round ?? 1) });
  return t(engineKey(item?.engine, entry.ok ? 'act.checkOk' : 'act.checkErrors'), { round: I18N.number(entry.round ?? 1) });
}
function checkDetail(entry) {
  if (entry.fix) return entry.ok ? [entry.builder && builderName(entry.builder), entry.model].filter(Boolean).join(' · ') : (entry.message ? firstSentence(friendly(entry.message)) : '');
  return entry.ok ? '' : String(entry.message ?? '').split(String.fromCharCode(10))[0].slice(0, 200);
}
function activityTitle(item, entry) {
  if (entry.type === 'check') return checkTitle(entry, item);
  if (!entry.ok) return stoppedTitle(entry);
  switch (entry.type) {
    case 'study': return t('pp.act.study', { site: hostOf(item.study?.url ?? item.referenceUrl) });
    case 'build': return t(entry.derived ? 'pp.act.built' : 'pp.act.build');
    case 'compare': return entry.auto ? t('pp.act.autoCompare') : t(pictureMode(item) ? 'pp.act.comparePictures' : 'pp.act.compare');
    case 'questions': return t(entry.decided ? 'pp.act.questionsDecided' : 'pp.act.questions');
    case 'change': return entry.kept === false ? t('pp.act.changeDiscarded') : t('pp.act.change', { n: I18N.number(entry.version ?? 0) });
    case 'ask': return t('pp.act.ask');
    case 'version': return t('pp.act.version', { n: I18N.number(entry.version ?? 0) });
    default:
      if (entry.auto && Number.isInteger(entry.version) && Number.isFinite(entry.likeness)) return t('pp.act.autoRefine', { n: I18N.number(entry.version), score: I18N.number(entry.likeness) });
      return t('pp.act.refine', { round: I18N.number(entry.round ?? 1) });
  }
}
function activityDetail(entry) {
  if (entry.type === 'check') return checkDetail(entry);
  if (!entry.ok) return entry.stop === 'declined' || entry.canceled ? stoppedText(entry) : firstSentence(stoppedText(entry));
  const likeness = Number.isFinite(entry.likeness) ? t('pp.act.likeness', { score: I18N.number(entry.likeness) }) : '';
  switch (entry.type) {
    case 'study': return [entry.widths?.length ? t('pp.act.widths', { widths: entry.widths.join(', ') }) : '', entry.mode ? studyModeName(entry) : ''].filter(Boolean).join(' · ');
    case 'build': return [entry.builder && builderName(entry.builder), entry.model, Number.isInteger(entry.files) ? t(entry.files === 1 ? 'versions.files.one' : 'versions.files', { n: I18N.number(entry.files) }) : '', tokensText(entry)].filter(Boolean).join(' · ');
    case 'compare': return likeness;
    case 'version': return Number.isInteger(entry.from) ? t('pp.act.versionFrom', { n: I18N.number(entry.from) }) : '';
    case 'change': return [requestLine(entry.request), likeness, entry.builder && builderName(entry.builder), entry.model, tokensText(entry)].filter(Boolean).join(' · ');
    case 'ask':
    case 'questions': return [entry.builder && builderName(entry.builder), entry.model, tokensText(entry)].filter(Boolean).join(' · ');
    default: return [entry.auto && Number.isInteger(entry.version) ? '' : likeness, entry.builder && builderName(entry.builder), tokensText(entry)].filter(Boolean).join(' · ');
  }
}
// Just ask, in What happened: the question and the answer as a conversation turn. The answer is the AI's own text
// and is only ever shown as text.
function askTurn(item, entry) {
  const row = activityRow('done turn', activityTitle(item, entry), activityDetail(entry), stepMs(entry), entry.endedAt);
  const question = document.createElement('p');
  question.className = 'pp-q';
  question.dir = 'auto';
  question.textContent = entry.question ?? '';
  const label = document.createElement('small');
  label.className = 'pp-a-label';
  label.textContent = t('pp.act.answer', { name: builderName(entry.builder) || t('builder.local') });
  const answer = document.createElement('p');
  answer.className = 'pp-a';
  answer.dir = 'auto';
  answer.textContent = entry.answer ?? '';
  row.append(question, label, answer);
  return row;
}
// The builder's questions, in What happened: each question and the owner's answer (or that the AI decides). The
// questions are the AI's own text and are only ever shown as text.
function questionsTurn(item, entry) {
  const row = activityRow('done turn', activityTitle(item, entry), activityDetail(entry), stepMs(entry), entry.endedAt);
  for (const pair of entry.qa ?? []) {
    const question = document.createElement('p');
    question.className = 'pp-q';
    question.dir = 'auto';
    question.textContent = pair.question;
    const answer = document.createElement('p');
    answer.className = 'pp-a';
    answer.dir = 'auto';
    answer.textContent = pair.answer ?? t('pp.q.aiDecides');
    row.append(question, answer);
  }
  return row;
}
function activityRow(kind, title, detail, ms, when) {
  const row = document.createElement('li');
  row.className = kind;
  // The line takes the window's direction: its words are translated, and names inside it read as runs of their own.
  const name = document.createElement('b');
  name.textContent = title;
  row.append(name);
  const time = document.createElement('time');
  if (Number.isFinite(ms)) time.textContent = clock(ms);
  if (when && !Number.isNaN(Date.parse(when))) {
    time.dateTime = when;
    time.title = I18N.date(Date.parse(when));
  }
  row.append(time);
  if (detail) {
    const text = document.createElement('span');
    text.textContent = detail;
    row.append(text);
  }
  return row;
}
// The step running now for this project: a build or refinement in the queue, a comparison, or a study.
function runningStep(item) {
  const job = queueJobs.find(({ id }) => id === item.id);
  if (job) return { title: t({ refine: 'pp.act.refiningNow', change: 'pp.act.changingNow', ask: 'pp.act.askingNow' }[job.kind] ?? 'pp.act.buildingNow'), detail: jobLine(job), since: runningSince.get(item.id) };
  if (compareRunning && compareFor === item.id) return { title: t('pp.act.comparingNow'), detail: compareLine?.() ?? t('compare.stage.score'), since: compareSince };
  if (studyRunning && studyFor === item.id) return { title: t('pp.act.studyingNow'), detail: studyLine?.() ?? t('study.stage.open'), since: studySince };
  return undefined;
}
function stopClock() {
  clearInterval(clockTimer);
  clockTimer = undefined;
}
function renderActivity(item) {
  const list = el('project-activity');
  const rows = (item.history ?? []).map((entry) => withToolLines(entry.type === 'ask' && entry.ok ? askTurn(item, entry)
    : entry.type === 'questions' && entry.ok ? questionsTurn(item, entry)
    : activityRow(entry.ok ? 'done' : 'fail', activityTitle(item, entry), activityDetail(entry), stepMs(entry), entry.endedAt), entry));
  const running = runningStep(item);
  stopClock();
  if (running) {
    const row = activityRow('now', running.title, running.detail, running.since ? Date.now() - running.since : NaN);
    rows.push(row);
    // The running step's clock, once a second while it is on screen.
    if (running.since) {
      const time = row.querySelector('time');
      clockTimer = setInterval(() => {
        if (!time.isConnected) { stopClock(); return; }
        time.textContent = clock(Date.now() - running.since);
      }, 1000);
    }
  }
  if (!rows.length) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = t('pp.act.none');
    rows.push(empty);
  }
  list.replaceChildren(...rows);
}
// ── Advanced mode: Details and the Full log under What happened ──
// The numbers stored with each step (tokens as reported or estimated, round, likeness, version, the AI's id, times),
// read-only. By default the newest steps the page already has; Full log asks the main process for every stored step.
let fullLog = false;
const fullLogs = new Map();
const historyKey = (item) => (item.history ?? []).length + '|' + ((item.history ?? []).at(-1)?.endedAt ?? '');
function detailRow(item, entry, n) {
  const row = document.createElement('li');
  if (!entry.ok) row.className = 'fail';
  const title = document.createElement('b');
  title.textContent = t('pp.details.step', { n: I18N.number(n) }) + ' · ' + activityTitle(item, entry);
  const facts = [t(entry.ok ? 'pp.details.ok' : entry.canceled ? 'pp.details.canceled' : 'pp.details.stopped')];
  const ms = stepMs(entry);
  if (Number.isFinite(ms)) facts.push(t('pp.details.took', { time: durationText(ms) }));
  if (entry.tokensIn !== undefined || entry.tokensOut !== undefined) facts.push(t('pp.details.tokens', { in: I18N.number(entry.tokensIn ?? 0), out: I18N.number(entry.tokensOut ?? 0) }) + ' (' + t(entry.estimated ? 'pp.details.estimated' : 'pp.details.reported') + ')');
  if (Number.isInteger(entry.round)) facts.push(t('pp.details.round', { round: I18N.number(entry.round) }));
  if (Number.isFinite(entry.likeness)) facts.push(t('pp.details.likeness', { score: I18N.number(entry.likeness) }));
  if (Number.isInteger(entry.version)) facts.push(t('pp.details.version', { n: I18N.number(entry.version) }));
  if (entry.auto) facts.push(t('pp.details.auto'));
  if (entry.derived) facts.push(t('pp.details.derived'));
  const text = document.createElement('span');
  text.textContent = facts.join(' · ');
  row.append(title, text);
  const raw = [entry.builder, entry.startedAt, entry.endedAt].filter(Boolean).join(' · ');
  if (raw) {
    const line = document.createElement('span');
    line.className = 'raw';
    line.dir = 'ltr';
    line.textContent = raw;
    row.append(line);
  }
  return row;
}
function renderDetails(item) {
  const button = el('project-full-log');
  button.setAttribute('aria-pressed', String(fullLog));
  if (preferences.uiMode !== 'advanced') return;
  const cached = fullLogs.get(item.id);
  const entries = fullLog && cached?.key === historyKey(item) ? cached.entries : (item.history ?? []).slice(-10);
  const stored = Number.isInteger(item.steps) && item.steps >= (item.history ?? []).length ? item.steps : (item.history ?? []).length;
  const first = fullLog && cached?.key === historyKey(item) ? 1 : Math.max(1, stored - entries.length + 1);
  const list = el('project-details-list');
  if (!entries.length) {
    const empty = document.createElement('li');
    empty.textContent = t('pp.details.none');
    list.replaceChildren(empty);
  } else list.replaceChildren(...entries.map((entry, index) => detailRow(item, entry, first + index)));
  el('project-details-count').textContent = fullLog && cached?.key !== historyKey(item) ? t('pp.details.loading') : t('pp.details.count', { n: I18N.number(entries.length) });
  if (fullLog && cached?.key !== historyKey(item)) {
    const key = historyKey(item);
    void window.studio.projectLog(item.id).then((list) => {
      fullLogs.set(item.id, { key, entries: list });
      if (shownBrief?.id === item.id) renderDetails(shownBrief);
    }).catch((error) => { el('project-details-count').textContent = friendly(error); });
  }
}
el('project-full-log').onclick = () => {
  fullLog = !fullLog;
  if (shownBrief) renderDetails(shownBrief);
};
// Try again re-runs the step that stopped; Use another AI opens the builder picker or Settings → AI Builders;
// Keep version N hides the card and keeps the version in use. Only the buttons that fit the step are shown.
function renderErrorCard(item, failure) {
  const card = el('project-error');
  card.hidden = !failure;
  if (!failure) return;
  el('project-error-title').textContent = stoppedTitle(failure);
  el('project-error-text').textContent = stoppedText(failure);
  const retry = retryFor(item, failure);
  const retryButton = el('error-retry');
  retryButton.hidden = !retry;
  retryButton.onclick = () => { if (!busy && retry) retry(); };
  const other = otherAiFor(item, failure);
  const otherButton = el('error-other-ai');
  otherButton.hidden = !other;
  otherButton.onclick = () => { if (!busy && other) other(); };
  const keep = el('error-keep');
  const active = item.built && Number.isInteger(item.activeVersion) ? item.activeVersion : undefined;
  keep.hidden = !active;
  keep.textContent = active ? t('pp.err.keep', { n: I18N.number(active) }) : '';
  keep.onclick = () => {
    dismissStep(item, failure);
    renderProjectPage();
    sayKey('pp.kept', { n: I18N.number(active) });
  };
}
// The exact words of the last change or question sent from this window, per project. The history keeps them cut
// to 2,000 characters and with anything that looks like a key hidden, so Send again uses these when they match.
const sentWords = new Map();
function exactWords(item, failure) {
  const saved = failure.type === 'ask' ? failure.question : failure.request;
  const sent = sentWords.get(item.id);
  if (!sent || sent.mode !== failure.type || typeof saved !== 'string') return saved;
  const shown = saved.replace(/…$/, '');
  const same = sent.text === saved || (saved.includes('…') && shown.split('…').every((piece) => sent.text.includes(piece)));
  return same ? sent.text : saved;
}
function retryFor(item, failure) {
  switch (failure.type) {
    case 'questions':
    case 'build': {
      const blocked = (preferences.localOnly && (isCloudBuilder(item.builder) || agentBlocked(item.builder))) || isTurnedOff(item.builder);
      return !item.built && item.mode === 'create' && (item.builder === 'automatic' || usesModel(item.builder) || isAgentBuilder(item.builder)) && !blocked ? () => void retrySaved(item) : undefined;
    }
    case 'compare': return comparable(item) ? () => el('compare-project').click() : undefined;
    case 'refine': {
      const button = el('refine-project');
      return comparable(item) && !button.hidden && !button.disabled ? () => button.click() : undefined;
    }
    case 'study': return item.kind === 'website' && (item.study?.url || item.referenceUrl) && !studyRunning ? () => void studyProject(item) : undefined;
    // A change or a question that stopped is sent again with the same words and mode.
    case 'change':
    case 'ask': {
      const text = exactWords(item, failure);
      return text && composerState(item).ready ? () => sendChange(item, text, failure.type) : undefined;
    }
    default: return undefined;
  }
}
function otherAiFor(item, failure) {
  if ((failure.type === 'build' || failure.type === 'questions') && !item.built && (usesModel(item.builder) || isAgentBuilder(item.builder))) {
    return () => {
      const picker = el('switch-builder');
      if (picker) {
        picker.scrollIntoView({ block: 'nearest' });
        picker.focus();
      } else void openSettings('ai-builders');
    };
  }
  if (failure.type === 'refine') return () => void openSettings('ai-builders');
  // The words go back into the box, in the same mode, with the AI picker open for this one request.
  if (failure.type === 'change' || failure.type === 'ask') {
    return () => {
      el('change-input').value = exactWords(item, failure) ?? '';
      setChangeMode(failure.type);
      showAiPicker();
    };
  }
  return undefined;
}
// The plan: only the steps that apply to the project. A website studies the original first; a website, or an app
// or game with pictures, is compared and refined toward the likeness goal (an app or game only with Match my pictures).
function planSteps(item) {
  if (item.mode !== 'create') return [];
  const goal = preferences.likenessGoal ?? 85;
  const scored = Number.isFinite(item.comparison?.likeness);
  // Study, Compare and Refine apply to a website only when it has something to study: a study or a reference
  // address. A website built from a brief alone is done once it is built.
  const website = item.kind === 'website' && Boolean(item.study || item.referenceUrl);
  const steps = [];
  if (website) steps.push({ type: 'study', label: t('pp.plan.study'), done: Boolean(item.study) });
  steps.push({ type: 'build', label: t('pp.plan.build'), done: Boolean(item.built) });
  if (website || (pictureMode(item) && !godotProject(item))) {
    steps.push({ type: 'compare', label: t('pp.plan.compare'), done: scored });
    if (website || preferences.matchPictures) steps.push({ type: 'refine', label: t('pp.plan.refine', { goal: I18N.number(goal) }), done: scored && item.comparison.likeness >= goal });
  }
  return steps;
}
const stoppedMark = () => {
  const mark = document.createElement('em');
  mark.textContent = t('pp.stoppedHere');
  return mark;
};
function renderPlan(item, failure) {
  const steps = planSteps(item);
  el('project-plan-heading').hidden = !steps.length;
  el('project-plan').hidden = !steps.length;
  const here = steps.findIndex(({ done }) => !done);
  const finished = steps.filter(({ done, type }) => done && failureStep(failure) !== type).length;
  el('project-plan-count').textContent = t('pp.plan.count', { done: I18N.number(finished), total: I18N.number(steps.length) });
  el('project-plan').replaceChildren(...steps.map((step, index) => {
    const row = document.createElement('li');
    const stopped = failureStep(failure) === step.type;
    row.className = step.done && !stopped ? 'done' : stopped || index === here ? 'here' : '';
    const label = document.createElement('span');
    label.textContent = step.label;
    row.append(label);
    if (stopped) row.append(stoppedMark());
    // A Website project without a study (a duplicate, or one saved without it) can study its address from here.
    if (step.type === 'study' && !step.done && !stopped && !isWorking(item.id) && item.referenceUrl) {
      const start = document.createElement('button');
      start.type = 'button';
      start.textContent = t('pp.plan.studyNow');
      start.onclick = () => { if (!busy && !studyRunning) void studyProject(item); };
      row.append(start);
    }
    return row;
  }));
}
// Progress: Study → Build → Check → Ready, with the steps that apply. Ready is done once everything before it is.
function renderRail(item, failure, state) {
  const steps = planSteps(item);
  const done = (type) => steps.find((step) => step.type === type)?.done;
  const rail = [];
  if (steps.some(({ type }) => type === 'study')) rail.push({ type: 'study', key: 'pp.rail.study', done: done('study') });
  rail.push({ type: 'build', key: 'pp.rail.build', done: Boolean(item.built) });
  if (steps.some(({ type }) => type === 'compare')) rail.push({ type: 'check', key: 'pp.rail.check', done: done('compare') && done('refine') !== false });
  rail.push({ type: 'ready', key: 'pp.rail.ready', done: false });
  const stoppedAt = failure ? (failure.type === 'compare' || failure.type === 'refine' ? 'check' : failureStep(failure)) : undefined;
  let here = rail.findIndex((step) => step.type === stoppedAt || !step.done);
  if (here === rail.length - 1 && state === 'ready') here = -1;
  el('project-rail').replaceChildren(...rail.map((step, index) => {
    const row = document.createElement('li');
    row.className = here === -1 || index < here ? 'done' : index === here ? 'here' : '';
    const label = document.createElement('span');
    label.textContent = t(step.key);
    row.append(label);
    if (step.type === stoppedAt) row.append(stoppedMark());
    return row;
  }));
}
const money = (amount) => amount.toLocaleString(I18N.lang === 'ar' ? 'ar-u-nu-latn' : I18N.lang, { style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: amount > 0 && amount < 1 ? 4 : 2 });
function statValue(node, value, note) {
  const parts = [value];
  if (note) {
    const cap = document.createElement('span');
    cap.className = 'cap';
    cap.textContent = note;
    parts.push(cap);
  }
  node.replaceChildren(...parts);
}
function renderCard(item, state) {
  const website = item.kind === 'website';
  el('project-from').textContent = website && item.study?.url ? hostOf(item.study.url) : website && item.referenceUrl ? hostOf(item.referenceUrl)
    : pictureMode(item) ? t('pp.from.pictures') : t('pp.from.brief');
  el('project-with').textContent = builderName(item.builder);
  // The top bar's Local only tag, beside an AI that runs here (a cloud AI cannot build while Local only is on).
  el('project-local-tag').hidden = !preferences.localOnly || isCloudBuilder(item.builder);
  el('project-mode-row').hidden = !(website && (item.study || item.referenceUrl));
  el('project-mode').textContent = studyModeName({ mode: item.studyMode });
  // Time spent: every step's duration added up. Tokens: in + out as the AIs reported them, or an estimate.
  const stats = item.stats ?? {};
  statValue(el('stat-time'), stats.timed ? durationText(stats.ms) : '—');
  statValue(el('stat-tokens'), stats.tokens === undefined ? '—' : stats.estimated ? t('pp.tokens.about', { n: I18N.number(stats.tokens) }) : I18N.number(stats.tokens),
    stats.tokens === undefined ? '' : t(stats.estimated ? 'pp.tokens.estimate' : 'pp.tokens.reported'));
  const cost = stats.cost ?? { kind: 'free' };
  if (cost.kind === 'amount') statValue(el('stat-cost'), cost.estimated ? t('pp.cost.about', { amount: money(cost.amount) }) : money(cost.amount), t('pp.cost.cloud'));
  else if (cost.kind === 'unknown') statValue(el('stat-cost'), '—', t('pp.cost.noPrice'));
  else if (cost.kind === 'plan') statValue(el('stat-cost'), t('pp.cost.plan'), t('pp.cost.planNote'));
  else statValue(el('stat-cost'), t('pp.cost.free'), t('pp.cost.local'));
  statValue(el('stat-likeness'), Number.isFinite(item.comparison?.likeness) ? t('compare.percent', { score: I18N.number(item.comparison.likeness) }) : '—');
  // Actions. Pin needs the folder of compared versions, which a website with a study or an app or game with pictures has.
  const working = state === 'working';
  const active = (item.versions ?? []).find(({ n }) => n === item.activeVersion);
  const pin = el('pin-project');
  pin.hidden = !item.built || !comparable(item) || !active;
  pin.textContent = t(active?.pinned ? 'project.unpin' : 'project.pin');
  pin.setAttribute('aria-pressed', String(active?.pinned === true));
  pin.disabled = working;
  el('rename-project').disabled = working;
  el('delete-project').disabled = working;
  void showThumb(item);
}
// The picture: a screenshot of the version in use when it has been compared, otherwise the section's own art.
async function showThumb(item) {
  const image = el('project-thumb-image');
  const art = el('project-thumb-art');
  const n = item.built ? item.activeVersion : undefined;
  const show = (url) => {
    image.hidden = !url;
    art.hidden = Boolean(url);
    if (url) {
      image.src = url;
      image.alt = t('pp.thumbAlt', { n: I18N.number(n) });
    } else image.removeAttribute('src');
  };
  const scored = (item.versions ?? []).find((entry) => entry.n === n)?.likeness !== undefined;
  if (!n || !comparable(item) || !scored) { show(undefined); return; }
  const key = item.id + ':' + n;
  if (thumbs.has(key)) { show(thumbs.get(key)); return; }
  show(undefined);
  let url = null;
  for (const width of [1440, 768, 390]) {
    try { url = await window.studio.versionImage(item.id, n, width); break; } catch {}
  }
  thumbs.set(key, url);
  if (thumbs.size > 12) thumbs.delete(thumbs.keys().next().value);
  if (shownBrief?.id === item.id && shownBrief.activeVersion === n) show(url);
}
function renderProjectPage() {
  const item = shownBrief;
  if (!item || el('project-card').hidden) return;
  const failure = projectFailure(item);
  const state = projectState(item, failure);
  renderAgentProgress();
  el('project-name').textContent = item.name;
  const badge = el('project-badge');
  badge.dataset.state = state;
  badge.textContent = t('pp.badge.' + state);
  renderActivity(item);
  renderDetails(item);
  renderErrorCard(item, failure);
  renderQuestions(item);
  renderPlan(item, failure);
  renderRail(item, failure, state);
  renderCard(item, state);
  renderApprovals(item);
  renderGameFiles(item);
  renderReview(item);
  renderGodot(item);
  renderComposer(item);
  renderPluginAsks();
}
// ── Settings → Safety on the project page ──
// The builder's questions: each question with its choices as buttons, Build with my answers once every question
// has one, Let the AI decide for the whole card, and Cancel build, which clears them. The picks are kept per set
// of questions while the window is open; the main process checks them again.
const questionPicks = new Map();
function renderQuestions(item) {
  const card = el('build-questions');
  const waiting = item.pendingQuestions;
  card.hidden = !waiting || isWorking(item.id);
  if (card.hidden) return;
  const picks = questionPicks.get(waiting.id) ?? waiting.questions.map(() => null);
  questionPicks.set(waiting.id, picks);
  el('build-questions-list').replaceChildren(...waiting.questions.map(({ question, choices }, index) => {
    const row = document.createElement('li');
    const text = document.createElement('p');
    text.className = 'pp-q';
    text.dir = 'auto';
    text.id = 'build-question-' + index;
    text.textContent = question;
    const group = document.createElement('div');
    group.className = 'pp-choices';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-labelledby', text.id);
    group.append(...choices.map((choice, n) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dir = 'auto';
      button.textContent = choice;
      button.setAttribute('aria-pressed', String(picks[index] === n));
      button.onclick = () => {
        picks[index] = picks[index] === n ? null : n;
        renderQuestions(item);
        el('build-questions-list').querySelectorAll('.pp-choices')[index]?.querySelectorAll('button')[n]?.focus();
      };
      return button;
    }));
    row.append(text, group);
    return row;
  }));
  el('questions-build').disabled = busy || picks.some((pick) => pick === null);
  el('questions-decide').disabled = busy;
  el('questions-build').onclick = () => sendAnswers(item, picks.slice());
  el('questions-decide').onclick = () => sendAnswers(item, null);
  el('questions-cancel').onclick = () => void run(async () => {
    await window.studio.cancelBuild(item.id);
    questionPicks.delete(waiting.id);
    await reloadShown(item.id);
    sayKey('pp.q.canceled');
  });
}
function sendAnswers(item, answers) {
  if (busy || isWorking(item.id)) return;
  el('questions-build').disabled = true;
  el('questions-decide').disabled = true;
  questionPicks.delete(item.pendingQuestions?.id);
  sayKey('pp.q.sent', { name: item.name });
  background(() => window.studio.answerQuestions(item.id, answers).catch(async (error) => {
    await reloadShown(item.id);
    throw error;
  }), finishedBuild);
  // The card goes at once; the build shows in the queue and in What happened.
  el('build-questions').hidden = true;
}
// Game files: the owner's own pictures, sounds, 3D models and fonts for a Godot or Rust game a coding agent builds.
// Each is checked in the main process when added; refused ones are named with the reason.
function renderGameFiles(item) {
  const area = el('project-game-files');
  // Unreal and Unity games are built from code only: no game files.
  area.hidden = item.kind !== 'game' || !String(item.builder ?? '').startsWith('agent-') || item.engine === 'unreal' || item.engine === 'unity';
  if (area.hidden) return;
  const files = Array.isArray(item.gameFiles) ? item.gameFiles : [];
  // A Rust game cannot use 3D models: its note says so (data-i18n keeps it right after a language change).
  const note = el('project-game-files-note');
  note.dataset.i18n = item.engine === 'rust' ? 'gamefiles.noteRust' : 'gamefiles.note';
  note.textContent = t(note.dataset.i18n);
  const list = el('project-game-files-list');
  if (!files.length) {
    const empty = document.createElement('li');
    empty.className = 'form-note';
    empty.textContent = t('gamefiles.empty');
    list.replaceChildren(empty);
  } else list.replaceChildren(...files.map((file) => {
    const row = document.createElement('li');
    row.className = 'pp-approval';
    const text = document.createElement('span');
    text.dir = 'auto';
    text.textContent = file.name + ' · ' + t('gamefiles.kind.' + file.kind) + ' · ' + sizeText(file.bytes || 0);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ghost';
    button.textContent = t('common.remove');
    button.setAttribute('aria-label', t('gamefiles.removeAria', { name: file.name }));
    button.onclick = () => void run(async () => {
      const updated = await window.studio.removeGameFile(item.id, file.name);
      if (shownBrief?.id === updated.id) showBrief(updated);
      await refresh();
      sayKey('gamefiles.removed', { name: file.name });
    });
    row.append(text, button);
    return row;
  }));
  renderAssets(item);
  el('project-game-files-add').onclick = () => void run(async () => {
    const { item: updated, added, refused } = await window.studio.addGameFiles(item.id);
    if (shownBrief?.id === updated.id) showBrief(updated);
    await refresh();
    const lines = [...(added.length ? [t('gamefiles.added', { names: added.join(', ') })] : []), ...refused.map(({ name, reason }) => t('gamefiles.refused.' + reason, { name }))];
    if (lines.length) say(() => lines.join(' '));
  });
}
// ── Generated pictures and 3D models (game-assets.mjs in the main process) ──
// Prices are fal.ai's published ones, shown as estimates. Nothing is bought without a click that names the price.
let assetState;
async function loadAssetState() {
  try { assetState = await window.studio.assetsState(); } catch { assetState = undefined; }
  return assetState;
}
function assetPrice(kind, { textured = true, fromPicture = false } = {}) {
  const pictures = assetState?.pictureModels ?? {};
  if (kind === 'picture') return pictures[assetState?.pictureModel]?.usd ?? 0;
  const model = textured ? assetState?.model?.texturedUsd ?? 0 : assetState?.model?.usd ?? 0;
  return Math.round((model + (fromPicture ? 0 : pictures['flux-schnell']?.usd ?? 0)) * 100) / 100;
}
const assetBusy = new Set();
function assetResult(result) {
  const lines = [];
  if (result.made.length) lines.push(t('assets.made', { names: result.made.join(', ') }));
  for (const { name, message } of result.failed) lines.push(t('assets.failed', { name, reason: friendly(new Error(message)) }));
  return lines.join(' ');
}
async function assetWork(item, work) {
  if (assetBusy.has(item.id)) return;
  assetBusy.add(item.id);
  const status = el('asset-status');
  show(status, () => t('assets.making'));
  renderAssets(item);
  try {
    const result = await work();
    if (shownBrief?.id === result.item.id) showBrief(result.item);
    await refresh();
    show(status, () => assetResult(result));
    // Ask for a change, filled in: the owner reads it and presses Send.
    if (result.made.length) {
      const input = el('change-input');
      if (!input.disabled && !input.value.trim()) input.value = t('assets.useRequest', { names: result.made.join(', ') });
    }
  } catch (error) { show(status, () => friendly(error)); }
  finally {
    assetBusy.delete(item.id);
    if (shownBrief?.id === item.id) renderAssets(shownBrief);
  }
}
function renderAssets(item) {
  if (!assetState) { void loadAssetState().then(() => { if (assetState && shownBrief?.id === item.id) renderAssets(shownBrief); }); return; }
  const busyNow = assetBusy.has(item.id);
  const budget = typeof item.assetBudget === 'number' ? item.assetBudget : assetState.budget;
  const spent = typeof item.assetSpent === 'number' ? item.assetSpent : 0;
  el('asset-budget-text').textContent = t('assets.budget.text', { spent: money(spent), budget: money(budget) });
  el('asset-budget-change').onclick = () => {
    const form = el('asset-budget-form');
    form.hidden = !form.hidden;
    el('asset-budget-input').value = String(budget);
    if (!form.hidden) el('asset-budget-input').focus();
  };
  el('asset-budget-form').onsubmit = (event) => {
    event.preventDefault();
    void run(async () => {
      const updated = await window.studio.setAssetBudget(item.id, Number(el('asset-budget-input').value));
      el('asset-budget-form').hidden = true;
      if (shownBrief?.id === updated.id) showBrief(updated);
      await refresh();
    });
  };
  // Make with AI
  const noKey = !assetState.hasKey;
  el('asset-make-nokey').hidden = !noKey;
  const kind = el('asset-kind');
  // No 3D models for a Rust game: Make with AI offers pictures only.
  const rustGame = item.engine === 'rust';
  kind.querySelector('option[value="model"]').hidden = rustGame;
  if (rustGame) kind.value = 'picture';
  const from = el('asset-from');
  const pictures = (Array.isArray(item.gameFiles) ? item.gameFiles : []).filter((file) => file.kind === 'picture');
  const chosen = from.value;
  from.replaceChildren(from.options[0], ...pictures.map((file) => { const option = document.createElement('option'); option.value = file.name; option.textContent = file.name; return option; }));
  from.options[0].textContent = t('assets.make.fromText');
  if (pictures.some((file) => file.name === chosen)) from.value = chosen;
  const priceNow = () => assetPrice(kind.value, { textured: el('asset-textured').checked, fromPicture: Boolean(from.value) });
  const button = el('asset-make-button');
  const update = () => {
    const model = kind.value === 'model';
    el('asset-from-row').hidden = !model || !pictures.length;
    el('asset-textured-row').hidden = !model;
    button.textContent = t('assets.make.button', { price: money(priceNow()) });
    button.disabled = noKey || busyNow || el('asset-description').value.trim().length < 3;
  };
  for (const control of [kind, from, el('asset-textured'), el('asset-description')]) { control.disabled = noKey || busyNow; control.oninput = update; control.onchange = update; }
  update();
  button.onclick = () => void assetWork(item, async () => {
    const result = await window.studio.makeGameAsset(item.id, { kind: kind.value, description: el('asset-description').value, textured: el('asset-textured').checked, from: kind.value === 'model' ? from.value : '' });
    if (result.made.length) el('asset-description').value = '';
    return result;
  });
  // The AI's shopping list
  const wishes = Array.isArray(item.wishList) ? item.wishList : [];
  el('asset-wishlist').hidden = !wishes.length;
  const make = el('asset-wishlist-make');
  const list = el('asset-wishlist-items');
  const ticked = new Set([...list.querySelectorAll('input:checked')].map((box) => box.value));
  list.replaceChildren(...wishes.map((wish) => {
    const row = document.createElement('li');
    const label = document.createElement('label');
    label.className = 'pp-check';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = wish.name;
    box.checked = ticked.has(wish.name);
    box.disabled = noKey || busyNow;
    const text = document.createElement('span');
    text.dir = 'auto';
    text.textContent = t('assets.wish.item', { kind: t('gamefiles.kind.' + wish.kind), description: wish.description, price: money(assetPrice(wish.kind)) }) + (wish.why ? ' · ' + wish.why : '');
    label.append(box, ' ', text);
    row.append(label);
    return row;
  }));
  const total = () => {
    const names = [...list.querySelectorAll('input:checked')].map((box) => box.value);
    const sum = wishes.filter((wish) => names.includes(wish.name)).reduce((all, wish) => all + assetPrice(wish.kind), 0);
    make.textContent = t('assets.wish.make', { n: names.length, price: money(Math.round(sum * 100) / 100) });
    make.disabled = noKey || busyNow || !names.length;
    return names;
  };
  list.onchange = total;
  total();
  make.onclick = () => {
    const names = total();
    if (names.length) void assetWork(item, () => window.studio.makeWishList(item.id, names));
  };
  el('asset-wishlist-dismiss').disabled = busyNow;
  el('asset-wishlist-dismiss').onclick = () => void run(async () => {
    const updated = await window.studio.dismissWishList(item.id);
    if (shownBrief?.id === updated.id) showBrief(updated);
    await refresh();
  });
}
// Settings → Builds → Game assets
async function renderAssetSettings() {
  const state = await loadAssetState();
  if (!state) return;
  el('fal-key-state').textContent = t(state.hasKey ? 'assets.key.saved' : 'assets.key.none');
  el('fal-key-remove').hidden = !state.hasKey;
  el('asset-default-budget').value = String(state.budget);
  const select = el('picture-model');
  select.replaceChildren(...Object.entries(state.pictureModels).map(([id, model]) => {
    const option = document.createElement('option');
    option.value = id;
    option.textContent = t('assets.pictureModel.option', { name: model.name, price: money(model.usd) });
    return option;
  }));
  select.value = state.pictureModel;
}
async function saveAssetSettings(value, done) {
  const status = el('assets-settings-status');
  try {
    assetState = await window.studio.assetsSave(value);
    await renderAssetSettings();
    show(status, () => t(done));
    if (shownBrief) renderAssets(shownBrief);
  } catch (error) { show(status, () => friendly(error)); }
}
el('fal-key-save').onclick = () => {
  const key = el('fal-key').value.trim();
  if (!key) return;
  el('fal-key').value = '';
  void saveAssetSettings({ key }, 'assets.key.savedNow');
};
el('fal-key-remove').onclick = () => void saveAssetSettings({ removeKey: true }, 'assets.key.removed');
el('asset-default-budget').onchange = () => void saveAssetSettings({ budget: Number(el('asset-default-budget').value) }, 'assets.settings.saved');
el('picture-model').onchange = () => void saveAssetSettings({ pictureModel: el('picture-model').value }, 'assets.settings.saved');
// Approvals: whether the project sends to a cloud provider without asking ("Always for this project", with Take
// back), and the project's own Builder's questions and Auto mode, each with Use default.
const providerNames = { 'cloud-openai': 'OpenAI', 'cloud-anthropic': 'Anthropic', 'cloud-gemini': 'Gemini', 'cloud-nvidia': 'NVIDIA', 'cloud-openrouter': 'OpenRouter' };
function renderApprovals(item) {
  const area = el('project-approvals-area');
  area.hidden = item.mode !== 'create';
  if (area.hidden) return;
  const approval = item.cloudApproved;
  el('project-approval').hidden = !approval;
  el('project-approval-text').textContent = approval ? t('pp.approval.cloud', { provider: providerNames[approval.provider] ?? approval.provider }) : '';
  const questions = el('project-questions');
  questions.options[0].textContent = t('safety.useDefault', { value: t(preferences.builderQuestions === 'decide' ? 'safety.questions.decide' : 'safety.questions.ask') });
  questions.value = item.questions === 'ask' || item.questions === 'decide' ? item.questions : 'default';
  const auto = el('project-auto');
  auto.options[0].textContent = t('safety.useDefault', { value: t(preferences.autoMode ? 'safety.on' : 'safety.off') });
  auto.value = typeof item.autoMode === 'boolean' ? (item.autoMode ? 'on' : 'off') : 'default';
  // Settings → Plugins: "Always allow this plugin in this project", each with Remove.
  el('project-plugin-approvals').replaceChildren(...(item.pluginApproved ?? []).map(({ plugin }) => {
    const row = document.createElement('li');
    row.className = 'pp-approval';
    const text = document.createElement('span');
    text.dir = 'auto';
    text.textContent = t('pp.approval.plugin', { plugin });
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'ghost';
    button.textContent = t('common.remove');
    button.setAttribute('aria-label', t('ai.removeAria', { name: plugin }));
    button.onclick = () => void run(async () => {
      const updated = await window.studio.revokePluginApproval(item.id, plugin);
      if (shownBrief?.id === updated.id) showBrief(updated);
      await refresh();
      sayKey('pp.approval.pluginRemoved', { plugin });
    });
    row.append(text, button);
    return row;
  }));
}
async function saveProjectSafety(change) {
  const item = shownBrief;
  if (!item) return;
  try {
    const updated = await window.studio.projectSafety(item.id, change);
    if (shownBrief?.id === updated.id) showBrief(updated);
    await refresh();
    sayKey('pp.safety.saved');
  } catch (error) {
    say(() => friendly(error));
    renderProjectPage();
  }
}
el('project-questions').onchange = () => void saveProjectSafety({ questions: el('project-questions').value });
el('project-auto').onchange = () => {
  const value = el('project-auto').value;
  void saveProjectSafety({ autoMode: value === 'default' ? 'default' : value === 'on' });
};
el('project-approval-revoke').onclick = () => void run(async () => {
  const item = shownBrief;
  const provider = item?.cloudApproved?.provider;
  if (!item || !provider) return;
  const updated = await window.studio.revokeCloudApproval(item.id);
  showBrief(updated);
  await refresh();
  sayKey('pp.approval.revoked', { provider: providerNames[provider] ?? provider });
});
// Reads the saved list again and redraws the project if it is still on screen.
async function reloadShown(id) {
  if (!id) return;
  await refresh();
  const updated = lastBriefs.find((entry) => entry.id === id);
  if (updated && shownBrief?.id === id) showBrief(updated);
}
// Studies a saved Website project's address again (Try again, or Study it now). The main process keeps the
// project's study mode and replaces the old study, keeping the page in use and pinned versions.
function studyProject(item) {
  const url = item.study?.url ?? item.referenceUrl;
  return run(async () => {
    studyFor = item.id;
    studySince = Date.now();
    studyLine = undefined;
    renderProjectPage();
    try {
      await studySite({ url, projectId: item.id });
      studyShots.clear();
      sayKey('status.studyComplete');
    } finally {
      studyFor = undefined;
      await reloadShown(item.id).catch(() => {});
    }
  });
}
function closeRename() {
  el('rename-form').hidden = true;
  el('project-name').hidden = false;
}
el('rename-project').onclick = () => {
  if (busy || !shownBrief) return;
  el('rename-input').value = shownBrief.name;
  el('project-name').hidden = true;
  el('rename-form').hidden = false;
  el('rename-input').focus();
  el('rename-input').select();
};
el('rename-cancel').onclick = closeRename;
el('rename-input').onkeydown = (event) => { if (event.key === 'Escape') { event.preventDefault(); closeRename(); el('rename-project').focus(); } };
el('rename-form').onsubmit = (event) => {
  event.preventDefault();
  const item = shownBrief;
  const name = el('rename-input').value;
  if (!item) return;
  void run(async () => {
    const updated = await window.studio.renameProject(item.id, name);
    showBrief(updated);
    await refresh();
    sayKey('pp.renamed', { name: updated.name });
  });
};
el('duplicate-project').onclick = () => void run(async () => {
  const item = shownBrief;
  if (!item) return;
  const copy = await window.studio.duplicateProject(item.id, t('pp.copyName', { name: item.name.slice(0, 88) }));
  showBrief(copy);
  await refresh();
  sayKey('pp.duplicated', { name: copy.name });
});
el('open-folder').onclick = () => void run(async () => {
  if (shownBrief) await window.studio.openProjectFolder(shownBrief.id);
});
el('pin-project').onclick = () => void run(async () => {
  const item = shownBrief;
  const n = item?.activeVersion;
  if (!item || !Number.isInteger(n)) return;
  const pinned = (item.versions ?? []).find((entry) => entry.n === n)?.pinned === true;
  const updated = await window.studio.pinVersion(item.id, n, !pinned);
  showBrief(updated);
  await refresh();
  sayKey(pinned ? 'versions.unpinned' : 'versions.pinned', { n });
  void showPinnedSize();
});

// ── Ask for a change: the change box under the plan ──
// Change it (the default) asks the AI for a new page, which waits in the review panel until you keep or discard
// it; Just ask gets an answer in words, shown in What happened, and changes nothing. The main process checks
// everything again (Local only, cloud consent, the AI that is on, one draft per project); the window only reflects
// it. Shortcuts (assets/shortcuts.js) open from the Shortcuts button and from "/" at the start of the box.
const shortcuts = window.TwinShortcuts;
let changeMode = 'change';
let changeAi = ''; // another AI for the next request only; '' means the project's own (see refinerFor)
let changeFor; // the project these choices belong to
let shortcutOpen = false;
let shortcutFrom = 'button'; // 'button': focus moves into the list; 'slash': focus stays in the box
let shortcutActive = -1;
let shortcutShown = [];
let reviewWidth = 1440;
const reviewShots = new Map();
// The AIs that could take a change now: saved, turned on, and allowed by Local only.
const changeAis = () => [...localBuilders, ...(preferences.localOnly ? [] : cloudBuilders), ...usableAgents().filter(({ id }) => !agentBlocked(id))].filter(({ id }) => !isTurnedOff(id));
function composerState(item) {
  const built = item?.mode === 'create' && item.built === true;
  const builder = changeAi || changerFor(item ?? {});
  const working = Boolean(item) && isWorking(item.id);
  const model = (usesModel(builder) || isAgentBuilder(builder)) && savedAi(builder);
  const off = isTurnedOff(builder);
  const blocked = preferences.localOnly && (isCloudBuilder(builder) || agentBlocked(builder));
  // A folder of files is changed by a coding agent only.
  const folder = treeProject(item) && !isAgentBuilder(builder);
  const note = !built ? 'pp.composer.notBuilt' : item.draft ? 'pp.composer.draftWaiting' : working ? 'pp.composer.working'
    : folder ? 'pp.composer.folderNeedsAgent' : !model ? 'pp.composer.needsAi' : off ? 'pp.composer.aiOff' : blocked ? 'pp.composer.localOnly'
    : isAgentBuilder(builder) ? (changeMode === 'ask' ? 'pp.composer.agentAskNote' : 'pp.composer.agentChangeNote')
    : changeMode === 'ask' ? 'pp.composer.askNote' : 'pp.composer.changeNote';
  return { built, builder, ready: built && !item.draft && !working && model && !off && !blocked && !folder, note };
}
// The models of a coding agent as <option>s: OpenCode's list with where each one sends the project, or Claude
// Code's aliases after Default.
const placeNames = { local: 'agents.place.local', home: 'agents.place.home', cloud: 'agents.place.cloud' };
function agentModelOptions(id) {
  const entry = agentEntry(id);
  // TwinStudio's own AIs (twinstudio-…/main) show by their name only, marked as TwinStudio's.
  const own = (model) => String(model.id).startsWith('twinstudio-');
  const options = (entry?.models ?? []).map((model) => new Option((own(model) ? 'TwinStudio · ' + (model.name || model.id) : model.name && model.name !== model.id ? model.name + ' · ' + model.id : model.id) + ' (' + t(placeNames[model.place] ?? 'agents.place.cloud') + ')', model.id));
  return id === 'agent-claude' ? [new Option(t('agents.model.default'), ''), ...options] : options;
}
function fillModelPicker(select, id, wanted) {
  const options = agentModelOptions(id);
  select.replaceChildren(...options);
  const values = options.map(({ value }) => value);
  // An agent with no saved model has model undefined: that is the Default option (''), never the text "undefined".
  const saved = agentEntry(id)?.model ?? '';
  select.value = values.includes(wanted) ? wanted : values.includes(saved) ? saved : values[0] ?? '';
  return options.length > 0;
}
let changeModel = '';
function renderChangeModel(item, builder) {
  const row = el('change-model-row');
  const select = el('change-model');
  const show = isAgentBuilder(builder) && agentModelOptions(builder).length > 0 && composerState(item).built;
  row.hidden = !show;
  if (!show) { changeModel = ''; return; }
  const wanted = changeModel || (item.builder === builder ? item.agentModel : undefined);
  fillModelPicker(select, builder, wanted);
  changeModel = select.value;
}
el('change-model').onchange = () => { changeModel = el('change-model').value; };
function updateSend() {
  const item = shownBrief;
  const value = el('change-input').value;
  el('change-send').disabled = !item || !composerState(item).ready || !value.trim() || shortcuts.shortcutQuery(value) !== undefined;
}
function renderComposer(item) {
  if (changeFor !== item.id) {
    changeFor = item.id;
    changeMode = 'change';
    changeAi = '';
    el('change-ai-row').hidden = true;
    el('change-input').value = '';
    closeShortcuts();
  }
  const state = composerState(item);
  el('change-input').disabled = !state.built;
  for (const button of document.querySelectorAll('[data-change-mode]')) {
    button.setAttribute('aria-pressed', String(button.dataset.changeMode === changeMode));
    button.disabled = !state.built;
  }
  const job = queueJobs.find(({ id }) => id === item.id);
  el('change-cancel').hidden = !(job && (job.kind === 'change' || job.kind === 'ask'));
  el('change-note').textContent = t(state.note, { name: builderName(state.builder) });
  renderChangeModel(item, state.builder);
  // Plugins are offered only to a local or home-network AI; with a cloud AI the composer says so.
  const pluginNote = el('change-plugins-note');
  pluginNote.hidden = !state.built || !pluginsOn() || !usesModel(state.builder);
  pluginNote.textContent = pluginNote.hidden ? '' : t(isCloudBuilder(state.builder) ? 'plugins.cloudNote' : 'plugins.localNote');
  if (!el('change-ai-row').hidden) fillAiPicker(item);
  if (shortcutOpen) drawShortcuts();
  updateSend();
}
function setChangeMode(next) {
  changeMode = next === 'ask' ? 'ask' : 'change';
  if (shownBrief) renderComposer(shownBrief);
  el('change-input').focus();
}
for (const button of document.querySelectorAll('[data-change-mode]')) button.onclick = () => setChangeMode(button.dataset.changeMode);
// Choose the AI for this change: the project's own first, then every other AI that could take it now.
function fillAiPicker(item) {
  const own = changerFor(item);
  const picker = el('change-ai');
  // A folder project can only be changed by a coding agent.
  picker.replaceChildren(new Option(t('pp.composer.aiDefault', { name: builderName(own) }), ''),
    ...changeAis().filter(({ id }) => id !== own && (!treeProject(item) || isAgentBuilder(id))).map((entry) => new Option(builderOption(entry), entry.id)));
  if (![...picker.options].some((option) => option.value === changeAi)) changeAi = '';
  picker.value = changeAi;
}
function showAiPicker() {
  if (!shownBrief) return;
  el('change-ai-row').hidden = false;
  renderComposer(shownBrief);
  el('change-ai').focus();
}
el('change-ai').onchange = () => {
  changeAi = el('change-ai').value;
  if (shownBrief) renderComposer(shownBrief);
};
// Sends the request in the box. A change or a question runs in the background like Refine, with Cancel in the
// queue and beside the box; the box is emptied at once, and a stopped request can be sent again from its card.
function sendChange(item, text, mode) {
  const value = String(text ?? '').trim();
  if (!item || !value || !composerState(item).ready) return;
  sentWords.set(item.id, { mode, text: value });
  const builder = changeAi || undefined;
  const name = builderName(builder ?? changerFor(item));
  const model = isAgentBuilder(builder ?? changerFor(item)) && changeModel ? changeModel : undefined;
  changeAi = '';
  changeModel = '';
  el('change-ai-row').hidden = true;
  el('change-input').value = '';
  closeShortcuts();
  el('change-send').disabled = true;
  sayKey(mode === 'ask' ? 'queue.askStarted' : 'queue.changeStarted', { name });
  agentLog.delete(item.id);
  background(() => window.studio.changeProject(item.id, value, mode, builder, model).catch(async (error) => {
    await reloadShown(item.id);
    throw error;
  }), (updated) => {
    const declined = updated.change?.stop === 'declined';
    const done = withFit(updated.id, declined ? () => t('refine.declined') : mode === 'ask' ? () => t('pp.answered', { name }) : () => t('cr.ready'));
    // An AI that refused the plugin tools answered without them: one more line says so.
    const status = updated.pluginsUnsupported ? () => done() + ' ' + t('plugins.unsupported', { name }) : done;
    if (shownBrief?.id === updated.id) {
      showBrief(updated);
      say(status);
      if (!declined && mode === 'change') el('change-review').scrollIntoView({ block: 'nearest' });
    } else say(() => t('queue.named', { name: updated.name, status: status() }));
  });
}
el('change-form').onsubmit = (event) => event.preventDefault();
el('change-send').onclick = () => sendChange(shownBrief, el('change-input').value, changeMode);
el('change-cancel').onclick = () => {
  if (!shownBrief) return;
  el('change-cancel').disabled = true;
  void window.studio.cancelBuild(shownBrief.id).catch(() => {}).finally(() => { el('change-cancel').disabled = false; });
};
el('change-input').oninput = () => {
  if (shortcuts.shortcutQuery(el('change-input').value) !== undefined) openShortcuts('slash');
  else if (shortcutOpen && shortcutFrom === 'slash') closeShortcuts();
  updateSend();
};
el('change-input').onkeydown = (event) => {
  if (shortcutOpen && shortcutFrom === 'slash' && listKey(event)) return;
  if (event.key !== 'Enter' || event.isComposing) return;
  event.preventDefault();
  const item = shownBrief;
  if (!item) return;
  const value = el('change-input').value;
  // A box holding just a command, such as "/undo", runs it; any other "/word" is never sent to the AI.
  const command = shortcuts.commandItem(currentShortcuts(item), value);
  if (command) chooseShortcut(command);
  else if (shortcuts.shortcutQuery(value) === undefined) sendChange(item, value, changeMode);
};

// The shortcut list. Each item runs what its own button or call on the page runs; none sends text to an AI.
const shortcutActions = {
  refine: () => el('refine-project').click(),
  compare: () => el('compare-project').click(),
  study: () => void studyProject(shownBrief),
  undo: () => void useVersionN(shownBrief, previousVersion(shownBrief)),
  pin: () => el('pin-project').click(),
  rename: () => el('rename-project').click(),
  duplicate: () => el('duplicate-project').click(),
  open: () => el('preview-project').click(),
  folder: () => el('open-folder').click(),
  export: () => el('export-project').click(),
  ask: () => setChangeMode('ask'),
  change: () => setChangeMode('change'),
  ai: () => showAiPicker(),
};
// Undo makes the version before the one in use active again: the highest version number below it.
function previousVersion(item) {
  const older = (item?.versions ?? []).map(({ n }) => n).filter((n) => Number.isInteger(n) && n < item.activeVersion);
  return older.length ? Math.max(...older) : undefined;
}
const pinnedNow = (item) => (item?.versions ?? []).find(({ n }) => n === item.activeVersion)?.pinned === true;
function currentShortcuts(item) {
  const refine = el('refine-project');
  return shortcuts.shortcutList({
    built: item.mode === 'create' && item.built === true, comparable: comparable(item),
    refineShown: !refine.hidden, refineReady: !refine.disabled,
    website: item.kind === 'website', studyUrl: Boolean(item.study?.url || item.referenceUrl),
    previous: previousVersion(item), pinShown: !el('pin-project').hidden,
    working: busy || isWorking(item.id), studying: studyRunning, mode: changeMode, ais: changeAis().length,
  });
}
const shortcutLabel = (entry) => t(entry.id === 'compare' && pictureMode(shownBrief) ? 'compare.runPictures'
  : entry.id === 'pin' && pinnedNow(shownBrief) ? 'project.unpin' : entry.label);
function openShortcuts(from) {
  if (!shownBrief) return;
  const again = shortcutOpen && shortcutFrom === from;
  shortcutOpen = true;
  shortcutFrom = from;
  if (!again) shortcutActive = -1;
  el('shortcut-list').hidden = false;
  el('shortcut-button').setAttribute('aria-expanded', 'true');
  el('change-input').setAttribute('aria-expanded', String(from === 'slash'));
  drawShortcuts();
  if (from === 'button') el('shortcut-list').focus();
}
function closeShortcuts() {
  shortcutOpen = false;
  shortcutActive = -1;
  el('shortcut-list').hidden = true;
  el('shortcut-list').replaceChildren();
  el('shortcut-button').setAttribute('aria-expanded', 'false');
  el('change-input').setAttribute('aria-expanded', 'false');
  el('change-input').removeAttribute('aria-activedescendant');
  el('shortcut-list').removeAttribute('aria-activedescendant');
}
function drawShortcuts() {
  const item = shownBrief;
  if (!item) { closeShortcuts(); return; }
  const query = shortcutFrom === 'slash' ? shortcuts.shortcutQuery(el('change-input').value) ?? '' : '';
  shortcutShown = shortcuts.filterShortcuts(currentShortcuts(item), query, shortcutLabel);
  if (!shortcutShown[shortcutActive]?.enabled) shortcutActive = shortcutShown.findIndex(({ enabled }) => enabled);
  const groups = shortcuts.groups.map((group) => {
    const entries = shortcutShown.filter((entry) => entry.group === group);
    if (!entries.length) return undefined;
    const box = document.createElement('div');
    box.setAttribute('role', 'group');
    const heading = document.createElement('div');
    heading.className = 'sc-group';
    heading.id = 'sc-group-' + group;
    heading.setAttribute('role', 'presentation');
    heading.textContent = t('sc.group.' + group);
    box.setAttribute('aria-labelledby', heading.id);
    box.append(heading, ...entries.map(shortcutOption));
    return box;
  }).filter(Boolean);
  if (!groups.length) {
    const empty = document.createElement('p');
    empty.className = 'sc-empty';
    empty.textContent = t('sc.none');
    groups.push(empty);
  }
  el('shortcut-list').replaceChildren(...groups);
  const owner = el(shortcutFrom === 'slash' ? 'change-input' : 'shortcut-list');
  const active = shortcutShown[shortcutActive];
  if (active) owner.setAttribute('aria-activedescendant', 'sc-' + active.id);
  else owner.removeAttribute('aria-activedescendant');
  if (active) document.getElementById('sc-' + active.id)?.scrollIntoView({ block: 'nearest' });
}
function shortcutOption(entry) {
  const option = document.createElement('div');
  option.id = 'sc-' + entry.id;
  option.className = 'sc-option';
  option.setAttribute('role', 'option');
  option.setAttribute('aria-selected', String(shortcutShown[shortcutActive] === entry));
  if (!entry.enabled) option.setAttribute('aria-disabled', 'true');
  const label = document.createElement('span');
  label.className = 'sc-label';
  label.textContent = shortcutLabel(entry);
  const command = document.createElement('span');
  command.className = 'sc-command';
  command.dir = 'ltr';
  command.textContent = entry.command;
  const hint = document.createElement('small');
  hint.className = 'sc-hint';
  hint.textContent = t(entry.hint, { n: I18N.number(previousVersion(shownBrief) ?? 0) });
  option.append(label, command, hint);
  option.onmousedown = (event) => event.preventDefault();
  option.onclick = () => chooseShortcut(entry);
  return option;
}
// Arrow keys, Home and End move between the items that can be chosen; Enter chooses; Escape closes.
function listKey(event) {
  const enabled = shortcutShown.map((entry, index) => (entry.enabled ? index : -1)).filter((index) => index !== -1);
  const at = enabled.indexOf(shortcutActive);
  if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    if (!enabled.length) return true;
    shortcutActive = event.key === 'Home' ? enabled[0] : event.key === 'End' ? enabled.at(-1)
      : enabled[(at + (event.key === 'ArrowDown' ? 1 : -1) + enabled.length) % enabled.length];
    drawShortcuts();
    return true;
  }
  if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    const entry = shortcutShown[shortcutActive];
    if (entry) chooseShortcut(entry);
    return true;
  }
  if (event.key === 'Escape') {
    event.preventDefault();
    const from = shortcutFrom;
    closeShortcuts();
    el(from === 'slash' ? 'change-input' : 'shortcut-button').focus();
    return true;
  }
  if (event.key === 'Tab') closeShortcuts();
  return false;
}
function chooseShortcut(entry) {
  if (!entry?.enabled || !shownBrief) return;
  const input = el('change-input');
  if (shortcutFrom === 'slash' || shortcuts.commandItem([entry], input.value)) input.value = '';
  closeShortcuts();
  updateSend();
  shortcutActions[entry.id]?.();
}
el('shortcut-button').onclick = () => (shortcutOpen && shortcutFrom === 'button' ? closeShortcuts() : openShortcuts('button'));
el('shortcut-list').onkeydown = (event) => { if (shortcutFrom === 'button') listKey(event); };
document.addEventListener('pointerdown', (event) => {
  if (!shortcutOpen || !(event.target instanceof Element)) return;
  if (!event.target.closest('#shortcut-list, #shortcut-button, #change-input')) closeShortcuts();
});

// The review panel: the waiting change beside the page in use, at the chosen width, with Keep, Discard and Open
// new in preview. Send stays off until it is kept or discarded.
function renderReview(item) {
  const draft = item.draft;
  el('change-review').hidden = !draft;
  if (!draft) return;
  el('change-review-request').textContent = draft.request;
  el('change-review-meta').textContent = [draft.builder && builderName(draft.builder), tokensText(draft), Number.isFinite(draft.ms) ? durationText(draft.ms) : ''].filter(Boolean).join(' · ');
  const likeness = el('change-review-likeness');
  likeness.hidden = !Number.isFinite(draft.newLikeness);
  if (!likeness.hidden) {
    likeness.textContent = Number.isFinite(draft.oldLikeness)
      ? t('cr.likeness', { before: I18N.number(draft.oldLikeness), after: I18N.number(draft.newLikeness) })
      : t('cr.likenessNew', { after: I18N.number(draft.newLikeness) });
  }
  const godot = ['godot', 'rust', 'unreal', 'unity'].includes(draft.engine);
  el('change-review-godot').hidden = !godot;
  // "the new page" for a website, "the changed game" for Godot; data-i18n keeps it right after a language change.
  const note = el('change-review-note');
  note.dataset.i18n = godot ? 'cr.noteGodot' : 'cr.note';
  note.textContent = t(note.dataset.i18n);
  el('change-preview').hidden = godot;
  if (godot) renderGodotDraft(item, draft);
  const widths = !godot && Array.isArray(draft.widths) ? draft.widths : [];
  if (!widths.includes(reviewWidth)) reviewWidth = widths.includes(1440) ? 1440 : widths[0] ?? 1440;
  el('change-review-widths').hidden = widths.length < 2;
  for (const button of document.querySelectorAll('[data-review-width]')) {
    const width = Number(button.dataset.reviewWidth);
    button.hidden = !widths.includes(width);
    button.setAttribute('aria-pressed', String(width === reviewWidth));
  }
  el('change-review-shots').hidden = !widths.length;
  el('change-review-noshots').hidden = godot || Boolean(widths.length);
  const working = isWorking(item.id);
  el('change-keep').disabled = working;
  el('change-discard').disabled = working;
  if (widths.length) void showReviewImages(item, draft, reviewWidth);
}
async function showReviewImages(item, draft, width) {
  const current = () => shownBrief?.id === item.id && shownBrief.draft?.id === draft.id && reviewWidth === width;
  await Promise.all(['old', 'new'].map(async (side) => {
    const image = el(side === 'old' ? 'change-review-old' : 'change-review-new');
    image.alt = t(side === 'old' ? 'cr.beforeAlt' : 'cr.afterAlt', { width });
    const key = draft.id + ':' + side + ':' + width;
    if (!reviewShots.has(key)) {
      image.removeAttribute('src');
      try {
        reviewShots.set(key, await window.studio.draftImage(item.id, side, width));
        if (reviewShots.size > 6) reviewShots.delete(reviewShots.keys().next().value);
      } catch (error) {
        if (current()) image.alt = t('study.shotError', { error: friendly(error) });
        return;
      }
    }
    if (current()) image.src = reviewShots.get(key);
  }));
}
for (const button of document.querySelectorAll('[data-review-width]')) button.onclick = () => {
  reviewWidth = Number(button.dataset.reviewWidth);
  if (shownBrief) renderReview(shownBrief);
};
el('change-keep').onclick = () => void run(async () => {
  const item = shownBrief;
  if (!item?.draft) return;
  const updated = await window.studio.keepDraft(item.id);
  clearCompareShots(item.id);
  reviewShots.clear();
  showBrief(updated);
  await refresh();
  sayKey('cr.kept', { n: I18N.number(updated.activeVersion) });
});
el('change-discard').onclick = () => void run(async () => {
  const item = shownBrief;
  if (!item?.draft) return;
  const updated = await window.studio.discardDraft(item.id);
  reviewShots.clear();
  showBrief(updated);
  await refresh();
  sayKey('cr.discarded');
});
el('change-preview').onclick = () => void run(async () => {
  if (shownBrief?.draft) await window.studio.previewDraft(shownBrief.id);
});

// ── A Godot game: the card on the project page and in the review panel ──
// The engine and version, the result of TwinStudio's check with Godot, the files with their sizes (asked from main
// and kept per version or draft), Play, Open in Godot and Open folder. Godot's error text is only shown as text.
const godotFiles = new Map();
function godotCheckLine(check, engine = 'godot') {
  if (!check) return t(engineKey(engine, 'check.none'));
  if (check.ok) return check.rounds ? t(engineKey(engine, 'check.fixed'), { n: I18N.number(check.rounds) }) : t(engineKey(engine, 'check.ok'));
  return t(engineKey(engine, 'check.errors'));
}
function godotFileRows(list, info) {
  if (!info) { list.replaceChildren(); return; }
  list.replaceChildren(...info.files.map(({ path, bytes }) => {
    const row = document.createElement('li');
    const name = document.createElement('span');
    name.dir = 'ltr';
    name.textContent = path;
    const size = document.createElement('small');
    size.textContent = sizeText(bytes);
    row.append(name, size);
    return row;
  }));
}
async function loadGodotFiles(item, side, key, draw) {
  if (godotFiles.has(key)) { draw(godotFiles.get(key)); return; }
  draw(undefined);
  try {
    const info = await window.studio.godotProject(item.id, side);
    godotFiles.set(key, info);
    if (godotFiles.size > 8) godotFiles.delete(godotFiles.keys().next().value);
    draw(info);
  } catch (error) { draw({ files: [], total: 0, bytes: 0, error: friendly(error) }); }
}
function godotFilesNote(info) {
  if (!info) return t('godot.files.loading');
  if (info.error) return info.error;
  const note = t(info.total === 1 ? 'godot.files.count.one' : 'godot.files.count', { n: I18N.number(info.total), size: sizeText(info.bytes) });
  return info.godot?.found === false ? note + ' ' + t(engineKey(info.engine, 'missingHere')) : note;
}
function godotRun(action, side) {
  const item = shownBrief;
  if (!item) return;
  void run(async () => {
    const engine = side === 'draft' ? item.draft?.engine : activeVersionEntry(item)?.engine;
    sayKey(action === 'play' ? engineKey(engine, 'starting') : 'godot.opening');
    await (action === 'play' ? window.studio.godotPlay(item.id, side) : window.studio.godotOpen(item.id, side));
    sayKey(action === 'play' ? engineKey(engine, 'started') : 'godot.opened');
  });
}
function renderGodot(item) {
  const card = el('godot-card');
  card.hidden = !godotProject(item);
  if (card.hidden) return;
  const active = activeVersionEntry(item);
  const engine = active.engine;
  const prefix = enginePrefix(engine);
  // The heading, engine line and note follow the engine; data-i18n keeps them right after a language change.
  for (const [id, key] of [['godot-card-heading', engineKey(engine, 'card.title')], ['godot-card-note', engineKey(engine, 'card.note')]]) {
    el(id).dataset.i18n = key;
    el(id).textContent = t(key);
  }
  el('godot-card-engine').textContent = prefix === 'godot' ? t('godot.card.engine', { version: item.godotVersion || '4', n: I18N.number(active.n) }) : t(engineKey(engine, 'card.engine'), { n: I18N.number(active.n) });
  el('godot-open').hidden = prefix !== 'godot';
  const check = active[prefix];
  const line = el('godot-card-check');
  line.textContent = godotCheckLine(check, engine);
  line.dataset.ok = String(check?.ok === true);
  const errors = el('godot-card-errors');
  errors.hidden = !check || check.ok || !check.errors;
  errors.textContent = errors.hidden ? '' : check.errors;
  const working = isWorking(item.id);
  for (const id of ['godot-play', 'godot-open', 'godot-folder']) el(id).disabled = working;
  const key = item.id + ':v' + active.n;
  void loadGodotFiles(item, 'active', key, (info) => {
    if (shownBrief?.id !== item.id || activeVersionEntry(shownBrief)?.n !== active.n) return;
    godotFileRows(el('godot-card-files'), info);
    el('godot-card-files-note').textContent = godotFilesNote(info);
  });
}
function renderGodotDraft(item, draft) {
  const prefix = enginePrefix(draft.engine);
  const check = draft[prefix];
  const line = el('change-review-godot-check');
  line.textContent = godotCheckLine(check, draft.engine);
  const reviewNote = el('change-review-godot-note');
  reviewNote.dataset.i18n = engineKey(draft.engine, 'review.note');
  reviewNote.textContent = t(reviewNote.dataset.i18n);
  line.dataset.ok = String(check?.ok === true);
  const errors = el('change-review-godot-errors');
  errors.hidden = !check || check.ok || !check.errors;
  errors.textContent = errors.hidden ? '' : check.errors;
  el('change-review-godot-play').disabled = isWorking(item.id);
  void loadGodotFiles(item, 'draft', item.id + ':d' + draft.id, (info) => {
    if (shownBrief?.draft?.id !== draft.id) return;
    godotFileRows(el('change-review-godot-files'), info);
    el('change-review-godot-files-note').textContent = godotFilesNote(info);
  });
}
el('godot-play').onclick = () => godotRun('play', 'active');
el('godot-open').onclick = () => godotRun('open', 'active');
el('godot-folder').onclick = () => el('open-folder').click();
el('change-review-godot-play').onclick = () => godotRun('play', 'draft');

function renderSaved() {
  el('saved').replaceChildren(...lastBriefs.map((item) => {
    const button = document.createElement('button');
    const name = document.createElement('span');
    name.dir = 'auto';
    name.textContent = item.name;
    button.append(name);
    button.onclick = () => { if (!busy) showBrief(item); };
    return button;
  }));
  if (!lastBriefs.length) el('saved').textContent = t('saved.empty');
}

async function refresh() {
  const briefs = await window.studio.briefs();
  for (const builder of new Set(briefs.map((item) => item.builder).filter((name) => name && !['automatic', 'custom'].includes(name) && !isCloudBuilder(name) && !isLocalBuilder(name)))) {
    if (![...fields.builder.options].some((option) => option.value === builder)) {
      fields.builder.add(new Option(builder, builder), fields.builder.options[fields.builder.options.length - 1]);
    }
  }
  lastBriefs = briefs;
  renderSaved();
  renderSafety();
  // One line in the status area when settings were reset or a project list could not be read. Shown once per change.
  const list = await window.studio.notices();
  const notice = list.join(' ');
  if (notice && notice !== shownNotice) say(() => list.map(friendly).join(' '));
  shownNotice = notice;
}

for (const button of document.querySelectorAll('button[data-mode]')) button.onclick = () => { if (!busy) reset(button.dataset.mode); };
for (const option of fields.kind) option.onchange = updateKind;
el('read-reference').onclick = () => void run(async () => {
  const url = fields.referenceUrl.value.trim();
  if (!url) throw new Error(english('error.referenceFirst'));
  sayKey('status.readingReference');
  const result = await window.studio.inspectWebsite(url);
  const details = t('notes.websiteResponse', { status: result.status, bytes: result.bytes });
  if (!fields.target.value.includes(details)) fields.target.value = [fields.target.value.trim(), details].filter(Boolean).join('\n\n').slice(0, 2048);
  el('reference').open = true;
  sayKey('status.referenceAdded');
});
el('study-reference').onclick = () => void run(async () => {
  const url = fields.referenceUrl.value.trim();
  if (!url) throw new Error(english('error.referenceFirst'));
  const study = await studySite({ url, mode: fields.studyMode.value === 'deep' ? 'deep' : 'clean' });
  pendingStudy = study;
  pendingStudyInput = url;
  if (shownBrief) showStart(); // a new study belongs to the brief being written, not to the saved one on screen
  if (!fields.target.value.includes(study.notes)) fields.target.value = [fields.target.value.trim(), study.notes].filter(Boolean).join('\n\n').slice(0, 2048);
  el('reference').open = true;
  renderStudy();
  updateVisualGoal();
  sayKey('status.studySaved');
});
// A study belongs to the address it was made from; changing the address lets it go.
fields.referenceUrl.addEventListener('input', () => {
  if (!pendingStudy || fields.referenceUrl.value.trim() === pendingStudyInput) return;
  pendingStudy = undefined;
  pendingStudyInput = '';
  renderStudy();
  updateVisualGoal();
});
function updateBuilder() {
  const custom = fields.builder.value === 'custom';
  el('builder-name').hidden = !custom;
  fields.customBuilder.required = custom;
  // A coding agent with models: the model for this project (OpenCode's list, or Claude Code's aliases).
  const agent = isAgentBuilder(fields.builder.value) && mode === 'create';
  el('agent-model-row').hidden = !(agent && fillModelPicker(fields.agentModel, fields.builder.value, fields.agentModel.value));
  updateGameEngine();
  el('builder-note').textContent = t(mode === 'project' ? 'builder.note.project'
    : agent && fields.kind.value === 'game' ? engineKey(fields.gameEngine.value, 'note.build')
    : agent ? (agentEntry(fields.builder.value)?.cloud === 'always' ? 'builder.note.agentCloud' : 'builder.note.agent')
    : fields.builder.value === 'automatic' ? 'builder.note.automatic'
    : isLocalBuilder(fields.builder.value) ? 'builder.note.local'
    : isCloudBuilder(fields.builder.value) ? 'builder.note.cloud'
    : 'builder.note.named');
  updateVisualGoal();
}
function updateVisualGoal() {
  const toggle = fields.visualGoal;
  const builder = fields.builder.value;
  const study = fields.kind.value === 'website' ? pendingStudy : undefined;
  toggle.disabled = mode !== 'create' || !((isLocalBuilder(builder) && (images.length || study)) || (isCloudBuilder(builder) && study));
  if (toggle.disabled) toggle.checked = false;
  el('visual-note').textContent = t(toggle.disabled ? 'visual.disabled'
    : !toggle.checked ? 'visual.off'
    : isCloudBuilder(builder) ? 'visual.onCloud'
    : images.length && study ? 'visual.onBoth'
    : images.length ? 'visual.onImages' : 'visual.onShots');
}
fields.visualGoal.onchange = updateVisualGoal;
fields.builder.onchange = updateBuilder;
el('preview-project').onclick = () => void run(() => window.studio.previewProject(builtProject));
el('export-project').onclick = () => void run(async () => {
  const exported = await window.studio.exportProject(builtProject);
  if (exported) sayKey(exported === 'folder' ? 'status.folderExported' : 'status.htmlExported');
});
el('delete-project').onclick = () => void run(async () => {
  if (!shownBrief || !(await window.studio.deleteProject(shownBrief.id))) return;
  showStart();
  await refresh();
  sayKey('status.projectDeleted');
});
el('attach').onclick = () => void run(async () => {
  const remaining = 8 - images.length;
  if (!remaining) throw new Error(english('error.tooManyImages'));
  images.push(...(await window.studio.attachImages()).slice(0, remaining));
  showImages();
});
for (const button of document.querySelectorAll('[data-source]')) button.onclick = () => {
  if (busy || source === button.dataset.source) return;
  source = button.dataset.source;
  updateSource();
  for (const option of document.querySelectorAll('[data-source]')) option.setAttribute('aria-pressed', String(option === button));
  el('export').hidden = true;
  say('');
  const prompt = { website: 'output.websitePrompt', evidence: 'output.evidencePrompt', local: 'output.chooseTarget' };
  setView(() => output(t('output.findings'), t(prompt[source])));
};
el('file').onclick = () => void run(() => choose('file'));
el('folder').onclick = () => void run(() => choose('folder'));
const formatName = (format) => ({ 'Windows Portable Executable': t('findings.format.pe'), 'ZIP container': t('findings.format.zip'), Unrecognized: t('findings.format.unknown') })[format] ?? format;
// The chosen inspection mode beside Inspect target; it starts at the app-wide Skimmed / Full default.
const inspectModes = () => [...el('inspector').querySelectorAll('input[name=inspectMode]')];
const inspectMode = () => (inspectModes().find((input) => input.checked)?.value === 'deep' ? 'deep' : 'clean');
window.studio.onInspectProgress(({ command, index, count }) => {
  if (index && count) sayKey('rea.progress', { index: I18N.number(index), count: I18N.number(count), step: command });
});
el('cancel-inspect').onclick = () => {
  sayKey('rea.canceling');
  void window.studio.cancelInspect().catch(() => {});
};
// REA's findings as plain lines. Everything in summary came from the inspected program through REA: it is shown as
// text only (output() puts it in a <pre> with textContent) and nothing in it is followed.
function reaLines(result) {
  const s = result.summary;
  const lines = [t('rea.note.used', { tool: result.tool, mode: studyModeName({ mode: result.mode }) })];
  if (s.format) lines.push(t('rea.findings.format', { format: s.format.toUpperCase() }));
  if (s.architecture) lines.push(t('rea.findings.architecture', { architecture: s.architecture + (s.bits ? ' (' + s.bits + '-bit)' : '') }));
  if (Number.isInteger(s.bytes)) lines.push(t('findings.bytes', { bytes: I18N.number(s.bytes) }));
  if (Number.isInteger(s.files)) lines.push(t('rea.findings.files', { count: I18N.number(s.files) }));
  lines.push(t('rea.findings.runtime', { list: s.runtime.join(', ') || t('rea.findings.unknown') }));
  lines.push(s.signer ? t('rea.findings.signer', { name: s.signer }) : s.signed === false ? t('rea.findings.unsigned') : t('rea.findings.signerUnknown'));
  if (s.hardening.enabled.length || s.hardening.disabled.length) {
    lines.push(t('rea.findings.hardeningOn', { list: s.hardening.enabled.join(', ') || t('findings.none') }));
    lines.push(t('rea.findings.hardeningOff', { list: s.hardening.disabled.join(', ') || t('findings.none') }));
  }
  if (s.imports) lines.push(t('rea.findings.imports', { dlls: I18N.number(s.imports.dlls), functions: I18N.number(s.imports.functions) }));
  if (s.engine) lines.push(t('rea.findings.engine', { name: s.engine }));
  if (Number.isInteger(s.procedures)) lines.push(t('rea.findings.procedures', { count: I18N.number(s.procedures) }));
  if (Number.isInteger(s.strings)) lines.push(t('rea.findings.strings', { count: I18N.number(s.strings) }));
  if (s.sha256) lines.push('SHA-256: ' + s.sha256);
  const blocks = [lines.join('\n')];
  if (s.imports?.names.length) blocks.push(t('rea.findings.importNames', { list: s.imports.names.join(', ') }));
  if (s.notable.length) blocks.push([t('rea.findings.notable'), ...s.notable.map((line) => '• ' + line)].join('\n'));
  if (s.nextSteps.length) blocks.push([t('rea.findings.next'), ...s.nextSteps.map(({ operation, why }) => '• ' + operation + (why ? ': ' + why : ''))].join('\n'));
  const failed = s.steps.filter((step) => !step.ok && !step.skipped);
  if (failed.length) blocks.push([t('rea.findings.failed'), ...failed.map((step) => '• ' + step.command + (step.error ? ': ' + step.error : ''))].join('\n'));
  return blocks;
}
el('inspect').onclick = () => void run(async () => {
  sayKey('status.readingTarget');
  inspectStudy = undefined;
  el('cancel-inspect').hidden = false;
  let result;
  try { result = await window.studio.inspect(inspectMode()); }
  finally { el('cancel-inspect').hidden = true; }
  const note = el('inspect-engine');
  if (result.kind === 'rea') {
    show(note, () => t('rea.note.used', { tool: result.tool, mode: studyModeName({ mode: result.mode }) }) + (result.summary.engine ? ' ' + t('rea.findings.engine', { name: result.summary.engine }) : ''));
    showFindings(() => {
      const s = result.summary;
      const notes = [t('rea.note.used', { tool: result.tool, mode: studyModeName({ mode: result.mode }) }),
        s.format && t('rea.findings.format', { format: s.format.toUpperCase() }), s.architecture && t('rea.findings.architecture', { architecture: s.architecture }),
        t('rea.findings.runtime', { list: s.runtime.join(', ') || t('rea.findings.unknown') }), s.signer && t('rea.findings.signer', { name: s.signer }),
        s.imports && t('rea.findings.imports', { dlls: s.imports.dlls, functions: s.imports.functions }), s.engine && t('rea.findings.engine', { name: s.engine }),
        s.sha256 && 'SHA-256: ' + s.sha256].filter(Boolean).join('\n');
      return { title: t('output.findings'), details: reaLines(result).join('\n\n'), notes };
    }, 'app');
    sayKey('status.inspectionComplete');
    return;
  }
  show(note, () => (result.rea === 'failed' ? t('rea.note.failed', { error: result.reaError || '' }) : t('rea.note.missing')));
  showFindings(() => {
    const details = result.sha256
      ? [formatName(result.format), result.architecture, t('findings.bytes', { bytes: I18N.number(result.bytes) }), 'SHA-256', result.sha256].filter(Boolean).join('\n')
      : [t('findings.files', { files: I18N.number(result.files), folders: I18N.number(result.folders) }), '', ...result.entries, result.omitted ? t('findings.more', { count: I18N.number(result.omitted) }) : ''].join('\n');
    const pe = result.layout;
    const structure = pe ? [t('findings.sections', { count: pe.sectionCount, names: pe.sections.map(({ name }) => name).join(', ') }),
      t('findings.dependencies', { list: pe.imports.join(', ') || t('findings.noDependencies') })].join('\n') : '';
    const notes = result.sha256 ? [formatName(result.format), result.architecture, 'SHA-256: ' + result.sha256, structure].filter(Boolean).join('\n')
      : t('notes.folderInventory', { files: result.files, folders: result.folders });
    const fallback = result.rea === 'failed' ? t('rea.note.failed', { error: result.reaError || '' }) : t('rea.note.missing');
    return { title: t('output.findings'), details: [fallback, details, structure].filter(Boolean).join('\n\n'), notes };
  }, 'app');
  sayKey('status.inspectionComplete');
});
el('export').onclick = () => void run(async () => {
  if (await window.studio.export()) sayKey('status.reportSaved');
});
// ── The Inspect workbench (Advanced mode) ──
// After a program file is picked under Inspect, Open in workbench asks the main process to decompile it (REA
// decompile-all, Full only) or to open it from its cache. The window gets one page of the Functions list at a time
// (at most 300 rows), one function's pseudo-C, and the answer of a local AI. Everything here came from the program
// or from the AI: it is drawn with textContent only, never as HTML, and nothing in it is followed.
let selectedKind = '';
let wbState = { state: 'none' };
let wbSince = 0;
let wbFilter = '';
let wbOffset = 0;
let wbPage;
let wbFn;
let wbAnswer;
let wbAsking = false;
let wbReturn;
let wbLoadToken = 0;
let wbLoadedAt = 0;
let wbTimer;
const wbShown = () => !el('workbench').hidden;
function updateWorkbenchOffer() {
  const offer = el('workbench-offer');
  offer.hidden = !(mode === 'inspect' && source === 'local' && selected && selectedKind === 'file');
  const deep = inspectMode() === 'deep';
  el('workbench-open').disabled = !deep;
  el('workbench-offer-note').textContent = t(deep ? 'wb.openNote' : 'wb.needsDeep');
}
for (const input of inspectModes()) input.addEventListener('change', updateWorkbenchOffer);
function workbenchView() {
  output(t('wb.title'), '');
  el('output').hidden = true;
  el('workbench').hidden = false;
  document.body.dataset.page = 'workbench';
  renderWorkbench();
}
function showWorkbench() {
  if (view !== workbenchView) wbReturn = view;
  setView(workbenchView);
}
function closeWorkbench() {
  const back = wbReturn;
  wbReturn = undefined;
  if (back && back !== workbenchView) setView(back);
  else showStart();
}
function workbenchStatusText() {
  const s = wbState;
  const count = I18N.number(s.functions ?? 0);
  if (s.state === 'running') {
    const time = clock(Date.now() - wbSince);
    if (!s.done) return t('wb.starting', { time });
    return Number.isInteger(s.total) && s.total > 0 ? t('wb.runningOf', { done: I18N.number(s.done), total: I18N.number(s.total), time }) : t('wb.running', { done: I18N.number(s.done), time });
  }
  if (s.state === 'ready') return t('wb.ready', { count });
  if (s.state === 'partial') return t('wb.partial', { count });
  if (s.state === 'canceled') return t('wb.canceled', { count });
  if (s.state === 'failed') return t('wb.failed', { error: friendly(s.error || '') });
  return '';
}
function renderWorkbenchStatus() {
  el('workbench-status').textContent = workbenchStatusText();
  const running = wbState.state === 'running';
  el('workbench-cancel').hidden = !running;
  el('workbench-continue').hidden = running || !['partial', 'canceled', 'failed'].includes(wbState.state);
  clearInterval(wbTimer);
  wbTimer = undefined;
  if (running && wbShown()) {
    wbTimer = setInterval(() => {
      if (!wbShown() || wbState.state !== 'running') { clearInterval(wbTimer); wbTimer = undefined; return; }
      el('workbench-status').textContent = workbenchStatusText();
    }, 1000);
  }
}
function renderWorkbench() {
  el('workbench-title').textContent = wbState.name || t('wb.title');
  renderWorkbenchStatus();
  renderFunctionList();
  renderCode();
  renderAskArea();
  renderPanel();
  renderAskSelected();
}
function renderFunctionList() {
  const list = el('workbench-functions');
  const page = wbPage;
  const items = page?.items ?? [];
  if (!items.length) {
    const empty = document.createElement('li');
    empty.className = 'empty';
    empty.textContent = t(page?.total ? 'wb.none' : 'wb.empty');
    list.replaceChildren(empty);
  } else {
    list.replaceChildren(...items.map((entry) => {
      const row = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.fn = entry.id;
      if (wbFn?.id === entry.id) button.setAttribute('aria-current', 'true');
      const name = document.createElement('span');
      name.className = 'wb-name';
      name.textContent = entry.name || entry.address;
      const address = document.createElement('span');
      address.className = 'wb-addr';
      address.textContent = entry.address;
      button.append(name, address);
      if (entry.status !== 'written') {
        const mark = document.createElement('span');
        mark.className = 'wb-mark';
        mark.textContent = t(entry.status === 'external' ? 'wb.status.external' : 'wb.status.failed');
        button.append(mark);
      }
      button.onclick = () => void selectFunction(entry.id);
      row.append(button);
      return row;
    }));
  }
  const matched = page?.matched ?? 0;
  const from = matched ? (page.offset + 1) : 0;
  const to = matched ? page.offset + items.length : 0;
  el('workbench-count').textContent = t('wb.count', { from: I18N.number(from), to: I18N.number(to), total: I18N.number(matched) });
  el('workbench-prev').disabled = !page || page.offset <= 0;
  el('workbench-next').disabled = !page || page.offset + items.length >= matched;
}
async function loadFunctions() {
  const token = ++wbLoadToken;
  wbLoadedAt = Date.now();
  try {
    const page = await window.studio.workbenchFunctions(wbFilter, wbOffset, 300);
    if (token !== wbLoadToken) return;
    wbPage = page;
    wbOffset = page.offset;
  } catch (error) {
    if (token === wbLoadToken) el('workbench-status').textContent = friendly(error);
    return;
  }
  if (wbShown()) renderFunctionList();
}
// Simple colouring for C-like code: comments, strings, numbers and keywords as spans (createElement only).
const cKeywords = new Set(['if', 'else', 'while', 'do', 'for', 'return', 'goto', 'switch', 'case', 'default', 'break', 'continue', 'void', 'char', 'short', 'int', 'long', 'float', 'double', 'unsigned', 'signed', 'struct', 'union', 'enum', 'typedef', 'const', 'static', 'extern', 'sizeof', 'bool', 'true', 'false', 'NULL']);
function codeLine(text, colour) {
  const line = document.createElement('span');
  if (!colour) { line.textContent = text; return line; }
  const parts = text.split(/(\/\/.*$|\/\*.*?\*\/|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\b0x[0-9a-fA-F]+\b|\b\d+\b|\b[A-Za-z_]\w*\b)/);
  for (const part of parts) {
    if (!part) continue;
    const kind = /^(?:\/\/|\/\*)/.test(part) ? 'c' : /^["']/.test(part) ? 's' : /^(?:0x[0-9a-fA-F]+|\d+)$/.test(part) ? 'n' : cKeywords.has(part) ? 'k' : '';
    if (!kind) { line.append(part); continue; }
    const span = document.createElement('span');
    span.className = kind;
    span.textContent = part;
    line.append(span);
  }
  return line;
}
function renderCode() {
  const code = el('workbench-code');
  const fn = wbFn;
  el('workbench-fn-name').textContent = fn ? fn.name || fn.address : '';
  el('workbench-fn-meta').textContent = fn ? (Number.isInteger(fn.size) ? t('wb.meta', { address: fn.address, size: I18N.number(fn.size) }) : fn.address) : '';
  const note = !fn ? t('wb.pick') : fn.status !== 'written' ? t('wb.noCode', { reason: fn.reason || t('wb.status.' + (fn.status === 'external' ? 'external' : 'failed')) }) : fn.truncated ? t('wb.truncated') : '';
  el('workbench-fn-note').textContent = note;
  el('workbench-fn-note').hidden = !note;
  if (!fn || !fn.code) { code.replaceChildren(); return; }
  const lines = fn.code.split('\n');
  const colour = lines.length <= 4000;
  const cited = new Set(wbAnswer?.id === fn.id ? wbAnswer.lines : []);
  code.replaceChildren(...lines.map((text, index) => {
    const row = document.createElement('li');
    if (cited.has(index + 1)) row.className = 'cited';
    row.append(codeLine(text, colour));
    return row;
  }));
}
async function selectFunction(id) {
  try {
    const fn = await window.studio.workbenchCode(id);
    wbFn = fn;
    if (wbAnswer?.id !== fn.id) wbAnswer = undefined;
    show(el('workbench-ask-status'), '');
  } catch (error) {
    el('workbench-fn-note').hidden = false;
    el('workbench-fn-note').textContent = friendly(error);
    return;
  }
  for (const button of el('workbench-functions').querySelectorAll('button[data-fn]')) {
    if (button.dataset.fn === id) button.setAttribute('aria-current', 'true');
    else button.removeAttribute('aria-current');
  }
  renderCode();
  renderAskArea();
  el('workbench-code').scrollTop = 0;
  if (wbTab === 'hex' || wbTab === 'graph') void loadTab();
}
// The AIs Ask the AI may use: saved local and home-network AIs that are on. Never a cloud AI.
const workbenchAis = () => localBuilders.filter(({ id }) => isLocalBuilder(id) && !isTurnedOff(id));
function renderAskArea() {
  const picker = el('workbench-ai');
  const chosen = picker.value;
  const ais = workbenchAis();
  picker.replaceChildren(...ais.map((entry) => new Option(builderOption(entry), entry.id)));
  if (ais.some(({ id }) => id === chosen)) picker.value = chosen;
  else if (ais.some(({ id }) => id === preferences.defaultBuilder)) picker.value = preferences.defaultBuilder;
  const ready = Boolean(wbFn?.code) && ais.length > 0;
  for (const control of [picker, el('workbench-question'), el('workbench-ask-send')]) control.disabled = !ready || wbAsking;
  if (!ais.length) show(el('workbench-ask-status'), () => t('wb.askNeedsAi'));
  else if (el('workbench-ask-status').textContent === t('wb.askNeedsAi')) show(el('workbench-ask-status'), '');
  const note = el('workbench-plugins-note');
  note.hidden = !pluginsOn();
  note.textContent = note.hidden ? '' : t('plugins.localNote');
  renderAnswer();
  renderPluginAsks();
}
function renderAnswer() {
  const box = el('workbench-answer');
  const answer = wbAnswer?.id === wbFn?.id ? wbAnswer : undefined;
  box.hidden = !answer;
  if (!answer) return;
  const name = builderName(answer.builder);
  el('workbench-answer-from').textContent = [t('wb.answerFrom', { name }), tokensText(answer), answer.trimmed ? t('wb.trimmed', { name, lines: I18N.number(answer.linesSent) }) : ''].filter(Boolean).join(' · ');
  el('workbench-answer-text').textContent = answer.answer;
  // The plugin tools the AI called, as short lines; and a note when this AI cannot use plugins.
  el('workbench-answer-tools').replaceChildren(...[...toolLines(answer), answer.pluginsUnsupported ? t('plugins.unsupported', { name }) : ''].filter(Boolean).map((line) => {
    const small = document.createElement('small');
    small.dir = 'auto';
    small.textContent = line;
    return small;
  }));
  const cites = el('workbench-cites');
  if (!answer.lines.length) { cites.replaceChildren(); return; }
  const label = document.createElement('span');
  label.textContent = t('wb.cited');
  cites.replaceChildren(label, ...answer.lines.map((n) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.textContent = t('wb.citeLine', { n: I18N.number(n) });
    chip.onclick = () => showLine(n);
    return chip;
  }));
}
function showLine(n) {
  const row = el('workbench-code').children[n - 1];
  if (!row) return;
  row.scrollIntoView({ block: 'center' });
  row.classList.add('flash');
  setTimeout(() => row.classList.remove('flash'), 1400);
}
async function openWorkbench() {
  const state = await window.studio.workbenchOpen();
  wbState = state;
  wbSince = Date.now() - (state.elapsed || 0);
  wbFilter = '';
  wbOffset = 0;
  wbPage = undefined;
  wbFn = undefined;
  wbAnswer = undefined;
  el('workbench-filter').value = '';
  resetPanels();
  takeJob(await window.studio.workbenchPanelStatus().catch(() => undefined));
  showWorkbench();
  showTab('code');
  await loadFunctions();
}
el('workbench-open').onclick = () => void run(openWorkbench);
el('workbench-continue').onclick = () => void run(async () => {
  const state = await window.studio.workbenchOpen();
  wbState = state;
  wbSince = Date.now() - (state.elapsed || 0);
  if (wbShown()) renderWorkbenchStatus();
});
el('workbench-cancel').onclick = () => {
  el('workbench-cancel').disabled = true;
  void window.studio.workbenchCancel().catch(() => {}).finally(() => { el('workbench-cancel').disabled = false; });
};
el('workbench-back').onclick = () => closeWorkbench();
let wbFilterTimer;
el('workbench-filter').oninput = () => {
  clearTimeout(wbFilterTimer);
  wbFilterTimer = setTimeout(() => {
    wbFilter = el('workbench-filter').value.slice(0, 200);
    wbOffset = 0;
    void loadFunctions();
  }, 200);
};
el('workbench-prev').onclick = () => { wbOffset = Math.max(0, wbOffset - 300); void loadFunctions(); };
el('workbench-next').onclick = () => { wbOffset += 300; void loadFunctions(); };
window.studio.onWorkbenchProgress((state) => {
  const before = wbState;
  wbState = state;
  if (state.state === 'running') wbSince = Date.now() - state.elapsed;
  if (!wbShown()) return;
  renderWorkbenchStatus();
  renderJob();
  // New functions show up in the list as REA writes them: at most every five seconds while it runs, and once at the end.
  const finished = before.state === 'running' && state.state !== 'running';
  if (state.functions !== before.functions && (finished || Date.now() - wbLoadedAt > 5000)) void loadFunctions();
  else if (finished) void loadFunctions();
});
el('workbench-ask-form').onsubmit = (event) => {
  event.preventDefault();
  void askWorkbench();
};
async function askWorkbench() {
  const fn = wbFn;
  const question = el('workbench-question').value.trim();
  const builder = el('workbench-ai').value;
  if (!fn?.code || !question || !builder || wbAsking) return;
  wbAsking = true;
  renderAskArea();
  const status = el('workbench-ask-status');
  show(status, () => t('wb.asking', { name: builderName(builder) }));
  try {
    const selected = el('workbench-ask-selected').checked ? askSelected() : undefined;
    const result = await window.studio.workbenchAsk(fn.id, question, builder, selected ? { kind: selected.kind, id: selected.id } : undefined);
    wbAnswer = result;
    show(status, '');
    if (wbFn?.id === result.id) renderCode();
  } catch (error) { show(status, () => friendly(error)); }
  finally {
    wbAsking = false;
    renderAskArea();
  }
}

// ── The workbench panels: Strings, Imports, Hex and Graph, beside Readable code ──
// Read-only views. The lists come from REA through the main process (one REA job at a time, cached on this PC);
// everything in them came from the program and is drawn with textContent and createElementNS only.
let wbTab = 'code';
let wbJob = { kind: '', id: '', state: 'none', error: '', elapsed: 0 };
let wbJobSince = 0;
let wbJobTimer;
let wbStrings = { filter: '', offset: 0, page: undefined, needed: false, error: '' };
let wbString;
let wbImports = { filter: '', list: undefined, needed: false, error: '' };
let wbImport;
let wbHex = { id: '', page: 0, data: undefined, needed: false, error: '' };
let wbGraph = { id: '', data: undefined, error: '' };
const wbTabs = ['code', 'strings', 'imports', 'hex', 'graph'];
const wbNode = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
function resetPanels() {
  wbStrings = { filter: '', offset: 0, page: undefined, needed: false, error: '' };
  wbString = undefined;
  wbImports = { filter: '', list: undefined, needed: false, error: '' };
  wbImport = undefined;
  wbHex = { id: '', page: 0, data: undefined, needed: false, error: '' };
  wbGraph = { id: '', data: undefined, error: '' };
  el('workbench-strings-filter').value = '';
  el('workbench-imports-filter').value = '';
  el('workbench-ask-selected').checked = false;
}
function showTab(tab, focus = false) {
  if (!wbTabs.includes(tab)) return;
  wbTab = tab;
  for (const name of wbTabs) {
    const button = el('workbench-tab-' + name);
    const on = name === tab;
    button.setAttribute('aria-selected', String(on));
    button.tabIndex = on ? 0 : -1;
    el('workbench-panel-' + name).hidden = !on;
    if (on && focus) button.focus();
  }
  void loadTab();
  renderAskSelected();
}
for (const name of wbTabs) {
  const button = el('workbench-tab-' + name);
  button.onclick = () => showTab(name);
  button.onkeydown = (event) => {
    const keys = I18N.dir === 'rtl' ? { ArrowLeft: 1, ArrowRight: -1 } : { ArrowLeft: -1, ArrowRight: 1 };
    let index = wbTabs.indexOf(name);
    if (event.key in keys) index = (index + keys[event.key] + wbTabs.length) % wbTabs.length;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = wbTabs.length - 1;
    else return;
    event.preventDefault();
    showTab(wbTabs[index], true);
  };
}
// The tab's data, loaded when it is shown: from the main process's cache, or a button to ask REA.
async function loadTab() {
  if (!wbShown()) return;
  if (wbTab === 'strings' && !wbStrings.page) await loadStrings();
  else if (wbTab === 'imports' && !wbImports.list) await loadImports();
  else if (wbTab === 'hex' && wbFn && wbHex.id !== wbFn.id) await loadHex(0);
  else if (wbTab === 'graph' && wbFn && wbGraph.id !== wbFn.id) await loadGraph();
  renderPanel();
}
function renderPanel() {
  if (wbTab === 'strings') renderStrings();
  else if (wbTab === 'imports') renderImports();
  else if (wbTab === 'hex') renderHex();
  else if (wbTab === 'graph') renderGraph();
  renderJob();
}
const needsList = (error) => /Load this list first/.test(String(error?.message ?? error));

// The REA job of the panels: a status line with the time, and Stop.
function jobText() {
  const job = wbJob;
  if (job.state === 'running') return t('wb.job.' + (job.kind || 'strings'), { time: clock(Date.now() - wbJobSince) });
  if (job.state === 'failed') return t('wb.job.failed', { error: friendly(job.error || '') });
  if (job.state === 'canceled') return t('wb.job.canceled');
  return '';
}
function renderJob() {
  const text = jobText();
  el('workbench-job').hidden = !text;
  el('workbench-job-status').textContent = text;
  const running = wbJob.state === 'running';
  el('workbench-job-stop').hidden = !running;
  for (const id of ['workbench-strings-load', 'workbench-imports-load', 'workbench-hex-load', 'workbench-graph-exact']) el(id).disabled = running || wbState.state === 'running';
  clearInterval(wbJobTimer);
  wbJobTimer = undefined;
  if (running && wbShown()) wbJobTimer = setInterval(() => {
    if (!wbShown() || wbJob.state !== 'running') { clearInterval(wbJobTimer); wbJobTimer = undefined; return; }
    el('workbench-job-status').textContent = jobText();
  }, 1000);
}
function takeJob(state) {
  if (!state || !['running', 'ready', 'failed', 'canceled', 'none'].includes(state.state)) return;
  wbJob = state;
  if (state.state === 'running') wbJobSince = Date.now() - (state.elapsed || 0);
}
el('workbench-job-stop').onclick = () => {
  el('workbench-job-stop').disabled = true;
  void window.studio.workbenchCancel().catch(() => {}).finally(() => { el('workbench-job-stop').disabled = false; });
};
window.studio.onWorkbenchPanelProgress((state) => {
  const before = wbJob;
  takeJob(state);
  if (!wbShown()) return;
  renderJob();
  if (before.state !== 'running' || state.state !== 'ready') return;
  // The result is cached now: show it.
  if (state.kind === 'strings') { wbStrings.page = undefined; void loadStrings().then(renderPanel); }
  else if (state.kind === 'imports') { wbImports.list = undefined; void loadImports().then(renderPanel); }
  else if (state.kind === 'offset' && wbFn?.id === state.id) { wbHex.id = ''; void loadHex(0).then(renderPanel); }
  else if (state.kind === 'references' && wbFn?.id === state.id) { wbGraph.id = ''; void loadGraph().then(renderPanel); }
});
async function startJob(call) {
  try { takeJob(await call()); }
  catch (error) { wbJob = { kind: '', id: '', state: 'failed', error: error?.message ?? String(error), elapsed: 0 }; }
  renderJob();
}
// A list of functions as buttons that open their readable code.
function userList(list, rows, more, emptyKey) {
  if (!rows.length) { list.replaceChildren(wbNode('li', 'empty', t(emptyKey))); return; }
  const items = rows.map((entry) => {
    const row = document.createElement('li');
    const button = wbNode('button');
    button.type = 'button';
    const name = wbNode('span', 'wb-name', entry.name || entry.address);
    name.dir = 'ltr';
    button.append(name, wbNode('span', 'wb-addr', entry.address));
    button.onclick = () => void openFunction(entry.id);
    row.append(button);
    return row;
  });
  if (more > 0) items.push(wbNode('li', 'empty', t('wb.usersMore', { count: I18N.number(more) })));
  list.replaceChildren(...items);
}
// Opens a function from a panel: select it and show its readable code.
async function openFunction(id) {
  await selectFunction(id);
  showTab('code');
}

// ── Strings ──
async function loadStrings() {
  try {
    wbStrings.page = await window.studio.workbenchStrings(wbStrings.filter, wbStrings.offset, 300);
    wbStrings.offset = wbStrings.page.offset;
    wbStrings.needed = false;
    wbStrings.error = '';
  } catch (error) {
    wbStrings.page = undefined;
    wbStrings.needed = needsList(error);
    wbStrings.error = wbStrings.needed ? '' : friendly(error);
  }
}
function renderStrings() {
  const page = wbStrings.page;
  el('workbench-strings-load').hidden = !wbStrings.needed;
  const list = el('workbench-strings');
  const items = page?.items ?? [];
  if (!page) list.replaceChildren(...(wbStrings.error ? [wbNode('li', 'empty', wbStrings.error)] : []));
  else if (!items.length) list.replaceChildren(wbNode('li', 'empty', t(page.total ? 'wb.strings.none' : 'wb.strings.empty')));
  else list.replaceChildren(...items.map((entry) => {
    const row = document.createElement('li');
    const button = wbNode('button');
    button.type = 'button';
    if (wbString?.id === entry.id) button.setAttribute('aria-current', 'true');
    const text = wbNode('span', 'wb-text', entry.text + (entry.clipped ? '…' : ''));
    text.dir = 'auto';
    const meta = wbNode('span', 'wb-addr', entry.address + (entry.users ? ' · ' + t(entry.users === 1 ? 'wb.uses.one' : 'wb.uses', { count: I18N.number(entry.users) }) : ''));
    button.append(text, meta);
    button.onclick = () => void selectString(entry.id);
    row.append(button);
    return row;
  }));
  const matched = page?.matched ?? 0;
  el('workbench-strings-count').textContent = page ? t('wb.count', { from: I18N.number(matched ? page.offset + 1 : 0), to: I18N.number(matched ? page.offset + items.length : 0), total: I18N.number(matched) }) : '';
  el('workbench-strings-prev').disabled = !page || page.offset <= 0;
  el('workbench-strings-next').disabled = !page || page.offset + items.length >= matched;
  const entry = wbString;
  el('workbench-string-meta').textContent = entry ? [entry.address, entry.encoding, Number.isInteger(entry.bytes) ? t('wb.bytes', { count: I18N.number(entry.bytes) }) : ''].filter(Boolean).join(' · ') : '';
  el('workbench-string-text').textContent = entry ? entry.text : '';
  el('workbench-string-note').textContent = entry ? t('wb.usedBy') : page?.items.length ? t('wb.strings.pick') : '';
  el('workbench-string-note').hidden = !el('workbench-string-note').textContent;
  if (entry) userList(el('workbench-string-users'), entry.users.items, entry.users.more, 'wb.usedByNone');
  else el('workbench-string-users').replaceChildren();
}
async function selectString(id) {
  try { wbString = await window.studio.workbenchString(id); }
  catch (error) { wbStrings.error = friendly(error); }
  renderStrings();
  renderAskSelected();
}
el('workbench-strings-load').onclick = () => void startJob(() => window.studio.workbenchLoad('strings'));
let wbStringsTimer;
el('workbench-strings-filter').oninput = () => {
  clearTimeout(wbStringsTimer);
  wbStringsTimer = setTimeout(() => {
    wbStrings.filter = el('workbench-strings-filter').value.slice(0, 200);
    wbStrings.offset = 0;
    void loadStrings().then(renderStrings);
  }, 200);
};
el('workbench-strings-prev').onclick = () => { wbStrings.offset = Math.max(0, wbStrings.offset - 300); void loadStrings().then(renderStrings); };
el('workbench-strings-next').onclick = () => { wbStrings.offset += 300; void loadStrings().then(renderStrings); };

// ── Imports ──
async function loadImports() {
  try {
    wbImports.list = await window.studio.workbenchImports(wbImports.filter);
    wbImports.needed = false;
    wbImports.error = '';
  } catch (error) {
    wbImports.list = undefined;
    wbImports.needed = needsList(error);
    wbImports.error = wbImports.needed ? '' : friendly(error);
  }
}
const importLabel = (fn) => fn.name || t('wb.imports.ordinal', { n: fn.ordinal });
function renderImports() {
  const list = wbImports.list;
  el('workbench-imports-load').hidden = !wbImports.needed;
  el('workbench-imports-count').textContent = list ? t('wb.imports.summary', { count: I18N.number(list.total), dlls: I18N.number(list.dlls) }) : wbImports.error;
  const box = el('workbench-imports');
  if (!list) box.replaceChildren();
  else if (!list.libraries.length) box.replaceChildren(wbNode('p', 'form-note', t(list.total ? 'wb.imports.none' : 'wb.imports.empty')));
  else box.replaceChildren(...list.libraries.map((library) => {
    const section = document.createElement('section');
    const head = wbNode('h4', '', library.name + ' ');
    head.dir = 'ltr';
    head.append(wbNode('small', '', t('wb.imports.lib', { count: I18N.number(library.count) }) + (library.delay ? ' · ' + t('wb.imports.delay') : '')));
    section.append(head);
    for (const fn of library.functions) {
      const button = wbNode('button');
      button.type = 'button';
      if (wbImport?.id === fn.id) button.setAttribute('aria-current', 'true');
      const name = wbNode('span', 'wb-name', importLabel(fn));
      name.dir = 'ltr';
      button.append(name, wbNode('span', 'wb-addr', fn.users ? t(fn.users === 1 ? 'wb.calls.one' : 'wb.calls', { count: I18N.number(fn.users) }) : ''));
      button.onclick = () => void selectImport(fn.id);
      section.append(button);
    }
    if (library.more > 0) section.append(wbNode('p', 'form-note', t('wb.usersMore', { count: I18N.number(library.more) })));
    return section;
  }));
  const entry = wbImport;
  el('workbench-import-name').textContent = entry ? entry.dll + ' · ' + importLabel(entry) : '';
  el('workbench-import-note').textContent = entry ? t('wb.calledBy') : list?.libraries.length ? t('wb.imports.pick') : '';
  el('workbench-import-note').hidden = !el('workbench-import-note').textContent;
  if (entry) userList(el('workbench-import-users'), entry.users.items, entry.users.more, 'wb.calledByNone');
  else el('workbench-import-users').replaceChildren();
}
async function selectImport(id) {
  try { wbImport = await window.studio.workbenchImport(id); }
  catch (error) { wbImports.error = friendly(error); }
  renderImports();
  renderAskSelected();
}
el('workbench-imports-load').onclick = () => void startJob(() => window.studio.workbenchLoad('imports'));
let wbImportsTimer;
el('workbench-imports-filter').oninput = () => {
  clearTimeout(wbImportsTimer);
  wbImportsTimer = setTimeout(() => {
    wbImports.filter = el('workbench-imports-filter').value.slice(0, 200);
    void loadImports().then(renderImports);
  }, 200);
};

// ── Hex ──
const hex = (value, digits = 8) => value.toString(16).padStart(digits, '0');
async function loadHex(page, start = false) {
  const fn = wbFn;
  if (!fn) return;
  wbHex = { id: fn.id, page, data: undefined, needed: false, error: '' };
  try {
    const result = await window.studio.workbenchHex(fn.id, page, start);
    if (wbFn?.id !== fn.id) return;
    if (result?.state === 'ready') wbHex.data = result;
    else if (result?.state === 'needed') wbHex.needed = true;
    else takeJob(result);
  } catch (error) { wbHex.error = friendly(error); }
}
function renderHex() {
  const fn = wbFn;
  const data = wbHex.data?.id === fn?.id ? wbHex.data : undefined;
  el('workbench-hex-load').hidden = !(fn && wbHex.needed);
  const note = !fn ? t('wb.hex.pick') : wbHex.error || (data ? t('wb.hex.meta', { address: data.address, offset: '0x' + hex(data.start, 1), size: I18N.number(data.total) }) : '');
  el('workbench-hex-note').textContent = note;
  el('workbench-hex-note').hidden = !note;
  const box = el('workbench-hex');
  if (!data) box.replaceChildren();
  else {
    const head = wbNode('div', 'wb-hex-row wb-hex-head');
    head.setAttribute('role', 'row');
    for (const text of [t('wb.hex.offset'), Array.from({ length: 16 }, (_, n) => hex(n, 2)).join(' '), 'ASCII']) {
      const cell = wbNode('span', '', text);
      cell.setAttribute('role', 'columnheader');
      head.append(cell);
    }
    box.replaceChildren(head, ...data.rows.map((row) => {
      const line = wbNode('div', 'wb-hex-row');
      line.setAttribute('role', 'row');
      for (const [className, text] of [['wb-hex-off', hex(row.offset)], ['wb-hex-bytes', row.hex.join(' ')], ['wb-hex-ascii', row.ascii]]) {
        const cell = wbNode('span', className, text);
        cell.setAttribute('role', 'cell');
        line.append(cell);
      }
      return line;
    }));
  }
  el('workbench-hex-count').textContent = data ? t('wb.hex.page', { page: I18N.number(data.page + 1), pages: I18N.number(data.pages) }) : '';
  el('workbench-hex-prev').disabled = !data || data.page <= 0;
  el('workbench-hex-next').disabled = !data || data.page + 1 >= data.pages;
}
el('workbench-hex-load').onclick = () => void startJob(async () => {
  const fn = wbFn;
  const state = await window.studio.workbenchHex(fn.id, 0, true);
  if (state?.state === 'ready') { wbHex = { id: fn.id, page: 0, data: state, needed: false, error: '' }; renderHex(); return wbJob; }
  return state;
});
el('workbench-hex-prev').onclick = () => void loadHex(Math.max(0, wbHex.page - 1)).then(renderHex);
el('workbench-hex-next').onclick = () => void loadHex(wbHex.page + 1).then(renderHex);

// ── Graph ──
async function loadGraph() {
  const fn = wbFn;
  if (!fn) return;
  wbGraph = { id: fn.id, data: undefined, error: '' };
  try {
    const result = await window.studio.workbenchGraph(fn.id);
    if (wbFn?.id === fn.id) wbGraph.data = result;
  } catch (error) { wbGraph.error = friendly(error); }
}
const svg = (tag, attributes = {}) => {
  const node = document.createElementNS(svgNS, tag);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
};
const clipName = (text, limit = 26) => (text.length > limit ? text.slice(0, limit - 1) + '…' : text);
// Columns: callers, the function, callees; left to right, and mirrored in a right-to-left language.
function drawGraph(data) {
  // The graph takes the panel's own width (the workbench can be narrow), so all three columns stay in view.
  const width = Math.max(480, Math.min(1100, (el('workbench-graph').clientWidth || el('workbench-graph').parentElement?.clientWidth || 760) - 18));
  const nodeWidth = Math.min(240, Math.floor((width - 60) / 3));
  const chars = Math.max(10, Math.floor((nodeWidth - 14) / 7.3));
  const nodeHeight = 26;
  const gap = 8;
  const top = 34;
  const rtl = I18N.dir === 'rtl';
  const rows = Math.max(data.callers.length + (data.callersMore ? 1 : 0), data.callees.length + (data.calleesMore ? 1 : 0), 1);
  const height = top + rows * (nodeHeight + gap) + 8;
  const columns = { callers: rtl ? width - nodeWidth - 10 : 10, center: (width - nodeWidth) / 2, callees: rtl ? 10 : width - nodeWidth - 10 };
  // The selected function sits beside the first few rows, not halfway down a long list where it would be out of view.
  const centerY = top + Math.min(Math.max(0, (rows - 1) * (nodeHeight + gap) / 2), 4 * (nodeHeight + gap));
  const root = svg('svg', { viewBox: '0 0 ' + width + ' ' + height, width, height, role: 'img', 'aria-label': t('wb.graph.label') });
  for (const [side, key] of [['callers', 'wb.graph.callers'], ['callees', 'wb.graph.callees']]) {
    const head = svg('text', { x: columns[side] + nodeWidth / 2, y: 20, 'text-anchor': 'middle', class: 'wb-head' });
    head.textContent = t(key);
    root.append(head);
  }
  const edges = svg('g');
  root.append(edges);
  const node = (entry, x, y, center = false) => {
    const group = svg('g', { class: 'wb-node' + (center ? ' center' : ''), transform: 'translate(' + x + ',' + y + ')', tabindex: center ? -1 : 0, role: center ? 'presentation' : 'button' });
    const title = svg('title');
    title.textContent = (entry.name || entry.address) + ' · ' + entry.address;
    const label = svg('text', { x: nodeWidth / 2, y: 17, 'text-anchor': 'middle', direction: 'ltr' });
    label.textContent = clipName(entry.name || entry.address, chars);
    group.append(title, svg('rect', { width: nodeWidth, height: nodeHeight, rx: 6 }), label);
    if (!center) {
      group.setAttribute('aria-label', (entry.name || entry.address) + ' ' + entry.address);
      group.addEventListener('click', () => void graphSelect(entry.id));
      group.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); void graphSelect(entry.id); } });
    }
    root.append(group);
  };
  const edge = (x1, y1, x2, y2) => edges.append(svg('path', { d: 'M' + x1 + ' ' + y1 + ' C' + (x1 + x2) / 2 + ' ' + y1 + ' ' + (x1 + x2) / 2 + ' ' + y2 + ' ' + x2 + ' ' + y2, class: 'wb-edge' }));
  const centerIn = rtl ? columns.center + nodeWidth : columns.center;
  const centerOut = rtl ? columns.center : columns.center + nodeWidth;
  const side = (list, more, x, toward) => {
    list.forEach((entry, index) => {
      const y = top + index * (nodeHeight + gap);
      node(entry, x, y);
      const from = toward === 'in' ? (rtl ? x : x + nodeWidth) : (rtl ? x + nodeWidth : x);
      if (toward === 'in') edge(from, y + nodeHeight / 2, centerIn, centerY + nodeHeight / 2);
      else edge(centerOut, centerY + nodeHeight / 2, from, y + nodeHeight / 2);
    });
    if (more) {
      const label = svg('text', { x: x + nodeWidth / 2, y: top + list.length * (nodeHeight + gap) + 17, 'text-anchor': 'middle' });
      label.textContent = t('wb.graph.more', { count: I18N.number(more) });
      const group = svg('g', { class: 'wb-more' });
      group.append(label);
      root.append(group);
    }
  };
  side(data.callers, data.callersMore, columns.callers, 'in');
  side(data.callees, data.calleesMore, columns.callees, 'out');
  node(data.center, columns.center, centerY, true);
  return root;
}
function renderGraph() {
  const fn = wbFn;
  const data = wbGraph.data?.center.id === fn?.id ? wbGraph.data : undefined;
  const note = !fn ? t('wb.graph.pick') : wbGraph.error || (data ? t(data.source === 'rea' ? 'wb.graph.fromRea' : 'wb.graph.fromCode') : '');
  el('workbench-graph-note').textContent = note;
  el('workbench-graph-exact').hidden = !(data && data.source !== 'rea');
  el('workbench-graph').replaceChildren(...(data ? [drawGraph(data)] : []));
  el('workbench-graph-text').hidden = !data;
  if (!data) return;
  userList(el('workbench-graph-callers'), data.callers, data.callersMore, 'wb.graph.noCallers');
  userList(el('workbench-graph-callees'), data.callees, data.calleesMore, 'wb.graph.noCallees');
}
// A node selects that function and keeps the graph in view.
async function graphSelect(id) {
  await selectFunction(id);
  showTab('graph');
}
el('workbench-graph-exact').onclick = () => void startJob(async () => {
  const fn = wbFn;
  const state = await window.studio.workbenchReferences(fn.id);
  if (state?.state === 'ready') { wbGraph.id = ''; await loadGraph(); renderGraph(); return wbJob; }
  return state;
});

// Ask the AI may also send the string or import selected in its panel (to the same local AI).
function askSelected() {
  if (wbTab === 'strings' && wbString) return { kind: 'string', id: wbString.id, label: wbString.text.slice(0, 80) };
  if (wbTab === 'imports' && wbImport) return { kind: 'import', id: wbImport.id, label: wbImport.dll + ' · ' + importLabel(wbImport) };
  return undefined;
}
function renderAskSelected() {
  const selected = askSelected();
  el('workbench-ask-selected-row').hidden = !selected;
  el('workbench-ask-selected-note').hidden = !selected || !el('workbench-ask-selected').checked;
  el('workbench-ask-selected-note').textContent = selected ? selected.label : '';
}
el('workbench-ask-selected').onchange = () => renderAskSelected();

el('website').onsubmit = (event) => {
  event.preventDefault();
  const url = new FormData(event.currentTarget).get('url');
  void run(async () => {
    el('export').hidden = true;
    sayKey('status.readingWebsite');
    inspectStudy = undefined;
    const result = await window.studio.inspectWebsite(url);
    const inspectedUrl = new URL(result.url);
    showFindings(() => ({
      title: t('output.websiteFindings'),
      details: [result.title || t('findings.noTitle'), result.url, 'HTTP ' + result.status, result.type, t('findings.bytes', { bytes: I18N.number(result.bytes) })].join('\n'),
      notes: t('notes.publicPage', { url: inspectedUrl.origin + inspectedUrl.pathname }) + '\nHTTP ' + result.status + ' · ' + t('findings.bytes', { bytes: result.bytes }),
    }), 'website');
    sayKey('status.inspectionComplete');
  });
};
el('study-site').onclick = () => void run(async () => {
  const form = el('website');
  if (!form.reportValidity()) return;
  el('export').hidden = true;
  const study = await studySite({ url: form.elements.url.value, mode: form.elements.studyMode.value === 'deep' ? 'deep' : 'clean' });
  inspectStudy = study;
  const counts = study.counts;
  showFindings(() => ({
    title: t('output.websiteStudy'),
    details: [study.title || t('findings.noTitle'), study.url, t('findings.studyAt', { mode: studyModeName(study), widths: study.widths.join(', ') }),
      t('findings.colours', { list: study.colors.join(', ') || t('findings.none') }), t('findings.fonts', { list: study.fonts.join(', ') || t('findings.none') }),
      t('findings.counts', { headings: counts.headings, links: counts.links, forms: counts.forms }),
      t('findings.accessibility', { images: counts.imagesWithoutAlt, inputs: counts.inputsWithoutLabel, order: counts.headingOrderIssues })].join('\n'),
    notes: study.notes,
  }), 'website', study);
  sayKey('status.studyComplete');
});
el('import-evidence').onclick = () => void run(async () => {
  inspectStudy = undefined;
  const result = await window.studio.importEvidence();
  if (!result) return;
  showFindings(() => {
    const details = result.records.map((record) => [record.operation, record.authority, record.id, record.sha256 && 'SHA-256: ' + record.sha256, t('findings.limitations', { count: record.limitations })].filter(Boolean).join('\n'));
    const notes = [t('notes.evidence', { count: result.count }), ...result.records.slice(0, 8).map((record) => record.operation + ' · ' + record.authority)].join('\n');
    return { title: t('inspect.source.evidence'), details: [t('findings.records', { count: result.count }), ...details].join('\n\n'), notes };
  }, 'app');
});
el('use-evidence').onclick = () => {
  if (busy || !referenceSummary) return;
  const { notes, kind, study } = referenceSummary;
  if (study) {
    pendingStudy = study;
    pendingStudyInput = study.url;
    fields.referenceUrl.value = study.url;
    for (const option of fields.studyMode) option.checked = option.value === study.mode;
  }
  const previous = fields.target.value.trim();
  fields.kind.value = kind;
  fields.target.value = [notes, previous].filter(Boolean).join('\n\n').slice(0, 2048);
  reset('create');
  el('reference').open = true;
  fields.target.focus();
  sayKey('status.findingsAdded');
};
briefForm.onsubmit = (event) => {
  event.preventDefault();
  if (busy) return; // a save is already running; a second submit would create a second project
  const values = Object.fromEntries(new FormData(event.currentTarget));
  void run(async () => {
    if (mode === 'project' && !selected) throw new Error(english('error.folderFirst'));
    sayKey('status.preparing');
    const builder = values.builder === 'custom' ? values.customBuilder : values.builder;
    const studyId = mode === 'create' && values.kind === 'website' ? pendingStudy?.id : undefined;
    const save = () => window.studio.save({ ...values, mode, builder, images: images.map(({ id }) => id), visualGoal: values.visualGoal === 'on', studyId });
    // Saved: the next project starts clean. The project type and the builder stay as chosen.
    const clear = () => {
      fields.name.value = '';
      fields.prompt.value = '';
      fields.tags.value = '';
      images = [];
      if (studyId) {
        pendingStudy = undefined;
        pendingStudyInput = '';
      }
      applyStudyDefault();
      showImages();
    };
    if (mode === 'create' && longBuild(undefined, builder)) {
      // A model build runs in the background, so another project can be written and started meanwhile.
      const started = viewToken;
      background(save, (item) => {
        if (viewToken === started || shownBrief?.id === item.id) showBrief(item);
        say(withFit(item.id, buildDoneText(item)));
      });
      clear();
      sayKey('queue.started', { name: values.name.trim() });
      return;
    }
    const item = await save();
    showBrief(item);
    clear();
    await refresh();
    sayKey(item.built ? 'status.ready' : item.buildError ? 'status.pausedSaved' : 'status.briefSaved');
  });
};
const feedback = el('feedback');
let feedbackType;
const feedbackPlaceholder = () => {
  if (feedbackType) feedback.elements.details.placeholder = t(feedbackType === 'bug' ? 'feedback.bug.placeholder' : 'feedback.feature.placeholder');
};
// ── Help: sections on the start side, a search across every question in the current language ──
// The questions, the visual guide and the Feedback form are static markup (index.html, data-i18n); this only
// switches sections and hides the questions a search does not match (assets/help.js decides what matches).
const help = window.TwinHelp;
const helpDialog = el('help');
const helpSearch = el('help-search');
const helpButtons = [...helpDialog.querySelectorAll('[data-help-section]')];
const helpSections = [...helpDialog.querySelectorAll('.help-section')];
const helpQuestions = [...helpDialog.querySelectorAll('details.help-q')];
let helpSection = helpButtons[0].dataset.helpSection;
function showHelpSection(id) {
  helpSection = id;
  for (const button of helpButtons) button.setAttribute('aria-pressed', String(button.dataset.helpSection === id));
  for (const section of helpSections) section.hidden = section.id !== id;
  for (const question of helpQuestions) question.hidden = false;
  el('help-body').scrollTop = 0;
}
// Questions whose question or answer holds every word typed, across all sections. An empty box shows the chosen
// section again. A few matches open, so their answers show at once.
function filterHelp() {
  const query = helpSearch.value;
  const entries = helpQuestions.map((node) => ({ id: node.id, question: node.querySelector('summary').textContent, answer: node.querySelector('p').textContent }));
  const matches = help.helpMatches(entries, query);
  if (!matches) {
    show(el('help-search-status'), '');
    showHelpSection(helpSection);
    return;
  }
  const found = new Set(matches);
  for (const question of helpQuestions) {
    question.hidden = !found.has(question.id);
    if (found.has(question.id) && found.size <= 3) question.open = true;
  }
  for (const section of helpSections) section.hidden = !section.querySelector('details.help-q:not([hidden])');
  for (const button of helpButtons) button.setAttribute('aria-pressed', 'false');
  show(el('help-search-status'), () => (found.size ? t('help.found', { n: I18N.number(found.size) }) : t('help.noMatch', { query: query.trim() })));
}
function openHelp(section) {
  helpSearch.value = '';
  show(el('help-search-status'), '');
  showHelpSection(section ?? helpSection);
  if (!helpDialog.open) helpDialog.showModal();
  helpSearch.focus();
}
for (const button of helpButtons) button.onclick = () => {
  helpSearch.value = '';
  show(el('help-search-status'), '');
  showHelpSection(button.dataset.helpSection);
};
helpSearch.oninput = filterHelp;
// Escape clears a search first; with an empty box it closes Help as usual.
helpSearch.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || !helpSearch.value) return;
  event.preventDefault();
  event.stopPropagation();
  helpSearch.value = '';
  filterHelp();
});
helpDialog.addEventListener('cancel', (event) => {
  if (!helpSearch.value) return;
  event.preventDefault();
  helpSearch.value = '';
  filterHelp();
});
el('open-help').onclick = () => openHelp();
el('close-help').onclick = () => helpDialog.close();

// ── The first-run tour: four cards, shown once at startup while tourSeen is not true ──
// Closing it in any way (Skip, Done, Open Help, Esc) saves tourSeen: true through save-preferences, which checks
// the value in main. Settings → General → Show the tour again opens it at once.
const tourDialog = el('tour');
const tourCards = [...tourDialog.querySelectorAll('[data-tour-card]')];
let tourAt = 1;
let tourThenHelp = false;
function showTourCard(n) {
  tourAt = help.tourStep(n);
  for (const card of tourCards) card.hidden = Number(card.dataset.tourCard) !== tourAt;
  for (const dot of tourDialog.querySelectorAll('[data-tour-dot]')) dot.classList.toggle('on', Number(dot.dataset.tourDot) === tourAt);
  tourDialog.setAttribute('aria-labelledby', 'tour-heading tour-title-' + tourAt);
  tourDialog.setAttribute('aria-describedby', 'tour-count');
  show(el('tour-count'), () => t('tour.count', { n: I18N.number(tourAt), total: I18N.number(help.tourCards) }));
  const last = tourAt === help.tourCards;
  const focused = document.activeElement;
  el('tour-back').disabled = tourAt === 1;
  el('tour-next').hidden = last;
  el('tour-done').hidden = !last;
  el('tour-help').hidden = !last;
  // Keep the keyboard inside the card when the focused button goes away.
  if (last && (focused === el('tour-next') || !tourDialog.contains(focused))) el('tour-done').focus();
  else if (!last && (focused?.hidden || focused?.disabled || !tourDialog.contains(focused))) el('tour-next').focus();
}
function openTour() {
  if (tourDialog.open) return;
  tourThenHelp = false;
  tourDialog.showModal();
  showTourCard(1);
  el('tour-next').focus();
}
async function saveTourSeen() {
  if (preferences.tourSeen === true) return;
  try {
    preferences = await window.studio.savePreferences({ tourSeen: true });
  } catch (error) { console.warn('TwinStudio could not save the tour setting.', friendly(error)); }
}
tourDialog.addEventListener('close', () => {
  void saveTourSeen();
  if (tourThenHelp) openHelp('help-start');
});
el('tour-skip').onclick = () => tourDialog.close();
el('tour-done').onclick = () => tourDialog.close();
el('tour-help').onclick = () => { tourThenHelp = true; tourDialog.close(); };
el('tour-back').onclick = () => showTourCard(tourAt - 1);
el('tour-next').onclick = () => showTourCard(tourAt + 1);
// The arrow keys follow the reading direction: in Arabic, the left arrow goes on.
tourDialog.addEventListener('keydown', (event) => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key) || event.target.matches?.('input,textarea,select')) return;
  const forward = (event.key === 'ArrowRight') !== (document.documentElement.dir === 'rtl');
  event.preventDefault();
  showTourCard(tourAt + (forward ? 1 : -1));
});
el('tour-again').onclick = () => {
  el('settings').close();
  openTour();
};
for (const button of document.querySelectorAll('[data-feedback]')) button.onclick = () => {
  feedbackType = button.dataset.feedback;
  feedback.hidden = false;
  feedbackPlaceholder();
  show(el('help-status'), '');
  feedback.elements.title.focus();
};
// Feedback: Continue on GitHub (when this copy is linked to its GitHub page) opens GitHub's form in the browser with
// the report filled in; Save feedback file writes it to a text file. Neither sends anything by itself.
async function sendFeedback(how) {
  const buttons = [el('feedback-github'), el('feedback-save')];
  if (buttons.some((button) => button.disabled)) return;
  if (!feedback.reportValidity()) return;
  buttons.forEach((button) => { button.disabled = true; });
  show(el('help-status'), '');
  try {
    const report = { ...Object.fromEntries(new FormData(feedback)), type: feedbackType };
    if (how === 'github') {
      const { cut } = await window.studio.feedbackGithub(report);
      show(el('help-status'), () => t(cut ? 'feedback.cut' : 'feedback.opened'));
    } else if (await window.studio.saveFeedback(report)) {
      show(el('help-status'), () => t('feedback.saved'));
      feedback.reset();
    }
  } catch (error) {
    show(el('help-status'), () => friendly(error));
  } finally { buttons.forEach((button) => { button.disabled = false; }); }
}
feedback.onsubmit = (event) => {
  event.preventDefault();
  void sendFeedback(releaseInfo.published ? 'github' : 'file');
};
el('feedback-save').onclick = () => void sendFeedback('file');

// ── Updates (release-info.mjs): a card at the bottom corner. The first time, it asks whether TwinStudio may look for
// updates at startup; with Updates on, it shows a newer version when there is one. Download opens its GitHub page.
let releaseInfo = { published: false, version: '', updateCheck: 'ask' };
const updateCard = el('update-card');
function showUpdateCard(kind, render) {
  el('update-ask-buttons').hidden = kind !== 'ask';
  el('update-found-buttons').hidden = kind !== 'found';
  if (kind !== 'found') el('update-notes').hidden = true;
  show(el('update-card-text'), render);
  updateCard.hidden = false;
}
const hideUpdateCard = () => { updateCard.hidden = true; };
// Version numbers are isolated left to right, with non-breaking hyphens, so 0.1.0-beta.1 reads the same inside
// Arabic text and is never split across lines.
const ltr = (text) => '\u2066' + String(text).replace(/-/g, '\u2011') + '\u2069';
function renderRelease(found) {
  showUpdateCard('found', () => t('update.available', { version: ltr(found.version), current: ltr(found.current) }));
  el('update-notes-text').textContent = found.notes || found.name || '';
  el('update-notes').hidden = !(found.notes || found.name);
}
function applyReleaseInfo() {
  el('update-setting-group').hidden = !releaseInfo.published;
  el('update-setting').value = releaseInfo.updateCheck === 'on' ? 'on' : 'off';
  el('feedback-github').hidden = !releaseInfo.published;
  el('feedback-note-github').hidden = !releaseInfo.published;
  el('feedback-note-file').hidden = releaseInfo.published;
  el('feedback-save').classList.toggle('primary', !releaseInfo.published);
}
async function startupUpdates() {
  releaseInfo = await window.studio.releaseInfo();
  applyReleaseInfo();
  if (!releaseInfo.published) return;
  if (releaseInfo.updateCheck === 'ask') { showUpdateCard('ask', () => t('update.ask.text')); return; }
  if (releaseInfo.updateCheck !== 'on') return;
  const found = await window.studio.checkUpdate(true);
  if (found.status === 'newer') renderRelease(found);
}
async function setUpdateCheck(value) {
  preferences = await window.studio.savePreferences({ updateCheck: value });
  releaseInfo = { ...releaseInfo, updateCheck: preferences.updateCheck };
  applyReleaseInfo();
}
el('update-ask-yes').onclick = () => void run(async () => {
  hideUpdateCard();
  await setUpdateCheck('on');
  const found = await window.studio.checkUpdate(true);
  if (found.status === 'newer') renderRelease(found);
});
el('update-ask-no').onclick = () => void run(async () => { hideUpdateCard(); await setUpdateCheck('off'); });
el('update-later').onclick = hideUpdateCard;
el('update-download').onclick = () => void run(async () => { await window.studio.openRelease(); hideUpdateCard(); });
el('update-setting').onchange = () => void changePreferences(async () => {
  await setUpdateCheck(el('update-setting').value);
  return preferences;
}, 'general-settings-status');
el('update-check-now').onclick = async () => {
  const button = el('update-check-now');
  if (button.disabled) return;
  button.disabled = true;
  show(el('update-status'), () => t('update.checking'));
  try {
    const found = await window.studio.checkUpdate(false);
    if (found.status === 'newer') { show(el('update-status'), () => t('update.available', { version: ltr(found.version), current: ltr(found.current) })); renderRelease(found); }
    else show(el('update-status'), () => t(found.status === 'current' ? 'update.none' : found.status === 'unpublished' ? 'update.unpublished' : 'update.failed', { current: ltr(found.current) }));
  } catch (error) { show(el('update-status'), () => friendly(error)); } finally { button.disabled = false; }
};
const settingsDialog = el('settings');
const settingsForm = el('builder-settings');
const theme = el('theme');
const systemTheme = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const preference = theme.querySelector(':checked').value;
  document.documentElement.dataset.theme = preference === 'system' ? (systemTheme.matches ? 'dark' : 'light') : preference;
}
const savedTheme = localStorage.getItem('twinstudio-theme');
const themes = [...theme.querySelectorAll('input')];
(themes.find(({ value }) => value === savedTheme) ?? themes.find(({ value }) => value === 'dark')).checked = true;
theme.onchange = (event) => {
  localStorage.setItem('twinstudio-theme', event.target.value);
  applyTheme();
};
const settingsSections = [...settingsDialog.querySelectorAll('[data-settings-section]')];
for (const button of settingsSections) button.onclick = () => {
  for (const section of settingsSections) {
    const active = section === button;
    section.setAttribute('aria-pressed', String(active));
    el(section.dataset.settingsSection).hidden = !active;
  }
  // Settings → Engines looks on this PC each time it is opened (files and PATH only; nothing is run but java -version).
  if (button.dataset.settingsSection === 'settings-engines') void loadEngines();
  if (button.dataset.settingsSection === 'settings-plugins') void loadPlugins();
};
systemTheme.addEventListener('change', applyTheme);
applyTheme();
const accent = el('accent');
const accentChoices = [...accent.querySelectorAll('input')];
const savedAccent = localStorage.getItem('twinstudio-accent');
(accentChoices.find(({ value }) => value === savedAccent) ?? accentChoices[0]).checked = true;
function applyAccent() {
  document.documentElement.dataset.accent = accent.querySelector(':checked').value;
}
accent.onchange = (event) => {
  localStorage.setItem('twinstudio-accent', event.target.value);
  applyAccent();
};
applyAccent();
const localBuilderPicker = el('local-builder-picker');
const cloudForm = el('cloud-builder-settings');
const loadModelsButton = el('load-cloud-models');
const saveCloudButton = cloudForm.querySelector('button[type=submit]');
const forgetCloudButton = el('forget-cloud-builder');
const cloudPanel = el('cloud-builders-panel');
const refreshedCloudCatalogs = new Set();
const cloudStatus = el('cloud-builder-status');
const builderStatus = el('builder-settings-status');
function showCloudModels(id, selected, catalog) {
  if (!catalog) {
    try { catalog = JSON.parse(localStorage.getItem('twinstudio-cloud-models-' + id)); }
    catch { catalog = null; }
  }
  const models = Array.isArray(catalog?.models)
    ? catalog.models.filter((entry) => typeof entry?.id === 'string' && typeof entry.label === 'string')
    : [];
  const options = models.map(({ id: model, label }) => new Option(label === model ? model : label + ' · ' + model, model));
  if (selected && !models.some(({ id: model }) => model === selected)) options.unshift(new Option(selected, selected));
  const select = cloudForm.elements.model;
  select.replaceChildren(...(options.length ? options : [new Option(t('ai.cloud.modelEmpty'), '')]));
  select.value = selected || catalog?.defaultModel || options[0]?.value || '';
}
// Builder names in the menus are drawn from the catalogue, so they follow the language.
function relabelBuilders() {
  for (const option of fields.builder.options) {
    const entry = localBuilders.find(({ id }) => id === option.value) ?? cloudBuilders.find(({ id }) => id === option.value) ?? agentEntry(option.value);
    if (entry) option.text = builderOption(entry);
  }
  localBuilderPicker.options[0].text = t('ai.local.add');
  const models = cloudForm.elements.model;
  if (models.options.length === 1 && models.options[0].value === '') models.options[0].text = t('ai.cloud.modelEmpty');
}
// The Built by menu lists Automatic, every saved AI that is turned on, the named builders and "Name a builder…".
// A turned-off AI is left out (it keeps its settings); the main process refuses it too.
function syncBuilderOptions() {
  const select = fields.builder;
  const chosen = select.value;
  for (const option of [...select.options]) if (usesModel(option.value) || isAgentBuilder(option.value)) option.remove();
  const custom = [...select.options].find(({ value }) => value === 'custom');
  for (const entry of [...localBuilders, ...cloudBuilders, ...usableAgents()]) if (!isTurnedOff(entry.id)) select.add(new Option(builderOption(entry), entry.id), custom);
  for (const option of select.options) if (isCloudBuilder(option.value) || isAgentBuilder(option.value)) option.disabled = isCloudBuilder(option.value) ? preferences.localOnly : agentBlocked(option.value);
  const usable = [...select.options].find(({ value, disabled }) => value === chosen && !disabled);
  select.value = usable ? chosen : effectiveBuilder();
}
function syncCloudBuilder() {
  const builder = cloudBuilders.find(({ id }) => id === cloudForm.elements.id.value);
  showCloudModels(cloudForm.elements.id.value, builder?.model);
  cloudForm.elements.key.value = '';
  cloudForm.elements.priceIn.value = builder?.priceIn ?? '';
  cloudForm.elements.priceOut.value = builder?.priceOut ?? '';
  cloudForm.elements.key.required = !builder;
  forgetCloudButton.hidden = !builder;
  renderPreferences();
}
// Forget key: a cloud provider's saved key and model are deleted after confirmation.
async function forgetCloud(id, status = cloudStatus) {
  const builder = cloudBuilders.find((entry) => entry.id === id);
  if (!builder) return;
  if (!window.confirm(t('ai.cloud.forgetConfirm', { provider: builder.provider }))) return;
  preferences = await window.studio.forgetCloudBuilder(id);
  cloudBuilders = cloudBuilders.filter((entry) => entry.id !== id);
  refreshedCloudCatalogs.delete(id);
  try { localStorage.removeItem('twinstudio-cloud-models-' + id); } catch {}
  syncCloudBuilder();
  updateBuilder();
  show(status, () => t('ai.cloud.forgotten', { provider: builder.provider }));
}
forgetCloudButton.onclick = async () => {
  if (saveCloudButton.disabled || loadModelsButton.disabled) return;
  const controls = [saveCloudButton, loadModelsButton, forgetCloudButton];
  controls.forEach((button) => { button.disabled = true; });
  try { await forgetCloud(cloudForm.elements.id.value); } catch (error) { show(cloudStatus, () => friendly(error)); }
  finally { controls.forEach((button) => { button.disabled = false; }); }
};
cloudForm.elements.id.onchange = () => {
  localStorage.setItem('twinstudio-cloud-provider', cloudForm.elements.id.value);
  syncCloudBuilder();
  show(cloudStatus, '');
  loadSavedCatalog();
};
function loadSavedCatalog() {
  const id = cloudForm.elements.id.value;
  if (!preferences.localOnly && aiKind === 'cloud' && settingsDialog.open && !refreshedCloudCatalogs.has(id) && cloudBuilders.some((builder) => builder.id === id)) {
    void loadCloudModels();
  }
}
async function loadCloudModels() {
  if (preferences.localOnly || loadModelsButton.disabled) return;
  const { id, key } = Object.fromEntries(new FormData(cloudForm));
  const select = cloudForm.elements.model;
  loadModelsButton.disabled = true;
  saveCloudButton.disabled = true;
  cloudForm.elements.id.disabled = true;
  cloudForm.elements.key.disabled = true;
  show(cloudStatus, () => t('ai.cloud.loading'));
  try {
    const { models, defaultModel } = await window.studio.listCloudModels({ id, key });
    if (cloudForm.elements.id.value !== id || cloudForm.elements.key.value !== key) return;
    if (!models.length) {
      show(cloudStatus, () => t('ai.cloud.noModels'));
      return;
    }
    refreshedCloudCatalogs.add(id);
    const catalog = { models, defaultModel };
    try { localStorage.setItem('twinstudio-cloud-models-' + id, JSON.stringify(catalog)); } catch {}
    showCloudModels(id, select.value, catalog);
    show(cloudStatus, () => t('ai.cloud.choose'));
  } catch (error) {
    if (cloudForm.elements.id.value === id) show(cloudStatus, () => friendly(error));
  } finally {
    loadModelsButton.disabled = false;
    saveCloudButton.disabled = false;
    cloudForm.elements.id.disabled = false;
    cloudForm.elements.key.disabled = false;
  }
}
loadModelsButton.onclick = loadCloudModels;
cloudForm.onsubmit = async (event) => {
  event.preventDefault();
  if (saveCloudButton.disabled || loadModelsButton.disabled) return;
  saveCloudButton.disabled = true;
  loadModelsButton.disabled = true;
  try {
    const builder = await window.studio.saveCloudBuilder(Object.fromEntries(new FormData(cloudForm)));
    cloudBuilders = [...cloudBuilders.filter(({ id }) => id !== builder.id), builder];
    syncCloudBuilder();
    show(cloudStatus, () => t('ai.cloud.saved', { provider: builder.provider }));
    // The AI cost on an open project page uses the prices just saved.
    if (shownBrief) void reloadShown(shownBrief.id).catch(() => {});
  } catch (error) { show(cloudStatus, () => friendly(error)); }
  finally {
    saveCloudButton.disabled = false;
    loadModelsButton.disabled = false;
  }
};

// ── Settings → AI: Add an AI (on this computer, on the home network, or a cloud provider) ──
let aiKind = 'local';
const aiKindButtons = [...document.querySelectorAll('[data-ai-kind]')];
function showAiKind(kind) {
  aiKind = ['local', 'network', 'cloud'].includes(kind) ? kind : 'local';
  for (const button of aiKindButtons) button.setAttribute('aria-pressed', String(button.dataset.aiKind === aiKind));
  settingsForm.hidden = aiKind === 'cloud';
  cloudPanel.hidden = aiKind !== 'cloud' || preferences.localOnly;
  el('cloud-blocked-note').hidden = aiKind !== 'cloud' || !preferences.localOnly;
  settingsForm.elements.kind.value = aiKind === 'network' ? 'network' : 'local';
  for (const node of settingsForm.querySelectorAll('[data-ai-part]')) node.hidden = node.dataset.aiPart !== (aiKind === 'network' ? 'network' : 'local');
  settingsForm.elements.model.required = aiKind !== 'network';
  settingsForm.elements.url.placeholder = aiKind === 'network' ? 'http://192.168.1.20:11434/v1' : 'http://127.0.0.1:8080/v1';
  if (aiKind === 'cloud') loadSavedCatalog();
}
for (const button of aiKindButtons) button.onclick = () => {
  const entry = localBuilders.find(({ id }) => id === localBuilderPicker.value);
  // Switching to the other local kind starts a new AI; a saved AI keeps its kind.
  if (entry && (entry.kind === 'network') !== (button.dataset.aiKind === 'network')) {
    localBuilderPicker.value = '';
    loadBuilderFields();
  }
  showAiKind(button.dataset.aiKind);
};
function keyPlaceholder() {
  const entry = localBuilders.find(({ id }) => id === localBuilderPicker.value);
  settingsForm.elements.key.placeholder = t(entry?.hasKey ? 'ai.network.keySaved' : 'ai.network.keyNone');
}
function loadBuilderFields() {
  const entry = localBuilders.find(({ id }) => id === localBuilderPicker.value);
  settingsForm.elements.url.value = entry?.url ?? '';
  settingsForm.elements.model.value = entry?.model ?? '';
  settingsForm.elements.name.value = entry?.kind === 'network' ? entry.name : '';
  settingsForm.elements.contextTokens.value = entry?.contextTokens ?? '';
  settingsForm.elements.key.value = '';
  keyPlaceholder();
  el('remove-builder').hidden = !entry;
  el('forget-network-key').hidden = !entry?.hasKey;
  const editing = el('builder-editing');
  editing.hidden = !entry;
  show(editing, entry ? () => t('ai.editing', { name: localName(entry) }) : '');
  show(builderStatus, '');
}
el('remove-builder').onclick = async () => {
  const entry = localBuilders.find(({ id }) => id === localBuilderPicker.value);
  const controls = [...settingsForm.querySelectorAll('button')];
  if (!entry || controls.some(({ disabled }) => disabled)) return;
  controls.forEach((button) => { button.disabled = true; });
  try { await removeLocal(entry, builderStatus); } catch (error) { show(builderStatus, () => friendly(error)); }
  finally { controls.forEach((button) => { button.disabled = false; }); }
};
async function removeLocal(entry, status) {
  if (!window.confirm(t('ai.local.removeConfirm', { model: localName(entry) }))) return;
  preferences = await window.studio.removeBuilderSettings(entry.id);
  contexts.delete(entry.id);
  await loadLocalBuilders(localBuilderPicker.value === entry.id ? '' : localBuilderPicker.value);
  show(status, () => t('ai.local.removed'));
}
el('forget-network-key').onclick = () => void runBuilderSettings(false, true);
localBuilderPicker.onchange = loadBuilderFields;
async function loadLocalBuilders(selectedId = localBuilderPicker.value) {
  localBuilders = await window.studio.builderSettings();
  localBuilderPicker.replaceChildren(new Option(t('ai.local.add'), ''), ...localBuilders.map((entry) => new Option(localName(entry), entry.id)));
  localBuilderPicker.value = localBuilders.some(({ id }) => id === selectedId) ? selectedId : '';
  loadBuilderFields();
  renderPreferences();
  updateBuilder();
}

// ── Settings → AI: the list of your AIs and their roles ──
const aiKindName = { builtin: 'ai.kind.builtin', local: 'ai.kind.localShort', network: 'ai.kind.networkShort', cloud: 'ai.kind.cloudShort', agent: 'ai.kind.agentShort' };
function aiEntries() {
  return [
    { id: 'automatic', kind: 'builtin', name: t('builder.automaticStarter'), model: '' },
    ...localBuilders.map((entry) => ({ id: entry.id, kind: entry.kind === 'network' ? 'network' : 'local', name: localName(entry),
      model: entry.kind === 'network' ? (entry.model ? modelLabel(entry.model) : t('ai.model.auto')) : modelLabel(entry.model), entry })),
    ...cloudBuilders.map((entry) => ({ id: entry.id, kind: 'cloud', name: entry.provider, model: entry.model, entry })),
    ...usableAgents().map((entry) => ({ id: entry.id, kind: 'agent', name: entry.name, model: entry.model ?? (entry.id === 'agent-claude' ? t('agents.model.default') : ''), entry })),
  ];
}
const roleButton = (key, pressed, disabled, onclick) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = t(key);
  button.setAttribute('aria-pressed', String(pressed));
  button.disabled = disabled;
  button.onclick = onclick;
  return button;
};
function renderAiList() {
  const status = 'ai-list-status';
  const save = (change) => void changePreferences(() => window.studio.savePreferences(change), status);
  const defaultId = effectiveBuilder();
  el('ai-list').replaceChildren(...aiEntries().map((ai) => {
    const off = ai.kind !== 'builtin' && isTurnedOff(ai.id);
    const blocked = (ai.kind === 'cloud' && preferences.localOnly) || (ai.kind === 'agent' && agentBlocked(ai.id));
    const row = document.createElement('li');
    row.className = 'ai-row';
    row.dataset.aiId = ai.id;
    row.dataset.enabled = String(!off && !blocked);
    const text = document.createElement('span');
    text.className = 'ai-text';
    const name = document.createElement('strong');
    name.dir = 'auto';
    name.textContent = ai.name;
    const meta = document.createElement('small');
    meta.dir = 'auto';
    meta.textContent = [t(aiKindName[ai.kind]), ai.model, off && t('ai.state.off'), blocked && t('ai.state.localOnly')].filter(Boolean).join(' · ');
    text.append(name, meta);
    // A local or home-network AI: how much it can read at once, and where that number came from.
    const context = contexts.get(ai.id);
    if ((ai.kind === 'local' || ai.kind === 'network') && context?.tokens) {
      const line = document.createElement('small');
      line.className = 'ai-context';
      line.textContent = contextText(context);
      text.append(line);
    }
    const actions = document.createElement('span');
    actions.className = 'ai-actions';
    const roles = document.createElement('span');
    roles.className = 'seg ai-roles';
    roles.setAttribute('role', 'group');
    roles.setAttribute('aria-label', t('ai.rolesAria', { name: ai.name }));
    roles.append(roleButton('ai.role.default', defaultId === ai.id, off || blocked, () => {
      if (defaultId !== ai.id) save({ defaultBuilder: ai.id });
    }));
    // A coding agent can be the default builder, but it never refines (Refine needs one page).
    if (ai.kind !== 'builtin' && ai.kind !== 'agent') {
      const refiner = preferences.refineBuilder === ai.id;
      roles.append(roleButton('ai.role.refine', refiner, off && !refiner, () => save({ refineBuilder: refiner ? '' : ai.id })));
    }
    actions.append(roles);
    if (ai.kind !== 'builtin') {
      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.textContent = t(off ? 'ai.turnOn' : 'ai.turnOff');
      toggle.setAttribute('aria-label', t(off ? 'ai.turnOnAria' : 'ai.turnOffAria', { name: ai.name }));
      toggle.onclick = () => save({ disabledBuilders: off ? preferences.disabledBuilders.filter((id) => id !== ai.id) : [...preferences.disabledBuilders, ai.id] });
      const edit = document.createElement('button');
      edit.type = 'button';
      edit.textContent = t('ai.edit');
      edit.setAttribute('aria-label', t('ai.editAria', { name: ai.name }));
      edit.onclick = () => editAi(ai);
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = t(ai.kind === 'cloud' ? 'ai.cloud.forget' : 'common.remove');
      remove.setAttribute('aria-label', t(ai.kind === 'cloud' ? 'ai.forgetAria' : 'ai.removeAria', { name: ai.name }));
      remove.onclick = async () => {
        remove.disabled = true;
        try {
          if (ai.kind === 'cloud') await forgetCloud(ai.id, el('ai-list-status'));
          else await removeLocal(ai.entry, el('ai-list-status'));
        } catch (error) { show(el('ai-list-status'), () => friendly(error)); }
        finally { remove.disabled = false; }
      };
      // An agent's program and model are set under Coding agents, so it has no Edit or Remove here.
      if (ai.kind === 'agent') actions.append(toggle);
      else actions.append(toggle, edit, remove);
    }
    row.append(text, actions);
    return row;
  }));
}
const contextText = ({ tokens, source }) => t(source === 'manual' ? 'ai.context.manual' : source === 'server' ? 'ai.context.server' : 'ai.context.assumed', { tokens: I18N.number(tokens) });
// Asks the main process what each local AI can read at once (it asks the servers with GET only, once a session).
async function loadContexts() {
  let list;
  try { list = await window.studio.builderContext(); } catch { return; }
  contexts = new Map(list.filter((entry) => Number.isInteger(entry?.tokens)).map((entry) => [entry.id, { tokens: entry.tokens, source: entry.source }]));
  renderAiList();
}
// Edit opens the fields of that AI in the Add an AI area.
function editAi(ai) {
  if (ai.kind === 'cloud') {
    cloudForm.elements.id.value = ai.id;
    localStorage.setItem('twinstudio-cloud-provider', ai.id);
    syncCloudBuilder();
    showAiKind('cloud');
    cloudForm.elements.model.focus();
  } else {
    localBuilderPicker.value = ai.id;
    loadBuilderFields();
    showAiKind(ai.kind);
    settingsForm.elements[ai.kind === 'network' ? 'name' : 'url'].focus();
  }
  el('ai-add').scrollIntoView({ block: 'nearest' });
}

// ── Settings → AI: Detect, on this computer only. Nothing is added by itself. ──
let detected;
const serverNames = { ollama: 'Ollama', lmstudio: 'LM Studio', llamacpp: 'llama.cpp', vllm: 'vLLM' };
const toolNamesFound = { claude: 'Claude Code', codex: 'Codex', copilot: 'GitHub Copilot', opencode: 'OpenCode', gemini: 'Gemini CLI', aider: 'Aider', goose: 'Goose', qwen: 'Qwen Code' };
function renderDetect() {
  const list = el('detect-results');
  list.hidden = !detected;
  if (!detected) return;
  const rows = [];
  for (const server of detected.servers) {
    const row = document.createElement('li');
    row.className = 'ai-row';
    const text = document.createElement('span');
    text.className = 'ai-text';
    const name = document.createElement('strong');
    name.textContent = serverNames[server.kind] ?? t('ai.detect.openai');
    const meta = document.createElement('small');
    meta.dir = 'auto';
    meta.textContent = ['127.0.0.1:' + server.port, t('ai.detect.models', { count: I18N.number(server.models.length) })].join(' · ');
    text.append(name, meta);
    const actions = document.createElement('span');
    actions.className = 'ai-actions';
    const select = document.createElement('select');
    select.dir = 'ltr';
    select.setAttribute('aria-label', t('ai.detect.modelAria', { name: name.textContent }));
    select.append(...(server.models.length ? server.models.map((model) => new Option(modelLabel(model), model)) : [new Option(t('ai.model.auto'), '')]));
    const add = document.createElement('button');
    add.type = 'button';
    add.textContent = t('ai.detect.add');
    add.setAttribute('aria-label', t('ai.detect.addAria', { name: name.textContent, port: server.port }));
    add.onclick = () => {
      localBuilderPicker.value = '';
      loadBuilderFields();
      showAiKind('local');
      settingsForm.elements.url.value = server.url;
      settingsForm.elements.model.value = select.value;
      show(builderStatus, () => t('ai.detect.filled'));
      el('ai-add').scrollIntoView({ block: 'nearest' });
      settingsForm.elements.model.focus();
    };
    actions.append(select, add);
    row.append(text, actions);
    rows.push(row);
  }
  for (const tool of detected.tools) {
    const row = document.createElement('li');
    row.className = 'ai-row';
    row.dataset.enabled = 'false';
    const text = document.createElement('span');
    text.className = 'ai-text';
    const name = document.createElement('strong');
    name.textContent = toolNamesFound[tool] ?? tool;
    const meta = document.createElement('small');
    meta.textContent = t('ai.detect.tool');
    text.append(name, meta);
    row.append(text);
    rows.push(row);
  }
  list.replaceChildren(...rows);
  list.hidden = !rows.length;
}
el('detect-ai').onclick = async () => {
  const button = el('detect-ai');
  if (button.disabled) return;
  button.disabled = true;
  show(el('detect-status'), () => t('ai.detect.running'));
  try {
    detected = await window.studio.detectAi();
    renderDetect();
    show(el('detect-status'), () => (detected.servers.length || detected.tools.length
      ? t('ai.detect.found', { servers: I18N.number(detected.servers.length), tools: I18N.number(detected.tools.length) }) : t('ai.detect.none')));
  } catch (error) { show(el('detect-status'), () => friendly(error)); }
  finally { button.disabled = false; }
};

// ── Settings → Engines: REA, the analysis tools it can use, game engines and the engines folder ──
// The main process finds everything and does every download; this only asks and shows. Paths and versions come from
// files on this PC and are shown as text.
let engines;
const engineProgress = new Map();
const engineRefused = new Map();
// Tools whose Download was pressed and is still being asked about or running.
const enginePending = new Set();
let engineBusy = false;
const engineSource = { custom: 'engines.source.custom', path: 'engines.source.path', doctor: 'engines.source.doctor', known: 'engines.source.known' };
function engineAction(key, aria, onclick, disabled = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = t(key);
  if (aria) button.setAttribute('aria-label', aria);
  button.disabled = disabled || engineBusy;
  button.onclick = onclick;
  return button;
}
function engineRow({ id, name, found, lines = [], paths = [], actions = [], progress }) {
  const row = document.createElement('li');
  row.className = 'ai-row engine-row';
  row.dataset.found = String(Boolean(found));
  if (id) row.dataset.engine = id;
  const text = document.createElement('span');
  text.className = 'ai-text';
  const title = document.createElement('strong');
  const dot = document.createElement('span');
  dot.className = 'engine-dot';
  dot.setAttribute('aria-hidden', 'true');
  const label = document.createElement('span');
  label.textContent = name;
  title.append(dot, label);
  text.append(title);
  for (const line of lines.filter(Boolean)) {
    const small = document.createElement('small');
    small.dir = 'auto';
    small.textContent = line;
    text.append(small);
  }
  for (const path of paths.filter(Boolean)) {
    const small = document.createElement('small');
    small.className = 'engine-path';
    small.dir = 'ltr';
    small.textContent = path;
    text.append(small);
  }
  row.append(text);
  if (actions.length) {
    const box = document.createElement('span');
    box.className = 'ai-actions';
    box.append(...actions);
    row.append(box);
  }
  if (progress) {
    const bar = document.createElement('progress');
    bar.max = 1;
    if (progress.stage !== 'unpack' && progress.total > 0) bar.value = Math.min(1, progress.received / progress.total);
    bar.setAttribute('aria-label', t('engines.progressAria', { name }));
    row.append(bar);
  }
  return row;
}
const foundLine = (entry) => [entry.version ? t('engines.found.version', { version: entry.version }) : t('engines.found'), entry.source && t(engineSource[entry.source])].filter(Boolean).join(' · ');
// A tool's row: its status, and Download (with Cancel while it runs), Open the download page, Choose and Clear.
function toolRow(tool, statusId, notes = []) {
  const progress = engineProgress.get(tool.id);
  const refused = engineRefused.get(tool.id);
  const actions = [];
  if (progress || tool.downloading) actions.push(engineAction('engines.cancel', t('engines.cancelAria', { name: tool.name }), () => void window.studio.cancelEngineDownload(tool.id).catch(() => {})));
  else {
    if (!tool.found && tool.downloadable) actions.push(engineAction('engines.download', t('engines.downloadAria', { name: tool.name }), () => void downloadEngine(tool, statusId), enginePending.has(tool.id)));
    if (refused) actions.push(engineAction('engines.openPage', t('engines.openPageAria', { name: tool.name }), () => void window.studio.openEnginePage(tool.id).catch((error) => show(el(statusId), () => friendly(error)))));
    actions.push(engineAction('engines.choose', t('engines.chooseAria', { name: tool.name }), () => void engineCall(() => window.studio.chooseEngine(tool.id), statusId)));
    actions.push(engineAction('engines.clear', t('engines.clearAria', { name: tool.name }), () => void engineCall(() => window.studio.clearEngine(tool.id), statusId), !tool.custom && !tool.managed));
  }
  return engineRow({
    id: tool.id, name: tool.name, found: tool.found,
    lines: [tool.found ? foundLine(tool) : t('engines.notFound'), tool.customMissing && t('engines.customMissing'), tool.java && t('engines.ghidraJava', { version: tool.java }),
      refused && t(refused === 'no-digest' ? 'error.noDigest' : 'error.noAsset'), ...notes],
    paths: [tool.found && tool.path], actions, progress,
  });
}
// Rust: what Rust games need (the toolchain, the C++ build tools, the Windows SDK and the game kit), each on its own
// line, and Set up game kit, which main confirms before anything is downloaded.
function rustRow(game) {
  const need = game.rust;
  const lines = !need.windows ? [t('rust.engines.windowsOnly')] : [
    t(need.toolchain ? 'rust.engines.toolchainOk' : 'rust.engines.toolchainMissing'),
    t(need.linker ? 'rust.engines.linkerOk' : 'rust.engines.linkerMissing'),
    t(need.sdk ? 'rust.engines.sdkOk' : 'rust.engines.sdkMissing'),
    need.kit ? t('rust.engines.kitOk', { n: I18N.number(need.packages), size: sizeText(need.bytes ?? 0) }) : t(need.outdated ? 'rust.engines.kitOutdated' : 'rust.engines.kitMissing'),
    t('rust.engines.use'),
    t('rust.engines.card'),
  ];
  const actions = need.windows && !need.kit ? [engineAction('rust.engines.kitSetup', t('rust.engines.kitSetupAria'),
    () => void engineCall(() => window.studio.setupRustKit(), 'engines-games-status', 'rust.engines.kitRunning', 'rust.engines.kitDone'), !need.toolchain || need.settingUp)] : [];
  return engineRow({ id: game.id, name: game.name, found: game.found, lines, paths: game.installs.map((install) => install.path), actions });
}
// Unreal Engine: what Unreal games need (the engine, the C++ build tools, the Windows SDK, the .NET Framework 4.8 SDK
// and the safety box's permission to read Unreal's machine ID), each on its own line, Allow (main asks first), and the
// graphics card for Play.
function unrealRow(game) {
  const need = game.unreal;
  const lines = !need.windows ? [t('unreal.engines.windowsOnly')] : [
    need.engine ? t('unreal.engines.engineOk', { version: need.version ?? '5' }) : t('unreal.engines.engineMissing'),
    t(need.msvc ? 'unreal.engines.msvcOk' : 'unreal.engines.msvcMissing'),
    t(need.sdk ? 'unreal.engines.sdkOk' : 'unreal.engines.sdkMissing'),
    t(need.netfx ? 'unreal.engines.netfxOk' : 'unreal.engines.netfxMissing'),
    t(need.key === 'ready' ? 'unreal.engines.keyOk' : 'unreal.engines.keyMissing'),
    t('unreal.engines.use'),
  ];
  const actions = need.windows && need.key !== 'ready' ? [engineAction('unreal.engines.keyAllow', t('unreal.engines.keyAllowAria'),
    () => void engineCall(() => window.studio.allowUnrealKey(), 'engines-games-status', '', 'unreal.engines.keyDone'))] : [];
  const row = engineRow({ id: game.id, name: game.name, found: game.found, lines, paths: game.installs.map((install) => install.path), actions });
  adapterChoice(row, need, 'unreal.engines.adapter', 'unreal.engines.adapterAuto');
  return row;
}
// The graphics card games play on, shared by Godot, Unreal and Unity games: Automatic or one of the PC's cards.
function adapterChoice(row, need, captionKey, autoKey) {
  if (need.windows && need.adapters?.length) {
    const label = document.createElement('label');
    label.className = 'engine-choice';
    const caption = document.createElement('small');
    caption.textContent = t(captionKey);
    const select = document.createElement('select');
    const automatic = document.createElement('option');
    automatic.value = '';
    automatic.textContent = t(autoKey);
    select.append(automatic, ...need.adapters.map((card) => {
      const option = document.createElement('option');
      option.value = card.name;
      option.textContent = t('unreal.engines.adapterCard', { name: card.name, size: sizeText(card.memoryMb * 1024 * 1024) });
      return option;
    }));
    select.value = need.adapters.some((card) => card.name === need.adapter) ? need.adapter : '';
    select.disabled = engineBusy;
    select.onchange = () => void engineCall(() => window.studio.setUnrealAdapter(select.value), 'engines-games-status', '', 'unreal.engines.adapterSaved');
    label.append(caption, select);
    row.querySelector('.ai-text')?.append(label);
  }
}
// Godot games play on the same graphics card as Unreal and Unity games.
function godotCardChoice(row, game) {
  if (game.id === 'godot' && game.gpu) adapterChoice(row, game.gpu, 'godot.engines.adapter', 'godot.engines.adapterAuto');
  return row;
}
function unityRow(game) {
  const need = game.unity;
  const lines = !need.windows ? [t('unity.engines.windowsOnly')] : [
    need.editor ? t('unity.engines.editorOk', { version: need.version ?? '6' }) : t('unity.engines.editorMissing'),
    t(need.licence ? 'unity.engines.licenceOk' : 'unity.engines.licenceMissing'),
    t('unity.engines.use'),
  ];
  const row = engineRow({ id: game.id, name: game.name, found: game.found, lines, paths: game.installs.map((install) => install.path), actions: [] });
  adapterChoice(row, need, 'unity.engines.adapter', 'unity.engines.adapterAuto');
  return row;
}
function renderEngines() {
  if (!engines) return;
  // The Godot cards cache "Godot found or missing" with the file list; a download or a new path must show at once.
  godotFiles.clear();
  const rea = engines.rea;
  const doctor = engines.doctor;
  el('engines-rea').replaceChildren(engineRow({
    id: 'rea', name: 'REA', found: rea.found,
    lines: [rea.found ? foundLine(rea) : t('engines.notFound'), rea.customMissing && t('engines.customMissing'),
      doctor && t('engines.doctor.ready', { list: doctor.ready.join(', ') || t('findings.none') }),
      doctor && doctor.missing.length && t('engines.doctor.missing', { list: doctor.missing.join(', ') }),
      doctor && doctor.ghidraJava && t('engines.ghidraJava', { version: doctor.ghidraJava }),
      rea.lastEngine && t('engines.rea.lastEngine', { name: rea.lastEngine })],
    paths: [rea.found && rea.path],
    actions: [
      engineAction('engines.check', t('engines.checkAria'), () => void engineCall(() => window.studio.checkRea(), 'engines-rea-status', 'engines.check.running', 'engines.check.done'), !rea.found),
      engineAction('engines.choose', t('engines.chooseAria', { name: 'REA' }), () => void engineCall(() => window.studio.chooseEngine('rea'), 'engines-rea-status')),
      engineAction('engines.clear', t('engines.clearAria', { name: 'REA' }), () => void engineCall(() => window.studio.clearEngine('rea'), 'engines-rea-status'), !rea.custom),
    ],
  }));
  el('engines-tools').replaceChildren(...engines.tools.map((tool) => toolRow(tool, 'engines-tools-status')));
  // Game engines: Godot is a tool like the ones above (Download, Choose, Clear); the others show their status only.
  el('engines-games').replaceChildren(...engines.games.map((game) => (game.tool ? godotCardChoice(toolRow(game, 'engines-games-status', [game.id === 'godot' && t('godot.engines.use')]), game) : game.id === 'rust' && game.rust ? rustRow(game) : game.id === 'unreal' && game.unreal ? unrealRow(game) : game.id === 'unity' && game.unity ? unityRow(game) : engineRow({
    id: game.id, name: game.name, found: game.found,
    lines: game.found ? game.installs.map((install) => (install.version ? t('engines.found.version', { version: install.version }) : t('engines.found'))) : [t('engines.notFound')],
    paths: game.installs.map((install) => install.path),
  }))));
  el('engines-folder-path').textContent = engines.folder.path;
  el('engines-folder-size').textContent = t('engines.folder.size', { size: sizeText(engines.folder.bytes) });
  el('engines-folder-choose').disabled = engineBusy;
  el('engines-folder-default').disabled = engineBusy || !engines.folder.custom;
}
async function loadEngines() {
  if (!engines) show(el('engines-settings-status'), () => t('engines.looking'));
  try {
    engines = await window.studio.enginesStatus();
    show(el('engines-settings-status'), '');
  } catch (error) { show(el('engines-settings-status'), () => friendly(error)); }
  renderEngines();
}
// One Engines action at a time; the answer is the fresh status.
async function engineCall(action, statusId, runningKey, doneKey) {
  if (engineBusy) return;
  engineBusy = true;
  renderEngines();
  show(el(statusId), runningKey ? () => t(runningKey) : '');
  try {
    engines = await action();
    show(el(statusId), doneKey ? () => t(doneKey) : '');
  } catch (error) { show(el(statusId), () => friendly(error)); }
  finally {
    engineBusy = false;
    renderEngines();
  }
}
async function downloadEngine(tool, statusId = 'engines-tools-status') {
  const status = el(statusId);
  if (enginePending.has(tool.id)) return;
  enginePending.add(tool.id);
  engineRefused.delete(tool.id);
  renderEngines();
  show(status, () => t('engines.download.asking', { name: tool.name }));
  try {
    const result = await window.studio.downloadEngine(tool.id);
    if (result?.refused) {
      engineRefused.set(tool.id, result.refused);
      show(status, () => t(result.refused === 'no-digest' ? 'error.noDigest' : 'error.noAsset'));
    } else if (result?.canceled) show(status, () => t('engines.download.declined', { name: tool.name }));
    else if (result?.installed) show(status, () => t('engines.download.done', { name: tool.name, version: result.version }));
  } catch (error) { show(status, () => friendly(error)); }
  finally {
    enginePending.delete(tool.id);
    engineProgress.delete(tool.id);
    await loadEngines();
  }
}
window.studio.onEngineProgress((value) => {
  if (!/^[a-z]{1,20}$/.test(value.id)) return;
  // Install OpenCode (Settings → AI Builders, or the Game hint): its own progress bar and percentage.
  if (value.id === 'opencode') {
    if (agentInstall) agentInstall = { received: value.received, total: value.total, stage: value.stage };
    const bar = el('agents-list').querySelector('.agent-install-progress');
    if (bar && value.stage !== 'unpack' && value.total > 0) bar.value = Math.min(1, value.received / value.total);
    else if (bar && value.stage === 'unpack') bar.removeAttribute('value');
    if (!el('game-agent-hint').hidden && (value.total > 0 || value.stage === 'unpack')) {
      el('game-agent-status').textContent = t(value.stage === 'unpack' ? 'agents.install.unpacking' : 'agents.install.percent', { percent: I18N.number(Math.floor((100 * value.received) / value.total)) });
    }
    return;
  }
  engineProgress.set(value.id, value);
  const bar = el('settings-engines').querySelector('[data-engine="' + value.id + '"] progress');
  if (bar && value.stage !== 'unpack' && value.total > 0) bar.value = Math.min(1, value.received / value.total);
  else renderEngines();
});
el('engines-folder-choose').onclick = () => void engineCall(() => window.studio.chooseEngine('folder'), 'engines-settings-status');
el('engines-folder-default').onclick = () => void engineCall(() => window.studio.clearEngine('folder'), 'engines-settings-status');

const language = el('studio-language');
const localOnly = el('local-only');
const likenessGoal = el('likeness-goal');
const refineRounds = el('refine-rounds');
const extraPages = el('extra-pages');
const matchPictures = el('match-pictures');
const parallelBuilds = el('parallel-builds');
const showLikenessGoal = () => { el('likeness-goal-value').textContent = I18N.number(likenessGoal.value); };
const folderRows = [...el('general').querySelectorAll('[data-project-folder]')];

// ── Top bar: the app-wide Skimmed / Full default, and the default AI ──
const studyDefault = el('study-default');
const studyToggle = el('study-default-toggle');
// New studies start in the app-wide mode: both per-study switches beside Study website are set to it.
function applyStudyDefault() {
  const mode = preferences.studyMode === 'deep' ? 'deep' : 'clean';
  for (const group of [fields.studyMode, el('website').elements.studyMode]) for (const option of group) option.checked = option.value === mode;
  // Inspect software starts in the same mode; each inspection can still choose.
  for (const option of el('inspector').querySelectorAll('input[name=inspectMode]')) option.checked = option.value === mode;
}
const aiDotNames = { auto: 'ai.kind.builtin', local: 'ai.kind.localShort', network: 'ai.kind.networkShort', cloud: 'ai.kind.cloudShort' };
// Simple / Advanced: body[data-ui-mode] lets the CSS hide the expert extras in Simple. Advanced also hides the
// Shortcuts button; typing / in the change box still opens the list.
function applyUiMode() {
  const ui = preferences.uiMode === 'advanced' ? 'advanced' : 'simple';
  document.body.dataset.uiMode = ui;
  el('ui-mode').dataset.uiMode = ui;
  el('ui-mode-toggle').checked = ui === 'advanced';
  el('ui-mode-setting').value = ui;
  el('shortcut-button').hidden = ui === 'advanced';
  if (ui === 'advanced' && shortcutOpen && shortcutFrom === 'button') closeShortcuts();
  updateWorkbenchOffer();
  if (ui === 'simple' && wbShown()) closeWorkbench();
}
el('ui-mode-toggle').onchange = async () => {
  const toggle = el('ui-mode-toggle');
  const next = toggle.checked ? 'advanced' : 'simple';
  toggle.disabled = true;
  try {
    preferences = await window.studio.savePreferences({ uiMode: next });
    sayKey(preferences.uiMode === 'advanced' ? 'ui.advancedOn' : 'ui.simpleOn');
  } catch (error) { say(() => friendly(error)); }
  finally {
    toggle.disabled = false;
    renderPreferences();
    renderProjectPage();
  }
};
// The two top-bar cards: the mouse shows them by hover (CSS); the keyboard shows one while Tab put focus on its
// switch. A click, Escape, leaving the switch or pointing at the other switch closes it.
{
  const boxes = [...document.querySelectorAll('.study-default')];
  let keyboard = false;
  const closeCards = (except) => { for (const box of boxes) if (box !== except) box.classList.remove('card-open'); };
  window.addEventListener('keydown', (event) => {
    if (event.key === 'Tab') keyboard = true;
    // Escape closes the card and keeps it closed until the next Tab, even if a dialog hands focus back.
    if (event.key === 'Escape') { keyboard = false; closeCards(); }
  }, true);
  window.addEventListener('pointerdown', () => { keyboard = false; closeCards(); }, true);
  for (const box of boxes) {
    box.addEventListener('focusin', () => { closeCards(box); if (keyboard) box.classList.add('card-open'); });
    box.addEventListener('focusout', () => box.classList.remove('card-open'));
    box.addEventListener('pointerenter', () => closeCards(box));
  }
}
el('ui-mode-setting').onchange = () => void changePreferences(() => window.studio.savePreferences({ uiMode: el('ui-mode-setting').value }), 'general-settings-status');
function renderTopbar() {
  applyUiMode();
  const mode = preferences.studyMode === 'deep' ? 'deep' : 'clean';
  studyDefault.dataset.studyDefault = mode;
  studyToggle.checked = mode === 'deep';
  // The builder new projects start with; a local model is named by its file name only.
  const id = effectiveBuilder();
  const entry = localBuilders.find((item) => item.id === id);
  const kind = isCloudBuilder(id) || agentEntry(id)?.cloud === 'always' ? 'cloud' : isAgentBuilder(id) ? 'local' : entry ? (entry.kind === 'network' ? 'network' : 'local') : 'auto';
  const name = builderName(id);
  const button = el('active-ai');
  button.dataset.dot = kind;
  el('active-ai-name').textContent = name;
  el('active-ai-tag').hidden = !preferences.localOnly;
  const label = t('topbar.aiTitle', { name, kind: t(aiDotNames[kind]) });
  button.title = label;
  button.setAttribute('aria-label', preferences.localOnly ? label + ' ' + t('topbar.localOnly') : label);
}
// Switching to Full asks once in a native dialog (main); declining leaves Skimmed.
studyToggle.onchange = async () => {
  const mode = studyToggle.checked ? 'deep' : 'clean';
  studyToggle.disabled = true;
  try {
    preferences = await window.studio.savePreferences({ studyMode: mode });
    applyStudyDefault();
    if (mode === 'deep' && preferences.studyMode !== 'deep') sayKey('topbar.deepDeclined');
    else sayKey(mode === 'deep' ? 'topbar.deepOn' : 'topbar.cleanOn');
  } catch (error) { say(() => friendly(error)); }
  finally {
    studyToggle.disabled = false;
    renderPreferences();
  }
};
// The builder preselected for new projects: the Default role, while that AI is saved, on and allowed.
function effectiveBuilder() {
  const option = [...fields.builder.options].find(({ value }) => value === preferences.defaultBuilder);
  return option && !(preferences.localOnly && isCloudBuilder(option.value)) && !agentBlocked(option.value) ? option.value : 'automatic';
}

// Pinned builds: the files of every pinned version, added up by the main process.
let pinned;
const sizeText = (bytes) => {
  if (bytes < 1024) return t('size.bytes', { n: I18N.number(bytes) });
  const [value, unit] = bytes < 1024 ** 2 ? [bytes / 1024, 'size.kb'] : bytes < 1024 ** 3 ? [bytes / 1024 ** 2, 'size.mb'] : [bytes / 1024 ** 3, 'size.gb'];
  return t(unit, { n: I18N.number(Math.round(value * 10) / 10) });
};
function renderPinned() {
  el('pinned-size').textContent = pinned ? t('builds.pinned.size', { size: sizeText(pinned.bytes), count: I18N.number(pinned.count) }) : '';
}
async function showPinnedSize() {
  try { pinned = await window.studio.pinnedSize(); } catch { pinned = undefined; }
  renderPinned();
}

// ── Settings → Safety ──
const builderQuestions = el('builder-questions');
const autoMode = el('auto-mode');
function renderSafety() {
  builderQuestions.value = preferences.builderQuestions === 'decide' ? 'decide' : 'ask';
  autoMode.checked = preferences.autoMode === true;
  const approved = lastBriefs.filter((item) => item.cloudApproved).length;
  el('safety-approved-count').textContent = t('safety.cloud.count', { n: I18N.number(approved) });
  el('safety-revoke-all').disabled = !approved;
  el('safety-deep-state').textContent = t(preferences.deepConfirmed ? 'safety.deep.yes' : 'safety.deep.no');
  el('safety-local-state').textContent = t(preferences.localOnly ? 'safety.on' : 'safety.off');
}
builderQuestions.onchange = () => void changePreferences(() => window.studio.savePreferences({ builderQuestions: builderQuestions.value }), 'safety-settings-status');
autoMode.onchange = () => void changePreferences(() => window.studio.savePreferences({ autoMode: autoMode.checked }), 'safety-settings-status');
el('safety-revoke-all').onclick = async () => {
  const button = el('safety-revoke-all');
  button.disabled = true;
  try {
    const { count, canceled } = await window.studio.revokeAllCloudApprovals();
    await refresh();
    if (shownBrief) await reloadShown(shownBrief.id);
    if (!canceled) show(el('safety-settings-status'), () => t('safety.cloud.revoked', { n: I18N.number(count) }));
  } catch (error) { show(el('safety-settings-status'), () => friendly(error)); }
  finally { renderSafety(); }
};
el('safety-open-engines').onclick = () => void openSettings('settings-engines');
el('safety-open-privacy').onclick = () => void openSettings('settings-privacy');
function renderPreferences() {
  syncBuilderOptions();
  void renderAssetSettings();
  language.value = preferences.language;
  for (const row of folderRows) {
    const folder = preferences[row.dataset.projectFolder];
    row.querySelector('[data-folder-path]').textContent = folder || t('folders.default');
    row.querySelector('[data-clear-folder]').disabled = !folder;
  }
  localOnly.checked = preferences.localOnly;
  cloudPanel.hidden = aiKind !== 'cloud' || preferences.localOnly;
  el('cloud-blocked-note').hidden = aiKind !== 'cloud' || !preferences.localOnly;
  likenessGoal.value = String(preferences.likenessGoal ?? 85);
  showLikenessGoal();
  refineRounds.value = String(preferences.refineRounds ?? 3);
  extraPages.value = String(preferences.extraPages ?? 0);
  matchPictures.checked = preferences.matchPictures === true;
  parallelBuilds.value = String(preferences.parallelBuilds ?? 1);
  renderSafety();
  renderAiList();
  renderPinned();
  renderTopbar();
}

// The saved language, or for System the closest one to the Windows display language. Applies at once.
function applyLanguage() {
  I18N.set(I18N.resolve(preferences.language, preferences.systemLanguage));
}
function relocalize() {
  renderHeading();
  renderPath();
  updateKind();
  updateBuilder();
  relabelBuilders();
  renderPreferences();
  renderSaved();
  showImages();
  feedbackPlaceholder();
  renderDetect();
  renderEngines();
  renderPlugins();
  renderPluginAsks();
  // The coding agents' found/version/where lines are drawn from their keys, so they follow the language too.
  renderAgents();
  renderQueue();
  keyPlaceholder();
  view?.();
  for (const [node, render] of shown) node.textContent = render();
  // A Help search matches the text of the new language.
  if (helpDialog.open && helpSearch.value) filterHelp();
}
document.addEventListener('twinstudio:language', relocalize);

async function changePreferences(action, statusId) {
  const status = el(statusId);
  const controls = [language, el('ui-mode-setting'), localOnly, likenessGoal, refineRounds, extraPages, matchPictures, parallelBuilds, builderQuestions, autoMode, ...el('ai-list').querySelectorAll('button'), ...folderRows.flatMap((row) => [...row.querySelectorAll('button')])];
  controls.forEach((control) => { control.disabled = true; });
  show(status, '');
  try {
    preferences = await action();
    applyLanguage();
    renderPreferences();
    updateBuilder();
    if (shownBrief && statusId === 'privacy-settings-status') showBrief(shownBrief);
    else {
      renderCompare();
      renderProjectPage();
    }
    await refresh();
  } catch (error) { show(status, () => friendly(error)); }
  finally {
    controls.forEach((control) => { control.disabled = false; });
    renderPreferences();
  }
}
const saveNumber = (input, key) => () => void changePreferences(() => window.studio.savePreferences({ [key]: Number(input.value) }), 'builds-settings-status');
language.onchange = () => void changePreferences(() => window.studio.savePreferences({ language: language.value }), 'general-settings-status');
localOnly.onchange = () => void changePreferences(() => window.studio.savePreferences({ localOnly: localOnly.checked }), 'privacy-settings-status');
likenessGoal.oninput = showLikenessGoal;
likenessGoal.onchange = saveNumber(likenessGoal, 'likenessGoal');
refineRounds.onchange = saveNumber(refineRounds, 'refineRounds');
extraPages.onchange = saveNumber(extraPages, 'extraPages');
parallelBuilds.onchange = saveNumber(parallelBuilds, 'parallelBuilds');
matchPictures.onchange = () => void changePreferences(() => window.studio.savePreferences({ matchPictures: matchPictures.checked }), 'builds-settings-status');
for (const row of folderRows) {
  for (const button of row.querySelectorAll('button')) {
    button.onclick = () => void changePreferences(() => window.studio.projectFolderSetting(row.dataset.projectFolder, button.hasAttribute('data-clear-folder')), 'general-settings-status');
  }
}
// Opens Settings, optionally at one section (the top bar's AI opens Settings → AI Builders).
async function openSettings(section) {
  if (section) settingsDialog.querySelector('[data-settings-section="' + section + '"]')?.click();
  if (!settingsDialog.open) settingsDialog.showModal();
  try {
    await loadLocalBuilders();
  } catch (error) { show(builderStatus, () => friendly(error)); }
  void showPinnedSize();
  void renderAssetSettings();
  void loadContexts();
}
el('open-settings').onclick = () => void openSettings();
el('active-ai').onclick = () => void openSettings('ai-builders');
el('close-settings').onclick = () => settingsDialog.close();
// Save, Test connection and Forget key for a local or home-network AI. A key typed here goes to the main
// process once, is encrypted there and is never sent back.
async function runBuilderSettings(test, clearKey = false) {
  if (!clearKey && !settingsForm.reportValidity()) return;
  const controls = [...settingsForm.querySelectorAll('button')];
  if (controls.some(({ disabled }) => disabled)) return;
  const values = Object.fromEntries(new FormData(settingsForm));
  if (values.kind !== 'network') { delete values.name; delete values.key; delete values.kind; }
  if (clearKey) { values.key = ''; values.clearKey = true; }
  controls.forEach((button) => { button.disabled = true; });
  show(builderStatus, () => t(test ? 'ai.local.checking' : 'common.saving'));
  try {
    if (test) {
      // The server's model list, and its context size (asked with GET only).
      const { found, context } = await window.studio.testBuilderSettings(values);
      show(builderStatus, () => [t(found ? 'ai.local.found' : 'ai.local.notFound'), context?.tokens ? contextText(context) : ''].filter(Boolean).join(' '));
      if (values.id) void loadContexts();
    } else {
      const saved = await window.studio.saveBuilderSettings(values);
      await loadLocalBuilders(saved.id);
      settingsForm.elements.key.value = '';
      show(builderStatus, () => t(clearKey ? 'ai.network.keyForgotten' : 'ai.local.saved.status'));
      if (settingsDialog.open) void loadContexts();
    }
  } catch (error) { show(builderStatus, () => friendly(error)); }
  finally { controls.forEach((button) => { button.disabled = false; }); }
}
el('test-builder').onclick = () => void runBuilderSettings(true);
settingsForm.onsubmit = (event) => {
  event.preventDefault();
  void runBuilderSettings(false);
};

// ── Settings → Plugins ──
// MCP servers by command or by address. The main process checks every value, asks before it first runs a command,
// keeps secret-looking values encrypted and never sends them back; this page only shows the list and the forms.
// Tool calls wait on a card on the project page or in the workbench (Allow once, Always allow this plugin in this
// project, Deny). Everything a plugin, a server or a config file supplies is shown as text only.
const pluginsOn = () => pluginList.some((entry) => entry.enabled);
let pluginEditing; // the name of the plugin in the form, or undefined for a new one
let pluginKind = 'command';
let pluginBusy = false;
let pluginImport; // the last scan: { claude, codex, entries }
const pluginForm = el('plugin-form');
const pluginShown = () => settingsDialog.open && !el('settings-plugins').hidden;
// The command line as one line of text, each argument in quotes when it has a space.
const pluginLine = (entry) => (entry.kind === 'command'
  ? [entry.command, ...(entry.args ?? [])].map((part) => (part === '' || /\s/.test(part) ? '"' + part + '"' : part)).join(' ')
  : entry.url);
function pluginStatusText(entry) {
  const status = entry.status ?? { state: 'idle' };
  if (!entry.enabled && status.state !== 'running') return t('plugins.status.off');
  switch (status.state) {
    case 'starting': return t('plugins.status.starting');
    case 'running': return t('plugins.status.running', { n: I18N.number(status.tools ?? 0) });
    case 'stopped': return t('plugins.status.stopped');
    case 'error': return t('plugins.status.error', { message: friendly(status.error ?? '') });
    default: return t('plugins.status.idle');
  }
}
function renderPlugins() {
  const list = el('plugins-list');
  if (!list) return;
  el('plugins-empty').hidden = pluginList.length > 0;
  list.replaceChildren(...pluginList.map((entry) => {
    const toggle = document.createElement('input');
    toggle.type = 'checkbox';
    toggle.checked = entry.enabled;
    toggle.disabled = pluginBusy;
    toggle.setAttribute('aria-label', t('plugins.toggleAria', { name: entry.name }));
    toggle.onchange = () => void pluginCall(() => window.studio.enablePlugin(entry.name, toggle.checked));
    const actions = [
      toggle,
      engineAction('plugins.test', t('plugins.testAria', { name: entry.name }), () => void testPlugin(entry.name), pluginBusy),
      engineAction('ai.edit', t('ai.editAria', { name: entry.name }), () => openPluginForm(entry.kind, entry), pluginBusy),
      engineAction('common.remove', t('ai.removeAria', { name: entry.name }), () => void pluginCall(() => window.studio.removePlugin(entry.name), () => t('plugins.removed', { name: entry.name })), pluginBusy),
    ];
    const status = entry.status ?? { state: 'idle' };
    const row = engineRow({
      name: entry.name, found: status.state === 'running',
      lines: [t(entry.kind === 'command' ? 'plugins.kind.command' : 'plugins.kind.address') + ' · ' + pluginStatusText(entry),
        status.state === 'error' && t(entry.kind === 'command' ? 'plugins.advice.command' : 'plugins.advice.address')],
      paths: [pluginLine(entry)], actions,
    });
    row.dataset.enabled = String(entry.enabled);
    row.dataset.plugin = entry.name;
    return row;
  }));
  el('plugins-approved-count').textContent = t('safety.cloud.count', { n: I18N.number(lastBriefs.filter((item) => item.pluginApproved?.length).length) });
  el('plugins-revoke-all').disabled = pluginBusy || !lastBriefs.some((item) => item.pluginApproved?.length);
  for (const id of ['plugins-add-command', 'plugins-add-address', 'plugins-import']) el(id).disabled = pluginBusy;
  renderPluginImport();
}
async function loadPlugins() {
  try {
    pluginList = (await window.studio.plugins()).list;
  } catch (error) { show(el('plugins-status'), () => friendly(error)); }
  renderPlugins();
  if (shownBrief) renderComposer(shownBrief);
}
// One Plugins action at a time; the answer is the fresh list. done draws the status line afterwards.
async function pluginCall(action, done) {
  if (pluginBusy) return undefined;
  pluginBusy = true;
  renderPlugins();
  show(el('plugins-status'), '');
  let result;
  try {
    result = await action();
    if (Array.isArray(result?.list)) pluginList = result.list;
    show(el('plugins-status'), done ?? '');
  } catch (error) { show(el('plugins-status'), () => friendly(error)); }
  finally {
    pluginBusy = false;
    renderPlugins();
    if (shownBrief) renderComposer(shownBrief);
  }
  return result;
}
// Test: the main process asks before it first runs a command (a native dialog), then lists the tools.
async function testPlugin(name) {
  show(el('plugins-status'), () => t('plugins.testing', { name }));
  const result = await pluginCall(() => window.studio.testPlugin(name));
  if (!result) return;
  const tools = result.tools ?? [];
  show(el('plugins-status'), () => (tools.length ? t('plugins.tested', { name, n: I18N.number(tools.length), list: tools.slice(0, 20).join(', ') + (tools.length > 20 ? ' …' : '') }) : t('plugins.testedNone', { name })));
}
// The form: by command or by address, new or edited. Saved secrets come back as NAME= (empty) and stay as they are.
const pairLines = (pairs, separator) => (pairs ?? []).map(({ name, value }) => name + separator + (value ?? '')).join('\n');
function openPluginForm(kind, entry) {
  pluginKind = kind === 'address' ? 'address' : 'command';
  pluginEditing = entry?.name;
  pluginImport = undefined;
  el('plugins-import-group').hidden = true;
  el('plugins-form-group').hidden = false;
  pluginForm.reset();
  for (const part of pluginForm.querySelectorAll('[data-plugin-part]')) part.hidden = part.dataset.pluginPart !== pluginKind;
  const fields = pluginForm.elements;
  if (entry) {
    fields.name.value = entry.name;
    if (pluginKind === 'command') {
      fields.command.value = entry.command ?? '';
      fields.args.value = (entry.args ?? []).join('\n');
      fields.cwd.value = entry.cwd ?? '';
      fields.env.value = pairLines(entry.env, '=');
    } else {
      fields.url.value = entry.url ?? '';
      fields.headers.value = pairLines(entry.headers, ': ');
    }
  }
  show(el('plugins-form-title'), () => (pluginEditing ? t('plugins.form.edit', { name: pluginEditing }) : t(pluginKind === 'command' ? 'plugins.form.addCommand' : 'plugins.form.addAddress')));
  show(el('plugin-form-status'), '');
  fields.name.focus();
}
function closePluginForm() {
  el('plugins-form-group').hidden = true;
  pluginEditing = undefined;
}
// NAME=value lines (or Name: value for headers); a line without the separator goes as a name with no value, and
// the main process refuses it with its own message.
const parsePairs = (text, separator) => String(text ?? '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean).map((line) => {
  const at = line.indexOf(separator);
  return at === -1 ? { name: line, value: '' } : { name: line.slice(0, at).trim(), value: line.slice(at + 1).trim() };
});
pluginForm.onsubmit = (event) => {
  event.preventDefault();
  const fields = pluginForm.elements;
  const value = pluginKind === 'command'
    ? { name: fields.name.value, kind: 'command', command: fields.command.value, args: fields.args.value.split(/\r?\n/).filter((line) => line !== ''), cwd: fields.cwd.value, env: parsePairs(fields.env.value, '=') }
    : { name: fields.name.value, kind: 'address', url: fields.url.value, headers: parsePairs(fields.headers.value, ':') };
  const editing = pluginEditing;
  void (async () => {
    const buttons = [...pluginForm.querySelectorAll('button')];
    buttons.forEach((button) => { button.disabled = true; });
    show(el('plugin-form-status'), () => t('common.saving'));
    try {
      pluginList = (await window.studio.savePlugin(value, editing)).list;
      closePluginForm();
      const name = value.name.trim();
      show(el('plugins-status'), () => t('plugins.saved', { name }));
      renderPlugins();
      if (shownBrief) renderComposer(shownBrief);
    } catch (error) { show(el('plugin-form-status'), () => friendly(error)); }
    finally { buttons.forEach((button) => { button.disabled = false; }); }
  })();
};
el('plugin-form-cancel').onclick = () => closePluginForm();
el('plugins-add-command').onclick = () => openPluginForm('command');
el('plugins-add-address').onclick = () => openPluginForm('address');
// Import: a checklist of the servers set up for Claude Code and Codex. Nothing is added until Add selected.
const importSource = (source) => (source?.app === 'codex' ? t('plugins.source.codex') : source?.folder ? t('plugins.source.claudeProject', { folder: source.folder }) : t('plugins.source.claude'));
function renderPluginImport() {
  const group = el('plugins-import-group');
  group.hidden = !pluginImport;
  if (!pluginImport) return;
  const entries = pluginImport.entries;
  el('plugins-import-list').replaceChildren(...entries.map((entry) => {
    const row = document.createElement('li');
    row.className = 'ai-row plugin-import-row';
    const label = document.createElement('label');
    label.className = 'plugin-import-pick';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.value = entry.key;
    box.disabled = Boolean(entry.problem || entry.exists) || pluginBusy;
    const text = document.createElement('span');
    text.className = 'ai-text';
    const title = document.createElement('strong');
    title.dir = 'auto';
    title.textContent = entry.name + ' · ' + t(entry.kind === 'command' ? 'plugins.kind.command' : 'plugins.kind.address');
    text.append(title);
    const lines = [
      [pluginLine(entry), 'engine-path', 'ltr'], [importSource(entry.source), '', 'auto'],
      entry.dropped?.length && [t('plugins.import.dropped', { list: entry.dropped.join(', ') }), '', 'auto'],
      entry.exists && [t('plugins.import.exists'), '', 'auto'], entry.problem && [t('plugins.import.problem', { reason: friendly(entry.problem) }), '', 'auto'],
    ];
    for (const line of lines.filter(Boolean)) {
      const small = document.createElement('small');
      if (line[1]) small.className = line[1];
      small.dir = line[2];
      small.textContent = line[0];
      text.append(small);
    }
    label.append(box, text);
    row.append(label);
    return row;
  }));
  const empty = !entries.length;
  el('plugins-import-add').disabled = empty || pluginBusy;
  if (empty) show(el('plugins-import-status'), () => t('plugins.import.none'));
}
el('plugins-import').onclick = () => void (async () => {
  closePluginForm();
  show(el('plugins-import-status'), () => t('plugins.import.looking'));
  const scan = await pluginCall(() => window.studio.scanPluginImports());
  if (!scan) { show(el('plugins-import-status'), ''); return; }
  pluginImport = scan;
  show(el('plugins-import-status'), '');
  renderPlugins();
  el('plugins-import-group').scrollIntoView({ block: 'nearest' });
})();
el('plugins-import-cancel').onclick = () => { pluginImport = undefined; renderPlugins(); };
el('plugins-import-add').onclick = () => void (async () => {
  const keys = [...el('plugins-import-list').querySelectorAll('input[type=checkbox]:checked')].map((box) => box.value);
  if (!keys.length) { show(el('plugins-import-status'), () => t('error.pluginImportPick')); return; }
  const result = await pluginCall(() => window.studio.addPluginImports(keys));
  if (!result) return;
  pluginImport = undefined;
  show(el('plugins-status'), () => t('plugins.import.added', { n: I18N.number(result.added ?? 0) }));
  renderPlugins();
})();
el('plugins-revoke-all').onclick = () => void (async () => {
  const result = await pluginCall(() => window.studio.revokeAllPluginApprovals());
  if (!result) return;
  await refresh();
  if (shownBrief) await reloadShown(shownBrief.id);
  show(el('plugins-status'), () => t('safety.cloud.revoked', { n: I18N.number(result.count ?? 0) }));
  renderPlugins();
})();
window.studio.onPluginStatus(({ name, status }) => {
  const entry = pluginList.find((item) => item.name === name);
  if (!entry) return;
  entry.status = status;
  if (pluginShown()) renderPlugins();
});
// ── Tool calls waiting for the owner ──
// The plugin and tool names and the arguments come from the AI and the plugin: text only, never markup.
function pluginAskCard(ask) {
  const card = document.createElement('div');
  card.className = 'plugin-ask';
  card.setAttribute('role', 'group');
  card.dataset.ask = ask.id;
  const title = document.createElement('strong');
  title.textContent = t('plugins.ask.title');
  const what = document.createElement('p');
  what.dir = 'auto';
  what.textContent = t('plugins.ask.what', { plugin: ask.plugin, tool: ask.tool });
  const label = document.createElement('small');
  label.textContent = t('plugins.ask.args');
  const args = document.createElement('pre');
  args.dir = 'ltr';
  args.textContent = ask.args;
  card.setAttribute('aria-label', t('plugins.ask.title'));
  const buttons = document.createElement('div');
  buttons.className = 'pp-row';
  const answer = (choice) => () => {
    for (const button of buttons.querySelectorAll('button')) button.disabled = true;
    void window.studio.answerPluginApproval(ask.id, choice).then((taken) => {
      pluginAsks.delete(ask.id);
      renderPluginAsks();
      if (!taken) sayKey('plugins.ask.gone');
    }, (error) => say(() => friendly(error)));
  };
  const choices = [['once', 'plugins.ask.once', 'primary'], ...(ask.always ? [['always', 'plugins.ask.always', '']] : []), ['deny', 'plugins.ask.deny', '']];
  for (const [choice, key, kind] of choices) {
    const button = document.createElement('button');
    button.type = 'button';
    if (kind) button.className = kind;
    button.textContent = t(key);
    button.onclick = answer(choice);
    buttons.append(button);
  }
  card.append(title, what, label, args, buttons);
  return card;
}
function renderPluginAsks() {
  const project = el('plugin-asks-project');
  const bench = el('plugin-asks-workbench');
  if (!project || !bench) return;
  const asks = [...pluginAsks.values()];
  project.replaceChildren(...asks.filter(({ where }) => shownBrief && where === shownBrief.id).map(pluginAskCard));
  bench.replaceChildren(...asks.filter(({ where }) => where === 'workbench').map(pluginAskCard));
  project.hidden = !project.children.length;
  bench.hidden = !bench.children.length;
}
window.studio.onPluginApproval((ask) => {
  if (!ask.id) return;
  pluginAsks.set(ask.id, ask);
  renderPluginAsks();
  // A request for a project that is not on screen says where it waits.
  if (ask.where === 'workbench') { if (el('workbench').hidden) sayKey('plugins.ask.waitingBench'); }
  else if (shownBrief?.id !== ask.where) sayKey('plugins.ask.waiting', { name: lastBriefs.find(({ id }) => id === ask.where)?.name ?? '' });
  const shownCard = document.querySelector('[data-ask="' + ask.id + '"]');
  shownCard?.scrollIntoView({ block: 'nearest' });
});
window.studio.onPluginApprovalDone(({ id }) => {
  if (!pluginAsks.delete(id)) return;
  renderPluginAsks();
});
// What happened (and the workbench answer): the plugin tools the AI called, one short line each, names only.
const toolLines = (entry) => (entry?.tools ?? []).map(({ plugin, tool, ok, declined }) => t(ok ? 'plugins.used' : declined ? 'plugins.declined' : 'plugins.failed', { plugin, tool }));
function withToolLines(row, entry) {
  for (const line of toolLines(entry)) {
    const small = document.createElement('small');
    small.className = 'pp-tool';
    small.dir = 'auto';
    small.textContent = line;
    row.append(small);
  }
  return row;
}

// ── Settings → AI Builders → Coding agents ──
const agentsStatusLine = el('agents-status');
async function loadAgents(work = () => window.studio.agentsStatus(), status) {
  try {
    agentBuilders = await work();
    if (status) show(agentsStatusLine, () => t(status));
  } catch (error) { show(agentsStatusLine, () => friendly(error)); }
  renderAgents();
  renderPreferences();
  if (mode === 'create') {
    if (!fields.builder.value || fields.builder.value === 'automatic') fields.builder.value = effectiveBuilder();
    updateBuilder();
  }
  updateGameEngine();
  if (shownBrief) renderProjectPage();
}
// Install OpenCode: main downloads OpenCode's own Windows program from its official GitHub release after a native
// confirmation, checks its fingerprint, and finds it at once with TwinStudio's AIs as its models.
// agentInstall: { received, total, stage } while it runs.
let agentInstall;
const agentInstallKey = { 'agent-opencode': 'opencode' };
async function installAgent(id, statusId = 'agents-status') {
  const tool = agentInstallKey[id];
  if (!tool || agentInstall) return;
  const status = el(statusId);
  agentInstall = { received: 0, total: 0, stage: '' };
  el('game-agent-install').disabled = true;
  renderAgents();
  show(status, () => t('agents.install.asking'));
  try {
    const result = await window.studio.downloadEngine(tool);
    if (result?.refused) show(status, () => t(result.refused === 'no-digest' ? 'error.noDigest' : 'error.noAsset'));
    else if (result?.canceled) show(status, () => t('agents.install.declined'));
    else if (result?.installed) {
      agentInstall = undefined;
      await loadAgents();
      const models = agentEntry(id)?.models ?? [];
      show(status, () => t(models.some((model) => String(model.id).startsWith('twinstudio-')) ? 'agents.install.done' : 'agents.install.doneNoAI', { version: result.version }));
      // OpenCode becomes the builder of the Game being created, so the next Start build uses it.
      if (mode === 'create' && agentUsable(id) && fields.kind.value === 'game') { fields.builder.value = id; updateBuilder(); }
    }
  } catch (error) { show(status, () => friendly(error)); }
  finally {
    agentInstall = undefined;
    el('game-agent-install').disabled = false;
    renderAgents();
    updateGameEngine();
  }
}
const agentNotes = { 'agent-opencode': 'agents.sends.opencode', 'agent-claude': 'agents.sends.claude' };
function renderAgents() {
  el('agents-list').replaceChildren(...agentBuilders.map((agent) => {
    const row = document.createElement('li');
    row.className = 'ai-row';
    row.dataset.aiId = agent.id;
    row.dataset.enabled = String(agent.found && agent.supported);
    const text = document.createElement('span');
    text.className = 'ai-text';
    const name = document.createElement('strong');
    name.textContent = agent.name;
    const meta = document.createElement('small');
    meta.textContent = [
      agent.found ? (agent.version ? t('engines.found.version', { version: agent.version }) : t('engines.found')) : t(agent.customMissing ? 'agents.customMissing' : 'engines.notFound'),
      agent.found && !agent.supported ? t('agents.notSupported') : '',
      agent.found ? t(agent.source === 'custom' ? 'agents.source.custom' : agent.source === 'managed' ? 'agents.source.managed' : agent.source === 'known' ? 'engines.source.known' : 'engines.source.path') : '',
    ].filter(Boolean).join(' · ');
    text.append(name, meta);
    // Not on this PC, and TwinStudio can install it: one click, no Node.js or PowerShell.
    if (!agent.found && agent.installable) {
      const hint = document.createElement('small');
      hint.textContent = t('agents.install.note');
      text.append(hint);
      if (agentInstall || agent.installing) {
        const bar = document.createElement('progress');
        bar.className = 'agent-install-progress';
        bar.max = 1;
        if (agentInstall?.total > 0 && agentInstall.stage !== 'unpack') bar.value = Math.min(1, agentInstall.received / agentInstall.total);
        bar.setAttribute('aria-label', t('agents.install.progress', { name: agent.name }));
        text.append(bar);
      }
    }
    if (agent.path) {
      const path = document.createElement('small');
      path.className = 'folder-path';
      path.dir = 'ltr';
      path.textContent = agent.path;
      text.append(path);
    }
    if (agent.found && agent.supported) {
      const note = document.createElement('small');
      note.textContent = t(agentNotes[agent.id] ?? 'agents.sends.other');
      text.append(note);
    }
    const actions = document.createElement('span');
    actions.className = 'ai-actions';
    if (agent.found && agent.supported && agentModelOptions(agent.id).length) {
      const label = document.createElement('label');
      label.className = 'agent-model';
      const caption = document.createElement('span');
      caption.textContent = t('agents.model.label');
      const select = document.createElement('select');
      select.dir = 'auto';
      select.setAttribute('aria-label', t('agents.model.aria', { name: agent.name }));
      fillModelPicker(select, agent.id, agent.model ?? '');
      if (agent.id === 'agent-opencode' && !agent.model) select.prepend(new Option(t('agents.model.choose'), ''));
      select.value = agent.model ?? '';
      select.onchange = () => void loadAgents(() => window.studio.agentModel(agent.id, select.value), 'agents.model.saved');
      label.append(caption, select);
      actions.append(label);
    }
    if (!agent.found && agent.installable) {
      const install = document.createElement('button');
      install.type = 'button';
      install.className = 'primary';
      install.textContent = t('agents.install', { name: agent.name });
      install.disabled = Boolean(agentInstall || agent.installing);
      install.onclick = () => void installAgent(agent.id);
      actions.append(install);
    }
    const choose = document.createElement('button');
    choose.type = 'button';
    choose.textContent = t('engines.choose');
    choose.setAttribute('aria-label', t('agents.chooseAria', { name: agent.name }));
    choose.onclick = () => void loadAgents(() => window.studio.chooseAgent(agent.id));
    actions.append(choose);
    if (agent.custom) {
      const clear = document.createElement('button');
      clear.type = 'button';
      clear.textContent = t('engines.clear');
      clear.setAttribute('aria-label', t('agents.clearAria', { name: agent.name }));
      clear.onclick = () => void loadAgents(() => window.studio.clearAgent(agent.id));
      actions.append(clear);
    }
    row.append(text, actions);
    return row;
  }));
}
el('agents-detect').onclick = async () => {
  const button = el('agents-detect');
  button.disabled = true;
  show(agentsStatusLine, () => t('agents.detecting'));
  try { await loadAgents(() => window.studio.agentsDetect(), 'agents.detected'); }
  finally { button.disabled = false; }
};
// A running agent's progress (agentLog, at the top): the newest lines of each project, on its page and in the status line.
const agentLines = { start: 'agents.p.start', read: 'agents.p.read', write: 'agents.p.write', edit: 'agents.p.edit', search: 'agents.p.search', step: 'agents.p.step', text: 'agents.p.text', done: 'agents.p.done', error: 'agents.p.error' };
const agentLine = (line) => t(agentLines[line.kind] ?? 'agents.p.step', { path: line.path || '…', text: line.text || '' });
function renderAgentProgress() {
  const lines = shownBrief && hasJob(shownBrief.id) ? agentLog.get(shownBrief.id) ?? [] : [];
  el('agent-progress').hidden = !lines.length;
  el('agent-progress-list').replaceChildren(...lines.map((line) => {
    const item = document.createElement('li');
    item.dir = 'auto';
    item.textContent = agentLine(line);
    return item;
  }));
}
window.studio.onAgentProgress((line) => {
  if (!line.id) return;
  const lines = agentLog.get(line.id) ?? [];
  lines.push(line);
  agentLog.set(line.id, lines.slice(-40));
  const job = queueJobs.find(({ id }) => id === line.id);
  if (job) {
    jobStages.set(job.id, () => agentLine(line));
    renderQueue();
  }
  if (shownBrief?.id === line.id) {
    say(() => agentLine(line));
    renderAgentProgress();
  }
});

reset('create', false);
showAiKind('local');
void run(async () => {
  preferences = await window.studio.preferences();
  applyLanguage();
  applyStudyDefault();
  // The first-run tour, once (also for installs from before it existed).
  if (help.tourShouldShow(preferences)) openTour();
  // Updates: never blocks startup, and a failure only means no card.
  void startupUpdates().catch((error) => console.warn('TwinStudio could not look for updates.', friendly(error)));
  cloudBuilders = await window.studio.cloudBuilders();
  const previousProvider = localStorage.getItem('twinstudio-cloud-provider');
  if (isCloudBuilder(previousProvider)) cloudForm.elements.id.value = previousProvider;
  syncCloudBuilder();
  await loadLocalBuilders();
  if (mode === 'create') {
    fields.builder.value = effectiveBuilder();
    updateBuilder();
  }
  // Coding agents: the first look runs --version and the model lists, so it may take a few seconds; the window
  // does not wait for it.
  void loadAgents();
  queueJobs = await window.studio.buildQueue();
  renderQueue();
  await refresh();
  // The plugins that are on decide the notes beside Ask for a change and Ask the AI.
  await loadPlugins();
});

import * as electron from 'electron';
import { open, readFile, writeFile, rename, copyFile, unlink, mkdir, mkdtemp, rm, cp, readdir, stat } from 'node:fs/promises';
import { release as osRelease, tmpdir } from 'node:os';
import { execFile } from 'node:child_process';
import { join, dirname, basename, extname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash, randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { inspectFile, inspectFolder } from './inspect.mjs';
import { inspectWebsite } from './website.mjs';
import { applyPreviewPolicy, askWithLocalModel, assumedContext, buildStarter, questionsWithCloudModel, questionsWithLocalModel, questionText, buildWithLocalModel, buildWithCloudModel, changeWithCloudModel, changeWithLocalModel, cloudContext, cloudProviders, compactHtml, estimateTokens, fitRequest, isContextTokens, listCloudModels, localModelEndpoint, modelBrief, networkModelEndpoint, refineHtmlLimit, refineWithCloudModel, refineWithLocalModel, shortenDigest, studyCssExcerpt, studyDigest, studyShotCount, studyTheme } from './build-project.mjs';
import { activeVersionOf, addVersion, captureBuild, captureBuildSite, comparisonFields, computeLikeness, decodeShot, describeDifference, isVersionNumber, nextVersionNumber, pictureLikeness, publicVersions, refineDecision, unscoredVersion, versionsOf, visualSimilarity } from './compare-build.mjs';
import { dialogText, isLanguagePreference, resolveLanguage } from './languages.mjs';
import { captureStudy, checkStudyUrl, extraPageLimit, fitStudyImage, isPng, isStudyPage, publicStudy, readLimited, readStudyCapture, readStudyDeep, saveStudy, studyIdPattern, studyPageFolder, studySummary, studyWidths, writeAtomically } from './study-website.mjs';
import { resolveHomeHost } from './website.mjs';
import { createBuildQueue, isParallelBuilds } from './build-queue.mjs';
import { detectServers, detectTools, probeContext, whereWith } from './ai-detect.mjs';
import { appendHistory, detailHistory, duplicateBrief, historyOf, projectStats, publicHistory } from './project-history.mjs';
import { analysisTools, detectGameEngines, detectRea, detectTool, doctorPaths, engineEnv, doctorSummary, downloadFile, downloadSources, EngineError, folderBytes, godotTool, installDownload, isDownloadable, isToolId, planDownload, readRea, settingsTools, toolById, usable } from './engines.mjs';
import { checkGodotProject, gameFileKinds, gameFileProblem, godotCache, godotCheckRecord, godotEnv, godotErrors, godotExecutables, godotFixRequest, godotGpuArgs, godotGpuIndex, godotLimits, godotLoop, godotPage, godotVersionOf, launchGodot, listGodotFiles, makeDataDir, problemText, removeDriverLeftovers, runGodot, sandboxed, sandboxMark, scanGodotProject, usesCompatibility } from './godot.mjs';
import { boxedRust, buildRustGame, checkRustProject, findLinker, findSdk, findToolchain, gameEnv, kitFolderName, kitStatus, makeRustData, removeBuildFiles, rustErrors, rustFixRequest, rustLimits, rustPage, scanRustProject, setupKit } from './rust.mjs';
import { adapterIndex, buildUnrealGame, boxedUnreal, checkUnrealProject, findEngine, findMsvc, findNetFx, gameArgs as unrealGameArgs, isAdapterName, keyStateFrom, makeUnrealData, parseAdapters, scanUnrealProject, unrealEnv, unrealErrors, unrealFixRequest, unrealLimits, unrealPage, workData, writeWorkProject } from './unreal.mjs';
import { boxedUnity, checkUnityProject, compileUnityGame, findUnityEditor, findUnityLicence, gameArgs as unityGameArgs, playerProgram, scanUnityProject, unityEnv, unityErrors, unityFixRequest, unityLimits, unityPage, unityTemplate, workPlayer } from './unity.mjs';
import { AssetError, assetCost, assetDefaults, assetErrors, assetLimits, assetName, checkDescription, isBudget, isPictureModel, makeAsset, modelMaker, money, parseWishList, pictureModels, wishListFile } from './game-assets.mjs';
import { inspectWithRea, isInspectMode, runPanelCommand, runReaDoctor, runWorkbench, subjectSha256, summarizeRea } from './rea-run.mjs';
import { askContext, buildCodeIndex, cachedImports, cachedStrings, callersOf, filterImports, filterStrings, findImport, findString, functionRows, graphView, hexRange, hexRows, importUsers, indexFits, isContextKind, isPanelKind, panelFiles, panelFolderName, parseFileOffset, parseImports, parseReferences, parseStrings, stringUsers } from './workbench-panels.mjs';
import { cacheFolder, checkQuestion, checkWorkbenchBuilder, codeLimit, displayCode, filterFunctions, findFunction, fitWorkbenchQuestion, functionPath, indexName, isUiMode, journalName, parseCitations, readManifest, runCounts, uiModeFrom } from './workbench.mjs';
import { checkChangeRequest, draftFolder, draftRecord, isChangeMode, isDraftSide, publicDraft, readDraft } from './ask-change.mjs';
import { applyProjectSafety, approvalFor, asksQuestions, checkAnswers, checkProjectSafety, checkSafetyPreferences, cloudApproval, consentStep, effectiveAutoMode, localQuestionTimeout, parseQuestions, projectSafety, publicQuestions, questionsRecord, safetyBrief, safetyDefaults, safetyPreferences } from './safety.mjs';
import { folderFingerprint, agentById, agentCatalogue, agentCommand, agentProgram, agentDestination, agentEnv, AgentError, agentErrors, agentPrompt, agentRunTimeout, checkTree, cloudBaseUrls, copyTree, detectAgent, exportName, isAgentId, isModelName, isTwinStudioModel, listClaudeModels, listOpenCodeModels, readOpenCodeConfig, runAgent, TreeError, twinStudioModels, twinStudioProvider, twinStudioProviderConfig } from './agents.mjs';
import { createSiteRegistry, siteScheme } from './site-serve.mjs';
import { githubRepo, isReleasePage, isRepo, isUpdateSetting, issueLink, latestRelease } from './release-info.mjs';
import { addPluginApproval, checkPlugin, commandHash, commandLine, createApprovals, createPluginManager, createToolRun, importClaude, importCodex, importEntry, isCommandConfirmed, isPluginApproved, looksSecret, pluginApprovals, pluginLimit, pluginSettings, prepareTools, publicPlugin, removePluginApproval, sameServer, sealPairs } from './plugins.mjs';

const { app, BrowserWindow, clipboard, dialog, ipcMain, nativeImage, safeStorage, session, shell } = electron;
// A version that is a folder of files (a coding agent's project) is previewed and photographed through TwinStudio's
// own scheme (site-serve.mjs), registered before the app is ready so relative CSS, scripts and pictures resolve.
electron.protocol?.registerSchemesAsPrivileged?.([{ scheme: siteScheme, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
const sites = createSiteRegistry();
const root = dirname(fileURLToPath(import.meta.url));
const page = pathToFileURL(join(root, 'index.html')).href;
let window;
let selection;
let report;
const imageSelections = new Map();
let queue = Promise.resolve();
// Model builds and refinements wait for a build slot (Settings → Builds → Builds at once); comparisons run beside
// them, one per project. Cancel build stops either, also while a job waits.
const buildQueue = createBuildQueue({
  limit: () => preferences.parallelBuilds,
  onChange: (list) => { if (window && !window.isDestroyed?.()) window.webContents.send('build-queue', list); },
});
const compares = new Map();
// Busy: building, refining, changing or comparing, or a website study of the project running.
const autoPending = new Set();
const busyProject = (id) => buildQueue.has(id) || compares.has(id) || autoPending.has(id) || (Boolean(id) && activeStudy?.projectId === id);
// Godot windows (game or editor) open on a project's folders: Keep and Discard move or delete the waiting change's
// folder, which Windows refuses while a program uses it, so they wait until Godot is closed.
const godotOpen = new Map();
const godotBusy = (id) => (godotOpen.get(id) ?? 0) > 0;
const notices = { settings: '', stores: [] };
const database = () => join(app.getPath('userData'), 'briefs.json');
let localBuilders = process.env.TWINSTUDIO_MODEL_URL && process.env.TWINSTUDIO_MODEL
  ? [{ id: 'local-ai', url: process.env.TWINSTUDIO_MODEL_URL, model: process.env.TWINSTUDIO_MODEL }] : [];
const builderSettings = () => join(app.getPath('userData'), 'builder.json');
const isLocalBuilder = (id) => id === 'local-ai' || /^local-ai:[0-9a-f-]{36}$/.test(id);
const cloudSettingsPath = (id) => join(app.getPath('userData'), id.slice('cloud-'.length) + '-builder.json');
const cloudBuilders = new Map();
const isBuildable = (id) => id === 'automatic' || Object.hasOwn(cloudProviders, id) || isLocalBuilder(id) || isAgentId(id);
// Prices per million input and output tokens (US dollars) are optional; they are only used for the AI cost on the
// project card and are never looked up anywhere.
const publicCloudBuilder = ([id, { model, priceIn, priceOut }]) => ({ id, model, provider: cloudProviders[id].name,
  ...(isPrice(priceIn) ? { priceIn } : {}), ...(isPrice(priceOut) ? { priceOut } : {}) });
// A price field from Settings: empty means none; otherwise 0 to 10,000 per million tokens.
function priceSetting(value) {
  const text = typeof value === 'string' ? value.trim() : value;
  if (text === undefined || text === null || text === '') return undefined;
  const number = typeof text === 'string' && /^\d{1,5}(?:\.\d{1,6})?$/.test(text) ? Number(text) : text;
  if (!isPrice(number)) throw new Error('Enter a price from 0 to 10,000 per million tokens, or leave it empty.');
  return number;
}
const preferencesPath = () => join(app.getPath('userData'), 'settings.json');
let preferences = {
  localOnly: false, defaultBuilder: 'automatic', language: 'system', newProjectsFolder: '', listProjectsFolder: '', pickerFolder: '', likenessGoal: 85, refineRounds: 3,
  extraPages: 0, matchPictures: false, parallelBuilds: 1, refineBuilder: '', disabledBuilders: [],
  // The top bar's Skimmed / Full switch: the mode new website studies start in. deepConfirmed records that the
  // one-time Full confirmation was accepted.
  studyMode: 'clean', deepConfirmed: false,
  // The top bar's Simple / Advanced switch (also in Settings → General): Advanced shows expert extras (workbench.mjs).
  uiMode: 'simple',
  // The first-run tour (assets/help.js): true once it was closed in any way. A fresh install, and one from before
  // the tour, shows it once at startup. Settings → General → Show the tour again opens it without changing this.
  tourSeen: false,
  // Settings → General → Updates (release-info.mjs): 'ask' until the owner answers the one-time question, then 'on'
  // (look for a newer version on GitHub at startup) or 'off'.
  updateCheck: 'ask',
  // Settings → Safety: whether a model build asks the builder's questions first ('ask') or lets the builder decide
  // ('decide'), and whether Auto mode compares and refines after a build. A project may override both.
  ...safetyDefaults,
  // Settings → Plugins (plugins.mjs): the MCP servers the owner added, and the command lines the owner confirmed
  // (name -> hash of command + args + working folder). Never sent to the window as such (see plugins-list).
  plugins: { list: [], confirmedCommands: {} },
};
const isStudyMode = (value) => value === 'clean' || value === 'deep';
// Settings → Builds: refining stops at the likeness goal (50–95) or after this many rounds (1–6); a study also
// takes up to extraPages other pages of the site (0–6); parallelBuilds model builds run at once (1–4).
const isLikenessGoal = (value) => Number.isInteger(value) && value >= 50 && value <= 95;
const isRefineRounds = (value) => Number.isInteger(value) && value >= 1 && value <= 6;
const isExtraPages = (value) => Number.isInteger(value) && value >= 0 && value <= extraPageLimit;
// Settings → AI: a turned-off AI keeps its settings and key but cannot build or refine.
const isEnabled = (id) => !preferences.disabledBuilders.includes(id);
function requireEnabled(id) {
  if (!isEnabled(id)) throw new Error('This AI is switched off. Switch it back on under Settings → AI Builders, or pick a different builder.');
}
const knownBuilder = (id) => localBuilders.some((entry) => entry.id === id) || cloudBuilders.has(id) || agentReady(id);
// The AI that refines: the one marked "Use for refining" while it is on and saved, otherwise the project's own.
function refinerFor(item) {
  const id = preferences.refineBuilder;
  return id && isEnabled(id) && knownBuilder(id) ? id : item.builder;
}
const folderSettings = ['newProjectsFolder', 'listProjectsFolder', 'pickerFolder'];
const projectDatabase = (folder) => folder ? join(folder, 'twinstudio-briefs.json') : database();
// Website studies sit next to the project list that holds their brief: userData\studies for the default store,
// <folder>\twinstudio-studies for a project folder. Folder names are study ids made here, never renderer paths.
const studiesRoot = (store) => store === database() ? join(app.getPath('userData'), 'studies') : join(dirname(store), 'twinstudio-studies');
const studyFolder = (store, id) => join(studiesRoot(store), id);
// Studies made in this session and not yet attached to a saved brief: id -> { folder, summary }.
const pendingStudies = new Map();
let activeStudy;
// Each compared or refined version of a project keeps its page, screenshots and comparison in the study folder:
// <study>\versions\<n>\page.html, shot-<width>.png, capture.json and compare.json. Deleting the study folder,
// as Delete project does, removes them too.
// An App or Game project compared with its own pictures keeps its versions in projects\<id>\versions\<n> (or
// <folder>\twinstudio-projects\<id>\...), beside its brief. Folder names are project ids made here.
const projectsRoot = (store) => store === database() ? join(app.getPath('userData'), 'projects') : join(dirname(store), 'twinstudio-projects');
const projectFolder = (store, id) => join(projectsRoot(store), id);
const versionFolder = (home, n) => join(home, 'versions', String(n));
// Pictures attached to an App or Game project. Only those TwinStudio itself issued through attach-images in
// this session are read; a path that merely appears in a briefs file is never opened.
const issuedImage = (image) => typeof image?.id === 'string' && typeof image.path === 'string' && imageSelections.get(image.id)?.path === image.path;
const pictureProject = (item) => item?.mode === 'create' && ['app', 'game'].includes(item.kind) && Array.isArray(item.images) && item.images.some((image) => typeof image?.name === 'string');
// The folder that holds a project's compared versions, or undefined when it keeps none.
function versionsHome(store, item) {
  const study = publicStudy(item?.study);
  if (item?.kind === 'website' && study) return studyFolder(store, study.id);
  if (pictureProject(item) && typeof item.id === 'string' && studyIdPattern.test(item.id)) return projectFolder(store, item.id);
  return undefined;
}
// Where a project's version pages live: beside its compared versions, or else in its own project folder. A project
// that is not compared gets version folders there once a change is kept, so Undo can go back to an older page.
const pagesHome = (store, item) => versionsHome(store, item) ?? (typeof item?.id === 'string' && studyIdPattern.test(item.id) ? projectFolder(store, item.id) : undefined);
// Ask for a change: the one waiting draft of a project (see ask-change.mjs). It sits in the project's own folder,
// which Delete project removes.
const draftHome = (store, id) => draftFolder(projectFolder(store, id));
// A coding agent's version is a folder of files: versions\<n>\site, beside that version's page.html (a copy of its
// index.html) and screenshots. The version entry says so with tree: true.
const siteFolder = (folder) => join(folder, 'site');
const isTreeVersion = (entry) => entry?.tree === true;
const activeTree = (item) => isTreeVersion(activeVersionOf(item));
const versionSite = (store, item, n) => {
  const home = pagesHome(store, item);
  return home ? siteFolder(versionFolder(home, n)) : undefined;
};
const folderExists = (path) => stat(path).then((entry) => entry.isDirectory(), () => false);
// A Godot game's version (godot.mjs): a folder version whose entry says engine: 'godot'. It has no web preview; its
// page.html only says what it is.
const isGodotVersion = (entry) => entry?.tree === true && entry.engine === 'godot';
const godotActive = (item) => isGodotVersion(activeVersionOf(item));
// A Rust game's version (rust.mjs): a folder version whose entry says engine: 'rust'. Like Godot, no web preview.
const isRustVersion = (entry) => entry?.tree === true && entry.engine === 'rust';
const rustActive = (item) => isRustVersion(activeVersionOf(item));
// An Unreal game's version (unreal.mjs): a folder version whose entry says engine: 'unreal'. No web preview either.
const isUnrealVersion = (entry) => entry?.tree === true && entry.engine === 'unreal';
const unrealActive = (item) => isUnrealVersion(activeVersionOf(item));
// A Unity game's version (unity.mjs): a folder version whose entry says engine: 'unity'. No web preview either.
const isUnityVersion = (entry) => entry?.tree === true && entry.engine === 'unity';
const unityActive = (item) => isUnityVersion(activeVersionOf(item));
// The game engine of the version in use: 'godot', 'rust', 'unreal', 'unity', or undefined for a web project.
const gameEngineOf = (item) => (godotActive(item) ? 'godot' : rustActive(item) ? 'rust' : unrealActive(item) ? 'unreal' : unityActive(item) ? 'unity' : undefined);
const gameEngines = ['godot', 'rust', 'unreal', 'unity'];
// Unreal and Unity games are built from code only: the owner's game files (pictures, sounds, models) are for Godot
// and Rust games.
const usesGameFiles = (engine) => engine === 'godot' || engine === 'rust';
// ── Game files: the owner's own pictures, sounds, 3D models and fonts for a Godot game ──
// Kept in the project's game-files folder, each checked by godot.mjs (gameFileProblem) when added. Before every
// coding-agent run on the game they are copied to res://assets/owner/, so the agent can use them by name; the
// safety scan checks them again there before Godot starts.
const gameFilesLimits = Object.freeze({ files: 100, bytes: 40 * 1024 * 1024, fileBytes: 20 * 1024 * 1024 });
const gameFilesFolder = (store, id) => join(projectFolder(store, id), 'game-files');
const ownerAssets = 'assets/owner';
const gameFilesOf = (item) => (Array.isArray(item?.gameFiles) ? item.gameFiles.filter((file) => typeof file?.name === 'string' && gameFileKinds[extname(file.name).toLowerCase()]) : []);
// A safe file name: letters, digits, spaces, dots, dashes and underscores, never a device name or a leading dot.
function gameFileName(path) {
  const name = basename(String(path)).replace(/[^\w .-]/g, '_').replace(/^[.\s]+/, '').slice(-80);
  const type = extname(name).toLowerCase();
  const stem = name.slice(0, name.length - type.length).trim() || 'file';
  return (/^(con|prn|aux|nul|com\d|lpt\d)$/i.test(stem) ? '_' + stem : stem) + type;
}
// Copies the owner's game files into a work folder before an agent runs there. Files the owner removed leave too.
async function placeGameFiles(store, item, folder) {
  const target = join(folder, ...ownerAssets.split('/'));
  await rm(target, { recursive: true, force: true });
  const files = gameFilesOf(item);
  if (!files.length) return [];
  await mkdir(target, { recursive: true });
  const placed = [];
  for (const file of files) {
    try {
      await copyFile(join(gameFilesFolder(store, item.id), file.name), join(target, file.name));
      placed.push({ path: 'res://' + ownerAssets + '/' + file.name, kind: file.kind });
    } catch { /* gone from disk */ }
  }
  return placed;
}
// Keeps a file as one of the project's game files after the same check as Add files. Resolves to its entry.
async function keepGameFile(store, id, name, data) {
  const type = extname(name).toLowerCase();
  if (!gameFileKinds[type]) throw new AssetError(assetErrors.unusable);
  const folder = gameFilesFolder(store, id);
  await mkdir(folder, { recursive: true });
  const temp = join(folder, '.adding-' + randomUUID() + type);
  try {
    await writeFile(temp, data);
    if (await gameFileProblem(temp, type)) throw new AssetError(assetErrors.unusable);
    await rm(join(folder, name), { force: true });
    await rename(temp, join(folder, name));
  } finally { await rm(temp, { force: true }).catch(() => {}); }
  return { name, kind: gameFileKinds[type], bytes: data.length };
}

// ── Generated game assets (game-assets.mjs): the owner's fal.ai key, the budget for a new game, the picture model ──
// Kept in game-assets.json in TwinStudio's own folder; the key is encrypted with Electron safeStorage and never
// leaves the main process.
const assetSettingsPath = () => join(app.getPath('userData'), 'game-assets.json');
let assetSettings;
async function loadAssetSettings() {
  if (assetSettings) return assetSettings;
  let saved = {};
  try { saved = JSON.parse(await readFile(assetSettingsPath(), 'utf8')); } catch {}
  assetSettings = {
    secret: typeof saved?.secret === 'string' ? saved.secret : '',
    budget: isBudget(saved?.budget) ? saved.budget : assetDefaults.budget,
    pictureModel: isPictureModel(saved?.pictureModel) ? saved.pictureModel : assetDefaults.pictureModel,
  };
  return assetSettings;
}
async function falKey() {
  const settings = await loadAssetSettings();
  if (!settings.secret) return '';
  return (await safeStorage.decryptStringAsync(Buffer.from(settings.secret, 'base64'))).result;
}
async function publicAssetSettings() {
  const settings = await loadAssetSettings();
  return {
    hasKey: Boolean(settings.secret), budget: settings.budget, pictureModel: settings.pictureModel,
    pictureModels: Object.fromEntries(Object.entries(pictureModels).map(([id, model]) => [id, { name: model.name, usd: model.usd }])),
    model: { name: modelMaker.name, usd: modelMaker.usd, texturedUsd: modelMaker.texturedUsd },
  };
}
const projectBudget = (item, settings) => (isBudget(item?.assetBudget) ? item.assetBudget : settings.budget);
const projectSpent = (item) => (typeof item?.assetSpent === 'number' && Number.isFinite(item.assetSpent) && item.assetSpent >= 0 ? item.assetSpent : 0);
// The AI's shopping list: taken out of the game folder after an agent run, so it never ships with the game.
async function takeWishList(folder) {
  const path = join(folder, wishListFile);
  let text = '';
  try {
    const info = await stat(path);
    if (info.isFile() && info.size <= 64 * 1024) text = await readFile(path, 'utf8');
  } catch { return []; }
  await rm(path, { force: true }).catch(() => {});
  return parseWishList(text);
}
// Settings → Engines → Godot: the Godot found now, set in the ready handler where the engine settings live.
// Resolves to { found, path, exe, console, version } or { found: false }.
let findGodot = async () => ({ found: false });
// Settings → Engines → Rust: the toolchain, the linker, the Windows SDK and the Rust game kit, set in the ready
// handler. Resolves to { found, toolchain, linker, sdk, kit } or { found: false, message }.
let findRust = async () => ({ found: false, message: rustErrors.missing });
// Settings → Engines → Unreal Engine: the engine, MSVC, the Windows SDK, the .NET Framework SDK and the box's read
// access to Unreal's identifier key, set in the ready handler. Resolves to { found, engine, msvc, ... } or
// { found: false, message }. engineSettingsNow gives the engine settings (the Play graphics card).
let findUnreal = async () => ({ found: false, message: unrealErrors.missing });
let engineSettingsNow = () => ({ unrealAdapter: '' });
let unrealAdapters = async () => [];
// Settings → Engines → Unity: a Unity 6 editor and a Unity licence on this PC, set in the ready handler. Resolves to
// { found, version, editor, dotnet, csc, ... } or { found: false, message }. plainAdapters: the graphics cards in
// DirectX's plain order, the order Unity numbers them.
let findUnity = async () => ({ found: false, message: unityErrors.missing });
let plainAdapters = async () => [];
// Where TwinStudio keeps the empty Unity players it builds, one per Unity editor (unity.mjs buildUnityTemplate).
const unityTemplates = () => join(app.getPath('userData'), 'unity-players');
const readIndex = async (folder) => (await readLimited(join(folder, 'index.html'), 4 * 1024 * 1024)).toString('utf8');

// ── Coding agents (agents.mjs): Settings → AI Builders → Coding agents ──
// agents.json beside the other settings: per agent the program the owner picked (custom) and the default model.
// The last detection of this session is kept in agentCache: per agent its program, version and models.
const agentSettingsPath = () => join(app.getPath('userData'), 'agents.json');
let agentSettings = { custom: {}, models: {} };
let agentCache;
let agentDetecting;
const agentAbsolute = (value) => (typeof value === 'string' && /^[A-Za-z]:\\/.test(value) && value.length <= 1024 ? value : '');
function agentSettingsFrom(saved) {
  const custom = {};
  const models = {};
  for (const { id } of agentCatalogue) {
    const path = agentAbsolute(saved?.custom?.[id]);
    if (path) custom[id] = path;
    const model = saved?.models?.[id];
    if (isModelName(model)) models[id] = model;
  }
  return { custom, models };
}
async function persistAgentSettings(next) {
  const pending = agentSettingsPath() + '.pending';
  await writeFile(pending, JSON.stringify(next, null, 2));
  await rename(pending, agentSettingsPath());
  agentSettings = next;
}
// Finds every agent (and lists the models of the ones TwinStudio can run). Runs only --version, --help and
// `opencode models`; never a prompt. One detection at a time; the result is kept until Detect again.
function detectAgentsNow() {
  if (agentDetecting) return agentDetecting;
  const where = whereWith(execFile);
  agentDetecting = (async () => {
    const list = await Promise.all(agentCatalogue.map(async (entry) => {
      const found = await detectAgent(entry, { custom: agentSettings.custom[entry.id], managed: managedAgents()[entry.id], where, env: process.env, exec: execFile });
      let models = [];
      let mcp = {};
      if (found.found && entry.supported) {
        try {
          if (entry.id === 'agent-opencode') {
            models = await listOpenCodeModels(found.program, { exec: execFile, env: process.env });
            ({ mcp } = await readOpenCodeConfig(process.env));
          } else if (entry.id === 'agent-claude') models = await listClaudeModels(found.program, { exec: execFile, env: process.env });
        } catch {}
      }
      return { ...found, models, mcp };
    }));
    agentCache = new Map(list.map((entry) => [entry.id, entry]));
    return agentCache;
  })().finally(() => { agentDetecting = undefined; });
  return agentDetecting;
}
const agentsKnown = async () => agentCache ?? detectAgentsNow();
// The coding agents TwinStudio installed itself (Settings → AI Builders → Install OpenCode): agent id → program.
// Set in the ready handler from engines.json. agentDownloading(id): an install of that agent is running.
let managedAgents = () => ({});
let agentDownloading = () => false;
// TwinStudio's own AIs that OpenCode can use (agents.mjs twinStudioModels): the local and home-network AIs that are
// turned on and name a model, and, unless Local only is on, the cloud AIs. No keys here; see ownAIKey.
function ownAIs() {
  const off = new Set(preferences.disabledBuilders ?? []);
  const list = [];
  for (const settings of localBuilders) {
    if (off.has(settings.id) || !settings.model) continue;
    const context = isContextTokens(settings.contextTokens) ? settings.contextTokens : contextCache.get(settings.id)?.tokens;
    list.push({ builder: settings.id, label: localLabel(settings), baseURL: String(settings.url).replace(/\/chat\/completions\/?$/, ''), model: settings.model, ...(context ? { context } : {}) });
  }
  if (!preferences.localOnly) {
    for (const [id, saved] of cloudBuilders) {
      if (off.has(id) || !saved?.model || !cloudBaseUrls[id]) continue;
      list.push({ builder: id, label: cloudProviders[id].name + ' · ' + saved.model, baseURL: cloudBaseUrls[id], model: saved.model, context: cloudContext[id] ?? 128000, destination: cloudProviders[id].name });
    }
  }
  return list;
}
// An agent's models: for OpenCode, TwinStudio's own AIs first, then OpenCode's own list.
const agentModels = (entry) => (entry?.id === 'agent-opencode' && entry.found ? [...twinStudioModels(ownAIs()), ...(entry.models ?? [])] : entry?.models ?? []);
// The OpenCode provider for a run with one of TwinStudio's AIs, with its key. A home-network AI goes through
// localConnection (its address is checked again, and plain http asks once).
async function ownAIProvider(model) {
  const ai = ownAIs().find((entry) => twinStudioProvider(entry.builder) + '/main' === model);
  if (!ai) throw new Error(agentErrors.model);
  let key;
  if (isLocalBuilder(ai.builder)) {
    const settings = localBuilders.find(({ id }) => id === ai.builder);
    ({ key } = await localConnection(settings));
  } else {
    requireCloudEnabled();
    const saved = cloudBuilders.get(ai.builder);
    if (!saved?.secret) throw new Error(agentErrors.model);
    ({ result: key } = await safeStorage.decryptStringAsync(Buffer.from(saved.secret, 'base64')));
  }
  return twinStudioProviderConfig(ai, key);
}
const agentReady = (id) => isAgentId(id) && agentCache?.get(id)?.found === true && agentCache.get(id).supported === true;
// What the window sees of an agent: found or not, its version and program path, its models and where each sends
// the project, the default model and whether a custom program is set. Never its MCP list or environment.
function publicAgent(entry) {
  const known = agentById(entry.id);
  const models = agentModels(entry).map(({ id, name, provider, place }) => ({ id, name, provider, place }));
  const model = agentSettings.models[entry.id];
  return {
    id: entry.id, name: known.name, found: entry.found === true, supported: known.supported, cloud: known.cloud,
    // OpenCode can be installed from Settings (engines.mjs downloads its Windows program).
    ...(entry.id === 'agent-opencode' ? { installable: true, installing: agentDownloading('opencode'), ...(entry.source === 'managed' ? { managed: true } : {}) } : {}),
    ...(entry.found ? { path: entry.path, source: entry.source, ...(entry.version ? { version: entry.version } : {}) } : {}),
    ...(entry.customMissing ? { customMissing: true } : {}), custom: Boolean(agentSettings.custom[entry.id]),
    models, ...(model ? { model } : {}), ...(known.destination ? { destination: known.destination } : {}),
  };
}
async function agentsStatus() {
  const cache = await agentsKnown();
  return agentCatalogue.map(({ id }) => publicAgent(cache.get(id) ?? { id, found: false }));
}
// Everything a run needs: the program, the model (the one given, else the agent's default; OpenCode needs one from
// its list), where the project goes, and the owner's OpenCode MCP servers to switch off.
async function prepareAgent(id, model) {
  const cache = await agentsKnown();
  const entry = cache.get(id);
  if (!entry?.found) throw new Error(agentErrors.notFound);
  if (!agentById(id).supported) throw new Error(agentErrors.notSupported);
  requireEnabled(id);
  let chosen = isModelName(model) ? model : agentSettings.models[id];
  const models = agentModels(entry);
  if (id === 'agent-opencode') {
    // No model chosen yet: one of TwinStudio's own AIs, so an OpenCode just installed works at once. The default
    // builder's AI first, then one on this PC, then any.
    if (!chosen) {
      const own = models.filter((entry) => isTwinStudioModel(entry.id));
      chosen = (own.find((entry) => entry.builder === preferences.defaultBuilder) ?? own.find((entry) => entry.place === 'local') ?? own[0])?.id;
    }
    if (!chosen || !models.some(({ id: name }) => name === chosen)) throw new Error(agentErrors.model);
  } else if (chosen && models.length && !models.some(({ id: name }) => name === chosen)) chosen = undefined;
  const destination = agentDestination(id, chosen, models);
  return { id, name: agentById(id).name, program: entry.program, model: chosen, destination, mcp: entry.mcp ?? {}, ...(isTwinStudioModel(chosen) ? { own: true } : {}) };
}
// The cloud consent before every run of an agent that sends the project to a cloud: there is no "Always for this
// project" for agents. Local only refuses such a run with the usual message. An OpenCode model on this PC or the
// home network needs no consent.
async function agentConsent(run, kind, request, engine) {
  if (!run.destination.cloud) return true;
  requireCloudEnabled();
  const words = dialogText(appLanguage());
  const destination = run.id === 'agent-claude' ? words.agentClaudeDestination : (run.destination.destination || words.agentUnknownDestination) + (run.destination.host ? ' (' + run.destination.host + ')' : '');
  const { response } = await dialog.showMessageBox(window, {
    type: 'warning', title: words.agentTitle,
    message: words.agentMessage(kind, run.name),
    detail: [
      words.agentDestination(destination, run.model || words.agentDefaultModel),
      words.agentSends(kind),
      words.agentCharges,
      words.agentEveryTime,
      ...(engine && kind !== 'ask' ? [engine === 'rust' ? words.agentRust : engine === 'unreal' ? words.agentUnreal : engine === 'unity' ? words.agentUnity : words.agentGodot] : []),
      ...(request ? ['\n' + (request.length > 600 ? request.slice(0, 600) + '…' : request)] : []),
    ].join('\n'),
    buttons: [words.changeKeep, words.consentSend(run.name)], defaultId: 0, cancelId: 0, noLink: true,
  });
  return response === 1;
}
// The agent's progress lines, live, for the project's status and What happened. Text only (see publicProgress).
function sendAgentProgress(id, progress) {
  if (!window || window.isDestroyed?.() || !progress) return;
  window.webContents.send('agent-progress', { id: String(id).slice(0, 100), ...progress });
}
// One run in a work folder: the command line and environment of agents.mjs, the request on stdin, temporary files
// (Claude Code's empty MCP list and settings) in a folder of their own that is removed afterwards.
async function execAgent(run, { mode, cwd, brief, request, id, signal, engine, files }) {
  // With a fal.ai key saved, a Godot game's agent may write a shopping list (game-assets.mjs); nothing is bought.
  const shop = engine === 'godot' && mode !== 'ask' && Boolean((await loadAssetSettings()).secret);
  const temp = await mkdtemp(join(tmpdir(), 'twinstudio-agent-'));
  try {
    // One of TwinStudio's own AIs: its provider (and key) for this run only, after the consent above.
    const provider = run.own ? await ownAIProvider(run.model) : undefined;
    const command = agentCommand({ agent: run.id, mode, model: run.model, tempDir: temp, mcp: run.mcp, provider });
    for (const file of command.files) await writeFile(file.path, file.content);
    return await runAgent({
      agent: run.id, program: run.program, args: command.args, env: agentEnv(run.id, process.env, command.env), cwd,
      input: agentPrompt({ mode, brief, request, engine, files, shop }), signal, timeout: agentRunTimeout, onProgress: (progress) => sendAgentProgress(id, progress),
    });
  } catch (error) {
    if (error instanceof AgentError && error.detail && error.message === agentErrors.failed) throw new Error(error.message + ' ' + error.detail);
    throw error;
  } finally { await rm(temp, { recursive: true, force: true }).catch(() => {}); }
}
// After the agent exits: the folder TwinStudio checked itself (links removed, node_modules, .git and .godot dropped,
// the limits kept) and its index.html. A Godot game needs project.godot instead; its page is godotPage.
async function checkedFolder(folder, engine) {
  // A Rust game: TwinStudio's build files and cargo's target folder are never part of a version.
  if (engine === 'rust') await removeBuildFiles(folder);
  const tree = await checkTree(folder);
  if (engine === 'godot') {
    if (!tree.project) throw new Error(godotErrors.noProject);
    return { tree, html: godotPage };
  }
  if (engine === 'rust') {
    if (!tree.rustMain) throw new Error(rustErrors.noMain);
    return { tree, html: rustPage };
  }
  if (engine === 'unreal') {
    if (!(await scanUnrealProject(folder)).gameMode) throw new Error(unrealErrors.noGameMode);
    return { tree, html: unrealPage };
  }
  if (engine === 'unity') {
    if (!(await scanUnityProject(folder)).main) throw new Error(unityErrors.noMain);
    return { tree, html: unityPage };
  }
  if (!tree.index) throw new Error(agentErrors.noIndex);
  return { tree, html: await readIndex(folder) };
}
// The check of a Godot game in its work folder, with up to three fix rounds by the same agent (godot.mjs). Each check
// and each fix run goes into What happened through record(entry). Resolves to { ok, errors, rounds }.
// The safety box of the automatic Godot check (sandbox/Sandbox.cs, built by package-windows.mjs). On Windows the check
// never runs without it.
const sandboxProgram = join(root, 'sandbox', 'twinstudio-sandbox.exe');
async function godotSandbox() {
  if (process.platform !== 'win32') return undefined;
  if (!(await stat(sandboxProgram).then((info) => info.isFile(), () => false))) throw new Error(godotErrors.sandbox);
  return sandboxProgram;
}
function checkWithGodot({ id, run, cwd, brief, signal, program, record, files }) {
  return godotLoop({
    signal, rounds: godotLimits.rounds,
    check: async () => checkGodotProject({ folder: cwd, program, signal, env: process.env, sandbox: await godotSandbox() }),
    fix: async (errors) => {
      await execAgent(run, { mode: 'fix', cwd, brief, request: godotFixRequest(errors), id, signal, engine: 'godot', files });
      await checkTree(cwd);
    },
    onStep: (step) => record(step.step === 'check'
      ? { type: 'check', ok: step.ok, round: step.round, startedAt: step.startedAt, endedAt: step.endedAt, ...(step.ok ? {} : { message: step.errors }) }
      : { type: 'check', fix: true, ok: step.ok, round: step.round, builder: run.id, model: run.model, startedAt: step.startedAt, endedAt: step.endedAt, ...(step.ok ? {} : { message: step.error }) }),
  });
}
// The same check for a Rust game (rust.mjs): cargo build, then the game for 300 frames, both in the safety box, and
// up to three fix rounds. Rust is native code: without the box nothing is built or run. buildDir is the project's own
// build folder (rustBuildDir), kept between checks so the packages are compiled once.
async function checkWithRust({ id, run, cwd, brief, signal, rust, record, files, buildDir }) {
  const sandbox = await godotSandbox();
  if (!sandbox) throw new Error(rustErrors.sandbox);
  return godotLoop({
    signal, rounds: rustLimits.rounds,
    check: () => checkRustProject({ folder: cwd, rust, signal, env: process.env, sandbox, buildDir }),
    fix: async (errors) => {
      await execAgent(run, { mode: 'fix', cwd, brief, request: rustFixRequest(errors), id, signal, engine: 'rust', files });
      await checkTree(cwd);
    },
    onStep: (step) => record(step.step === 'check'
      ? { type: 'check', ok: step.ok, round: step.round, startedAt: step.startedAt, endedAt: step.endedAt, ...(step.ok ? {} : { message: step.errors }) }
      : { type: 'check', fix: true, ok: step.ok, round: step.round, builder: run.id, model: run.model, startedAt: step.startedAt, endedAt: step.endedAt, ...(step.ok ? {} : { message: step.error }) }),
  });
}
// The same check for an Unreal game (unreal.mjs): the editor module built with Unreal's build tool, then the game
// without a window for 300 frames, both in the safety box, and up to three fix rounds. work is the project's own
// work folder for checks (unrealWorkDir), kept between checks so a rebuild compiles only what changed.
async function checkWithUnreal({ id, run, cwd, brief, signal, unreal, record, work }) {
  const sandbox = await godotSandbox();
  if (!sandbox) throw new Error(unrealErrors.sandbox);
  return godotLoop({
    signal, rounds: unrealLimits.rounds,
    check: () => checkUnrealProject({ folder: cwd, unreal, signal, env: process.env, sandbox, work }),
    fix: async (errors) => {
      await execAgent(run, { mode: 'fix', cwd, brief, request: unrealFixRequest(errors), id, signal, engine: 'unreal' });
      await checkTree(cwd);
    },
    onStep: (step) => record(step.step === 'check'
      ? { type: 'check', ok: step.ok, round: step.round, startedAt: step.startedAt, endedAt: step.endedAt, ...(step.ok ? {} : { message: step.errors }) }
      : { type: 'check', fix: true, ok: step.ok, round: step.round, builder: run.id, model: run.model, startedAt: step.startedAt, endedAt: step.endedAt, ...(step.ok ? {} : { message: step.error }) }),
  });
}
// An Unreal game's work folders, short and in the system's temporary folder like Rust's: one for checks and one for
// Play, so a check of a change never rebuilds the game a Play window is running.
const unrealWorkDir = (store, id, use) => join(tmpdir(), 'twinstudio-unreal', createHash('sha256').update(String(store) + '\n' + String(id)).digest('hex').slice(0, 16) + '-' + use);
// The same check for a Unity game (unity.mjs): the scripts compiled into a copy of TwinStudio's empty player and the
// game run without a window for 300 frames, both in the safety box, and up to three fix rounds.
async function checkWithUnity({ id, run, cwd, brief, signal, unity, record, work }) {
  const sandbox = await godotSandbox();
  if (!sandbox) throw new Error(unityErrors.sandbox);
  return godotLoop({
    signal, rounds: unityLimits.rounds,
    check: () => checkUnityProject({ folder: cwd, unity, signal, env: process.env, sandbox, work, templateFolder: unityTemplates() }),
    fix: async (errors) => {
      await execAgent(run, { mode: 'fix', cwd, brief, request: unityFixRequest(errors), id, signal, engine: 'unity' });
      await checkTree(cwd);
    },
    onStep: (step) => record(step.step === 'check'
      ? { type: 'check', ok: step.ok, round: step.round, startedAt: step.startedAt, endedAt: step.endedAt, ...(step.ok ? {} : { message: step.errors }) }
      : { type: 'check', fix: true, ok: step.ok, round: step.round, builder: run.id, model: run.model, startedAt: step.startedAt, endedAt: step.endedAt, ...(step.ok ? {} : { message: step.error }) }),
  });
}
// A Unity game's work folders, like Unreal's: one for checks and one for Play.
const unityWorkDir = (store, id, use) => join(tmpdir(), 'twinstudio-unity', createHash('sha256').update(String(store) + '\n' + String(id)).digest('hex').slice(0, 16) + '-' + use);
// A Rust game's build folder: short, in the system's temporary folder, one per project (named by a fingerprint of its
// store and id). cargo nests deep folders inside it, and the Microsoft linker fails (LNK1104) on a path over 260
// characters, which a build folder inside a deep projects folder reaches. If Windows clears it, the next build simply
// compiles the packages again.
const rustBuildDir = (store, id) => join(tmpdir(), 'twinstudio-rust', createHash('sha256').update(String(store) + '\n' + String(id)).digest('hex').slice(0, 16));
// The one place every Rust game is started from, so a graphics driver setting for this one program (NVIDIA's "OpenGL
// rendering GPU", which matches the exact path) covers every Rust game. A game still running there keeps it; the next
// game then starts from its own build folder.
const rustPlayProgram = () => join(tmpdir(), 'twinstudio-rust', 'play', 'twinstudio_game.exe');
async function placeRustGame(built) {
  const target = rustPlayProgram();
  try {
    await mkdir(dirname(target), { recursive: true });
    await copyFile(built, target);
    return target;
  } catch { return built; }
}
// The version in use as a folder: a copy of its folder, or its one page as index.html.
async function copyVersionTo(store, item, target) {
  const active = activeVersionOf(item);
  await rm(target, { recursive: true, force: true });
  if (isTreeVersion(active)) {
    const from = versionSite(store, item, active.n);
    if (!from || !(await folderExists(from))) throw new Error('That version is no longer on disk.');
    await copyTree(from, target);
  } else {
    await mkdir(target, { recursive: true });
    await writeFile(join(target, 'index.html'), item.html);
  }
}
const pictureMime = (buffer) => (isPng(buffer) ? 'image/png'
  : buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255])) ? 'image/jpeg'
  : buffer.length > 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP' ? 'image/webp' : null);
const picturesMissing = 'Attach the pictures again to compare. TwinStudio reads only pictures picked in this session.';
async function readPicture(image) {
  if (!issuedImage(image)) return undefined;
  let buffer;
  try { buffer = await readLimited(image.path, 32 * 1024 * 1024); } catch { return undefined; }
  const mime = pictureMime(buffer);
  return mime ? { buffer, mime } : undefined;
}
// The pictures of a project as bitmaps for the comparison, numbered by their place among its attachments.
async function loadPictures(item) {
  const pictures = [];
  for (const [index, image] of item.images.slice(0, 8).entries()) {
    const picture = await readPicture(image);
    if (!picture) continue;
    const decoded = nativeImage?.createFromBuffer(picture.buffer);
    if (!decoded || decoded.isEmpty()) continue;
    const bitmap = decodeShot(picture.buffer, nativeImage, decoded.getSize().width);
    // A picture is compared over its own height; it is never padded like a short web page.
    if (bitmap) pictures.push({ n: index + 1, bitmap: { ...bitmap, targetHeight: bitmap.height } });
  }
  return pictures;
}
// The pictures sent to a vision builder with Use images as a visual goal on: at most four, 2 MiB each.
async function pictureGoals(item) {
  const goals = [];
  for (const image of item.images.slice(0, 8)) {
    if (goals.length >= 4) break;
    const picture = await readPicture(image);
    if (!picture) continue;
    if (picture.buffer.length <= 2 * 1024 * 1024) goals.push({ mime: picture.mime, data: picture.buffer });
    else if (picture.mime === 'image/png') { const fitted = fitStudyImage(picture.buffer, nativeImage); if (fitted) goals.push(fitted); }
    else if (picture.mime === 'image/jpeg' && nativeImage) {
      const decoded = nativeImage.createFromBuffer(picture.buffer);
      const jpeg = decoded.isEmpty() ? null : decoded.resize({ width: Math.min(1280, decoded.getSize().width), quality: 'good' }).toJPEG(80);
      if (jpeg && jpeg.length <= 2 * 1024 * 1024) goals.push({ mime: 'image/jpeg', data: jpeg });
    }
  }
  return goals;
}
async function folderSize(folder) {
  let total = 0;
  let entries;
  try { entries = await readdir(folder, { withFileTypes: true }); } catch { return 0; }
  for (const entry of entries) if (entry.isFile()) { try { total += (await stat(join(folder, entry.name))).size; } catch {} }
  return total;
}

// The language native dialogs use: the saved choice, or the closest one to the Windows display language.
const appLanguage = () => resolveLanguage(preferences.language, app.getLocale?.());

function requireCloudEnabled() {
  if (preferences.localOnly) throw new Error('Local only is on. Choose a local builder or change Privacy settings.');
}

// A local profile: on this computer (http://127.0.0.1 only), or of the explicit home-network kind (http or https on
// a private home-network address, model optional). Public internet addresses are never accepted here.
// Context size (tokens): optional, 1,024–1,048,576; empty means ask the server (or assume 8,192).
function contextSetting(value) {
  const text = typeof value === 'string' ? value.trim() : value;
  if (text === undefined || text === null || text === '') return undefined;
  const number = typeof text === 'string' && /^\d{1,8}$/.test(text) ? Number(text) : text;
  if (!isContextTokens(number)) throw new Error('Enter a context size from 1,024 to 1,048,576 tokens, or leave it empty.');
  return number;
}
function validateBuilder(value) {
  const network = value?.kind === 'network';
  const model = typeof value?.model === 'string' ? value.model.trim() : '';
  if (model.length > 200 || (!model && !network)) throw new Error('Enter a model name.');
  const contextTokens = contextSetting(value?.contextTokens);
  const context = contextTokens ? { contextTokens } : {};
  if (!network) return { model, url: localModelEndpoint(value.url).href, ...context };
  const url = networkModelEndpoint(value.url);
  const name = typeof value?.name === 'string' ? value.name.trim().slice(0, 60) : '';
  return { kind: 'network', name: name || url.hostname, url: url.href, model, ...context };
}
// What the window sees of a local profile: never the encrypted key, only whether there is one.
const publicLocal = ({ id, kind, name, url, model, secret, contextTokens }) => ({
  ...(kind === 'network' ? { id, kind, name, url, model, hasKey: Boolean(secret) } : { id, url, model }),
  ...(isContextTokens(contextTokens) ? { contextTokens } : {}),
});
// The name shown for an AI in messages: a local model by its file name, a home-network AI by its name.
const modelLabel = (model) => (typeof model === 'string' && /[\\/]/.test(model) ? model.split(/[\\/]/).pop().replace(/\.(gguf|bin|safetensors)$/i, '') : model);
const localLabel = (settings) => (settings?.kind === 'network' ? settings.name : modelLabel(settings?.model)) || 'The local AI builder';

// What each local or home-network AI can read at once, learnt in this session: id -> { url, tokens, source, at }.
// source: 'server' (the server said so), 'assumed' (it did not; 8,192). A size set in Settings ('manual') wins.
// A server's answer is kept for the session; "assumed" is asked again after two minutes. Turned-off AIs are not asked.
const contextCache = new Map();
const contextRetry = 120000;
async function contextFor(settings, key, { refresh = false } = {}) {
  if (isContextTokens(settings.contextTokens)) return { tokens: settings.contextTokens, source: 'manual' };
  const cached = contextCache.get(settings.id);
  if (!refresh && cached && cached.url === settings.url && (cached.source === 'server' || Date.now() - cached.at < contextRetry)) return cached;
  const found = await probeContext(settings, { key, fetchImpl: (...args) => fetch(...args) }).catch(() => undefined);
  const entry = { url: settings.url, tokens: found?.tokens ?? assumedContext, source: found ? 'server' : 'assumed', at: Date.now() };
  if (settings.id) contextCache.set(settings.id, entry);
  return entry;
}
// A server that refused a request for its size named its real limit: use it from now on.
function rememberContext(id, error) {
  const settings = localBuilders.find((entry) => entry.id === id);
  if (settings && !isContextTokens(settings.contextTokens) && Number.isInteger(error?.serverLimit) && error.serverLimit >= 256) {
    contextCache.set(id, { url: settings.url, tokens: error.serverLimit, source: 'server', at: Date.now() });
  }
}
// The context and the name for messages of the AI a build or refinement uses.
const cloudFit = (id) => ({ context: cloudContext[id] ?? 128000, name: cloudProviders[id].name, cloud: true });
async function localFit(settings, connection) {
  const { tokens } = await contextFor(settings, connection.key);
  return { context: tokens, name: localLabel({ ...settings, model: connection.model }), cloud: false };
}
// Fits a request and, when it had to be shortened, says so on the progress channel. Returns what buildCompletion needs.
function fitFor(id, builder, request, mode, { context, name, cloud }) {
  const fitted = fitRequest(request, { mode, context, name, cloud });
  if (fitted.trimmed) sendCompareProgress({ id, stage: 'fit', limit: context, images: fitted.imagesDropped, builder });
  return { request: fitted.brief, fit: { budget: fitted.budget, tokens: fitted.tokens, context, name } };
}
async function writeLocalBuilders(list) {
  const pending = builderSettings() + '.' + randomUUID();
  await writeFile(pending, JSON.stringify(list));
  await rename(pending, builderSettings());
  localBuilders = list;
}
const modelsUrl = (url) => new URL('models', String(url).replace(/chat\/completions$/, ''));
// The connection a build or refinement uses. A home-network AI is checked again (its name must still resolve only
// to private addresses), asks once before its first request over plain http, and may name no model: then the
// first model its server lists is used.
async function localConnection(settings) {
  if (settings.kind !== 'network') return { url: settings.url, model: settings.model };
  const endpoint = networkModelEndpoint(settings.url);
  await resolveHomeHost(endpoint.hostname);
  if (endpoint.protocol === 'http:' && settings.confirmed !== true) {
    const words = dialogText(appLanguage());
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning', title: words.homeTitle, message: words.homeMessage(settings.name, endpoint.host), detail: words.homeDetail,
      buttons: [words.homeKeep, words.homeSend], defaultId: 0, cancelId: 0, noLink: true,
    });
    if (response !== 1) throw new Error('Home-network request canceled. Your brief is saved.');
    await queueBriefWork(async () => {
      if (!localBuilders.some((entry) => entry.id === settings.id && entry.url === settings.url)) return;
      await writeLocalBuilders(localBuilders.map((entry) => (entry.id === settings.id ? { ...entry, confirmed: true } : entry)));
    });
  }
  let key;
  if (settings.secret) ({ result: key } = await safeStorage.decryptStringAsync(Buffer.from(settings.secret, 'base64')));
  let { model } = settings;
  if (!model) {
    const response = await fetch(modelsUrl(endpoint.href), { redirect: 'error', signal: AbortSignal.timeout(5000), headers: key ? { Authorization: 'Bearer ' + key } : {} });
    const listed = response.ok ? await response.json().catch(() => undefined) : undefined;
    model = Array.isArray(listed?.data) ? listed.data.map((entry) => entry?.id).find((value) => typeof value === 'string' && value && value.length <= 200) : undefined;
    if (!model) throw new Error('The home-network server listed no models. Enter a model name in Settings → AI Builders.');
  }
  return { kind: 'network', url: settings.url, model, key };
}

// Every entry of a briefs file as it is on disk. A damaged file is reported by name and never rewritten.
async function readStore(path) {
  let text;
  try { text = await readFile(path, 'utf8'); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  let items;
  try { items = JSON.parse(text); } catch { items = undefined; }
  if (!Array.isArray(items)) {
    throw new SyntaxError('The project list "' + path + '" is damaged and cannot be read. TwinStudio left the file unchanged. Repair or move that file, or choose another folder in Settings.');
  }
  return items;
}

const hasHtml = (item) => typeof item.html === 'string' && item.html !== '';
const validBrief = (item) => item !== null && typeof item === 'object' && typeof item.id === 'string' && item.id !== ''
  && typeof item.name === 'string' && ['create', 'project'].includes(item.mode);

// The usable entries of a briefs file. Null or malformed entries are skipped, and stay in the file.
async function briefs(path = database()) {
  const list = (await readStore(path)).filter(validBrief);
  // A project list in a folder you chose (perhaps shared, or copied from elsewhere) cannot bring its own "Always"
  // approvals: only those given on this computer count, as recorded in TwinStudio's own folder (approvals.json).
  if (path !== database()) {
    const granted = await grantedApprovals();
    for (const item of list) {
      if (item.cloudApproved && !granted.has(approvalKey(item.id, 'cloud', item.cloudApproved.provider))) delete item.cloudApproved;
      if (Array.isArray(item.pluginApproved)) {
        item.pluginApproved = item.pluginApproved.filter((entry) => granted.has(approvalKey(item.id, 'plugin', entry?.plugin)));
        if (!item.pluginApproved.length) delete item.pluginApproved;
      }
    }
  }
  return list;
}
const approvalsFile = () => join(app.getPath('userData'), 'approvals.json');
const approvalKey = (id, kind, name) => [id, kind, name].join('|');
let approvalsCache;
async function grantedApprovals() {
  if (!approvalsCache) {
    try { const saved = JSON.parse(await readFile(approvalsFile(), 'utf8')); approvalsCache = new Set(Array.isArray(saved) ? saved.filter((key) => typeof key === 'string') : []); }
    catch { approvalsCache = new Set(); }
  }
  return approvalsCache;
}
async function recordApproval(id, kind, name) {
  const granted = await grantedApprovals();
  if (granted.has(approvalKey(id, kind, name))) return;
  granted.add(approvalKey(id, kind, name));
  await writeStore([...granted], approvalsFile());
}

async function writeStore(list, path) {
  const pending = path + '.pending';
  await writeFile(pending, JSON.stringify(list, null, 2));
  await rename(pending, path);
}

async function moveFolder(from, to) {
  await mkdir(dirname(to), { recursive: true });
  try { await rename(from, to); }
  catch (error) {
    if (error.code !== 'EXDEV') throw error;
    await cp(from, to, { recursive: true, errorOnExist: true, force: false });
    await rm(from, { recursive: true, force: true });
  }
}

async function storeBrief(item, path) {
  const list = await readStore(path);
  const index = list.findIndex((entry) => entry?.id === item.id);
  if (index === -1) list.unshift(item);
  else list[index] = item;
  await writeStore(list, path);
}

function projectDatabases() {
  return [...new Set([projectDatabase(preferences.listProjectsFolder), projectDatabase(preferences.newProjectsFolder), database()])];
}

// Looks in every store, so a listed project is found wherever it lives. A store that cannot be read is passed over.
async function findBrief(id) {
  for (const path of projectDatabases()) {
    let list;
    try { list = await briefs(path); } catch { continue; }
    const item = list.find((candidate) => candidate.id === id);
    if (item) return { item, path };
  }
  return {};
}

// What an AI costs, for the project card: Automatic, local and home-network AIs are free; a cloud AI costs the
// prices per million tokens entered for it in Settings → AI Builders, or is unknown without them.
const isPrice = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 10000;
function priceFor(builder, entry) {
  if (builder === 'automatic' || isLocalBuilder(builder)) return { free: true };
  // A coding agent: Claude Code always uses the cloud; OpenCode follows the step's model (this session's model list).
  if (isAgentId(builder)) return agentDestination(builder, entry?.model, agentModels(agentCache?.get(builder))).cloud ? { plan: true } : { free: true };
  const saved = cloudBuilders.get(builder);
  return saved && isPrice(saved.priceIn) && isPrice(saved.priceOut) ? { in: saved.priceIn, out: saved.priceOut } : undefined;
}

function summarizeBrief(brief) {
  const { html, images, tags, study, versions, activeVersion, history: _history, draft, pendingQuestions, cloudApproved, pluginApproved, ownerAnswers: _answers, questions: _questions, autoMode: _autoMode, ...item } = brief;
  const plugins = pluginApprovals(pluginApproved);
  return {
    ...item,
    // Settings → Safety: the project's own choices, its cloud approval ("Always for this project", per provider)
    // and the builder's questions while the build waits for answers. Never the owner's answers or tokens.
    ...projectSafety(brief),
    cloudApproved: cloudApproval(cloudApproved),
    // Settings → Plugins: the plugins this project lets run tools without asking ("Always allow this plugin").
    pluginApproved: plugins.length ? plugins : undefined,
    pendingQuestions: hasHtml({ html }) ? undefined : publicQuestions(pendingQuestions),
    ...publicVersions({ html, versions, activeVersion, builder: item.builder, created: item.created }),
    study: publicStudy(study),
    tags: Array.isArray(tags) ? tags.filter((tag) => typeof tag === 'string') : [],
    images: Array.isArray(images) ? images.filter((image) => typeof image?.name === 'string').map(({ name }) => ({ name })) : [],
    built: hasHtml({ html }),
    // A change waiting to be kept or discarded: the request, the AI, tokens, time and likeness, never the page.
    draft: hasHtml({ html }) ? publicDraft(draft) : undefined,
    // The project page: the newest steps (never keys, prompts or HTML) and the card's totals over all of them.
    history: publicHistory(brief),
    // How many steps are stored in all, so the short list numbers its steps the same way as the Full log.
    steps: historyOf(brief).length,
    stats: projectStats(historyOf(brief), priceFor),
  };
}

// The token counts of a model request: as the AI reported them (fit.usage, see buildCompletion), or else
// TwinStudio's own estimate of the request and of the page that came back, marked as an estimate.
function usageFields(fit, html) {
  if (fit?.usage) return { tokensIn: fit.usage.tokensIn, tokensOut: fit.usage.tokensOut };
  if (Number.isInteger(fit?.tokens)) return { tokensIn: fit.tokens, tokensOut: typeof html === 'string' ? estimateTokens(html) : 0, estimated: true };
  return {};
}
const now = () => new Date().toISOString();
// Adds a step to a saved project's history, reading the brief afresh. Used where the step failed and the copy in
// hand may be stale; a project that is gone is passed over.
async function recordHistory(id, entry) {
  try {
    await queueBriefWork(async () => {
      const { item, path } = await findBrief(id);
      if (!item) return;
      appendHistory(item, entry);
      await storeBrief(item, path);
    });
  } catch {}
}

function queueBriefWork(work) {
  const result = queue.then(work);
  queue = result.catch(() => {});
  return result;
}
// The choices the owner makes on the project page while a build or refinement runs (Builder's questions, Auto mode,
// the cloud approval): a long step that saves its own copy of the brief takes them from the saved brief first, so
// it never puts back a choice that changed or was taken back meanwhile.
const ownerFields = ['cloudApproved', 'pluginApproved', 'questions', 'autoMode'];
async function storeWorking(item, path) {
  let saved;
  try { saved = (await readStore(path)).find((entry) => entry?.id === item.id); } catch {}
  if (saved) for (const key of ownerFields) { if (saved[key] === undefined) delete item[key]; else item[key] = saved[key]; }
  await storeBrief(item, path);
}
// "Always for this project" in a cloud consent question: from now on the project sends to this provider without
// asking, until it is taken back (project page, or Settings → Safety). Set on the copy in hand and the saved brief.
async function approveCloud(item, provider) {
  const approval = approvalFor(provider, now());
  item.cloudApproved = approval;
  await recordApproval(item.id, 'cloud', provider);
  await queueBriefWork(async () => {
    const { item: fresh, path } = await findBrief(item.id);
    if (!fresh) return;
    fresh.cloudApproved = approval;
    await storeBrief(fresh, path);
  });
}
// Builder's questions: the one short request before a build (see safety.mjs). A request that fails, times out
// (60 seconds for a local model) or gives no usable questions does not stop the build; Cancel build does.
async function askQuestions(signal, send, local) {
  const startedAt = now();
  const limit = local ? AbortSignal.any([signal, AbortSignal.timeout(localQuestionTimeout)]) : signal;
  try {
    const { text, usage } = await send(limit);
    return { questions: parseQuestions(text), text, usage, startedAt, endedAt: now() };
  } catch (error) {
    if (signal.aborted) throw error;
    return { questions: [], startedAt, endedAt: now() };
  }
}
// Auto mode runs inside the app's ready handler, where Refine lives; it is set there.
let autoRefine = async () => undefined;

// What a build of a Website brief may use from its study. The Automatic starter takes colours and a font from
// capture.json. A model also gets the text digest; the screenshots only with the visual-goal switch on; and
// CSS from deep.json only when both the project and the study are Full. Skimmed never opens deep.json.
async function studyInput(item, store, forModel) {
  if (item.kind !== 'website' || typeof item.study?.id !== 'string' || !studyIdPattern.test(item.study.id)) return item;
  const folder = studyFolder(store, item.study.id);
  let capture;
  try { capture = await readStudyCapture(folder); } catch { return item; }
  const input = { ...item, studyTheme: studyTheme(capture) };
  if (!forModel) return input;
  const pages = [];
  for (const entry of Array.isArray(capture.pages) ? capture.pages : []) {
    if (!Number.isInteger(entry?.n) || entry.n < 2 || !isStudyPage(entry.n)) continue;
    try { pages.push(await readStudyCapture(studyPageFolder(folder, entry.n))); } catch {}
  }
  input.studyDigest = studyDigest(capture, pages);
  if (item.studyMode === 'deep' && capture.mode === 'deep') {
    try { input.studyCss = studyCssExcerpt(await readStudyDeep(folder)) || undefined; } catch {}
  }
  if (item.visualGoal === true) {
    input.studyImages = [];
    for (const width of [1440, 390]) {
      try {
        const fitted = fitStudyImage(await readLimited(join(folder, 'shot-' + width + '.png'), 32 * 1024 * 1024), nativeImage);
        if (fitted) input.studyImages.push(fitted);
      } catch {}
    }
  }
  return input;
}

// Runs outside the storage queue so a long build does not hold up other saves. A model build waits for a build
// slot first; the Automatic starter does not need one. After a build that worked, Auto mode (Settings → Safety, or
// the project's own choice) compares and refines by itself where Refine is possible for the project.
// options.consented: the cloud consent already covered this build (it asked the builder's questions first).
async function generateSavedBrief(item, path, previous, options = {}) {
  // With Auto mode the project stays busy from the build to its refine: between the build leaving the queue and the
  // refine entering it, Delete, Rename or Keep would otherwise find it free.
  const auto = effectiveAutoMode(item, preferences);
  if (auto) autoPending.add(item.id);
  try {
    const { summary, built } = await buildSavedBrief(item, path, previous, options);
    if (!built || !auto) return summary;
    return (await autoRefine(item.id)) ?? summary;
  } finally { if (auto) autoPending.delete(item.id); }
}
async function buildSavedBrief(item, path, previous, { consented = false } = {}) {
  const save = () => queueBriefWork(() => storeWorking(item, path));
  const done = (built = false) => ({ summary: summarizeBrief(item), built });
  const model = Object.hasOwn(cloudProviders, item.builder) || isLocalBuilder(item.builder);
  // A coding agent takes a build slot like a model, but asks no builder's questions: it works on a folder.
  const agent = isAgentId(item.builder);
  let job;
  let startedAt = now();
  let buildFit;
  let built;
  if (model || agent) {
    try { job = buildQueue.enter(item.id, 'build', item.name); }
    catch (error) {
      if (previous) Object.assign(item, previous);
      item.buildError = error.message;
      appendHistory(item, { type: 'build', ok: false, builder: item.builder, startedAt, endedAt: now(), message: error.message });
      await save();
      return done();
    }
  }
  const { signal } = job?.controller ?? new AbortController();
  // Builder's questions: the build waits for the owner's answers. The questions are kept with the project, so they
  // survive a restart; the build slot is given back meanwhile.
  const pause = async (asked, request, cloud) => {
    const usage = asked.usage ?? { tokensIn: estimateTokens(questionText(request)), tokensOut: estimateTokens(asked.text ?? ''), estimated: true };
    item.pendingQuestions = questionsRecord({
      id: randomUUID(), builder: item.builder, askedAt: now(), startedAt: asked.startedAt, endedAt: asked.endedAt, consented: cloud, questions: asked.questions, ...usage,
    });
    delete item.buildError;
    await save();
    return done();
  };
  try {
    try {
      // Time spent counts from the moment a build slot is free, not while the job waits for one.
      if (job) await job.ready;
      startedAt = now();
      requireEnabled(item.builder);
      const study = await studyInput(item, path, model || agent);
      // Settings → Safety: the owner's answers to the builder's questions, or the note that the builder decides.
      const input = model || agent ? { ...study, ...safetyBrief(item, preferences) } : study;
      const questions = asksQuestions({ item, preferences, model });
      if (agent) {
        // The agent writes a fresh work folder, which becomes version 1 (versions\1\site). A cloud agent asks first,
        // every time.
        built = await buildWithAgent(item, path, input, signal);
        if (built.declined) {
          const builder = item.builder;
          if (previous) Object.assign(item, previous);
          item.buildError = 'Cloud request canceled. Your brief is saved.';
          appendHistory(item, { type: 'build', ok: false, canceled: true, stop: 'declined', builder, model: built.model, startedAt, endedAt: now(), message: item.buildError });
          await save();
          return done();
        }
        startedAt = built.startedAt;
        item.html = built.html;
      } else if (Object.hasOwn(cloudProviders, item.builder)) {
        requireCloudEnabled();
        const provider = cloudProviders[item.builder];
        const settings = cloudBuilders.get(item.builder);
        if (!settings) throw new Error('Configure ' + provider.name + ' in Settings before retrying.');
        const { model, secret } = settings;
        const { request, fit } = fitFor(item.id, item.builder, input, 'build', cloudFit(item.builder));
        // One consent covers the question request and the build; "Always for this project" skips it from now on.
        const step = consented ? 'skip' : consentStep({ item, builder: item.builder, localOnly: preferences.localOnly });
        if (step !== 'skip') {
          const text = JSON.stringify(modelBrief(request), null, 2);
          const shots = studyShotCount(request);
          const words = dialogText(appLanguage());
          const study = request.studyDigest ? words.consentStudy(request.studyDigest.length.toLocaleString('en-US'), Boolean(request.studyCss), shots) : '';
          const consentDetails = [
            words.consentDestination(new URL(provider.endpoint).host, model),
            words.consentCharges(study),
            questions ? words.consentQuestions : '',
            provider.notice && (item.builder === 'cloud-openrouter' ? words.openRouterNotice : provider.notice),
            words.consentAlwaysNote(provider.name),
            words.consentLength(JSON.stringify(modelBrief(request)).length.toLocaleString('en-US'), text.length > 600),
            '\n' + (text.length > 600 ? text.slice(0, 600) + '…' : text),
          ].filter(Boolean).join('\n');
          const { response } = await dialog.showMessageBox(window, {
            type: 'warning', title: words.consentTitle,
            message: words.consentMessage(provider.name),
            detail: consentDetails,
            buttons: [words.consentKeep, words.consentSend(provider.name), words.consentAlways], defaultId: 0, cancelId: 0, noLink: true,
          });
          if (response !== 1 && response !== 2) {
            const builder = item.builder;
            if (previous) Object.assign(item, previous);
            item.buildError = 'Cloud request canceled. Your brief is saved.';
            appendHistory(item, { type: 'build', ok: false, canceled: true, stop: 'declined', builder, startedAt, endedAt: now(), message: item.buildError });
            await save();
            return done();
          }
          if (response === 2) await approveCloud(item, item.builder);
        }
        // The time you took to answer the question is not part of the build.
        startedAt = now();
        buildFit = fit;
        const { result: key } = await safeStorage.decryptStringAsync(Buffer.from(secret, 'base64'));
        if (questions) {
          const asked = await askQuestions(signal, (limit) => questionsWithCloudModel(request, item.builder, model, key, limit, fit), false);
          if (asked.questions.length) return await pause(asked, request, true);
          startedAt = now();
        }
        item.html = await buildWithCloudModel(request, item.builder, model, key, signal, fit);
      } else if (isLocalBuilder(item.builder)) {
        const settings = localBuilders.find(({ id }) => id === item.builder);
        if (!settings) throw new Error('Configure the local AI builder in Settings.');
        const connection = await localConnection(settings);
        // Only images picked through the dialog in this session are read. Paths that merely appear in a briefs file are ignored.
        const images = (Array.isArray(item.images) ? item.images : []).filter(issuedImage);
        const { request, fit } = fitFor(item.id, item.builder, { ...input, images, visualGoal: item.visualGoal === true && (images.length > 0 || input.studyImages?.length > 0) }, 'build', await localFit(settings, connection));
        buildFit = fit;
        if (questions) {
          const asked = await askQuestions(signal, (limit) => questionsWithLocalModel(request, connection, limit, fit), true);
          if (asked.questions.length) return await pause(asked, request, false);
          startedAt = now();
        }
        item.html = await buildWithLocalModel(request, connection, signal, fit);
      } else {
        item.html = buildStarter({ ...input, appLanguage: appLanguage() });
      }
      const tree = built ? { tree: true, files: built.tree.files, bytes: built.tree.bytes, ...(built.model ? { model: built.model } : {}), ...(built.godot ? { engine: 'godot', godot: built.godot } : built.rust ? { engine: 'rust', rust: built.rust } : built.unreal ? { engine: 'unreal', unreal: built.unreal } : built.unity ? { engine: 'unity', unity: built.unity } : {}) } : {};
      // A Godot game says so, with the Godot version it was checked with, and a Rust game says so; any other build is
      // not a game of an engine.
      if (built?.godot) Object.assign(item, { engine: 'godot', ...(built.godotVersion ? { godotVersion: built.godotVersion } : {}) });
      else if (built?.rust) { item.engine = 'rust'; delete item.godotVersion; }
      else if (built?.unreal) { item.engine = 'unreal'; delete item.godotVersion; }
      else if (built?.unity) { item.engine = 'unity'; delete item.godotVersion; }
      else { delete item.engine; delete item.godotVersion; }
      if (built?.wishes?.length) item.wishList = built.wishes;
      item.versions = [{ n: 1, builder: item.builder, createdAt: new Date().toISOString(), ...tree }];
      item.activeVersion = 1;
      delete item.buildError;
      appendHistory(item, { type: 'build', ok: true, builder: item.builder, startedAt, endedAt: now(), ...(built ? { model: built.model, files: built.tree.files } : usageFields(buildFit, item.html)) });
    } catch (error) {
      rememberContext(item.builder, error);
      item.buildError = signal.aborted ? 'Build canceled. Your brief is saved.' : error.message;
      appendHistory(item, { type: 'build', ok: false, canceled: signal.aborted, builder: item.builder, ...(agent ? { model: item.agentModel } : {}), startedAt, endedAt: now(), message: item.buildError });
    }
    await save();
    return done(hasHtml(item) && item.buildError === undefined);
  } finally { if (job) buildQueue.leave(job); }
}

// A coding agent's first build: a fresh work folder in the project's folder, checked by TwinStudio when the agent
// exits and moved to versions\1\site. Returns { declined: true } when the owner declined the cloud consent.
async function buildWithAgent(item, path, input, signal) {
  // A Game project built by a coding agent is a Godot 4 game, or a Rust game when Rust was chosen for it: the engine
  // must be found first, or nothing is sent.
  // Unreal Engine likewise when Unreal was chosen.
  const rustGame = item.kind === 'game' && item.engine === 'rust';
  const unrealGame = item.kind === 'game' && item.engine === 'unreal';
  const unityGame = item.kind === 'game' && item.engine === 'unity';
  const godot = item.kind === 'game' && !rustGame && !unrealGame && !unityGame ? await findGodot() : undefined;
  if (godot && !godot.found) throw new Error(godotErrors.missing);
  const rust = rustGame ? await findRust() : undefined;
  if (rust && !rust.found) throw new Error(rust.message ?? rustErrors.missing);
  const unreal = unrealGame ? await findUnreal() : undefined;
  if (unreal && !unreal.found) throw new Error(unreal.message ?? unrealErrors.missing);
  const unity = unityGame ? await findUnity() : undefined;
  if (unity && !unity.found) throw new Error(unity.message ?? unityErrors.missing);
  const engine = godot ? 'godot' : rust ? 'rust' : unreal ? 'unreal' : unity ? 'unity' : undefined;
  const run = await prepareAgent(item.builder, item.agentModel);
  if (!(await agentConsent(run, 'build', '', engine))) return { declined: true, model: run.model };
  const startedAt = now();
  const home = pagesHome(path, item);
  if (!home) throw new Error('This project is no longer in your saved list.');
  const work = join(projectFolder(path, item.id), 'agent-work');
  await rm(work, { recursive: true, force: true });
  await mkdir(work, { recursive: true });
  try {
    const brief = modelBrief(input);
    // Unreal and Unity games are built from code only: no game files.
    const files = usesGameFiles(engine) ? await placeGameFiles(path, item, work) : undefined;
    await execAgent(run, { mode: 'build', cwd: work, brief, id: item.id, signal, engine, files });
    let { tree, html } = await checkedFolder(work, engine);
    let check;
    if (godot) {
      check = await checkWithGodot({ id: item.id, run, cwd: work, brief, signal, program: godot.console, record: (entry) => appendHistory(item, entry), files });
      ({ tree, html } = await checkedFolder(work, engine));
    }
    if (rust) {
      check = await checkWithRust({ id: item.id, run, cwd: work, brief, signal, rust, record: (entry) => appendHistory(item, entry), files, buildDir: rustBuildDir(path, item.id) });
      ({ tree, html } = await checkedFolder(work, engine));
    }
    if (unreal) {
      check = await checkWithUnreal({ id: item.id, run, cwd: work, brief, signal, unreal, record: (entry) => appendHistory(item, entry), work: unrealWorkDir(path, item.id, 'check') });
      ({ tree, html } = await checkedFolder(work, engine));
    }
    if (unity) {
      check = await checkWithUnity({ id: item.id, run, cwd: work, brief, signal, unity, record: (entry) => appendHistory(item, entry), work: unityWorkDir(path, item.id, 'check') });
      ({ tree, html } = await checkedFolder(work, engine));
    }
    const wishes = godot ? await takeWishList(work) : [];
    if (wishes.length) ({ tree, html } = await checkedFolder(work, engine));
    const folder = versionFolder(home, 1);
    await rm(folder, { recursive: true, force: true });
    await mkdir(folder, { recursive: true });
    await moveFolder(work, siteFolder(folder));
    await writeAtomically(join(folder, 'page.html'), html);
    return { html, tree, model: run.model, startedAt, ...(godot ? { godot: godotCheckRecord(check), godotVersion: godot.version } : {}), ...(rust ? { rust: godotCheckRecord(check) } : {}), ...(unreal ? { unreal: godotCheckRecord(check) } : {}), ...(unity ? { unity: godotCheckRecord(check) } : {}), ...(wishes.length ? { wishes } : {}) };
  } finally { await rm(work, { recursive: true, force: true }).catch(() => {}); }
}

function sendCompareProgress(value) {
  if (!window || window.isDestroyed?.()) return;
  const number = (entry, max) => (Number.isInteger(entry) && entry >= 1 && entry <= max ? entry : undefined);
  const fit = value?.stage === 'fit';
  window.webContents.send('compare-progress', {
    id: typeof value?.id === 'string' ? value.id.slice(0, 100) : undefined,
    stage: ['capture', 'score', 'ask', 'compare', 'fit'].includes(value?.stage) ? value.stage : '',
    width: studyWidths.includes(value?.width) ? value.width : undefined, round: number(value?.round, 6), rounds: number(value?.rounds, 6),
    // "Shortened the request to fit": the AI's id (never a key or a path), its context, and whether pictures were left out.
    ...(fit ? { limit: number(value.limit, 16777216), images: value.images === true, builder: typeof value.builder === 'string' && isBuildable(value.builder) ? value.builder : undefined } : {}),
  });
}

// A project that can be compared: a built Website project with a website study, or a built App or Game project
// with pictures (Match my pictures). Returns { mode, study }.
function comparableTarget(item) {
  if (!item) throw new Error('This project is no longer in your saved list.');
  if (gameEngineOf(item)) throw new Error(godotErrors.noCompare);
  const study = publicStudy(item.study);
  if (item.mode === 'create' && hasHtml(item) && item.kind === 'website' && study) return { mode: 'website', study };
  if (hasHtml(item) && pictureProject(item) && versionsHome(database(), item)) return { mode: 'pictures' };
  throw new Error('Compare needs a built Website project with a website study, or a built App or Game project with pictures.');
}

// Renders one version in the comparison window, scores it against the study or the pictures and stores its files.
function compareVersion(options) {
  return comparableTarget(options.item).mode === 'pictures' ? comparePictures(options) : compareWithStudy(options);
}

// Match my pictures: the build at every width against each picture; a picture keeps its best match.
// target: the folder the files go to; the version's own folder unless a waiting change is being photographed.
// site: the version's folder when it is a folder of files (a coding agent's project).
const shootBuild = (html, site, options) => (site ? captureBuildSite(site, { ...options, sites }) : captureBuild(html, options));
async function comparePictures({ item, store, n, html, site, signal, target: into, progress = (value) => sendCompareProgress({ ...value, id: item.id }) }) {
  const home = versionsHome(store, item);
  const pictures = await loadPictures(item);
  if (!pictures.length) throw new Error(picturesMissing);
  const target = into ?? versionFolder(home, n);
  await mkdir(target, { recursive: true });
  await writeAtomically(join(target, 'page.html'), html);
  const { capture, shots } = await shootBuild(html, site, {
    BrowserWindow, session, signal, widths: [...studyWidths],
    onProgress: (value) => { if (value?.stage === 'capture') progress({ stage: 'capture', width: value.width }); },
  });
  progress({ stage: 'score' });
  const builds = studyWidths.map((width) => [width, decodeShot(shots[width]?.buffer, nativeImage, width)]).filter(([, bitmap]) => bitmap);
  if (!builds.length) throw new Error('The screenshots could not be compared.');
  const scores = pictures.map(({ n: number, bitmap }) => {
    let best;
    for (const [width, ours] of builds) {
      const visual = visualSimilarity(bitmap, ours, { originalFill: '#ffffff', buildFill: capture.design?.pageBackground });
      if (!best || visual.score > best.score) best = { n: number, width, ...visual };
    }
    return best;
  });
  const result = pictureLikeness(scores);
  for (const [width, shot] of Object.entries(shots)) await writeAtomically(join(target, 'shot-' + width + '.png'), shot.buffer);
  await writeAtomically(join(target, 'capture.json'), JSON.stringify(capture, null, 2) + '\n');
  await writeAtomically(join(target, 'compare.json'), JSON.stringify({ tool: 'TwinStudio build comparison', version: n, compared: new Date().toISOString(), ...result }, null, 2) + '\n');
  return { result, shots };
}

async function compareWithStudy({ item, store, n, html, site, signal, target: into, progress = (value) => sendCompareProgress({ ...value, id: item.id }) }) {
  const { study } = comparableTarget(item);
  const folder = studyFolder(store, study.id);
  const original = await readStudyCapture(folder);
  const widths = studyWidths.filter((width) => (Array.isArray(original.widths) ? original.widths : []).includes(width));
  const target = into ?? versionFolder(folder, n);
  await mkdir(target, { recursive: true });
  await writeAtomically(join(target, 'page.html'), html);
  const { capture, shots } = await shootBuild(html, site, {
    BrowserWindow, session, signal, widths: widths.length ? widths : [...studyWidths],
    onProgress: (value) => { if (value?.stage === 'capture') progress({ stage: 'capture', width: value.width }); },
  });
  progress({ stage: 'score' });
  const visuals = {};
  for (const width of widths) {
    let source;
    try { source = await readLimited(join(folder, 'shot-' + width + '.png'), 32 * 1024 * 1024); } catch { continue; }
    const theirs = decodeShot(source, nativeImage, width);
    const ours = decodeShot(shots[width]?.buffer, nativeImage, width);
    if (theirs && ours) visuals[width] = visualSimilarity(theirs, ours, { originalFill: original.design?.pageBackground, buildFill: capture.design?.pageBackground });
  }
  if (!Object.keys(visuals).length) throw new Error('The screenshots could not be compared.');
  const result = computeLikeness({ original, build: capture, visuals });
  for (const [width, shot] of Object.entries(shots)) await writeAtomically(join(target, 'shot-' + width + '.png'), shot.buffer);
  await writeAtomically(join(target, 'capture.json'), JSON.stringify(capture, null, 2) + '\n');
  await writeAtomically(join(target, 'compare.json'), JSON.stringify({ tool: 'TwinStudio build comparison', version: n, study: study.id, compared: new Date().toISOString(), ...result }, null, 2) + '\n');
  return { result, shots };
}

async function versionPage(home, n) {
  let buffer;
  try { buffer = await readLimited(join(versionFolder(home, n), 'page.html'), 4 * 1024 * 1024); }
  catch { throw new Error('That version is no longer on disk.'); }
  return buffer.toString('utf8');
}

function handle(channel, fn) {
  ipcMain.handle(channel, (event, ...args) => {
    if (event.sender !== window?.webContents || event.senderFrame?.url !== page) throw new Error('Unrecognized window.');
    return fn(...args);
  });
}

if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(async () => {
  try {
    const text = await readFile(preferencesPath(), 'utf8');
    let saved;
    try { saved = JSON.parse(text); } catch { saved = undefined; }
    // Folder and language choices are kept whenever they can still be read, even if the rest is unusable.
    if (saved !== null && typeof saved === 'object') {
      if (isLanguagePreference(saved.language)) preferences.language = saved.language;
      if (isLikenessGoal(saved.likenessGoal)) preferences.likenessGoal = saved.likenessGoal;
      if (isRefineRounds(saved.refineRounds)) preferences.refineRounds = saved.refineRounds;
      if (isExtraPages(saved.extraPages)) preferences.extraPages = saved.extraPages;
      if (typeof saved.matchPictures === 'boolean') preferences.matchPictures = saved.matchPictures;
      if (isParallelBuilds(saved.parallelBuilds)) preferences.parallelBuilds = saved.parallelBuilds;
      if (typeof saved.refineBuilder === 'string' && (saved.refineBuilder === '' || isBuildable(saved.refineBuilder))) preferences.refineBuilder = saved.refineBuilder;
      if (saved.deepConfirmed === true) preferences.deepConfirmed = true;
      preferences.uiMode = uiModeFrom(saved.uiMode);
      preferences.tourSeen = saved.tourSeen === true;
      if (isUpdateSetting(saved.updateCheck)) preferences.updateCheck = saved.updateCheck;
      if (isStudyMode(saved.studyMode)) preferences.studyMode = saved.studyMode === 'deep' && !preferences.deepConfirmed ? 'clean' : saved.studyMode;
      Object.assign(preferences, safetyPreferences(saved));
      preferences.plugins = pluginSettings(saved.plugins);
      if (Array.isArray(saved.disabledBuilders)) preferences.disabledBuilders = [...new Set(saved.disabledBuilders.filter((id) => typeof id === 'string' && id !== 'automatic' && isBuildable(id)))].slice(0, 64);
      for (const key of folderSettings) if (typeof saved[key] === 'string') preferences[key] = saved[key];
    }
    if (typeof saved?.localOnly !== 'boolean') throw new Error('Invalid privacy settings.');
    preferences.localOnly = saved.localOnly;
    preferences.defaultBuilder = isBuildable(saved.defaultBuilder) ? saved.defaultBuilder : 'automatic';
  } catch (error) {
    if (error.code !== 'ENOENT') {
      preferences.localOnly = true;
      let kept = '';
      try {
        const copy = preferencesPath() + '.bad-' + new Date().toISOString().replace(/[:.]/g, '-');
        await copyFile(preferencesPath(), copy);
        kept = ' A copy was kept as ' + basename(copy) + '.';
      } catch {}
      notices.settings = 'TwinStudio could not read its settings file. Local only is on, and settings that could not be recovered were reset.' + kept;
      console.warn('TwinStudio could not read its settings. Cloud requests are disabled.');
    }
  }
  // The plugins are left out: the window asks for them through plugins-list, which never shows a saved secret.
  const publicPreferences = () => {
    const { plugins: _plugins, ...shown } = preferences;
    return { ...shown, systemLanguage: app.getLocale?.() ?? 'en' };
  };
  async function persistPreferences(next) {
    const pending = preferencesPath() + '.pending';
    await writeFile(pending, JSON.stringify(next));
    await rename(pending, preferencesPath());
    preferences = next;
    notices.settings = '';
    return publicPreferences();
  }
  handle('preferences', publicPreferences);
  handle('notices', () => [notices.settings, ...notices.stores].filter(Boolean));
  // The first switch to Full as the default for new studies asks once, in a native dialog; declining keeps Skimmed.
  async function confirmDeep() {
    const words = dialogText(appLanguage());
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning', title: words.deepTitle, message: words.deepMessage, detail: words.deepDetail,
      buttons: [words.deepKeep, words.deepUse], defaultId: 0, cancelId: 0, noLink: true,
    });
    return response === 1;
  }
  handle('save-preferences', async (value) => {
    if (value?.studyMode !== undefined && !isStudyMode(value.studyMode)) throw new Error('Choose Skimmed or Full.');
    if (value?.uiMode !== undefined && !isUiMode(value.uiMode)) throw new Error('Choose Simple or Advanced.');
    if (value?.tourSeen !== undefined && typeof value.tourSeen !== 'boolean') throw new Error('Choose whether the welcome tour was seen.');
    let deepConfirmed = preferences.deepConfirmed;
    let request = value;
    if (value?.studyMode === 'deep' && preferences.studyMode !== 'deep' && !deepConfirmed) {
      if (await confirmDeep()) deepConfirmed = true;
      else request = { ...value, studyMode: 'clean' };
    }
    return queueBriefWork(() => savePreferences(request, deepConfirmed));
  });
  async function savePreferences(value, deepConfirmed) {
    const { localOnly = preferences.localOnly, defaultBuilder = preferences.defaultBuilder, language = preferences.language,
      likenessGoal = preferences.likenessGoal, refineRounds = preferences.refineRounds, extraPages = preferences.extraPages,
      matchPictures = preferences.matchPictures, parallelBuilds = preferences.parallelBuilds, refineBuilder = preferences.refineBuilder,
      disabledBuilders = preferences.disabledBuilders, studyMode = preferences.studyMode,
      builderQuestions = preferences.builderQuestions, autoMode = preferences.autoMode, uiMode = preferences.uiMode,
      tourSeen = preferences.tourSeen, updateCheck = preferences.updateCheck } = value ?? {};
    if (!isUiMode(uiMode)) throw new Error('Choose Simple or Advanced.');
    if (!isUpdateSetting(updateCheck)) throw new Error('Choose whether TwinStudio looks for updates.');
    if (typeof tourSeen !== 'boolean') throw new Error('Choose whether the welcome tour was seen.');
    checkSafetyPreferences({ builderQuestions, autoMode });
    if (!isStudyMode(studyMode) || (studyMode === 'deep' && !deepConfirmed && preferences.studyMode !== 'deep')) throw new Error('Choose Skimmed or Full.');
    if (!isLanguagePreference(language)) throw new Error('Choose a supported language.');
    if (!isLikenessGoal(likenessGoal)) throw new Error('Choose a likeness goal from 50 to 95.');
    if (!isRefineRounds(refineRounds)) throw new Error('Choose 1 to 6 refinement rounds.');
    if (!isExtraPages(extraPages)) throw new Error('Choose 0 to 6 extra website pages.');
    if (typeof matchPictures !== 'boolean') throw new Error('Choose whether builds should match your pictures.');
    if (!isParallelBuilds(parallelBuilds)) throw new Error('Choose 1 to 4 builds at once.');
    if (typeof localOnly !== 'boolean' || (defaultBuilder !== preferences.defaultBuilder && !(defaultBuilder === 'automatic' || knownBuilder(defaultBuilder)))) {
      throw new Error('Choose an available default builder.');
    }
    if (typeof refineBuilder !== 'string' || (refineBuilder !== preferences.refineBuilder && refineBuilder !== '' && (!knownBuilder(refineBuilder) || isAgentId(refineBuilder)))) throw new Error('Choose an available AI for refining.');
    if (!Array.isArray(disabledBuilders) || disabledBuilders.length > 64
      || !disabledBuilders.every((id) => typeof id === 'string' && (preferences.disabledBuilders.includes(id) || knownBuilder(id)))) {
      throw new Error('Choose available AIs to turn off.');
    }
    const saved = await persistPreferences({
      ...preferences, localOnly, defaultBuilder, language, likenessGoal, refineRounds, extraPages, matchPictures, parallelBuilds, refineBuilder,
      disabledBuilders: [...new Set(disabledBuilders)], studyMode, deepConfirmed, builderQuestions, autoMode, uiMode, tourSeen, updateCheck,
    });
    buildQueue.update();
    return saved;
  }
  handle('project-folder-setting', async (key, clear) => {
    if (!folderSettings.includes(key)) throw new Error('Invalid project folder setting.');
    if (clear === true) return queueBriefWork(() => persistPreferences({ ...preferences, [key]: '' }));
    const result = await dialog.showOpenDialog(window, { properties: ['openDirectory'], defaultPath: preferences[key] || undefined });
    if (result.canceled || !result.filePaths[0]) return publicPreferences();
    const folder = result.filePaths[0];
    return queueBriefWork(() => persistPreferences({ ...preferences, [key]: folder }));
  });
  for (const id of Object.keys(cloudProviders)) {
    try {
      const saved = JSON.parse(await readFile(cloudSettingsPath(id), 'utf8'));
      if (typeof saved?.model !== 'string' || !saved.model || typeof saved.secret !== 'string' || !saved.secret) throw new Error('Invalid builder settings.');
      cloudBuilders.set(id, saved);
    } catch (error) {
      if (error.code !== 'ENOENT') console.warn('TwinStudio could not load ' + cloudProviders[id].name + ' builder settings.');
    }
  }
  handle('cloud-builders', () => [...cloudBuilders].map(publicCloudBuilder));
  // A removed AI leaves every role: default, refiner and the turned-off list.
  async function forgetRoles(id) {
    if (preferences.defaultBuilder !== id && preferences.refineBuilder !== id && !preferences.disabledBuilders.includes(id)) return;
    await persistPreferences({
      ...preferences, defaultBuilder: preferences.defaultBuilder === id ? 'automatic' : preferences.defaultBuilder,
      refineBuilder: preferences.refineBuilder === id ? '' : preferences.refineBuilder, disabledBuilders: preferences.disabledBuilders.filter((entry) => entry !== id),
    });
  }
  handle('list-cloud-models', async (value) => {
    requireCloudEnabled();
    const id = value?.id;
    if (!Object.hasOwn(cloudProviders, id)) throw new Error('Choose a supported cloud provider.');
    let key = typeof value?.key === 'string' ? value.key.trim() : '';
    const saved = cloudBuilders.get(id);
    if (!key && saved) ({ result: key } = await safeStorage.decryptStringAsync(Buffer.from(saved.secret, 'base64')));
    if (!key || key.length > 500) throw new Error('Enter the provider’s API key to load its models.');
    return listCloudModels(id, key);
  });
  handle('save-cloud-builder', (value) => queueBriefWork(async () => {
    const id = value?.id ?? 'cloud-openai';
    if (!Object.hasOwn(cloudProviders, id)) throw new Error('Choose a supported cloud provider.');
    const current = cloudBuilders.get(id);
    const model = typeof value?.model === 'string' ? value.model.trim() : '';
    const key = typeof value?.key === 'string' ? value.key.trim() : '';
    if (!model || model.length > 200 || key.length > 500 || (!key && !current?.secret)) throw new Error('Enter a model name and API key.');
    const priceIn = priceSetting(value?.priceIn);
    const priceOut = priceSetting(value?.priceOut);
    let secret = current?.secret;
    if (key) {
      if (!(await safeStorage.isAsyncEncryptionAvailable())) throw new Error('Secure credential storage is unavailable.');
      secret = (await safeStorage.encryptStringAsync(key)).toString('base64');
    }
    const next = { model, secret, ...(priceIn !== undefined ? { priceIn } : {}), ...(priceOut !== undefined ? { priceOut } : {}) };
    const destination = cloudSettingsPath(id);
    const pending = destination + '.pending';
    await writeFile(pending, JSON.stringify(next));
    await rename(pending, destination);
    cloudBuilders.set(id, next);
    return publicCloudBuilder([id, next]);
  }));
  handle('forget-cloud-builder', (id) => queueBriefWork(async () => {
    if (typeof id !== 'string' || !Object.hasOwn(cloudProviders, id)) throw new Error('Choose a supported cloud provider.');
    await unlink(cloudSettingsPath(id)).catch((error) => { if (error.code !== 'ENOENT') throw error; });
    cloudBuilders.delete(id);
    await forgetRoles(id);
    return publicPreferences();
  }));
  const usableBuilders = (entries) => {
    const list = [];
    for (const entry of entries) {
      try {
        if (!isLocalBuilder(entry?.id) || list.some(({ id }) => id === entry.id)) throw new Error('Invalid local builder identifier.');
        const fields = validateBuilder({ ...entry, contextTokens: isContextTokens(entry?.contextTokens) ? entry.contextTokens : undefined });
        list.push({ id: entry.id, ...fields, ...(fields.kind === 'network' && typeof entry.secret === 'string' && entry.secret ? { secret: entry.secret } : {}),
          ...(fields.kind === 'network' && entry.confirmed === true ? { confirmed: true } : {}) });
      } catch (error) { console.warn('TwinStudio skipped a local builder it could not use:', error.message); }
    }
    return list;
  };
  localBuilders = usableBuilders(localBuilders);
  try {
    const saved = JSON.parse(await readFile(builderSettings(), 'utf8'));
    localBuilders = usableBuilders(Array.isArray(saved) ? saved : [{ ...saved, id: 'local-ai' }]);
  }
  catch (error) { if (error.code !== 'ENOENT') console.warn('TwinStudio could not load saved builder settings:', error.message); }
  handle('builder-settings', () => localBuilders.map(publicLocal));
  // Saves a local profile. A home-network AI must resolve to private addresses only; its optional key is encrypted
  // like a cloud key and never returned. Leaving the key blank keeps the saved one; clearKey removes it.
  handle('save-builder-settings', async (value) => {
    const fields = validateBuilder(value);
    if (fields.kind === 'network') await resolveHomeHost(new URL(fields.url).hostname);
    const key = fields.kind === 'network' && typeof value?.key === 'string' ? value.key.trim() : '';
    if (key.length > 500) throw new Error('Enter a key of at most 500 characters.');
    let encrypted;
    if (key) {
      if (!(await safeStorage.isAsyncEncryptionAvailable())) throw new Error('Secure credential storage is unavailable.');
      encrypted = (await safeStorage.encryptStringAsync(key)).toString('base64');
    }
    return queueBriefWork(async () => {
      const existing = localBuilders.find(({ id }) => id === value?.id);
      if (value?.id && !existing) throw new Error('The selected builder is no longer available.');
      if (existing && (existing.kind === 'network') !== (fields.kind === 'network')) throw new Error('A saved AI keeps its kind. Add a new one instead.');
      const next = { id: existing?.id ?? (localBuilders.length ? 'local-ai:' + randomUUID() : 'local-ai'), ...fields };
      if (fields.kind === 'network') {
        const secret = encrypted ?? (value?.clearKey === true ? undefined : existing?.secret);
        if (secret) next.secret = secret;
        if (existing?.confirmed === true && existing.url === next.url) next.confirmed = true;
      }
      await writeLocalBuilders(existing ? localBuilders.map((entry) => entry.id === next.id ? next : entry) : [...localBuilders, next]);
      // Saved: the window asks for its context again (builder-context), so the server is asked afresh.
      contextCache.delete(next.id);
      return publicLocal(next);
    });
  });
  handle('remove-builder-settings', (id) => queueBriefWork(async () => {
    if (!localBuilders.some((entry) => entry.id === id)) throw new Error('The selected builder is no longer available.');
    await writeLocalBuilders(localBuilders.filter((entry) => entry.id !== id));
    contextCache.delete(id);
    await forgetRoles(id);
    return publicPreferences();
  }));
  // Asks the server for its model list only, without a brief. A home-network address is checked first.
  handle('test-builder-settings', async (value) => {
    const settings = validateBuilder(value);
    let key;
    if (settings.kind === 'network') {
      await resolveHomeHost(new URL(settings.url).hostname);
      key = typeof value?.key === 'string' ? value.key.trim().slice(0, 500) : '';
      const saved = localBuilders.find(({ id }) => id === value?.id);
      if (!key && saved?.secret && value?.clearKey !== true) ({ result: key } = await safeStorage.decryptStringAsync(Buffer.from(saved.secret, 'base64')));
    }
    const response = await fetch(modelsUrl(settings.url), { redirect: 'error', signal: AbortSignal.timeout(5000), ...(key ? { headers: { Authorization: 'Bearer ' + key } } : {}) });
    if (!response.ok) throw new Error('The local server returned HTTP ' + response.status + '.');
    const result = await response.json();
    const found = Array.isArray(result.data) && (settings.model ? result.data.some(({ id }) => id === settings.model) : result.data.length > 0);
    // The context size too (GET only, no prompt). The answer is kept when these are the saved AI's own settings.
    const saved = localBuilders.find(({ id }) => id === value?.id);
    const same = saved && saved.url === settings.url;
    const { tokens, source } = await contextFor({ ...settings, id: same ? saved.id : undefined }, key, { refresh: true });
    return { found, context: { tokens, source } };
  });
  // The context of every saved local and home-network AI for Settings → AI Builders: set by you, from the server
  // (GET only, no prompt; home-network names checked first), or assumed. A turned-off AI is not asked.
  handle('builder-context', async () => Promise.all(localBuilders.map(async (settings) => {
    if (isContextTokens(settings.contextTokens)) return { id: settings.id, tokens: settings.contextTokens, source: 'manual' };
    if (!isEnabled(settings.id)) {
      const cached = contextCache.get(settings.id);
      return cached?.url === settings.url ? { id: settings.id, tokens: cached.tokens, source: cached.source } : { id: settings.id };
    }
    try {
      let key;
      if (settings.kind === 'network') {
        await resolveHomeHost(networkModelEndpoint(settings.url).hostname);
        if (settings.secret) ({ result: key } = await safeStorage.decryptStringAsync(Buffer.from(settings.secret, 'base64')));
      }
      const { tokens, source } = await contextFor(settings, key);
      return { id: settings.id, tokens, source };
    } catch { return { id: settings.id, tokens: assumedContext, source: 'assumed' }; }
  })));
  // Detect: model servers on this computer's common ports and coding-agent tools on PATH. Nothing is added.
  handle('detect-ai', async () => {
    const [servers, tools] = await Promise.all([detectServers((...args) => fetch(...args)), detectTools(whereWith(execFile))]);
    return { servers, tools };
  });
  handle('build-queue', () => buildQueue.snapshot());
  // The list folder, the folder new projects are saved in and the default store, so nothing saved is hidden.
  handle('briefs', async () => {
    const paths = projectDatabases();
    const results = await Promise.allSettled(paths.map((path) => briefs(path)));
    const failed = results.filter(({ status }) => status === 'rejected').map(({ reason }) => reason);
    if (failed.length === paths.length) {
      notices.stores = [];
      throw failed[0];
    }
    notices.stores = failed.map(({ message }) => message);
    const unique = new Map();
    for (const item of results.flatMap(({ value }) => value ?? [])) if (!unique.has(item.id)) unique.set(item.id, item);
    return [...unique.values()].sort((a, b) => String(b.created).localeCompare(String(a.created))).map(summarizeBrief);
  });
  // Cancel build: the job of one project (running or waiting) and its comparison, or every job without an id.
  handle('cancel-build', async (id) => {
    if (id !== undefined && typeof id !== 'string') return false;
    let found = buildQueue.cancel(id);
    for (const [key, controller] of compares) {
      if (id !== undefined && key !== id) continue;
      controller.abort();
      found = true;
    }
    // A build waiting for answers to the builder's questions: Cancel build clears them, and the build stays paused.
    if (typeof id === 'string' && studyIdPattern.test(id) && await clearQuestions(id)) found = true;
    return found;
  });
  function clearQuestions(id) {
    return queueBriefWork(async () => {
      const { item, path } = await findBrief(id);
      if (!item || item.pendingQuestions === undefined) return false;
      const record = questionsRecord(item.pendingQuestions);
      delete item.pendingQuestions;
      if (record && !hasHtml(item)) {
        item.buildError = 'Build canceled. Your brief is saved.';
        appendHistory(item, {
          type: 'questions', ok: false, canceled: true, builder: record.builder, startedAt: record.startedAt, endedAt: record.endedAt,
          tokensIn: record.tokensIn, tokensOut: record.tokensOut, estimated: record.estimated, qa: record.questions.map(({ question }) => ({ question })),
        });
      }
      await storeBrief(item, path);
      return true;
    }).catch(() => false);
  }
  handle('delete-project', async (id) => {
    const { item, path } = await queueBriefWork(() => findBrief(id));
    if (!item) throw new Error('This project is no longer in your saved list.');
    if (busyProject(id)) throw new Error('Cancel the running build before deleting this project.');
    const words = dialogText(appLanguage());
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning', title: words.deleteTitle,
      message: words.deleteMessage(item.name.slice(0, 100)),
      detail: words.deleteDetail(hasHtml(item), path, Boolean(publicStudy(item.study)), Boolean(draftRecord(item.draft))),
      buttons: [words.deleteKeep, words.deleteConfirm], defaultId: 0, cancelId: 0, noLink: true,
    });
    if (response !== 1) return false;
    await queueBriefWork(async () => {
      if (busyProject(id)) throw new Error('Cancel the running build before deleting this project.');
      // The folder is moved aside first: a folder another program holds (its game or the Godot editor) cannot be
      // moved, so the project stays in the list, whole, and nothing is left behind half deleted.
      const folder = typeof item.id === 'string' && studyIdPattern.test(item.id) ? projectFolder(path, item.id) : undefined;
      let doomed;
      if (folder) {
        doomed = folder + '.deleting-' + randomUUID().slice(0, 8);
        try { await rename(folder, doomed); } catch (error) {
          if (error?.code === 'ENOENT') doomed = undefined;
          else throw new Error('This project’s folder is in use by another program, such as its game or Godot. Close it, then delete the project.');
        }
      }
      await writeStore((await readStore(path)).filter((entry) => entry?.id !== id), path);
      const study = publicStudy(item.study);
      if (study) await rm(studyFolder(path, study.id), { recursive: true, force: true });
      // Pinned versions too: Delete project removes everything it kept, a Rust game's build folder and an Unreal
      // game's work folders included.
      if (doomed) await rm(doomed, { recursive: true, force: true });
      for (const build of [rustBuildDir(path, id), rustBuildDir(path, id) + '-data', unrealWorkDir(path, id, 'check'), unrealWorkDir(path, id, 'play'), unityWorkDir(path, id, 'check'), unityWorkDir(path, id, 'play')]) await rm(build, { recursive: true, force: true }).catch(() => {});
    });
    return true;
  });
  handle('retry-build', async (id, replacement) => {
    const { item, path } = await queueBriefWork(() => findBrief(id));
    if (!item || item.mode !== 'create' || !isBuildable(item.builder)) {
      throw new Error('This brief cannot be built here.');
    }
    if (hasHtml(item)) return summarizeBrief(item);
    if (busyProject(id)) throw new Error('This project is already building or waiting to build.');
    if (questionsRecord(item.pendingQuestions)) throw new Error('Answer the builder’s questions first, or cancel the build.');
    if (replacement !== undefined) {
      if (replacement !== 'automatic' && !knownBuilder(replacement)) throw new Error('The selected builder is unavailable.');
      requireEnabled(replacement);
      if (cloudBuilders.has(replacement)) requireCloudEnabled();
      const previous = { builder: item.builder, visualGoal: item.visualGoal };
      item.builder = replacement;
      item.visualGoal = false;
      return generateSavedBrief(item, path, previous);
    }
    return generateSavedBrief(item, path);
  });
  // Website study. The safety checks run here, never in the window. One study at a time.
  handle('study-website', async (request) => {
    if (activeStudy) throw new Error('A website study is already running. Wait for it to finish or cancel it.');
    if (request?.mode !== undefined && !isStudyMode(request.mode)) throw new Error('Choose Skimmed or Full.');
    // Without a mode, a new study takes the app-wide default from the top bar; a saved project keeps its own.
    let mode = request?.mode ?? preferences.studyMode;
    const study = activeStudy = { controller: new AbortController() };
    let project;
    let startedAt;
    try {
      const url = await checkStudyUrl(request?.url);
      if (request?.projectId !== undefined) {
        project = await queueBriefWork(() => findBrief(request.projectId));
        if (project.item?.mode !== 'create' || project.item.kind !== 'website') throw new Error('Only a saved Website project can hold a website study.');
        if (busyProject(project.item.id)) throw new Error('Another build or comparison is still running.');
        study.projectId = project.item.id;
        if (request.mode === undefined && isStudyMode(project.item.studyMode)) mode = project.item.studyMode;
      }
      const id = randomUUID();
      const pageNumber = (value) => (Number.isInteger(value) && isStudyPage(value) ? value : undefined);
      const sendProgress = (value) => {
        if (window && !window.isDestroyed?.()) {
          window.webContents.send('study-progress', {
            stage: String(value?.stage ?? ''), width: studyWidths.includes(value?.width) ? value.width : undefined, page: pageNumber(value?.page), pages: pageNumber(value?.pages),
          });
        }
      };
      // The page given, then up to Extra website pages other pages of the same site, each under the same rules.
      startedAt = now();
      const result = await captureStudy(url, { id, mode, BrowserWindow, session, signal: study.controller.signal, onProgress: sendProgress, extraPages: preferences.extraPages });
      sendProgress({ stage: 'save' });
      const summary = studySummary(result.capture);
      if (project) {
        await queueBriefWork(async () => {
          const { item, path } = await findBrief(project.item.id);
          if (!item) throw new Error('This project is no longer in your saved list.');
          const folder = studyFolder(path, id);
          await saveStudy(folder, result);
          const previous = publicStudy(item.study);
          const oldFolder = previous ? studyFolder(path, previous.id) : undefined;
          // The old study's folder holds the compared versions. The active page (kept inline) and pinned versions
          // survive: pinned folders move to the new study, without their scores, which were against the old study.
          const kept = new Map();
          const inUse = activeVersionOf(item);
          for (const entry of versionsOf(item)) {
            // A folder version in use keeps its folder too: only the brief holds a single page.
            if ((entry.pinned !== true && !(isTreeVersion(entry) && entry.n === inUse?.n)) || !oldFolder) continue;
            try {
              await moveFolder(versionFolder(oldFolder, entry.n), versionFolder(folder, entry.n));
              await rm(join(versionFolder(folder, entry.n), 'compare.json'), { force: true });
              kept.set(entry.n, unscoredVersion(entry));
            } catch {}
          }
          const active = activeVersionOf(item);
          Object.assign(item, { study: summary, studyMode: mode });
          appendHistory(item, { type: 'study', ok: true, widths: summary.widths, mode, startedAt, endedAt: now() });
          if (active) {
            if (!kept.has(active.n)) kept.set(active.n, unscoredVersion({ ...active, pinned: false }));
            Object.assign(item, { versions: [...kept.values()].sort((a, b) => a.n - b.n), activeVersion: active.n });
          }
          await storeBrief(item, path);
          if (oldFolder) await rm(oldFolder, { recursive: true, force: true });
        });
      } else {
        const folder = studyFolder(projectDatabase(preferences.newProjectsFolder), id);
        await saveStudy(folder, result);
        // The study's own step is added to the history of the brief it is saved with.
        pendingStudies.set(id, { folder, summary, startedAt, endedAt: now() });
      }
      report = result.capture;
      return summary;
    } catch (error) {
      // A study of a saved project that stopped is a step of that project.
      if (project?.item && startedAt) {
        const canceled = study.controller.signal.aborted;
        await recordHistory(project.item.id, { type: 'study', ok: false, canceled, mode, startedAt, endedAt: now(), message: error.message });
      }
      throw error;
    } finally { activeStudy = undefined; }
  });
  handle('cancel-study', () => {
    if (!activeStudy) return false;
    activeStudy.controller.abort();
    return true;
  });
  // A screenshot of a study, found by its id in the app's own study folders.
  handle('study-image', async (id, width, page) => {
    if (typeof id !== 'string' || !studyIdPattern.test(id) || !studyWidths.includes(width) || !isStudyPage(page)) throw new Error('Choose a saved website study.');
    const folders = [pendingStudies.get(id)?.folder, ...projectDatabases().map((store) => studyFolder(store, id))].filter(Boolean);
    for (const folder of [...new Set(folders)]) {
      let buffer;
      try { buffer = await readLimited(join(studyPageFolder(folder, page), 'shot-' + width + '.png'), 32 * 1024 * 1024); } catch { continue; }
      if (!isPng(buffer)) throw new Error('This study screenshot is damaged.');
      return 'data:image/png;base64,' + buffer.toString('base64');
    }
    throw new Error('This website study is no longer on disk.');
  });
  // Compare: photograph the active version and score it against the study or the pictures. It does not take a
  // build slot, runs once per project at a time, and Cancel build stops it.
  handle('compare-project', async (id) => {
    const { item, path } = await queueBriefWork(() => findBrief(id));
    const target = comparableTarget(item);
    if (busyProject(id)) throw new Error('Another build or comparison is still running.');
    const controller = new AbortController();
    compares.set(id, controller);
    const startedAt = now();
    try {
      const active = activeVersionOf(item);
      const site = isTreeVersion(active) ? versionSite(path, item, active.n) : undefined;
      const { result } = await compareVersion({ item, store: path, n: active.n, html: item.html, site, signal: controller.signal });
      return await queueBriefWork(async () => {
        const { item: fresh } = await findBrief(id);
        if (!fresh) throw new Error('This project is no longer in your saved list.');
        if (target.mode === 'website' && publicStudy(fresh.study)?.id !== target.study.id) throw new Error('The website study of this project changed. Compare again.');
        fresh.versions = versionsOf(fresh).map((entry) => (entry.n === active.n ? { ...entry, ...comparisonFields(result) } : entry));
        fresh.activeVersion = active.n;
        appendHistory(fresh, { type: 'compare', ok: true, likeness: result.likeness, startedAt, endedAt: now() });
        await storeBrief(fresh, path);
        return summarizeBrief(fresh);
      });
    } catch (error) {
      const canceled = controller.signal.aborted;
      await recordHistory(id, { type: 'compare', ok: false, canceled, startedAt, endedAt: now(), message: canceled ? 'Comparison canceled.' : error.message });
      if (canceled) throw new Error('Comparison canceled.');
      throw error;
    } finally { compares.delete(id); }
  });
  // Refine: model builders only, through the build queue. The AI marked "Use for refining" is used when it is on,
  // otherwise the project's own builder, under the same Local only and cloud consent rules. Each round sends the
  // brief, the best page so far and its ranked differences; for a website also the study digest. With the visual
  // goal on, two kinds of image may go: the original and the build at 1440 px (website), or the owner's pictures
  // and the build (Match my pictures, local and home-network builders only). The reply is compared and kept as a
  // new version; the best-scoring version is made active at the end, also after a cancel.
  handle('refine-project', (id) => refineProject(id));
  // Auto mode (Settings → Safety, or the project's own choice): after a build or a retry that worked, Compare and
  // Refine run by themselves, exactly as if the owner pressed Refine, but only where Refine is possible for the
  // project (the same conditions as the Refine button). Otherwise nothing happens. A declined cloud consent stops
  // it for this run; its steps are marked auto in What happened.
  autoRefine = async (id) => {
    const { item } = await queueBriefWork(() => findBrief(id));
    if (!item || !refinePossible(item)) return undefined;
    try { return await refineProject(id, { auto: true }); } catch {
      const { item: fresh } = await queueBriefWork(() => findBrief(id));
      return fresh ? summarizeBrief(fresh) : undefined;
    }
  };
  function refinePossible(item) {
    let target;
    try { target = comparableTarget(item); } catch { return false; }
    if (target.mode === 'pictures' && !preferences.matchPictures) return false;
    if (activeTree(item)) return false;
    const builderId = refinerFor(item);
    const cloud = Object.hasOwn(cloudProviders, builderId);
    if ((!cloud && !isLocalBuilder(builderId)) || !isEnabled(builderId) || (cloud && preferences.localOnly)) return false;
    return cloud ? cloudBuilders.has(builderId) : localBuilders.some((entry) => entry.id === builderId);
  }
  async function refineProject(id, { auto = false } = {}) {
    const { item, path } = await queueBriefWork(() => findBrief(id));
    const target = comparableTarget(item);
    const pictures = target.mode === 'pictures';
    if (pictures && !preferences.matchPictures) throw new Error('Turn on Match my pictures in Settings → Builds to refine toward your pictures.');
    if (activeTree(item)) throw new Error('Refine works on single-page projects. For a project that is a folder of files, use Ask for a change with a coding agent.');
    const builderId = refinerFor(item);
    const cloud = Object.hasOwn(cloudProviders, builderId);
    if (!cloud && !isLocalBuilder(builderId)) throw new Error('Refining needs a model builder.');
    requireEnabled(builderId);
    if (cloud) requireCloudEnabled();
    const provider = cloudProviders[builderId];
    const cloudSettings = cloud ? cloudBuilders.get(builderId) : undefined;
    const localSettings = cloud ? undefined : localBuilders.find((entry) => entry.id === builderId);
    if (cloud && !cloudSettings) throw new Error('Configure ' + provider.name + ' in Settings before retrying.');
    if (!cloud && !localSettings) throw new Error('Configure the local AI builder in Settings.');
    const job = buildQueue.enter(id, 'refine', item.name);
    const { signal } = job.controller;
    try {
      try { await job.ready; } catch {
        const active = activeVersionOf(item);
        return { ...summarizeBrief(item), refine: { stop: 'canceled', rounds: 0, version: active?.n, likeness: active?.likeness, ...(auto ? { auto } : {}) } };
      }
      const startedAt = now();
      try {
        return await runRefine({ id, item, path, target, pictures, builderId, cloud, provider, cloudSettings, localSettings, signal, auto });
      } catch (error) {
        // Stopped before any version could be scored: the step goes into the history of the saved brief.
        await recordHistory(id, { type: 'refine', ok: false, canceled: signal.aborted, builder: builderId, startedAt, endedAt: now(), message: error.message, auto });
        throw error;
      }
    } finally { buildQueue.leave(job); }
  }
  async function runRefine({ id, item, path, target, pictures, builderId, cloud, provider, cloudSettings, localSettings, signal, auto = false }) {
    const goal = preferences.likenessGoal;
    const rounds = preferences.refineRounds;
    const outcome = { stop: undefined, rounds: 0, error: undefined };
    const home = versionsHome(path, item);
    let best;
    const save = () => queueBriefWork(() => storeWorking(item, path));
    // The width a version is shown and sent at: 1440 for a website; a picture's closest width otherwise.
    const widthOf = (result) => (pictures ? (result?.pictures?.[0]?.width ?? 1440) : 1440);
    const shotOf = async (n, width) => readLimited(join(versionFolder(home, n), 'shot-' + width + '.png'), 32 * 1024 * 1024).catch(() => undefined);
    try {
      // The starting point: the active version, compared first if it has no score or no screenshots yet.
      item.versions = versionsOf(item);
      let start = activeVersionOf(item);
      let startShot = Number.isFinite(start.likeness) ? await shotOf(start.n, widthOf(start)) : undefined;
      if (!startShot) {
        const compareStart = now();
        const { result, shots } = await compareVersion({ item, store: path, n: start.n, html: item.html, signal });
        item.versions = item.versions.map((entry) => (entry.n === start.n ? { ...entry, ...comparisonFields(result) } : entry));
        item.activeVersion = start.n;
        appendHistory(item, { type: 'compare', ok: true, likeness: result.likeness, startedAt: compareStart, endedAt: now(), auto });
        await save();
        start = activeVersionOf(item);
        startShot = shots[widthOf(result)]?.buffer;
      }
      best = { n: start.n, likeness: start.likeness, html: item.html, differences: start.differences ?? [], shot: startShot };
      if (best.likeness >= goal) outcome.stop = 'goal';
      // What every round may send. Skimmed never reads deep.json; Full CSS needs a Full study and project.
      const input = pictures ? { ...item } : await studyInput(item, path, true);
      delete input.studyImages;
      let goalImages = [];
      if (item.visualGoal === true) {
        if (pictures) { if (!cloud) goalImages = await pictureGoals(item); }
        else {
          try {
            const shot = fitStudyImage(await readLimited(join(studyFolder(path, target.study.id), 'shot-1440.png'), 32 * 1024 * 1024), nativeImage);
            if (shot) goalImages = [shot];
          } catch {}
        }
      }
      let key;
      let local;
      let fitting;
      if (cloud && !outcome.stop) {
        // Asked once per Refine (and once per Auto mode run), unless the project has "Always for this project".
        let response = 1;
        if (consentStep({ item, builder: builderId, localOnly: preferences.localOnly }) !== 'skip') {
          const words = dialogText(appLanguage());
          const briefLength = JSON.stringify(modelBrief(input)).length;
          const shots = goalImages.length ? goalImages.length + 1 : 0;
          ({ response } = await dialog.showMessageBox(window, {
            type: 'warning', title: words.refineTitle,
            message: words.refineMessage(provider.name, rounds),
            detail: [
              words.consentDestination(new URL(provider.endpoint).host, cloudSettings.model),
              words.refineEach(briefLength.toLocaleString('en-US'), Math.min(best.html.length, refineHtmlLimit).toLocaleString('en-US'), refineHtmlLimit.toLocaleString('en-US'), shots),
              input.studyDigest ? words.refineStudy(input.studyDigest.length.toLocaleString('en-US'), Boolean(input.studyCss)) : '',
              pictures ? words.refinePictures : '',
              words.refineCharges,
              provider.notice && (builderId === 'cloud-openrouter' ? words.openRouterNotice : provider.notice),
              words.consentAlwaysNote(provider.name),
            ].filter(Boolean).join('\n'),
            buttons: [words.refineKeep, words.consentSend(provider.name), words.consentAlways], defaultId: 0, cancelId: 0, noLink: true,
          }));
          if (response === 2) await approveCloud(item, builderId);
        }
        if (response !== 1 && response !== 2) {
          outcome.stop = 'declined';
          appendHistory(item, { type: 'refine', ok: false, canceled: true, stop: 'declined', builder: builderId, endedAt: now(), auto });
        } else ({ result: key } = await safeStorage.decryptStringAsync(Buffer.from(cloudSettings.secret, 'base64')));
        fitting = cloudFit(builderId);
      } else if (!cloud && !outcome.stop) {
        local = await localConnection(localSettings);
        fitting = await localFit(localSettings, local);
      }
      let stalled = 0;
      for (let round = 1; round <= rounds && !outcome.stop; round++) {
        const roundStart = now();
        const step = (fields) => appendHistory(item, { type: 'refine', round, builder: builderId, startedAt: roundStart, endedAt: now(), auto, ...fields });
        sendCompareProgress({ id, stage: 'ask', round, rounds });
        const buildShot = goalImages.length && best.shot ? fitStudyImage(best.shot, nativeImage) : null;
        const request = {
          ...input, refineMode: pictures ? 'pictures' : 'website',
          visualGoal: Boolean(goalImages.length && buildShot), refineImages: goalImages.length && buildShot ? [...goalImages, buildShot] : [],
          refineHtml: best.html, refineDifferences: best.differences.map(describeDifference).filter(Boolean),
          refineRound: round, refineRounds: rounds, refineLikeness: best.likeness, refineGoal: goal,
        };
        let html;
        let roundFit;
        try {
          // Shortened to the model's context, or refused before anything is sent (see fitRequest).
          const { request: fitted, fit } = fitFor(id, builderId, request, 'refine', fitting);
          roundFit = fit;
          html = cloud ? await refineWithCloudModel(fitted, builderId, cloudSettings.model, key, signal, fit) : await refineWithLocalModel(fitted, local, signal, fit);
        } catch (error) {
          rememberContext(builderId, error);
          if (signal.aborted) outcome.stop = 'canceled';
          else Object.assign(outcome, { stop: 'error', error: error.message });
          step({ ok: false, canceled: signal.aborted, message: signal.aborted ? undefined : error.message });
          break;
        }
        const tokens = usageFields(roundFit, html);
        const n = nextVersionNumber(item);
        const entry = { n, builder: builderId, createdAt: new Date().toISOString() };
        let compared;
        try {
          compared = await compareVersion({ item, store: path, n, html, signal, progress: (value) => sendCompareProgress({ ...value, id, stage: 'compare', round, rounds }) });
        } catch (error) {
          // The page is kept as a version without a score, so the round's work is not lost.
          const dropped = addVersion(item, entry, [best.n]);
          step({ ok: false, canceled: signal.aborted, message: signal.aborted ? undefined : error.message, version: n, ...tokens });
          await save();
          for (const old of dropped) await rm(versionFolder(home, old), { recursive: true, force: true });
          if (signal.aborted) outcome.stop = 'canceled';
          else Object.assign(outcome, { stop: 'error', error: error.message });
          outcome.rounds = round;
          break;
        }
        Object.assign(entry, comparisonFields(compared.result));
        const dropped = addVersion(item, entry, [best.n]);
        step({ ok: true, likeness: entry.likeness, version: n, ...tokens });
        outcome.rounds = round;
        const decision = refineDecision({ likeness: entry.likeness, best: best.likeness, stalled, round, rounds, goal });
        stalled = decision.stalled;
        if (entry.likeness > best.likeness) best = { n, likeness: entry.likeness, html, differences: compared.result.differences, shot: compared.shots[widthOf(compared.result)]?.buffer };
        await save();
        for (const old of dropped) await rm(versionFolder(home, old), { recursive: true, force: true });
        outcome.stop = decision.stop;
      }
    } catch (error) {
      if (!best) {
        if (signal.aborted) throw new Error('Comparison canceled.');
        throw error;
      }
      if (signal.aborted) outcome.stop = 'canceled';
      else Object.assign(outcome, { stop: 'error', error: error.message });
      appendHistory(item, { type: 'refine', ok: false, canceled: signal.aborted, builder: builderId, endedAt: now(), message: signal.aborted ? undefined : error.message, auto });
    }
    // The best version becomes the active one.
    if (best && (item.activeVersion !== best.n || item.html !== best.html)) {
      const current = activeVersionOf(item);
      const currentPage = join(versionFolder(home, current.n), 'page.html');
      if (current.n !== best.n && !(await readLimited(currentPage, 4 * 1024 * 1024).then(() => true, () => false))) {
        await mkdir(dirname(currentPage), { recursive: true });
        await writeAtomically(currentPage, item.html);
      }
      Object.assign(item, { html: best.html, activeVersion: best.n });
    }
    // Saved once more at the end, so a stop that wrote nothing else is in the history too.
    if (best) await save();
    return { ...summarizeBrief(item), refine: { stop: outcome.stop ?? 'rounds', rounds: outcome.rounds, version: best?.n, likeness: best?.likeness, error: outcome.error, ...(auto ? { auto } : {}) } };
  }
  // ── Ask for a change: the change box on the project page ──
  // change-project(id, request, mode, builder): mode 'change' asks the AI for a complete new page, kept as the
  // project's one draft until Keep or Discard; mode 'ask' asks for a plain-text answer and changes nothing. Both
  // use the AI that refines (Settings → AI roles, else the project's own) or, for this one request, another saved
  // and enabled AI the window names; both go through the build queue under the same Local only, cloud consent and
  // context rules as Refine. Nothing is sent while a draft waits.
  const noDraft = 'There is no waiting change for this project.';
  const draftMissing = 'The waiting change is no longer on disk. Discard it and ask again.';
  const changeCanceled = 'Canceled. Nothing was changed.';
  const projectId = (id) => {
    if (typeof id !== 'string' || !studyIdPattern.test(id)) throw new Error('This project is no longer in your saved list.');
    return id;
  };
  // A project whose version in use is a folder of files is changed by the agent that made that version, unless
  // the window names another coding agent.
  const changerFor = (item) => {
    const active = activeVersionOf(item);
    return isTreeVersion(active) && isAgentId(active.builder) ? active.builder : refinerFor(item);
  };
  handle('change-project', async (id, request, mode, builder, model) => {
    projectId(id);
    const text = checkChangeRequest(request);
    if (!isChangeMode(mode)) throw new Error('Choose Change it or Just ask.');
    if (isAgentId(builder) && !agentCache) await agentsKnown();
    if (builder !== undefined && (typeof builder !== 'string' || builder === 'automatic' || !isBuildable(builder) || !knownBuilder(builder))) throw new Error('The selected builder is unavailable.');
    if (model !== undefined && !isModelName(model)) throw new Error(agentErrors.model);
    const { item, path } = await queueBriefWork(() => findBrief(id));
    if (!item) throw new Error('This project is no longer in your saved list.');
    if (item.mode !== 'create' || !hasHtml(item)) throw new Error('Build this project first, then ask for a change.');
    if (item.draft !== undefined) throw new Error('Keep or discard the waiting change first.');
    if (busyProject(id)) throw new Error('Another build or comparison is still running.');
    const builderId = builder ?? changerFor(item);
    if (isAgentId(builderId)) return changeWithAgent({ id, item, path, mode, text, builderId, model });
    if (activeTree(item)) throw new Error('This project is a folder of files. Ask a coding agent for a change to it.');
    const cloud = Object.hasOwn(cloudProviders, builderId);
    if (!cloud && !isLocalBuilder(builderId)) throw new Error('Asking for a change needs an AI builder. Choose one for this change, or set one up under Settings → AI Builders.');
    requireEnabled(builderId);
    if (cloud) requireCloudEnabled();
    const provider = cloudProviders[builderId];
    const cloudSettings = cloud ? cloudBuilders.get(builderId) : undefined;
    const localSettings = cloud ? undefined : localBuilders.find((entry) => entry.id === builderId);
    if (cloud && !cloudSettings) throw new Error('Configure ' + provider.name + ' in Settings before retrying.');
    if (!cloud && !localSettings) throw new Error('Configure the local AI builder in Settings.');
    // A change must see the whole page, so a page too long to send whole is refused before anything is sent.
    if (mode === 'change' && compactHtml(item.html).length > refineHtmlLimit) throw new Error('This page is too long to change in one request: its HTML is more than 60,000 characters. Nothing was sent.');
    const job = buildQueue.enter(id, mode, item.name);
    const { signal } = job.controller;
    // The plugin tools the AI called, kept with the step even when it stops (names only).
    const used = {};
    try {
      try { await job.ready; } catch { throw new Error(changeCanceled); }
      const startedAt = now();
      try {
        return await runChange({ id, item, path, mode, text, builderId, cloud, provider, cloudSettings, localSettings, signal, used });
      } catch (error) {
        rememberContext(builderId, error);
        const canceled = signal.aborted;
        await recordHistory(id, { type: mode, ok: false, canceled, builder: builderId, startedAt, endedAt: now(), message: canceled ? undefined : error.message, tools: used.tooling?.calls, ...(mode === 'ask' ? { question: text } : { request: text }) });
        if (canceled) throw new Error(changeCanceled);
        throw error;
      }
    } finally { buildQueue.leave(job); }
  });
  async function runChange({ id, item, path, mode, text, builderId, cloud, provider, cloudSettings, localSettings, signal, used = {} }) {
    const asked = mode === 'ask' ? { question: text } : { request: text };
    // The brief and, for a website, its study digest without the visible-text excerpt. Never pictures,
    // screenshots or the Full CSS excerpt.
    const input = await studyInput({ ...item, visualGoal: false }, path, true);
    const request = {
      ...input, studyImages: undefined, studyCss: undefined, images: [], visualGoal: false,
      studyDigest: input.studyDigest ? shortenDigest(input.studyDigest, 1) : undefined,
      // A long page goes without comments and extra white space, so a change still sees all of it.
      changeMode: mode, changeRequest: text, changeHtml: item.html.length > refineHtmlLimit ? compactHtml(item.html) : item.html,
    };
    let key;
    let local;
    let fitting;
    if (cloud) {
      const words = dialogText(appLanguage());
      // Skipped when the project has "Always for this project" for this provider.
      const { response } = consentStep({ item, builder: builderId, localOnly: preferences.localOnly }) === 'skip' ? { response: 1 } : await dialog.showMessageBox(window, {
        type: 'warning', title: mode === 'ask' ? words.askTitle : words.changeTitle,
        message: (mode === 'ask' ? words.askMessage : words.changeMessage)(provider.name),
        detail: [
          words.consentDestination(new URL(provider.endpoint).host, cloudSettings.model),
          words.changeSends(text.length.toLocaleString('en-US'), Math.min(item.html.length, refineHtmlLimit).toLocaleString('en-US'), refineHtmlLimit.toLocaleString('en-US')),
          request.studyDigest ? words.changeStudy(request.studyDigest.length.toLocaleString('en-US')) : '',
          words.changeCharges,
          provider.notice && (builderId === 'cloud-openrouter' ? words.openRouterNotice : provider.notice),
          words.consentAlwaysNote(provider.name),
          '\n' + (text.length > 600 ? text.slice(0, 600) + '…' : text),
        ].filter(Boolean).join('\n'),
        buttons: [words.changeKeep, words.consentSend(provider.name), words.consentAlways], defaultId: 0, cancelId: 0, noLink: true,
      });
      if (response === 2) await approveCloud(item, builderId);
      if (response !== 1 && response !== 2) {
        await recordHistory(id, { type: mode, ok: false, canceled: true, stop: 'declined', builder: builderId, endedAt: now(), ...asked });
        const { item: fresh } = await queueBriefWork(() => findBrief(id));
        return { ...summarizeBrief(fresh ?? item), change: { stop: 'declined' } };
      }
      ({ result: key } = await safeStorage.decryptStringAsync(Buffer.from(cloudSettings.secret, 'base64')));
      fitting = cloudFit(builderId);
    } else {
      local = await localConnection(localSettings);
      fitting = await localFit(localSettings, local);
      // Plugin tools: only for a local or home-network AI, never for a cloud one.
      used.tooling = await pluginTooling(id, id, signal);
    }
    // The time you took to answer the consent question is not part of the step.
    const startedAt = now();
    const { request: fitted, fit } = fitFor(id, builderId, request, mode, fitting);
    const reply = cloud ? await changeWithCloudModel(fitted, builderId, cloudSettings.model, key, signal, fit) : await changeWithLocalModel(fitted, local, signal, fit, used.tooling);
    const tokens = usageFields(fit, reply);
    const tools = used.tooling?.calls;
    // A server that refused the tools answered without them: the window says so in one line.
    const pluginNote = used.tooling?.unsupported ? { pluginsUnsupported: true } : {};
    if (mode === 'ask') {
      // Just ask: the answer goes into the history as plain text (clipped there); nothing else is touched.
      return queueBriefWork(async () => {
        const { item: fresh, path: store } = await findBrief(id);
        if (!fresh) throw new Error('This project is no longer in your saved list.');
        appendHistory(fresh, { type: 'ask', ok: true, builder: builderId, startedAt, endedAt: now(), question: text, answer: reply, tools, ...tokens });
        await storeBrief(fresh, store);
        return { ...summarizeBrief(fresh), ...pluginNote };
      });
    }
    // Change it: the new page waits in the draft folder, photographed beside the page in use the same way Compare
    // photographs a version, and scored too when the project is comparable. A failed comparison or screenshot does
    // not lose the AI's work: the draft is then kept without a likeness or without pictures.
    const folder = draftHome(path, id);
    await rm(folder, { recursive: true, force: true });
    await mkdir(join(folder, 'new'), { recursive: true });
    await writeAtomically(join(folder, 'new', 'page.html'), reply);
    const active = activeVersionOf(item);
    let comparison;
    let oldLikeness;
    let widths = [];
    let target;
    try { target = comparableTarget(item); } catch {}
    if (target) {
      try {
        const progress = (value) => sendCompareProgress({ ...value, id });
        const before = await compareVersion({ item, store: path, n: active.n, html: item.html, signal, target: join(folder, 'old'), progress });
        const after = await compareVersion({ item, store: path, n: nextVersionNumber(item), html: reply, signal, target: join(folder, 'new'), progress });
        comparison = comparisonFields(after.result);
        oldLikeness = before.result.likeness;
        widths = Object.keys(after.shots).map(Number);
      } catch (error) {
        if (signal.aborted) throw error;
      }
    }
    if (!comparison) {
      for (const [side, html] of [['old', item.html], ['new', reply]]) {
        try {
          const into = join(folder, side);
          await mkdir(into, { recursive: true });
          const { shots } = await captureBuild(html, { BrowserWindow, session, signal, widths: [...studyWidths] });
          for (const [width, shot] of Object.entries(shots)) await writeAtomically(join(into, 'shot-' + width + '.png'), shot.buffer);
          if (side === 'new') widths = Object.keys(shots).map(Number);
        } catch (error) {
          if (signal.aborted) throw error;
        }
      }
    }
    const record = draftRecord({
      id: randomUUID(), request: text, builder: builderId, createdAt: now(), startedAt, endedAt: now(), base: active.n,
      widths, oldLikeness, newLikeness: comparison?.likeness, tools, ...tokens,
    });
    await writeAtomically(join(folder, 'draft.json'), JSON.stringify({ tool: 'TwinStudio waiting change', ...record, ...(comparison ? { comparison } : {}) }, null, 2) + '\n');
    return queueBriefWork(async () => {
      const { item: fresh, path: store } = await findBrief(id);
      if (!fresh) {
        await rm(folder, { recursive: true, force: true });
        throw new Error('This project is no longer in your saved list.');
      }
      fresh.draft = record;
      await storeBrief(fresh, store);
      return { ...summarizeBrief(fresh), ...pluginNote };
    });
  }
  // ── A Godot game on the project page and in the review panel (godot.mjs) ──
  // The folder of the version in use ('active') or of the waiting change ('draft') of a Godot game, by project id.
  async function godotFolderOf(id, side) {
    projectId(id);
    if (side !== 'active' && side !== 'draft') throw new Error(godotErrors.notGodot);
    const { item, path } = await queueBriefWork(() => findBrief(id));
    if (!item) throw new Error('This project is no longer in your saved list.');
    if (item.mode !== 'create' || !hasHtml(item)) throw new Error(godotErrors.notGodot);
    let folder;
    let engine;
    if (side === 'draft') {
      engine = draftRecord(item.draft)?.engine;
      if (!gameEngines.includes(engine)) throw new Error(godotErrors.notGodot);
      folder = siteFolder(join(draftHome(path, id), 'new'));
    } else {
      engine = gameEngineOf(item);
      if (!engine) throw new Error(godotErrors.notGodot);
      folder = versionSite(path, item, activeVersionOf(item).n);
    }
    if (!folder || !(await folderExists(folder))) throw new Error('That version is no longer on disk.');
    return { item, path, folder, engine };
  }
  // The card: the files with their sizes, and the Godot found now.
  handle('godot-project', async (id, side) => {
    const { folder, engine } = await godotFolderOf(id, side);
    // godot says whether the game's engine is found now (Godot, or for a Rust game the toolchain and the kit).
    if (engine === 'rust') {
      const [listing, rust] = await Promise.all([listGodotFiles(folder), findRust()]);
      return { ...listing, engine, godot: { found: rust.found === true } };
    }
    if (engine === 'unreal') {
      const [listing, unreal] = await Promise.all([listGodotFiles(folder), findUnreal()]);
      return { ...listing, engine, godot: { found: unreal.found === true, ...(unreal.engine?.version ? { version: unreal.engine.version } : {}) } };
    }
    if (engine === 'unity') {
      const [listing, unity] = await Promise.all([listGodotFiles(folder), findUnity()]);
      return { ...listing, engine, godot: { found: unity.found === true, ...(unity.version ? { version: unity.version } : {}) } };
    }
    const [listing, godot] = await Promise.all([listGodotFiles(folder), findGodot()]);
    return { ...listing, engine, godot: godot.found ? { found: true, ...(godot.version ? { version: godot.version } : {}) } : { found: false } };
  });
  // Play and Open in Godot: only the Godot found in Settings → Engines, only with --path of this project's version
  // folder, never while the project is building. The cache is rebuilt from the checked files every time: .godot is
  // deleted, the safety scan must pass, and Play imports the project headless first (as the check does). The game
  // keeps its user:// data in the project's own folder, never in the owner's real profile; the editor uses the
  // owner's own Godot settings.
  async function startGodot(id, side, editor) {
    const { path, folder, engine } = await godotFolderOf(id, side);
    if (engine === 'rust') {
      if (editor) throw new Error(godotErrors.notGodot);
      return startRust(id, path, folder);
    }
    if (engine === 'unreal') {
      if (editor) throw new Error(godotErrors.notGodot);
      return startUnreal(id, path, folder);
    }
    if (engine === 'unity') {
      if (editor) throw new Error(godotErrors.notGodot);
      return startUnity(id, path, folder);
    }
    if (busyProject(id)) throw new Error(godotErrors.busy);
    const godot = await findGodot();
    if (!godot.found) throw new Error(godotErrors.missing);
    await rm(join(folder, godotCache), { recursive: true, force: true });
    await removeDriverLeftovers(folder);
    const scan = await scanGodotProject(folder);
    if (scan.problems.length) throw new Error(godotErrors.unsafe + ' ' + problemText(scan.problems, 3).split(String.fromCharCode(10)).join(' '));
    if (!scan.project) throw new Error(godotErrors.noProject);
    // Godot starts from the project's godot-data folder, never from the game's own folder (see godotEnv).
    const data = await makeDataDir(join(projectFolder(path, id), 'godot-data'));
    // The window goes on the graphics card picked in Settings → Engines (Automatic: Godot's own choice).
    const gpu = godotGpuArgs(godotGpuIndex(await unrealAdapters(), engineSettingsNow().unrealAdapter),
      { compatibility: usesCompatibility(await readFile(join(folder, 'project.godot'), 'utf8').catch(() => '')) });
    // While the window is open the project counts as busy; it is free again when Godot closes.
    const opened = () => godotOpen.set(id, (godotOpen.get(id) ?? 0) + 1);
    const closed = () => { const left = (godotOpen.get(id) ?? 1) - 1; if (left > 0) godotOpen.set(id, left); else godotOpen.delete(id); };
    if (editor) return launchGodot({ program: godot.exe, args: ['-e', '--path', folder, ...gpu], cwd: data, env: godotEnv(process.env), onStart: opened, onExit: closed });
    const env = godotEnv(process.env, data);
    // The import reads every picture, sound, model and font with Godot's own readers, so it runs in the safety box.
    const importBox = sandboxed({ sandbox: await godotSandbox(), program: godot.console, args: ['--headless', '--path', folder, '--import'], folder, dataDir: data });
    const imported = await runGodot({ ...importBox, cwd: data, env, timeout: godotLimits.importTimeout });
    // Without the box nothing was imported, and Godot would import the files itself, unboxed, when the game opens.
    if (String(imported.output ?? '').split(/\r?\n/).some((line) => line.startsWith(sandboxMark))) throw new Error(godotErrors.sandbox);
    return launchGodot({ program: godot.exe, args: ['--path', folder, ...gpu], cwd: data, env, onStart: opened, onExit: closed });
  }
  // Play for a Rust game: the same safety scan as the check, a build in the safety box (TwinStudio's build files are
  // written for it and removed again), and the game itself in the safety box too, with its saves in the project's
  // rust-data folder. Rust is native code, so it never runs outside the box.
  async function startRust(id, path, folder) {
    if (busyProject(id)) throw new Error(rustErrors.busy);
    const rust = await findRust();
    if (!rust.found) throw new Error(rust.message ?? rustErrors.missing);
    const sandbox = await godotSandbox();
    if (!sandbox) throw new Error(rustErrors.sandbox);
    await removeBuildFiles(folder);
    const scan = await scanRustProject(folder);
    if (scan.problems.length) throw new Error(rustErrors.unsafe + ' ' + scan.problems.slice(0, 3).join('; '));
    if (!scan.main) throw new Error(rustErrors.noMain);
    // The game's saves stay in the project's rust-data folder; the build's own files (cargo's, the linker's temporary
    // files) go beside the short build folder, for the same 260-character reason.
    const data = await makeRustData(join(projectFolder(path, id), 'rust-data'));
    const buildData = await makeRustData(rustBuildDir(path, id) + '-data');
    let built;
    try { built = await buildRustGame({ folder, rust, sandbox, targetDir: rustBuildDir(path, id), dataDir: buildData, env: process.env }); }
    finally { await removeBuildFiles(folder).catch(() => {}); }
    if (!built.ok) throw new Error(rustErrors.build + ' ' + built.errors.split(String.fromCharCode(10)).slice(0, 2).join(' '));
    const opened = () => godotOpen.set(id, (godotOpen.get(id) ?? 0) + 1);
    const closed = () => { const left = (godotOpen.get(id) ?? 1) - 1; if (left > 0) godotOpen.set(id, left); else godotOpen.delete(id); };
    const program = await placeRustGame(built.exe);
    const box = boxedRust({ sandbox, program, args: [], read: [folder, dirname(program)], write: [data] });
    return launchGodot({ program: box.program, args: box.args, cwd: folder, env: gameEnv(process.env, data), onStart: opened, onExit: closed });
  }
  // Play for an Unreal game: the same safety scan as the check, a build of the Play work folder in the safety box,
  // and the game in its own window in the safety box too, on the graphics card picked in Settings → Engines
  // (Automatic: Unreal's own choice). Its saves stay in that work folder. The game is native code, so it never runs
  // outside the box.
  const playingUnreal = new Set();
  async function startUnreal(id, path, folder) {
    if (busyProject(id)) throw new Error(unrealErrors.busy);
    // One Play window per game: its work folder is in use while it runs, and a second build there would fail.
    if (playingUnreal.has(id)) throw new Error('Close the game or the Godot editor first, then try again.');
    const unreal = await findUnreal();
    if (!unreal.found) throw new Error(unreal.message ?? unrealErrors.missing);
    const sandbox = await godotSandbox();
    if (!sandbox) throw new Error(unrealErrors.sandbox);
    const scan = await scanUnrealProject(folder);
    if (scan.problems.length) throw new Error(unrealErrors.unsafe + ' ' + scan.problems.slice(0, 3).join('; '));
    if (!scan.gameMode) throw new Error(unrealErrors.noGameMode);
    const work = unrealWorkDir(path, id, 'play');
    playingUnreal.add(id);
    const opened = () => godotOpen.set(id, (godotOpen.get(id) ?? 0) + 1);
    const closed = () => { playingUnreal.delete(id); const left = (godotOpen.get(id) ?? 1) - 1; if (left > 0) godotOpen.set(id, left); else godotOpen.delete(id); };
    let launched = false;
    try {
      const project = await writeWorkProject(folder, work);
      const dataDir = await makeUnrealData(workData(work), unreal.msvc);
      const built = await buildUnrealGame({ project, unreal, sandbox, dataDir, env: process.env });
      if (!built.ok) throw new Error(unrealErrors.build + ' ' + built.errors.split(String.fromCharCode(10)).slice(0, 2).join(' '));
      const adapter = adapterIndex(await unrealAdapters(), engineSettingsNow().unrealAdapter);
      const box = boxedUnreal({ sandbox, program: unreal.editor, args: unrealGameArgs(project, { window: true, adapter }), write: [project, dataDir] });
      const result = await launchGodot({ program: box.program, args: box.args, cwd: project, env: unrealEnv(process.env, { unreal, dataDir }), onStart: opened, onExit: closed });
      launched = true;
      return result;
    } finally { if (!launched) playingUnreal.delete(id); }
  }
  // Play for a Unity game: the same safety scan as the check, the scripts compiled into the Play work folder's copy of
  // the empty player in the safety box, and the game in its own window in the safety box too, on the graphics card
  // picked in Settings → Engines (Automatic: Unity's own choice). Its saves (TwinSave) stay in that work folder.
  const playingUnity = new Set();
  async function startUnity(id, path, folder) {
    if (busyProject(id)) throw new Error(unityErrors.busy);
    // One Play window per game: its work folder is in use while it runs.
    if (playingUnity.has(id)) throw new Error('Close the game or the Godot editor first, then try again.');
    const unity = await findUnity();
    if (!unity.found) throw new Error(unity.message ?? unityErrors.missing);
    const sandbox = await godotSandbox();
    if (!sandbox) throw new Error(unityErrors.sandbox);
    const scan = await scanUnityProject(folder);
    if (scan.problems.length) throw new Error(unityErrors.unsafe + ' ' + scan.problems.slice(0, 3).join('; '));
    if (!scan.main) throw new Error(unityErrors.noMain);
    const work = unityWorkDir(path, id, 'play');
    playingUnity.add(id);
    const opened = () => godotOpen.set(id, (godotOpen.get(id) ?? 0) + 1);
    const closed = () => { playingUnity.delete(id); const left = (godotOpen.get(id) ?? 1) - 1; if (left > 0) godotOpen.set(id, left); else godotOpen.delete(id); };
    let launched = false;
    try {
      const template = await unityTemplate({ unity, folder: unityTemplates(), env: process.env });
      const built = await compileUnityGame({ folder, work, unity, sandbox, template, scripts: scan.scripts, env: process.env });
      if (!built.ok) throw new Error(unityErrors.build + ' ' + built.errors.split(String.fromCharCode(10)).slice(0, 2).join(' '));
      const adapter = adapterIndex(await plainAdapters(), engineSettingsNow().unrealAdapter);
      const box = boxedUnity({ sandbox, program: playerProgram(workPlayer(work)), args: unityGameArgs({ window: true, adapter, log: join(work, 'play.log') }), work });
      const result = await launchGodot({ program: box.program, args: box.args, cwd: work, env: unityEnv(process.env, { unity, work }), onStart: opened, onExit: closed });
      launched = true;
      return result;
    } finally { if (!launched) playingUnity.delete(id); }
  }
  handle('godot-play', (id, side) => startGodot(id, side, false));
  handle('godot-open', (id, side) => startGodot(id, side, true));
  // ── Ask for a change with a coding agent ──
  // Change it: the work folder is a copy of the version in use, in the project's draft (draft\new\site). The agent
  // edits it; TwinStudio checks the folder, photographs it beside the version in use, and the usual review decides:
  // Keep makes it the next version (the whole folder), Discard deletes it. Just ask: the agent reads a copy of the
  // version in use, read-only, and answers in words; the copy is deleted.
  async function changeWithAgent({ id, item, path, mode, text, builderId, model }) {
    const run = await prepareAgent(builderId, model ?? (item.builder === builderId ? item.agentModel : undefined));
    const asked = mode === 'ask' ? { question: text } : { request: text };
    const job = buildQueue.enter(id, mode, item.name);
    const { signal } = job.controller;
    let startedAt = now();
    try {
      try { await job.ready; } catch { throw new Error(changeCanceled); }
      if (!(await agentConsent(run, mode, text, gameEngineOf(item)))) {
        await recordHistory(id, { type: mode, ok: false, canceled: true, stop: 'declined', builder: builderId, model: run.model, endedAt: now(), ...asked });
        const { item: fresh } = await queueBriefWork(() => findBrief(id));
        return { ...summarizeBrief(fresh ?? item), change: { stop: 'declined' } };
      }
      // The time you took to answer the consent question is not part of the step.
      startedAt = now();
      try {
        return await runAgentChange({ id, item, path, mode, text, builderId, run, signal, startedAt });
      } catch (error) {
        const canceled = signal.aborted;
        await recordHistory(id, { type: mode, ok: false, canceled, builder: builderId, model: run.model, startedAt, endedAt: now(), message: canceled ? undefined : error.message, ...asked });
        if (canceled) throw new Error(changeCanceled);
        throw error;
      }
    } finally { buildQueue.leave(job); }
  }
  async function runAgentChange({ id, item, path, mode, text, builderId, run, signal, startedAt }) {
    // The brief and, for a website, its short study digest, as for a model change. Never pictures or screenshots.
    const input = await studyInput({ ...item, visualGoal: false }, path, true);
    const brief = modelBrief({ ...input, studyDigest: input.studyDigest ? shortenDigest(input.studyDigest, 1) : undefined, studyCss: undefined });
    // A Godot game is changed as a Godot game and checked with Godot afterwards (Godot must still be found); a Rust
    // game likewise with Rust.
    const engine = gameEngineOf(item);
    const godot = engine === 'godot' && mode === 'change' ? await findGodot() : undefined;
    if (godot && !godot.found) throw new Error(godotErrors.missing);
    const rust = engine === 'rust' && mode === 'change' ? await findRust() : undefined;
    if (rust && !rust.found) throw new Error(rust.message ?? rustErrors.missing);
    const unreal = engine === 'unreal' && mode === 'change' ? await findUnreal() : undefined;
    if (unreal && !unreal.found) throw new Error(unreal.message ?? unrealErrors.missing);
    const unity = engine === 'unity' && mode === 'change' ? await findUnity() : undefined;
    if (unity && !unity.found) throw new Error(unity.message ?? unityErrors.missing);
    if (mode === 'ask') {
      const work = join(projectFolder(path, id), 'agent-ask');
      try {
        await copyVersionTo(path, item, work);
        const files = usesGameFiles(engine) ? await placeGameFiles(path, item, work) : undefined;
        const { text: answer } = await execAgent(run, { mode: 'ask', cwd: work, brief, request: text, id, signal, engine, files });
        return await queueBriefWork(async () => {
          const { item: fresh, path: store } = await findBrief(id);
          if (!fresh) throw new Error('This project is no longer in your saved list.');
          appendHistory(fresh, { type: 'ask', ok: true, builder: builderId, model: run.model, startedAt, endedAt: now(), question: text, answer: answer || '…' });
          await storeBrief(fresh, store);
          return summarizeBrief(fresh);
        });
      } finally { await rm(work, { recursive: true, force: true }).catch(() => {}); }
    }
    const folder = draftHome(path, id);
    const site = siteFolder(join(folder, 'new'));
    await rm(folder, { recursive: true, force: true });
    try {
      await copyVersionTo(path, item, site);
      const files = usesGameFiles(engine) ? await placeGameFiles(path, item, site) : undefined;
      const before = await folderFingerprint(site);
      await execAgent(run, { mode: 'change', cwd: site, brief, request: text, id, signal, engine, files });
      let { tree, html } = await checkedFolder(site, engine);
      // A run that changed nothing gets no review: there would be nothing to keep.
      if (await folderFingerprint(site) === before) throw new Error(agentErrors.unchanged);
      const active = activeVersionOf(item);
      if (godot || rust || unreal || unity) {
        // A game: checked with its engine (and fixed up to three times), then reviewed as a card, not screenshots.
        const check = godot
          ? await checkWithGodot({ id, run, cwd: site, brief, signal, program: godot.console, record: (entry) => recordHistory(id, entry), files })
          : rust
            ? await checkWithRust({ id, run, cwd: site, brief, signal, rust, record: (entry) => recordHistory(id, entry), files, buildDir: rustBuildDir(path, id) })
            : unreal
              ? await checkWithUnreal({ id, run, cwd: site, brief, signal, unreal, record: (entry) => recordHistory(id, entry), work: unrealWorkDir(path, id, 'check') })
              : await checkWithUnity({ id, run, cwd: site, brief, signal, unity, record: (entry) => recordHistory(id, entry), work: unityWorkDir(path, id, 'check') });
        const wishes = await takeWishList(site);
        ({ tree, html } = await checkedFolder(site, engine));
        await writeAtomically(join(folder, 'new', 'page.html'), html);
        const record = draftRecord({
          id: randomUUID(), request: text, builder: builderId, createdAt: now(), startedAt, endedAt: now(), base: active.n,
          widths: [], tree: true, files: tree.files, bytes: tree.bytes, model: run.model, engine, [engine]: godotCheckRecord(check),
        });
        await writeAtomically(join(folder, 'draft.json'), JSON.stringify({ tool: 'TwinStudio waiting change', ...record }, null, 2) + '\n');
        return await queueBriefWork(async () => {
          const { item: fresh, path: store } = await findBrief(id);
          if (!fresh) throw new Error('This project is no longer in your saved list.');
          fresh.draft = record;
          if (wishes.length) fresh.wishList = wishes;
          await storeBrief(fresh, store);
          return summarizeBrief(fresh);
        });
      }
      await writeAtomically(join(folder, 'new', 'page.html'), html);
      const oldSite = isTreeVersion(active) ? versionSite(path, item, active.n) : undefined;
      let comparison;
      let oldLikeness;
      let widths = [];
      let target;
      try { target = comparableTarget(item); } catch {}
      if (target) {
        try {
          const progress = (value) => sendCompareProgress({ ...value, id });
          const before = await compareVersion({ item, store: path, n: active.n, html: item.html, site: oldSite, signal, target: join(folder, 'old'), progress });
          const after = await compareVersion({ item, store: path, n: nextVersionNumber(item), html, site, signal, target: join(folder, 'new'), progress });
          comparison = comparisonFields(after.result);
          oldLikeness = before.result.likeness;
          widths = Object.keys(after.shots).map(Number);
        } catch (error) {
          if (signal.aborted) throw error;
        }
      }
      if (!comparison) {
        for (const [side, page, root] of [['old', item.html, oldSite], ['new', html, site]]) {
          try {
            const into = join(folder, side);
            await mkdir(into, { recursive: true });
            const { shots } = await shootBuild(page, root, { BrowserWindow, session, signal, widths: [...studyWidths] });
            for (const [width, shot] of Object.entries(shots)) await writeAtomically(join(into, 'shot-' + width + '.png'), shot.buffer);
            if (side === 'new') widths = Object.keys(shots).map(Number);
          } catch (error) {
            if (signal.aborted) throw error;
          }
        }
      }
      const record = draftRecord({
        id: randomUUID(), request: text, builder: builderId, createdAt: now(), startedAt, endedAt: now(), base: active.n,
        widths, oldLikeness, newLikeness: comparison?.likeness, tree: true, files: tree.files, bytes: tree.bytes, model: run.model,
      });
      await writeAtomically(join(folder, 'draft.json'), JSON.stringify({ tool: 'TwinStudio waiting change', ...record, ...(comparison ? { comparison } : {}) }, null, 2) + '\n');
      return await queueBriefWork(async () => {
        const { item: fresh, path: store } = await findBrief(id);
        if (!fresh) throw new Error('This project is no longer in your saved list.');
        fresh.draft = record;
        await storeBrief(fresh, store);
        return summarizeBrief(fresh);
      });
    } catch (error) {
      await rm(folder, { recursive: true, force: true }).catch(() => {});
      throw error;
    }
  }
  // The comparison fields a kept change takes onto its version entry, from draft.json.
  const keptComparison = (value) => {
    if (!value || typeof value !== 'object' || !Number.isFinite(value.likeness)) return {};
    const fields = {};
    for (const key of ['likeness', 'visual', 'structure', 'mode', 'pictures', 'widths', 'differences', 'compared']) if (value[key] !== undefined) fields[key] = value[key];
    return fields;
  };
  // Keep: the draft becomes the next version and the one in use, and the change goes into What happened. The page
  // that was in use is written to its own version folder first if only the brief held it, so Undo can return to it.
  handle('keep-draft', (id) => queueBriefWork(async () => {
    projectId(id);
    if (busyProject(id)) throw new Error('Another build or comparison is still running.');
    if (godotBusy(id)) throw new Error('Close the game or the Godot editor first, then try again.');
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    const record = draftRecord(item.draft);
    if (!record || !hasHtml(item)) throw new Error(noDraft);
    const folder = draftHome(path, id);
    const saved = await readDraft(folder, record.id);
    const html = await readLimited(join(folder, 'new', 'page.html'), 4 * 1024 * 1024).then((buffer) => buffer.toString('utf8'), () => '');
    if (!saved || !html) throw new Error(draftMissing);
    if (record.tree && !(await folderExists(siteFolder(join(folder, 'new'))))) throw new Error(draftMissing);
    const home = pagesHome(path, item);
    item.versions = versionsOf(item);
    const current = activeVersionOf(item);
    const currentPage = join(versionFolder(home, current.n), 'page.html');
    if (!(await readLimited(currentPage, 4 * 1024 * 1024).then(() => true, () => false))) {
      await mkdir(dirname(currentPage), { recursive: true });
      await writeAtomically(currentPage, item.html);
    }
    const n = nextVersionNumber(item);
    await rm(versionFolder(home, n), { recursive: true, force: true });
    await moveFolder(join(folder, 'new'), versionFolder(home, n));
    // A coding agent's change keeps its whole folder (versions\<n>\site) and says so on the version entry.
    const tree = record.tree ? { tree: true, files: record.files, bytes: record.bytes, ...(gameEngines.includes(record.engine) ? { engine: record.engine, ...(record[record.engine] ? { [record.engine]: record[record.engine] } : {}) } : {}) } : {};
    const dropped = addVersion(item, { n, builder: record.builder ?? item.builder, createdAt: now(), ...tree, ...(record.model ? { model: record.model } : {}), ...keptComparison(saved.comparison) }, [current.n]);
    Object.assign(item, { html: applyPreviewPolicy(html), activeVersion: n });
    appendHistory(item, {
      type: 'change', ok: true, kept: true, version: n, request: record.request, builder: record.builder, model: record.model, files: record.files, startedAt: record.startedAt, endedAt: record.endedAt,
      likeness: record.newLikeness, tokensIn: record.tokensIn, tokensOut: record.tokensOut, estimated: record.estimated, tools: record.tools,
    });
    delete item.draft;
    await storeBrief(item, path);
    for (const old of dropped) await rm(versionFolder(home, old), { recursive: true, force: true });
    await rm(folder, { recursive: true, force: true });
    return summarizeBrief(item);
  }));
  // Discard: the draft and its folder are deleted; the step stays in What happened, since the AI did the work.
  handle('discard-draft', (id) => queueBriefWork(async () => {
    projectId(id);
    if (busyProject(id)) throw new Error('Another build or comparison is still running.');
    if (godotBusy(id)) throw new Error('Close the game or the Godot editor first, then try again.');
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    if (item.draft !== undefined) {
      const record = draftRecord(item.draft);
      if (record) {
        appendHistory(item, {
          type: 'change', ok: true, kept: false, request: record.request, builder: record.builder, model: record.model, files: record.files, startedAt: record.startedAt, endedAt: record.endedAt,
          tokensIn: record.tokensIn, tokensOut: record.tokensOut, estimated: record.estimated, tools: record.tools,
        });
      }
      delete item.draft;
      await storeBrief(item, path);
    }
    await rm(draftHome(path, id), { recursive: true, force: true });
    return summarizeBrief(item);
  }));
  // The waiting change, opened like Open preview, without keeping it.
  async function draftPage(id) {
    projectId(id);
    const { item, path } = await queueBriefWork(() => findBrief(id));
    if (!draftRecord(item?.draft)) throw new Error(noDraft);
    return { item, folder: draftHome(path, id) };
  }
  handle('preview-draft', async (id) => {
    const { item, folder } = await draftPage(id);
    if (gameEngines.includes(draftRecord(item.draft)?.engine)) throw new Error(godotErrors.noPreview);
    if (draftRecord(item.draft)?.tree) {
      const site = siteFolder(join(folder, 'new'));
      if (!(await folderExists(site))) throw new Error(draftMissing);
      return openSitePreview(site);
    }
    const html = await readLimited(join(folder, 'new', 'page.html'), 4 * 1024 * 1024).then((buffer) => buffer.toString('utf8'), () => '');
    if (!html) throw new Error(draftMissing);
    await openPreview(html);
  });
  // A screenshot of the waiting change ('new') or of the page in use beside it ('old'), at 1440, 768 or 390 px.
  handle('draft-image', async (id, side, width) => {
    if (!isDraftSide(side) || !studyWidths.includes(width)) throw new Error(noDraft);
    const { folder } = await draftPage(id);
    let buffer;
    try { buffer = await readLimited(join(folder, side, 'shot-' + width + '.png'), 32 * 1024 * 1024); }
    catch { throw new Error(draftMissing); }
    if (!isPng(buffer)) throw new Error('This study screenshot is damaged.');
    return 'data:image/png;base64,' + buffer.toString('base64');
  });
  // Makes a saved version the active one: preview and export use it from then on.
  handle('use-version', (id, n) => queueBriefWork(async () => {
    if (!isVersionNumber(n)) throw new Error('That version is no longer on disk.');
    if (busyProject(id)) throw new Error('Another build or comparison is still running.');
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    // A waiting change was made to the version in use; switching under it would keep it on the wrong version.
    if (draftRecord(item.draft)) throw new Error('Keep or discard the waiting change before using another version.');
    const home = pagesHome(path, item);
    if (!hasHtml(item) || !versionsOf(item).some((entry) => entry.n === n)) throw new Error('That version is no longer on disk.');
    const current = activeVersionOf(item);
    if (current.n === n) return summarizeBrief(item);
    if (!home) throw new Error('That version is no longer on disk.');
    const html = await versionPage(home, n);
    // A folder version needs its folder: Undo and Use bring back the whole folder, not only its page.
    if (isTreeVersion(versionsOf(item).find((entry) => entry.n === n)) && !(await folderExists(siteFolder(versionFolder(home, n))))) throw new Error('That version is no longer on disk.');
    const currentPage = join(versionFolder(home, current.n), 'page.html');
    if (!(await readLimited(currentPage, 4 * 1024 * 1024).then(() => true, () => false))) {
      await mkdir(dirname(currentPage), { recursive: true });
      await writeAtomically(currentPage, item.html);
    }
    Object.assign(item, { versions: versionsOf(item), html, activeVersion: n });
    appendHistory(item, { type: 'version', ok: true, version: n, from: current.n, endedAt: now() });
    await storeBrief(item, path);
    return summarizeBrief(item);
  }));
  // Pin or unpin a version. A pinned version is never removed by the ten-version limit and survives studying the
  // site again; Delete project still removes it. Its page is written to its folder first if only the brief held it.
  handle('pin-version', (id, n, pinned) => queueBriefWork(async () => {
    if (!isVersionNumber(n) || typeof pinned !== 'boolean') throw new Error('That version is no longer on disk.');
    if (busyProject(id)) throw new Error('Another build or comparison is still running.');
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    const home = versionsHome(path, item);
    const versions = versionsOf(item);
    const active = activeVersionOf(item);
    if (!home || !hasHtml(item) || !versions.some((entry) => entry.n === n)) throw new Error('That version is no longer on disk.');
    if (pinned) {
      const page = join(versionFolder(home, n), 'page.html');
      if (!(await readLimited(page, 4 * 1024 * 1024).then(() => true, () => false))) {
        if (active.n !== n) throw new Error('That version is no longer on disk.');
        await mkdir(dirname(page), { recursive: true });
        await writeAtomically(page, item.html);
      }
    }
    item.versions = versions.map((entry) => {
      if (entry.n !== n) return entry;
      const { pinned: _old, ...rest } = entry;
      return pinned ? { ...rest, pinned: true } : rest;
    });
    item.activeVersion = active.n;
    await storeBrief(item, path);
    return summarizeBrief(item);
  }));
  // The files of every pinned version in every project list, for Settings → Builds.
  handle('pinned-size', async () => {
    let bytes = 0;
    let count = 0;
    const seen = new Set();
    for (const store of projectDatabases()) {
      let list;
      try { list = await briefs(store); } catch { continue; }
      for (const item of list) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        const home = versionsHome(store, item);
        if (!home) continue;
        for (const entry of versionsOf(item)) {
          if (entry.pinned !== true) continue;
          count++;
          bytes += await folderSize(versionFolder(home, entry.n));
        }
      }
    }
    return { bytes, count };
  });
  // A screenshot of a compared version, found by project id and version number in the app's own folders.
  handle('version-image', async (id, n, width) => {
    if (typeof id !== 'string' || !isVersionNumber(n) || !studyWidths.includes(width)) throw new Error('That version is no longer on disk.');
    const { item, path } = await queueBriefWork(() => findBrief(id));
    const home = item ? versionsHome(path, item) : undefined;
    if (!item || !home || !versionsOf(item).some((entry) => entry.n === n)) throw new Error('That version is no longer on disk.');
    let buffer;
    try { buffer = await readLimited(join(versionFolder(home, n), 'shot-' + width + '.png'), 32 * 1024 * 1024); }
    catch { throw new Error('That version is no longer on disk.'); }
    if (!isPng(buffer)) throw new Error('This study screenshot is damaged.');
    return 'data:image/png;base64,' + buffer.toString('base64');
  });
  // One of an App or Game project's own pictures, by its place among the attachments. Only a picture issued by
  // attach-images in this session is read.
  handle('project-picture', async (id, n) => {
    if (typeof id !== 'string' || !Number.isInteger(n) || n < 1 || n > 8) throw new Error(picturesMissing);
    const { item } = await queueBriefWork(() => findBrief(id));
    const picture = pictureProject(item) ? await readPicture(item.images[n - 1]) : undefined;
    if (!picture) throw new Error(picturesMissing);
    return 'data:' + picture.mime + ';base64,' + picture.buffer.toString('base64');
  });
  handle('save-feedback', async (feedback) => {
    const type = { bug: 'Bug report', feature: 'Feature request' }[feedback?.type];
    const title = typeof feedback?.title === 'string' ? feedback.title.trim() : '';
    const details = typeof feedback?.details === 'string' ? feedback.details.trim() : '';
    if (!['bug', 'feature'].includes(feedback?.type) || !title || title.length > 120 || !details || details.length > 6000) throw new Error('Enter a title and details.');
    const result = await dialog.showSaveDialog(window, { defaultPath: 'twinstudio-' + feedback.type + '.txt', filters: [{ name: dialogText(appLanguage()).filterText, extensions: ['txt'] }] });
    if (result.canceled) return false;
    await writeFile(result.filePath, ['TwinStudio ' + type, 'Build: ' + app.getVersion(), '', title, '', details, ''].join('\n'));
    return true;
  });
  // Feedback through GitHub (release-info.mjs): the browser opens GitHub's form with the report filled in; the owner
  // submits it there. Details too long for the link go to the clipboard instead, and the answer says so.
  handle('feedback-github', async (feedback) => {
    const title = typeof feedback?.title === 'string' ? feedback.title.trim() : '';
    const details = typeof feedback?.details === 'string' ? feedback.details.trim() : '';
    if (!['bug', 'feature'].includes(feedback?.type) || !title || title.length > 120 || !details || details.length > 6000) throw new Error('Enter a title and details.');
    if (!isRepo(githubRepo)) throw new Error('Feedback on GitHub is not available in this copy of TwinStudio.');
    const link = issueLink({ repo: githubRepo, type: feedback.type, title, details, version: app.getVersion(), system: 'Windows ' + osRelease() + ' (' + process.arch + '), language ' + appLanguage() });
    if (link.cut) clipboard.writeText(details);
    await shell.openExternal(link.url);
    return { cut: link.cut };
  });
  // What the window needs for Help → Feedback and the update card.
  handle('release-info', () => ({ published: isRepo(githubRepo), version: app.getVersion(), updateCheck: preferences.updateCheck }));
  // Look for a newer version: { status: 'newer', version, name, notes } | { status: 'current' } | { status: 'failed' }
  // | { status: 'unpublished' }. automatic: true is the startup check, which runs only while Updates is 'on'.
  // The release page found is kept here; open-release opens only that page.
  let foundRelease;
  let updateRun;
  handle('check-update', async (automatic) => {
    if (automatic !== undefined && typeof automatic !== 'boolean') throw new Error('Invalid update check.');
    if (!isRepo(githubRepo)) return { status: 'unpublished', current: app.getVersion() };
    if (automatic && preferences.updateCheck !== 'on') return { status: 'off', current: app.getVersion() };
    updateRun ??= latestRelease({ repo: githubRepo, current: app.getVersion() }).finally(() => { updateRun = undefined; });
    try {
      const found = await updateRun;
      foundRelease = found;
      if (!found) return { status: 'current', current: app.getVersion() };
      return { status: 'newer', current: app.getVersion(), version: found.version, name: found.name, notes: found.notes };
    } catch { return { status: 'failed', current: app.getVersion() }; }
  });
  handle('open-release', async () => {
    if (!foundRelease || !isReleasePage(githubRepo, foundRelease.url)) throw new Error('Look for updates first.');
    await shell.openExternal(foundRelease.url);
    return true;
  });
  handle('builder-available', () => localBuilders.length > 0);
  async function generated(id) {
    const { item } = await findBrief(id);
    if (!item || !hasHtml(item)) throw new Error('This brief has no generated project.');
    // The file may come from anywhere, so the policy is applied again here and not only when the page was built.
    return { ...item, html: applyPreviewPolicy(item.html) };
  }
  // A project whose version in use is a folder of files: that version's folder, or undefined for a single page.
  async function activeSiteOf(id) {
    const { item, path } = await findBrief(id);
    if (!item || !hasHtml(item) || !activeTree(item)) return undefined;
    const site = versionSite(path, item, activeVersionOf(item).n);
    if (!site || !(await folderExists(site))) throw new Error('That version is no longer on disk.');
    return { item, site };
  }
  handle('preview-project', async (id) => {
    const tree = await activeSiteOf(id);
    if (tree && gameEngineOf(tree.item)) throw new Error(godotErrors.noPreview);
    if (tree) return openSitePreview(tree.site);
    return openPreview((await generated(id)).html);
  });
  // A folder of files in the same sandboxed preview, through TwinStudio's own scheme: relative CSS, scripts and
  // pictures load from that folder only, links between its pages work, and nothing else loads (no network, no
  // WebRTC, no permissions). The folder's token is given back when the window closes.
  const siteSessions = new WeakSet();
  const downloadBlocked = new WeakSet();
  async function openSitePreview(folder) {
    const token = sites.add(folder);
    const prefix = siteScheme + '://' + token + '/';
    const preview = new BrowserWindow({
      parent: window, title: dialogText(appLanguage()).previewTitle, width: 960, height: 720,
      autoHideMenuBar: true,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, partition: 'twinstudio-preview' },
    });
    preview.on?.('closed', () => sites.remove(token));
    preview.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    preview.webContents.on('will-navigate', (event, url) => { if (!String(url).startsWith(prefix)) event.preventDefault(); });
    preview.webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
    const ses = preview.webContents.session;
    ses.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
    ses.setPermissionCheckHandler(() => false);
    if (!siteSessions.has(ses)) {
      siteSessions.add(ses);
      // A page can start a download without navigating (<a download>); a preview never saves anything.
      ses.on?.('will-download', (event) => event.preventDefault());
      ses.protocol?.handle?.(siteScheme, (request) => sites.respond(request));
    }
    ses.webRequest.onBeforeRequest(({ url }, answer) => answer({ cancel: !(url.startsWith('data:') || sites.allows(url)) }));
    await preview.loadURL(prefix + 'index.html');
  }
  // A page in a sandboxed window that can load nothing but itself: the project's page, or a waiting change.
  async function openPreview(html) {
    const preview = new BrowserWindow({
      parent: window, title: dialogText(appLanguage()).previewTitle, width: 960, height: 720,
      autoHideMenuBar: true,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, partition: 'twinstudio-preview' },
    });
    preview.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    preview.webContents.on('will-navigate', (event) => event.preventDefault());
    preview.webContents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
    const session = preview.webContents.session;
    session.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
    session.setPermissionCheckHandler(() => false);
    if (!downloadBlocked.has(session)) { downloadBlocked.add(session); session.on?.('will-download', (event) => event.preventDefault()); }
    session.webRequest.onBeforeRequest(({ url }, answer) => answer({ cancel: !(url.startsWith('data:') || sites.allows(url)) }));
    await preview.loadURL('data:text/html;charset=utf-8;base64,' + Buffer.from(applyPreviewPolicy(html)).toString('base64'));
  }
  // Export: a single page is saved as one .html file; a folder of files is copied whole into a new folder named
  // after the project, inside the folder you choose (links, node_modules and .git are left out).
  handle('export-project', async (id) => {
    const tree = await activeSiteOf(id);
    if (tree) {
      const result = await dialog.showOpenDialog(window, { properties: ['openDirectory', 'createDirectory'] });
      if (result.canceled || !result.filePaths[0]) return false;
      const name = exportName(tree.item.name);
      let target = join(result.filePaths[0], name);
      for (let n = 2; n < 1000 && await stat(target).then(() => true, () => false); n++) target = join(result.filePaths[0], name + ' (' + n + ')');
      await copyTree(tree.site, target);
      return 'folder';
    }
    const item = await generated(id);
    const result = await dialog.showSaveDialog(window, { defaultPath: 'index.html', filters: [{ name: dialogText(appLanguage()).filterHtml, extensions: ['html'] }] });
    if (!result.canceled) await writeFile(result.filePath, item.html);
    return !result.canceled;
  });
  // Rename, in place on the project page. Not while a build, refinement or comparison of the project runs, because
  // that work saves its own copy of the brief when it ends.
  handle('rename-project', (id, name) => queueBriefWork(async () => {
    const text = typeof name === 'string' ? name.trim() : '';
    if (!text || text.length > 100) throw new Error('Enter a project name of up to 100 characters.');
    if (busyProject(id)) throw new Error('Another build or comparison is still running.');
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    item.name = text;
    await storeBrief(item, path);
    return summarizeBrief(item);
  }));
  // Duplicate: a new project in the same list with the brief and the page in use (see duplicateBrief). The name is
  // the window's "<name> copy" in its language, or that in English.
  handle('duplicate-project', (id, name) => queueBriefWork(async () => {
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    const given = typeof name === 'string' ? name.trim().slice(0, 100) : '';
    const copy = duplicateBrief(item, { id: randomUUID(), name: given || (item.name.slice(0, 95) + ' copy'), now: now() });
    // A folder version is copied whole, as the copy's version 1.
    if (hasHtml(item) && activeTree(item)) {
      const from = versionSite(path, item, activeVersionOf(item).n);
      const folder = versionFolder(pagesHome(path, copy), 1);
      if (!from || !(await folderExists(from))) throw new Error('That version is no longer on disk.');
      await copyTree(from, siteFolder(folder));
      await writeAtomically(join(folder, 'page.html'), copy.html);
    }
    await storeBrief(copy, path);
    return summarizeBrief(copy);
  }));
  // ── Settings → Safety, on the project page ──
  // answer-questions(id, answers): the owner's answers to the builder's questions (see checkAnswers in safety.mjs:
  // null lets the AI decide everything; otherwise one entry per question, a choice's index or null). They go into
  // What happened and into the build request, and the build continues through the normal build queue. A cloud
  // build does not ask for consent again: the question that came before the questions covered the build too.
  handle('answer-questions', async (id, answers) => {
    projectId(id);
    const { item, path, record } = await queueBriefWork(async () => {
      const { item: found, path: store } = await findBrief(id);
      if (!found) throw new Error('This project is no longer in your saved list.');
      const waiting = questionsRecord(found.pendingQuestions);
      if (!waiting || hasHtml(found) || found.mode !== 'create') throw new Error('There are no questions waiting for this project.');
      if (busyProject(id)) throw new Error('This project is already building or waiting to build.');
      const answered = checkAnswers(waiting, answers);
      appendHistory(found, {
        type: 'questions', ok: true, builder: waiting.builder, startedAt: waiting.startedAt, endedAt: waiting.endedAt,
        tokensIn: waiting.tokensIn, tokensOut: waiting.tokensOut, estimated: waiting.estimated, qa: answered.qa, decided: answered.decided,
      });
      found.ownerAnswers = answered.lines;
      delete found.pendingQuestions;
      await storeBrief(found, store);
      return { item: found, path: store, record: waiting };
    });
    return generateSavedBrief(item, path, undefined, { consented: record.consented === true && record.builder === item.builder });
  });
  // project-safety(id, { questions, autoMode }): the project's own Builder's questions ('ask', 'decide' or
  // 'default') and Auto mode (true, false or 'default'). Allowed while a build runs: it takes them from the saved brief.
  handle('project-safety', (id, value) => queueBriefWork(async () => {
    projectId(id);
    const changes = checkProjectSafety(value);
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    applyProjectSafety(item, changes);
    await storeBrief(item, path);
    return summarizeBrief(item);
  }));
  // Take back "Always for this project": the project asks before every cloud request again.
  handle('revoke-cloud-approval', (id) => queueBriefWork(async () => {
    projectId(id);
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    if (item.cloudApproved !== undefined) {
      delete item.cloudApproved;
      await storeBrief(item, path);
    }
    return summarizeBrief(item);
  }));
  // Settings → Safety → Take all back: every project in every project list asks again, after a native confirmation.
  // A list that cannot be read is passed over and left unchanged.
  async function approvedCount() {
    const seen = new Set();
    for (const store of projectDatabases()) {
      let list;
      try { list = await briefs(store); } catch { continue; }
      for (const item of list) if (cloudApproval(item.cloudApproved)) seen.add(item.id);
    }
    return seen.size;
  }
  handle('revoke-all-cloud-approvals', async () => {
    const count = await approvedCount();
    if (!count) return { count: 0 };
    const words = dialogText(appLanguage());
    const { response } = await dialog.showMessageBox(window, {
      type: 'question', title: words.revokeTitle, message: words.revokeMessage(count.toLocaleString('en-US')), detail: words.revokeDetail,
      buttons: [words.revokeKeep, words.revokeConfirm], defaultId: 0, cancelId: 0, noLink: true,
    });
    if (response !== 1) return { count: 0, canceled: true };
    const revoked = await queueBriefWork(async () => {
      const ids = new Set();
      for (const store of projectDatabases()) {
        let list;
        try { list = await readStore(store); } catch { continue; }
        let changed = false;
        for (const entry of list) {
          if (!validBrief(entry) || entry.cloudApproved === undefined) continue;
          delete entry.cloudApproved;
          ids.add(entry.id);
          changed = true;
        }
        if (changed) await writeStore(list, store);
      }
      return ids.size;
    });
    return { count: revoked };
  });

  // ── Settings → Plugins (plugins.mjs) ──
  // MCP servers by command or by address. A connection starts on first need and is reused; a command plugin
  // starts only after the owner confirmed its exact command line in a native dialog (stored as a hash, asked again
  // when it changes). Their tools are offered only to a local or home-network AI, in the workbench's Ask the AI and
  // in Ask for a change, and every call is approved first on a card in the window ('plugin-approval'), unless the
  // project has "Always allow this plugin" for it. Auto mode never skips that question.
  const pluginRecord = (name) => (typeof name === 'string' ? preferences.plugins.list.find((entry) => entry.name === name) : undefined);
  const pluginMissing = 'This plugin is no longer in your list.';
  const savePlugins = (list, confirmedCommands = preferences.plugins.confirmedCommands) => persistPreferences({ ...preferences, plugins: pluginSettings({ list, confirmedCommands }) });
  async function confirmPluginCommand(record) {
    const words = dialogText(appLanguage());
    const { response } = await dialog.showMessageBox(window, {
      type: 'warning', title: words.pluginTitle, message: words.pluginMessage(record.name), detail: words.pluginDetail(commandLine(record), record.cwd),
      buttons: [words.pluginKeep, words.pluginStart], defaultId: 0, cancelId: 0, noLink: true,
    });
    if (response !== 1) return false;
    await queueBriefWork(async () => {
      const current = pluginRecord(record.name);
      if (!current || commandHash(current) !== commandHash(record)) return;
      await savePlugins(preferences.plugins.list, { ...preferences.plugins.confirmedCommands, [record.name]: commandHash(record) });
    });
    return true;
  }
  const sendWindow = (channel, value) => { if (window && !window.isDestroyed?.()) window.webContents.send(channel, value); };
  const pluginManager = createPluginManager({
    list: () => preferences.plugins.list,
    confirmed: (record) => isCommandConfirmed(record, preferences.plugins.confirmedCommands),
    confirm: confirmPluginCommand,
    reveal: async (pair) => (pair.secret ? (await safeStorage.decryptStringAsync(Buffer.from(pair.secret, 'base64'))).result : pair.value ?? ''),
    onStatus: (name, status) => sendWindow('plugin-status', { name, status }),
  });
  // Every plugin program stops with TwinStudio.
  app.on('before-quit', () => pluginManager.stopAll());
  const approvals = createApprovals({ send: sendWindow, newId: randomUUID });
  // The approval for one tool call. where: the project id, or 'workbench' (no project: Allow once or Deny only).
  function pluginApprover(where, projectId) {
    return async ({ plugin, tool, args, signal }) => {
      if (projectId) {
        const { item } = await queueBriefWork(() => findBrief(projectId));
        if (isPluginApproved(item, plugin)) return 'skip';
      }
      const choice = await approvals.ask({ where, plugin, tool, args, always: Boolean(projectId), signal });
      if (choice === 'always' && projectId) {
        await queueBriefWork(async () => {
          const { item, path } = await findBrief(projectId);
          if (!item) return;
          await recordApproval(item.id, 'plugin', plugin);
          addPluginApproval(item, plugin, now());
          await storeBrief(item, path);
        });
      }
      return choice;
    };
  }
  // The tooling for one request to a local or home-network AI, or undefined when no plugin that is on offers a tool.
  async function pluginTooling(where, projectId, signal) {
    const records = preferences.plugins.list.filter((entry) => entry.enabled);
    if (!records.length || signal?.aborted) return undefined;
    const prepared = await prepareTools(pluginManager, records);
    if (!prepared.tools.length) return undefined;
    return createToolRun({ manager: pluginManager, prepared, approve: pluginApprover(where, projectId === 'workbench' ? undefined : projectId) });
  }
  const pluginsState = () => ({ list: preferences.plugins.list.map((record) => publicPlugin(record, pluginManager.status(record.name))) });
  handle('plugins-list', () => pluginsState());
  // plugin-save(value, editing): a new plugin, or the one named editing changed. Values whose names look secret are
  // stored encrypted. A change stops the running connection; a changed command asks for confirmation again.
  handle('plugin-save', (value, editing) => queueBriefWork(async () => {
    if (editing !== undefined && !pluginRecord(editing)) throw new Error(pluginMissing);
    const list = preferences.plugins.list;
    if (editing === undefined && list.length >= pluginLimit) throw new Error('You can keep at most 32 plugins.');
    const checked = checkPlugin(value, list, editing);
    const needsKey = [...(checked.env ?? []), ...(checked.headers ?? [])].some((pair) => pair.value && looksSecret(pair.name));
    if (needsKey && !(await safeStorage.isAsyncEncryptionAvailable())) throw new Error('Secure credential storage is unavailable.');
    const encrypt = (text) => safeStorage.encryptStringAsync(text);
    const record = checked.kind === 'command' ? { ...checked, env: await sealPairs(checked.env, encrypt) } : { ...checked, headers: await sealPairs(checked.headers, encrypt) };
    const confirmedCommands = { ...preferences.plugins.confirmedCommands };
    if (editing !== undefined) {
      pluginManager.remove(editing);
      if (editing !== record.name) {
        if (confirmedCommands[editing]) confirmedCommands[record.name] = confirmedCommands[editing];
        delete confirmedCommands[editing];
      }
    }
    await savePlugins(editing === undefined ? [...list, record] : list.map((entry) => (entry.name === editing ? record : entry)), confirmedCommands);
    return pluginsState();
  }));
  handle('plugin-remove', (name) => queueBriefWork(async () => {
    if (!pluginRecord(name)) throw new Error(pluginMissing);
    pluginManager.remove(name);
    const { [name]: _gone, ...confirmedCommands } = preferences.plugins.confirmedCommands;
    await savePlugins(preferences.plugins.list.filter((entry) => entry.name !== name), confirmedCommands);
    return pluginsState();
  }));
  // On or off. Turning a plugin off stops its program.
  handle('plugin-enable', (name, enabled) => queueBriefWork(async () => {
    if (!pluginRecord(name)) throw new Error(pluginMissing);
    if (typeof enabled !== 'boolean') throw new Error('Choose whether the plugin is on.');
    if (!enabled) pluginManager.stop(name);
    await savePlugins(preferences.plugins.list.map((entry) => (entry.name === name ? { ...entry, enabled } : entry)));
    return pluginsState();
  }));
  // Test: start (after the confirmation, for a command), initialize and tools/list. Also for a plugin that is off.
  handle('plugin-test', async (name) => {
    if (!pluginRecord(name)) throw new Error(pluginMissing);
    const tools = await pluginManager.test(name);
    return { tools, ...pluginsState() };
  });
  // Import: the MCP servers set up for Claude Code (%USERPROFILE%\.claude.json: mcpServers and projects[*].mcpServers)
  // and Codex (%USERPROFILE%\.codex\config.toml: [mcp_servers.<name>]). Read only; nothing is added until the owner
  // ticks entries and presses Add. Secret-looking env entries, headers and arguments are left out and named.
  let importScan = new Map();
  async function readSmall(path) {
    try {
      const entry = await stat(path);
      if (!entry.isFile() || entry.size > 32 * 1024 * 1024) return undefined;
      return await readFile(path, 'utf8');
    } catch { return undefined; }
  }
  handle('plugins-import-scan', async () => {
    const home = app.getPath('home');
    const claude = await readSmall(join(home, '.claude.json'));
    const codex = await readSmall(join(home, '.codex', 'config.toml'));
    const found = [];
    for (const entry of [...(claude === undefined ? [] : importClaude(claude)), ...(codex === undefined ? [] : importCodex(codex))]) {
      if (found.length < 200 && !found.some((kept) => sameServer(kept, entry))) found.push(entry);
    }
    importScan = new Map();
    const list = preferences.plugins.list;
    const entries = found.map((entry) => {
      const key = randomUUID();
      importScan.set(key, entry);
      const checked = importEntry(entry, list);
      return {
        key, name: checked.name, kind: entry.kind, source: entry.source, dropped: [...new Set(entry.dropped)].slice(0, 32),
        ...(entry.kind === 'command' ? { command: entry.command, args: entry.args } : { url: entry.url }),
        ...(checked.problem ? { problem: checked.problem } : {}), ...(list.some((kept) => sameServer(kept, entry)) ? { exists: true } : {}),
      };
    });
    return { claude: claude !== undefined, codex: codex !== undefined, entries };
  });
  handle('plugins-import-add', (keys) => queueBriefWork(async () => {
    if (!Array.isArray(keys) || !keys.length || keys.length > 200 || !keys.every((key) => typeof key === 'string' && importScan.has(key))) throw new Error('Choose plugins to add.');
    const list = [...preferences.plugins.list];
    let added = 0;
    for (const key of new Set(keys)) {
      const entry = importScan.get(key);
      if (list.length >= pluginLimit || list.some((kept) => sameServer(kept, entry))) continue;
      const checked = importEntry(entry, list);
      if (!checked.plugin) continue;
      list.push(checked.plugin);
      added++;
    }
    await savePlugins(list);
    return { added, ...pluginsState() };
  }));
  // The owner's answer on an approval card: 'once', 'always' (projects only) or 'deny'.
  handle('plugin-approval-answer', (id, choice) => approvals.answer(id, choice));
  // Take back "Always allow this plugin" for one plugin of one project, or for every plugin of every project.
  handle('revoke-plugin-approval', (id, plugin) => queueBriefWork(async () => {
    projectId(id);
    if (typeof plugin !== 'string') throw new Error(pluginMissing);
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    if (isPluginApproved(item, plugin)) {
      removePluginApproval(item, plugin);
      await storeBrief(item, path);
    }
    return summarizeBrief(item);
  }));
  handle('revoke-all-plugin-approvals', () => queueBriefWork(async () => {
    const ids = new Set();
    for (const store of projectDatabases()) {
      let list;
      try { list = await readStore(store); } catch { continue; }
      let changed = false;
      for (const entry of list) {
        if (!validBrief(entry) || entry.pluginApproved === undefined) continue;
        delete entry.pluginApproved;
        ids.add(entry.id);
        changed = true;
      }
      if (changed) await writeStore(list, store);
    }
    return { count: ids.size };
  }));
  // Open folder: the folder TwinStudio keeps for the project (its website study, or its compared versions), else
  // the folder that holds its project list. Only folders this app names are opened, never a path from a briefs
  // file, and only when they are folders, so nothing can be run this way.
  handle('open-project-folder', async (id) => {
    const { item, path } = await queueBriefWork(() => findBrief(id));
    if (!item) throw new Error('This project is no longer in your saved list.');
    // A Godot game: the folder of the version in use, the one Godot opens.
    const godotFolder = hasHtml(item) && gameEngineOf(item) ? versionSite(path, item, activeVersionOf(item).n) : undefined;
    for (const folder of [godotFolder, versionsHome(path, item), dirname(path)]) {
      if (!folder || !(await stat(folder).then((entry) => entry.isDirectory(), () => false))) continue;
      if (await shell.openPath(folder)) throw new Error('The folder could not be opened.');
      return true;
    }
    throw new Error('The folder could not be opened.');
  });
  // Game files: add the owner's pictures, sounds, 3D models and fonts to a Godot game, or remove one. Each file is
  // checked before it is kept; refused files come back as { name, reason } (type, big, content, full).
  const gameFilesOnly = 'Game files are for Godot and Rust games a coding agent builds.';
  handle('game-files-add', (id) => queueBriefWork(async () => {
    projectId(id);
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    if (item.kind !== 'game' || !isAgentId(item.builder) || item.engine === 'unreal' || item.engine === 'unity') throw new Error(gameFilesOnly);
    const words = dialogText(appLanguage());
    // A Rust game (macroquad) cannot load 3D models: they are neither offered nor kept.
    const usable = (type) => Boolean(gameFileKinds[type]) && !(item.engine === 'rust' && gameFileKinds[type] === 'model');
    const result = await dialog.showOpenDialog(window, {
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: item.engine === 'rust' ? words.filterGameFilesRust : words.filterGameFiles, extensions: Object.keys(gameFileKinds).filter(usable).map((type) => type.slice(1)) }],
    });
    if (result.canceled || !result.filePaths.length) return { item: summarizeBrief(item), added: [], refused: [] };
    const folder = gameFilesFolder(path, id);
    await mkdir(folder, { recursive: true });
    let files = gameFilesOf(item);
    const added = [];
    const refused = [];
    for (const source of result.filePaths.slice(0, gameFilesLimits.files)) {
      const name = gameFileName(source);
      const type = extname(name).toLowerCase();
      if (!usable(type)) { refused.push({ name, reason: 'type' }); continue; }
      let info;
      try { info = await stat(source); } catch { refused.push({ name, reason: 'content' }); continue; }
      if (!info.isFile()) { refused.push({ name, reason: 'content' }); continue; }
      if (info.size > gameFilesLimits.fileBytes) { refused.push({ name, reason: 'big' }); continue; }
      const others = files.filter((file) => file.name.toLowerCase() !== name.toLowerCase());
      if (others.length >= gameFilesLimits.files || others.reduce((sum, file) => sum + (file.bytes || 0), 0) + info.size > gameFilesLimits.bytes) { refused.push({ name, reason: 'full' }); continue; }
      // Copied first, then checked in its new place, so the file checked is the file kept.
      const temp = join(folder, '.adding-' + randomUUID() + type);
      let problem = '';
      try {
        await copyFile(source, temp);
        problem = await gameFileProblem(temp, type);
        if (!problem) {
          await rm(join(folder, name), { force: true });
          await rename(temp, join(folder, name));
        }
      } finally { await rm(temp, { force: true }).catch(() => {}); }
      if (problem) { refused.push({ name, reason: 'content' }); continue; }
      files = [...others, { name, kind: gameFileKinds[type], bytes: info.size }];
      added.push(name);
    }
    item.gameFiles = files.sort((a, b) => a.name.localeCompare(b.name));
    await storeBrief(item, path);
    return { item: summarizeBrief(item), added, refused };
  }));
  handle('game-files-remove', (id, name) => queueBriefWork(async () => {
    projectId(id);
    if (typeof name !== 'string') throw new Error(gameFilesOnly);
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    const files = gameFilesOf(item);
    const file = files.find((entry) => entry.name === name);
    if (file) {
      await rm(join(gameFilesFolder(path, id), file.name), { force: true });
      item.gameFiles = files.filter((entry) => entry !== file);
      await storeBrief(item, path);
    }
    return summarizeBrief(item);
  }));
  // ── Generated game assets: settings, Make with AI, the project budget and the AI's shopping list ──
  handle('assets-state', () => publicAssetSettings());
  handle('assets-save', (value) => queueBriefWork(async () => {
    const settings = { ...(await loadAssetSettings()) };
    if (value?.removeKey === true) settings.secret = '';
    if (typeof value?.key === 'string' && value.key.trim()) {
      const key = value.key.trim();
      if (key.length > 300 || /\s/.test(key)) throw new Error('Enter a fal.ai key.');
      if (!(await safeStorage.isAsyncEncryptionAvailable())) throw new Error('Secure credential storage is unavailable.');
      settings.secret = (await safeStorage.encryptStringAsync(key)).toString('base64');
    }
    if (value?.budget !== undefined) {
      if (!isBudget(value.budget)) throw new Error(assetErrors.amount);
      settings.budget = money(value.budget);
    }
    if (value?.pictureModel !== undefined) {
      if (!isPictureModel(value.pictureModel)) throw new Error(assetErrors.model);
      settings.pictureModel = value.pictureModel;
    }
    await writeAtomically(assetSettingsPath(), JSON.stringify(settings));
    assetSettings = settings;
    return publicAssetSettings();
  }));
  handle('game-asset-budget', (id, amount) => queueBriefWork(async () => {
    projectId(id);
    if (!isBudget(amount)) throw new Error(assetErrors.amount);
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    item.assetBudget = money(amount);
    await storeBrief(item, path);
    return summarizeBrief(item);
  }));
  handle('game-wishlist-dismiss', (id) => queueBriefWork(async () => {
    projectId(id);
    const { item, path } = await findBrief(id);
    if (!item) throw new Error('This project is no longer in your saved list.');
    delete item.wishList;
    await storeBrief(item, path);
    return summarizeBrief(item);
  }));
  // Makes the owner's chosen items one by one. Each one is checked against the budget just before it is bought,
  // paid from the owner's fal.ai account, checked like any game file, then kept and counted.
  const assetJobs = new Set();
  async function makeGameAssets(id, wanted, { fromWishList = false } = {}) {
    projectId(id);
    if (assetJobs.has(id)) throw new Error(godotErrors.busy);
    requireCloudEnabled();
    const settings = await loadAssetSettings();
    const key = await falKey();
    if (!key) throw new Error(assetErrors.noKey);
    const { item: first, path } = await findBrief(id);
    if (!first) throw new Error('This project is no longer in your saved list.');
    if (first.kind !== 'game' || !isAgentId(first.builder)) throw new Error(gameFilesOnly);
    if (!wanted.length) throw new Error(assetErrors.nothing);
    assetJobs.add(id);
    const made = [];
    const failed = [];
    try {
      for (const want of wanted) {
        const cost = assetCost({ kind: want.kind, textured: want.textured, fromPicture: Boolean(want.from) }, settings.pictureModel);
        // The budget, read afresh before every purchase.
        const { item: now } = await findBrief(id);
        if (!now) throw new Error('This project is no longer in your saved list.');
        if (money(projectSpent(now) + cost) > projectBudget(now, settings) + 1e-9) { failed.push({ name: want.name, message: assetErrors.budget }); continue; }
        let pictureUrl;
        if (want.from) {
          const source = gameFilesOf(now).find((file) => file.name === want.from && file.kind === 'picture');
          if (!source) { failed.push({ name: want.name, message: assetErrors.unusable }); continue; }
          const bytes = await readFile(join(gameFilesFolder(path, id), source.name));
          const type = extname(source.name).toLowerCase();
          pictureUrl = 'data:image/' + (type === '.png' ? 'png' : type === '.webp' ? 'webp' : 'jpeg') + ';base64,' + bytes.toString('base64');
        }
        try {
          const { data, cost: paid } = await makeAsset({ key, kind: want.kind, description: want.description, textured: want.textured, pictureUrl, pictureModel: settings.pictureModel });
          // fal may answer a picture as JPEG even when PNG was asked for: the name follows the real contents.
          const name = want.kind === 'picture' && data[0] === 0xff && data[1] === 0xd8 ? want.name.replace(/\.png$/i, '.jpg') : want.name;
          const entry = await keepGameFile(path, id, name, data);
          await queueBriefWork(async () => {
            const { item, path: store } = await findBrief(id);
            if (!item) return;
            item.gameFiles = [...gameFilesOf(item).filter((file) => file.name.toLowerCase() !== entry.name.toLowerCase()), entry].sort((a, b) => a.name.localeCompare(b.name));
            item.assetSpent = money(projectSpent(item) + paid);
            if (fromWishList && Array.isArray(item.wishList)) item.wishList = item.wishList.filter((wish) => wish.name !== want.name);
            if (Array.isArray(item.wishList) && !item.wishList.length) delete item.wishList;
            await storeBrief(item, store);
          });
          made.push(entry.name);
        } catch (error) {
          failed.push({ name: want.name, message: error instanceof AssetError ? error.message : assetErrors.failed });
          // A wrong key or an empty account stops the rest: they would fail the same way.
          if (error instanceof AssetError && (error.message === assetErrors.badKey || error.message === assetErrors.noCredit)) break;
        }
      }
    } finally { assetJobs.delete(id); }
    const { item: done } = await findBrief(id);
    return { item: summarizeBrief(done ?? first), made, failed };
  }
  handle('game-asset-make', async (id, value) => {
    const kind = value?.kind;
    if (kind !== 'picture' && kind !== 'model') throw new Error(assetErrors.kind);
    const description = checkDescription(value?.description);
    const { item } = await findBrief(projectId(id));
    if (kind === 'model' && item?.engine === 'rust') throw new Error(assetErrors.kind);
    if (item?.engine === 'unreal' || item?.engine === 'unity') throw new Error(gameFilesOnly);
    const taken = gameFilesOf(item).map((file) => file.name);
    const from = kind === 'model' && typeof value?.from === 'string' && value.from ? value.from : undefined;
    return makeGameAssets(id, [{ kind, description, textured: value?.textured !== false, from, name: assetName(description, kind, taken) }]);
  });
  handle('game-wishlist-make', async (id, names) => {
    if (!Array.isArray(names) || names.length > assetLimits.items || !names.every((name) => typeof name === 'string')) throw new Error(assetErrors.nothing);
    const { item } = await findBrief(projectId(id));
    const wanted = (Array.isArray(item?.wishList) ? item.wishList : []).filter((wish) => names.includes(wish.name)).map((wish) => ({ ...wish, textured: true }));
    return makeGameAssets(id, wanted, { fromWishList: true });
  });
  handle('attach-images', async () => {
    const result = await dialog.showOpenDialog(window, {
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: dialogText(appLanguage()).filterImages, extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
    });
    if (result.canceled) return [];
    if (result.filePaths.some((path) => !/\.(png|jpe?g|webp)$/i.test(path))) {
      throw new Error('Attach PNG, JPEG, or WebP images. GIF and other file types are not supported.');
    }
    return result.filePaths.slice(0, 8).map((path) => {
      const id = randomUUID();
      const name = basename(path);
      imageSelections.set(id, { name, path });
      return { id, name };
    });
  });
  handle('choose', async (kind) => {
    if (!['file', 'folder'].includes(kind)) throw new Error('Invalid input type.');
    if (activeInspect) throw new Error('An inspection is already running.');
    const result = await dialog.showOpenDialog(window, { properties: [kind === 'folder' ? 'openDirectory' : 'openFile'], defaultPath: preferences.pickerFolder || undefined });
    if (result.canceled) return null;
    selection = { path: result.filePaths[0], kind };
    report = null;
    return selection.path;
  });

  // ── Settings → AI Builders → Coding agents ──
  // agents-status: every known agent, found or not (the first call detects); agents-detect: Detect again;
  // agents-choose / agents-clear: a program picked in a native dialog, or forgotten; agents-model: the default model.
  try { agentSettings = agentSettingsFrom(JSON.parse(await readFile(agentSettingsPath(), 'utf8'))); }
  catch (error) { if (error.code !== 'ENOENT') console.warn('TwinStudio could not read its coding agent settings; they were reset.'); }
  const redetect = async () => {
    if (agentDetecting) await agentDetecting.catch(() => {});
    return detectAgentsNow();
  };
  const agentId = (id) => {
    if (!isAgentId(id)) throw new Error('Choose a coding agent from the list.');
    return id;
  };
  handle('agents-status', () => agentsStatus());
  handle('agents-detect', async () => { await redetect(); return agentsStatus(); });
  handle('agents-choose', async (id) => {
    agentId(id);
    const result = await dialog.showOpenDialog(window, { properties: ['openFile'], filters: [{ name: agentById(id).name, extensions: ['exe', 'cmd', 'bat'] }] });
    if (result.canceled || !result.filePaths[0]) return agentsStatus();
    const path = agentAbsolute(result.filePaths[0]);
    if (!path || !(await agentProgram(path))) throw new Error(agentErrors.notFolder);
    await queueBriefWork(() => persistAgentSettings({ ...agentSettings, custom: { ...agentSettings.custom, [id]: path } }));
    await redetect();
    return agentsStatus();
  });
  handle('agents-clear', async (id) => {
    agentId(id);
    const custom = { ...agentSettings.custom };
    delete custom[id];
    await queueBriefWork(() => persistAgentSettings({ ...agentSettings, custom }));
    await redetect();
    return agentsStatus();
  });
  handle('agents-model', async (id, model) => {
    agentId(id);
    if (model !== '' && !isModelName(model)) throw new Error(agentErrors.model);
    const entry = (await agentsKnown()).get(id);
    if (model && !agentModels(entry).some(({ id: name }) => name === model)) throw new Error(agentErrors.model);
    const models = { ...agentSettings.models };
    if (model) models[id] = model;
    else delete models[id];
    await queueBriefWork(() => persistAgentSettings({ ...agentSettings, models }));
    return agentsStatus();
  });

  // ── Settings → Engines ──
  // engines.json beside the other settings: the REA folder and engines folder you chose, and per tool the folder you
  // chose (custom) and the version TwinStudio downloaded (installed). Paths are only ever ones picked in a native
  // dialog or written by TwinStudio itself.
  const engineSettingsPath = () => join(app.getPath('userData'), 'engines.json');
  const absolute = (value) => (typeof value === 'string' && /^[A-Za-z]:\\/.test(value) && value.length <= 1024 ? value : '');
  let engineSettings = { reaPath: '', enginesFolder: '', lastEngine: '', tools: {}, unrealAdapter: '' };
  engineSettingsNow = () => engineSettings;
  try {
    const saved = JSON.parse(await readFile(engineSettingsPath(), 'utf8'));
    const tools = {};
    for (const tool of settingsTools) {
      const entry = saved?.tools?.[tool.id];
      const custom = absolute(entry?.custom);
      const installed = absolute(entry?.installed?.path) ? { path: entry.installed.path, version: String(entry.installed.version ?? '').slice(0, 40) } : undefined;
      if (custom || installed) tools[tool.id] = { ...(custom ? { custom } : {}), ...(installed ? { installed } : {}) };
    }
    engineSettings = { reaPath: absolute(saved?.reaPath), enginesFolder: absolute(saved?.enginesFolder), lastEngine: typeof saved?.lastEngine === 'string' ? saved.lastEngine.slice(0, 120) : '', tools,
      unrealAdapter: isAdapterName(saved?.unrealAdapter) ? saved.unrealAdapter : '' };
  } catch (error) { if (error.code !== 'ENOENT') console.warn('TwinStudio could not read its engine settings; they were reset.'); }
  async function persistEngines(next) {
    const pending = engineSettingsPath() + '.pending';
    await writeFile(pending, JSON.stringify(next, null, 2));
    await rename(pending, engineSettingsPath());
    engineSettings = next;
  }
  const enginesFolder = () => engineSettings.enginesFolder || join(app.getPath('userData'), 'engines');
  const where = whereWith(execFile);
  // The last REA doctor report of this session: its readable summary and the tool folders it names.
  let doctor;
  const engineDownloads = new Map();
  // OpenCode installed from Settings → AI Builders: its opencode.exe in the engines folder (engines.mjs).
  managedAgents = () => {
    const path = engineSettings.tools.opencode?.installed?.path;
    return path ? { 'agent-opencode': join(path, 'opencode.exe') } : {};
  };
  agentDownloading = (id) => engineDownloads.has(id);
  const findRea = () => detectRea({ custom: engineSettings.reaPath, where });
  // Godot: the folder you chose, then the version TwinStudio downloaded, then PATH and the engines folder
  // (detectTool), then a Godot in Program Files (detectGameEngines). It counts only with its program in the folder;
  // the console program beside it is used for the headless check when there is one.
  async function detectGodot() {
    const saved = engineSettings.tools.godot ?? {};
    let found = await detectTool(godotTool, { custom: saved.custom, where, enginesFolder: enginesFolder(), installed: saved.installed });
    if (!found.found) {
      const install = (await detectGameEngines({ where })).find(({ id }) => id === 'godot')?.installs?.[0];
      if (install) found = { id: 'godot', name: 'Godot', found: true, source: 'path', path: dirname(install.path), ...(found.customMissing ? { customMissing: true } : {}) };
    }
    if (!found.found) return found;
    const programs = await godotExecutables(found.path);
    if (!programs) return { id: 'godot', name: 'Godot', found: false };
    return { ...found, exe: programs.gui, console: programs.console ?? programs.gui, version: found.version || godotVersionOf(basename(programs.gui)) };
  }
  findGodot = detectGodot;
  // Rust: rustup's MSVC toolchain, the Visual Studio C++ linker, the Windows SDK and the Rust game kit in the
  // engines folder. All four are needed; message says which is missing first. Windows only (the safety box).
  const rustKitFolder = () => join(enginesFolder(), kitFolderName);
  let rustKitJob;
  async function detectRust() {
    if (process.platform !== 'win32') return { found: false, message: rustErrors.missing, kitStatus: { ready: false } };
    const [toolchain, linker, sdk, kit] = await Promise.all([findToolchain(), findLinker(), findSdk(), kitStatus(rustKitFolder()).catch(() => ({ ready: false }))]);
    const message = !toolchain ? rustErrors.noToolchain : !linker ? rustErrors.noLinker : !sdk ? rustErrors.noSdk : !kit.ready ? rustErrors.noKit : undefined;
    return { found: !message, ...(message ? { message } : {}), toolchain, linker, sdk, kit: rustKitFolder(), kitStatus: kit };
  }
  findRust = detectRust;
  // Unreal Engine 5: the engine, the Visual Studio C++ compiler, the Windows SDK, the .NET Framework 4.8 SDK, and the
  // safety box's read access to Unreal's identifier key (sandbox/UnrealSetup.cs). Windows only (the safety box).
  // The helper runs outside the box, with the minimal environment, and only with one of its three fixed commands.
  const unrealSetupProgram = join(root, 'sandbox', 'twinstudio-unreal-setup.exe');
  async function runUnrealSetup(command) {
    if (!(await stat(unrealSetupProgram).then((info) => info.isFile(), () => false))) return { code: -1, output: '' };
    return runGodot({ program: unrealSetupProgram, args: [].concat(command), cwd: root, env: godotEnv(process.env), timeout: unrealLimits.setupTimeout });
  }
  const unrealKeyState = async () => keyStateFrom(String((await runUnrealSetup('key-status')).output ?? '').split(/\r?\n/).find((line) => line.trim())) ?? 'no-key';
  // The graphics cards in Unreal's order, read once per session (cards do not change while TwinStudio runs).
  let unrealCards;
  unrealAdapters = async () => {
    if (process.platform !== 'win32') return [];
    if (!unrealCards) unrealCards = runUnrealSetup('adapters').then((ran) => parseAdapters(ran.output), () => []);
    return unrealCards;
  };
  async function detectUnreal() {
    if (process.platform !== 'win32') return { found: false, message: unrealErrors.missing, key: 'no-key' };
    const [engine, msvc, sdk, netfx, key] = await Promise.all([findEngine(), findMsvc(), findSdk(), findNetFx(), unrealKeyState()]);
    const message = !engine ? unrealErrors.noEngine : !msvc ? unrealErrors.noLinker : !sdk ? unrealErrors.noSdk : !netfx ? unrealErrors.noNetFx : key !== 'ready' ? unrealErrors.noKey : undefined;
    // What checkUnrealProject and Play need: the engine's programs (editor, editorCmd, ubt, dotnet) and the compiler
    // folder for AutoSDK.
    return { ...(engine ?? {}), found: !message, ...(message ? { message } : {}), engine, msvc, sdk, netfx, key };
  }
  findUnreal = detectUnreal;
  // The same cards in DirectX's plain order, for Unity's -force-device-index.
  let plainCards;
  plainAdapters = async () => {
    if (process.platform !== 'win32') return [];
    if (!plainCards) plainCards = runUnrealSetup(['adapters', 'plain']).then((ran) => parseAdapters(ran.output), () => []);
    return plainCards;
  };
  // Unity 6: an editor with Windows player support (found in Unity Hub's folders) and a Unity licence on this PC.
  // Windows only (the safety box).
  async function detectUnity() {
    if (process.platform !== 'win32') return { found: false, message: unityErrors.missing, installed: false, licence: false };
    const [editor, licence] = await Promise.all([
      findUnityEditor({ appData: process.env.APPDATA }),
      findUnityLicence({ localAppData: process.env.LOCALAPPDATA, ...(process.env.ProgramData ? { programData: process.env.ProgramData } : {}) }),
    ]);
    const message = !editor ? unityErrors.noEditor : !licence ? unityErrors.noLicence : undefined;
    return { ...(editor ?? {}), found: !message, ...(message ? { message } : {}), installed: Boolean(editor), licence };
  }
  findUnity = detectUnity;
  // Give the box read access to Unreal's identifier key: only after you agree. It changes only that one key in your
  // own registry (no administrator rights), and creates it with a random machine ID if Unreal has not yet.
  handle('engines-unreal-grant', async () => {
    if (process.platform !== 'win32') throw new Error(unrealErrors.missing);
    const words = dialogText(appLanguage());
    const { response } = await dialog.showMessageBox(window, {
      type: 'question', title: words.unrealKeyTitle, message: words.unrealKeyMessage, detail: words.unrealKeyDetail,
      buttons: [words.rustKitCancel, words.unrealKeyAllow], defaultId: 0, cancelId: 0, noLink: true,
    });
    if (response !== 1) return engineStatus();
    const ran = await runUnrealSetup('grant-key');
    if (keyStateFrom(String(ran.output ?? '').split(/\r?\n/).find((line) => line.trim())) !== 'ready') throw new Error(unrealErrors.keyFailed);
    return engineStatus();
  });
  // The graphics card for Unreal games' Play window: '' (Automatic) or a card's name from the list.
  handle('engines-unreal-adapter', async (value) => {
    if (!isAdapterName(value) || (value && !(await unrealAdapters()).some((card) => card.name === value && !card.software))) throw new Error('Pick a graphics card from the list.');
    await queueBriefWork(() => persistEngines({ ...engineSettings, unrealAdapter: value }));
    return engineStatus();
  });
  // Set up the kit: after you confirm, cargo downloads exactly the packages in TwinStudio's Cargo.lock from crates.io
  // and checks each against its SHA-256 there. Nothing of them is built or run while downloading.
  handle('engines-rust-kit', async () => {
    if (rustKitJob) throw new Error(rustErrors.kitBusy);
    const rust = await detectRust();
    if (!rust.toolchain) throw new Error(rustErrors.noToolchain);
    const words = dialogText(appLanguage());
    const { response } = await dialog.showMessageBox(window, {
      type: 'question', title: words.rustKitTitle, message: words.rustKitMessage, detail: words.rustKitDetail(rust.kitStatus?.packages ?? 0),
      buttons: [words.rustKitCancel, words.rustKitDownload], defaultId: 0, cancelId: 0, noLink: true,
    });
    if (response !== 1) return engineStatus();
    rustKitJob = setupKit({ folder: rustKitFolder(), toolchain: rust.toolchain, env: process.env });
    try { await rustKitJob; } finally { rustKitJob = undefined; }
    return engineStatus();
  });
  // The Game engines list: Godot with its status, Download, Choose and Clear like the tools; the others status only.
  async function gameStatus() {
    const [games, godot] = await Promise.all([detectGameEngines({ where }), detectGodot()]);
    const saved = engineSettings.tools.godot ?? {};
    const [rust, unreal, cards, unity] = await Promise.all([detectRust(), detectUnreal(), unrealAdapters(), detectUnity()]);
    const playCards = cards.filter((card) => !card.software).map(({ name, memoryMb }) => ({ name, memoryMb }));
    return games.map((game) => (game.id === 'unity' ? {
      ...game, found: unity.found === true,
      unity: {
        windows: process.platform === 'win32', editor: unity.installed === true, ...(unity.version ? { version: unity.version } : {}), licence: unity.licence === true,
        adapters: playCards, adapter: engineSettings.unrealAdapter,
      },
    } : game.id === 'unreal' ? {
      ...game, found: unreal.found === true,
      unreal: {
        windows: process.platform === 'win32', engine: Boolean(unreal.engine), ...(unreal.engine?.version ? { version: unreal.engine.version } : {}),
        msvc: Boolean(unreal.msvc), sdk: Boolean(unreal.sdk), netfx: Boolean(unreal.netfx), key: unreal.key,
        adapters: cards.filter((card) => !card.software).map(({ name, memoryMb }) => ({ name, memoryMb })), adapter: engineSettings.unrealAdapter,
      },
    } : game.id === 'rust' ? {
      ...game, found: rust.found === true,
      rust: { toolchain: Boolean(rust.toolchain), linker: Boolean(rust.linker), sdk: Boolean(rust.sdk), kit: rust.kitStatus?.ready === true, outdated: rust.kitStatus?.outdated === true, packages: rust.kitStatus?.packages ?? 0, ...(Number.isInteger(rust.kitStatus?.bytes) ? { bytes: rust.kitStatus.bytes } : {}), settingUp: Boolean(rustKitJob), windows: process.platform === 'win32' },
    } : game.id !== 'godot' ? game : {
      id: 'godot', name: 'Godot', found: godot.found === true, tool: true, pick: 'folder', custom: Boolean(saved.custom), managed: Boolean(saved.installed),
      downloadable: true, downloading: engineDownloads.has('godot'), ...(godot.customMissing ? { customMissing: true } : {}),
      ...(godot.found ? { source: godot.source, path: godot.path, ...(godot.version ? { version: godot.version } : {}) } : {}),
      installs: godot.found ? [{ path: godot.path, version: godot.version ?? '' }] : [],
      gpu: { windows: process.platform === 'win32', adapters: playCards, adapter: engineSettings.unrealAdapter },
    }));
  }
  async function engineStatus() {
    const folder = enginesFolder();
    const [rea, tools, games, bytes] = await Promise.all([
      findRea(),
      Promise.all(analysisTools.map(async (tool) => {
        const saved = engineSettings.tools[tool.id] ?? {};
        const found = await detectTool(tool, { custom: saved.custom, where, doctor: doctor?.paths ?? {}, enginesFolder: folder, installed: saved.installed, exec: execFile });
        return { ...found, pick: tool.pick, custom: Boolean(saved.custom), managed: Boolean(saved.installed), downloadable: isDownloadable(tool.id), downloading: engineDownloads.has(tool.id),
          ...(tool.id === 'ghidra' && doctor?.summary.ghidraJava ? { java: doctor.summary.ghidraJava } : {}) };
      })),
      gameStatus(),
      folderBytes(folder),
    ]);
    const { script: _script, ...publicRea } = rea;
    return { rea: { ...publicRea, custom: Boolean(engineSettings.reaPath), lastEngine: engineSettings.lastEngine }, doctor: doctor?.summary, tools, games, folder: { path: folder, custom: Boolean(engineSettings.enginesFolder), bytes } };
  }
  handle('engines-status', () => engineStatus());
  // Check: runs `rea doctor` (it reads REA's own setup and looks for engines; it does not touch a target).
  handle('engines-check-rea', async () => {
    const rea = await findRea();
    if (!rea.found) throw new Error('REA was not found. Choose its folder in Settings → Engines.');
    const report = await runReaDoctor({ script: rea.script, env: engineEnv(engineSettings.tools, process.env) });
    doctor = { summary: doctorSummary(report), paths: doctorPaths(report) };
    return engineStatus();
  });
  // Choose…: REA's folder, the engines folder, or a tool's folder or program, always through a native dialog.
  handle('engines-choose', async (target) => {
    if (target !== 'rea' && target !== 'folder' && !isToolId(target)) throw new Error('Choose a tool from the list.');
    const tool = isToolId(target) ? toolById(target) : undefined;
    const file = tool?.pick === 'file';
    const result = await dialog.showOpenDialog(window, {
      properties: file ? ['openFile'] : ['openDirectory', ...(target === 'folder' ? ['createDirectory'] : [])],
      ...(file ? { filters: [{ name: tool.name, extensions: ['exe', 'cmd', 'bat'] }] } : {}),
    });
    if (result.canceled || !result.filePaths[0]) return engineStatus();
    const path = absolute(result.filePaths[0]);
    if (!path) throw new Error('Choose a folder on this computer.');
    if (target === 'rea') {
      if (!(await readRea(path))) throw new Error('That folder does not hold REA (the rea-agents package).');
      await queueBriefWork(() => persistEngines({ ...engineSettings, reaPath: path }));
    } else if (target === 'folder') {
      await queueBriefWork(() => persistEngines({ ...engineSettings, enginesFolder: path }));
    } else {
      if (!(await usable(tool, path))) throw new Error('That is not a ' + tool.name + ' folder or program.');
      await queueBriefWork(() => persistEngines({ ...engineSettings, tools: { ...engineSettings.tools, [target]: { ...engineSettings.tools[target], custom: path } } }));
    }
    return engineStatus();
  });
  // Clear: forgets the folder you chose (and, for a tool, the version TwinStudio downloaded). No file is deleted.
  handle('engines-clear', async (target) => {
    if (target !== 'rea' && target !== 'folder' && !isToolId(target)) throw new Error('Choose a tool from the list.');
    await queueBriefWork(() => {
      if (target === 'rea') return persistEngines({ ...engineSettings, reaPath: '' });
      if (target === 'folder') return persistEngines({ ...engineSettings, enginesFolder: '' });
      const tools = { ...engineSettings.tools };
      delete tools[target];
      return persistEngines({ ...engineSettings, tools });
    });
    return engineStatus();
  });
  // Download: the latest official release from GitHub, after a native confirmation, checked against its SHA-256 and
  // unpacked into the engines folder. A release without a checksum is refused. The tool is never run.
  handle('engines-download', async (id) => {
    if (!isDownloadable(id)) throw new Error('TwinStudio cannot download this tool.');
    if (engineDownloads.has(id)) throw new Error('This tool is already downloading.');
    const controller = new AbortController();
    engineDownloads.set(id, controller);
    try {
      let plan;
      try { plan = await planDownload(id, { fetchImpl: (...args) => fetch(...args) }); }
      catch (error) {
        if (error instanceof EngineError && ['no-digest', 'no-asset'].includes(error.code)) return { refused: error.code, message: error.message };
        throw error;
      }
      const folder = enginesFolder();
      const words = dialogText(appLanguage());
      const { response } = await dialog.showMessageBox(window, {
        type: 'question', title: words.engineTitle, message: words.engineMessage(plan.name, plan.version),
        detail: words.engineDetail(plan.file, (plan.bytes / 1024 / 1024).toLocaleString('en-US', { maximumFractionDigits: 1 }), plan.host, folder),
        buttons: [words.engineKeep, words.engineDownload], defaultId: 0, cancelId: 0, noLink: true,
      });
      if (response !== 1) return { canceled: true };
      const send = (value) => { if (window && !window.isDestroyed?.()) window.webContents.send('engine-progress', value); };
      send({ id, received: 0, total: plan.bytes });
      // Progress at most four times a second, and once at the end.
      let sent = 0;
      const progress = ({ received, total }) => {
        if (received < total && Date.now() - sent < 250) return;
        sent = Date.now();
        send({ id, received, total });
      };
      const part = await downloadFile(plan, folder, { fetchImpl: (...args) => fetch(...args), signal: controller.signal, onProgress: progress });
      send({ id, stage: 'unpack' });
      const installed = await installDownload(plan, part, folder, { signal: controller.signal });
      await queueBriefWork(() => persistEngines({ ...engineSettings, tools: { ...engineSettings.tools, [id]: { ...engineSettings.tools[id], installed } } }));
      // A coding agent TwinStudio installed is found at once, with TwinStudio's own AIs as its models.
      if (id === 'opencode') { engineDownloads.delete(id); await redetect(); }
      return { installed: true, version: installed.version };
    } catch (error) {
      if (controller.signal.aborted) throw new Error('Download canceled.');
      throw error instanceof EngineError ? new Error(error.message) : error;
    } finally { engineDownloads.delete(id); }
  });
  handle('engines-cancel-download', (id) => {
    const controller = isDownloadable(id) ? engineDownloads.get(id) : undefined;
    controller?.abort();
    return Boolean(controller);
  });
  // The official download page of a tool, from the fixed list in engines.mjs; nothing else is opened this way.
  handle('engines-open-page', async (id) => {
    if (!isDownloadable(id)) throw new Error('TwinStudio cannot download this tool.');
    const page = downloadSources[id].page;
    if (!page.startsWith('https://')) throw new Error('TwinStudio cannot download this tool.');
    await shell.openExternal(page);
    return true;
  });

  // Inspect software. With REA found, REA inspects the picked file or folder in the chosen mode (see rea-run.mjs for
  // the commands each mode may run); without it, the basic header check below, and the result says so.
  let activeInspect;
  handle('inspect', async (mode) => {
    if (!selection) throw new Error('Choose a file or folder first.');
    if (mode !== undefined && !isInspectMode(mode)) throw new Error('Choose Skimmed or Full.');
    if (activeInspect) throw new Error('An inspection is already running.');
    const chosen = mode ?? preferences.studyMode;
    const target = selection;
    const basic = () => (target.kind === 'file' ? inspectFile : inspectFolder)(target.path);
    // One REA run at a time: the guard is taken before the first wait, so two quick clicks cannot both start, and
    // an inspection does not start while the workbench is using REA.
    if (bench?.running || panelJob?.running) throw new Error('The workbench is busy with REA. Wait for it to finish, or stop it first.');
    const controller = activeInspect = new AbortController();
    try {
      const rea = await findRea();
      if (!rea.found) {
        report = { ...(await basic()), rea: 'missing' };
        return report;
      }
      const results = await inspectWithRea({
        script: rea.script, target: target.path, kind: target.kind, mode: chosen, signal: controller.signal, env: engineEnv(engineSettings.tools, process.env),
        onStep: ({ command, index, count }) => { if (window && !window.isDestroyed?.()) window.webContents.send('inspect-progress', { command, index, count }); },
      });
      const summary = summarizeRea(results);
      if (!summary.steps.some((step) => step.ok)) {
        report = { ...(await basic()), rea: 'failed', reaError: summary.steps.find((step) => step.error)?.error ?? '' };
        return report;
      }
      if (summary.engine && summary.engine !== engineSettings.lastEngine) await queueBriefWork(() => persistEngines({ ...engineSettings, lastEngine: summary.engine })).catch(() => {});
      // The raw REA output stays here for Export JSON; the window gets the summary only.
      report = { kind: 'rea', tool: 'REA ' + rea.version, mode: chosen, target: { path: target.path, kind: target.kind }, inspected: new Date().toISOString(), summary,
        raw: Object.fromEntries(Object.entries(results).map(([command, result]) => [command, result.ok ? result.json : { skipped: result.skipped === true, error: result.error }])) };
      const { raw: _raw, ...visible } = report;
      return visible;
    } catch (error) {
      if (controller.signal.aborted) throw new Error('Inspection canceled.');
      throw error;
    } finally { activeInspect = undefined; }
  });
  handle('cancel-inspect', () => {
    if (!activeInspect) return false;
    activeInspect.abort();
    return true;
  });
  // Advanced mode's Full log on the project page: every stored step, numbers only (see detailHistory).
  handle('project-log', async (id) => {
    projectId(id);
    const { item } = await queueBriefWork(() => findBrief(id));
    if (!item) throw new Error('This project is no longer in your saved list.');
    return detailHistory(item);
  });

  // ── The Inspect workbench (Advanced mode, Full only): every function of the picked program as readable pseudo-C
  // (see workbench.mjs and rea-run.mjs). One program at a time: the file picked under Inspect, kept here; the window
  // never sends a path. REA writes into <userData>\workbench\<sha256>; <sha256>.json beside it records a finished run.
  // The window names functions by their address only, checked against the list REA wrote.
  const workbenchRoot = () => join(app.getPath('userData'), 'workbench');
  let bench;
  // The panels' one REA job at a time (Strings, Imports, a function's file offset or its exact references).
  let panelJob;
  const benchWritten = () => (bench?.functions ?? []).filter((entry) => entry.status === 'written').length;
  const benchState = () => (bench ? {
    state: bench.state, name: bench.name, done: benchWritten(), functions: bench.functions?.length ?? 0, total: bench.total,
    elapsed: bench.startedAt && bench.running ? Date.now() - bench.startedAt : 0, error: bench.error || '', engine: bench.engine || '',
  } : { state: 'none' });
  const sendBench = () => { if (window && !window.isDestroyed?.()) window.webContents.send('workbench-progress', benchState()); };
  async function hashFile(path) {
    const hash = createHash('sha256');
    await new Promise((done, fail) => { createReadStream(path).on('data', (chunk) => hash.update(chunk)).on('end', done).on('error', fail); });
    return hash.digest('hex');
  }
  // The start of a file, at most limit bytes, as text.
  async function readHead(path, limit) {
    const file = await open(path);
    try {
      const { size } = await file.stat();
      const buffer = Buffer.alloc(Math.min(size, limit));
      const { bytesRead } = await file.read(buffer, 0, buffer.length, 0);
      return { text: buffer.subarray(0, bytesRead).toString('utf8'), truncated: size > limit };
    } finally { await file.close(); }
  }
  const benchStatusPath = (sha256) => join(workbenchRoot(), sha256 + '.json');
  async function readBenchStatus(sha256) {
    try { const value = JSON.parse((await readHead(benchStatusPath(sha256), 65536)).text); return value && typeof value === 'object' ? value : undefined; } catch { return undefined; }
  }
  // The function list from the cache folder: the journal (also while a run goes) over the index.
  async function loadBench(run = bench) {
    let journal = '';
    let index;
    try { journal = (await readHead(join(run.folder, journalName), 64 * 1024 * 1024)).text; } catch {}
    try { index = JSON.parse((await readHead(join(run.folder, indexName), 64 * 1024 * 1024)).text); } catch {}
    const manifest = readManifest({ journal, index });
    run.functions = manifest.functions;
    if (manifest.engine) run.engine = manifest.engine;
    return run.functions;
  }
  const benchFunctions = async () => {
    if (!bench) throw new Error('Open a program in the workbench first.');
    return bench.functions && !bench.running ? bench.functions : loadBench();
  };
  function startBench(script) {
    const run = bench;
    const controller = new AbortController();
    Object.assign(run, { running: true, state: 'running', controller, startedAt: Date.now(), error: '' });
    let size = -1;
    // Progress every two seconds: the functions REA has written so far, read from its journal.
    const timer = setInterval(async () => {
      try {
        const { size: now } = await stat(join(run.folder, journalName));
        if (now !== size) { size = now; await loadBench(run); }
      } catch {}
      if (bench === run) sendBench();
    }, 2000);
    sendBench();
    void (async () => {
      try {
        await mkdir(workbenchRoot(), { recursive: true });
        // A folder with a journal is continued; a folder without one (a run stopped before REA began) starts again.
        let resume = false;
        try { await stat(join(run.folder, journalName)); resume = true; }
        catch { await rm(run.folder, { recursive: true, force: true }); }
        const result = await runWorkbench({ script, target: run.path, output: run.folder, resume, signal: controller.signal, env: engineEnv(engineSettings.tools, process.env) });
        await loadBench(run).catch(() => {});
        if (!result.ok) {
          run.state = 'failed';
          run.error = result.error.message;
        } else {
          const counts = runCounts(result.json);
          if (counts) run.total = counts.selected;
          const complete = counts ? counts.remaining === 0 : false;
          run.state = complete ? 'ready' : 'partial';
          await writeAtomically(benchStatusPath(run.sha256), JSON.stringify({ tool: 'TwinStudio workbench', complete, total: run.total, written: run.functions.filter((entry) => entry.status === 'written').length, finished: now() }) + '\n').catch(() => {});
        }
      } catch (error) {
        run.state = controller.signal.aborted ? 'canceled' : 'failed';
        run.error = controller.signal.aborted ? '' : error.message;
        await loadBench(run).catch(() => {});
      } finally {
        clearInterval(timer);
        run.running = false;
        run.controller = undefined;
        if (bench === run) sendBench();
      }
    })();
  }
  // Open in workbench: the program picked under Inspect. A finished program opens at once from its cache; otherwise
  // REA decompile-all runs (or continues) in the background and progress arrives on workbench-progress.
  handle('workbench-open', async () => {
    if (preferences.uiMode !== 'advanced') throw new Error('The workbench is part of Advanced mode. Turn on Advanced first.');
    if (selection?.kind !== 'file') throw new Error('Choose a program file first, then open the workbench.');
    if (activeInspect) throw new Error('An inspection is already running.');
    if (panelJob?.running) throw new Error('The workbench is busy with REA. Wait for it to finish, or stop it first.');
    if (bench?.running) {
      if (bench.path === selection.path) return benchState();
      throw new Error('The workbench is already decompiling another program.');
    }
    const rea = await findRea();
    if (!rea.found) throw new Error('REA was not found. Choose its folder in Settings → Engines.');
    // Decompiling is deep analysis: the one-time Full confirmation, as for the top bar's switch.
    if (!preferences.deepConfirmed) {
      if (!(await confirmDeep())) throw new Error('The workbench needs Full mode. Nothing was decompiled.');
      await queueBriefWork(() => persistPreferences({ ...preferences, deepConfirmed: true }));
    }
    const path = selection.path;
    const sha256 = await hashFile(path);
    const status = await readBenchStatus(sha256);
    const inspected = report?.kind === 'rea' && report.target?.path === path && Number.isSafeInteger(report.summary?.procedures) ? report.summary.procedures : undefined;
    bench = { path, name: basename(path), sha256, folder: cacheFolder(workbenchRoot(), sha256), state: 'partial', running: false, error: '', engine: '',
      total: Number.isSafeInteger(status?.total) && status.total >= 0 ? status.total : inspected };
    await loadBench().catch(() => {});
    if (status?.complete === true && bench.functions?.length) {
      bench.state = 'ready';
      return benchState();
    }
    startBench(rea.script);
    return benchState();
  });
  handle('workbench-status', () => benchState());
  // Stop: the decompile-all run, or the panels' REA job (only one of them runs at a time).
  handle('workbench-cancel', () => {
    if (panelJob?.running) { panelJob.controller.abort(); return true; }
    if (!bench?.running) return false;
    bench.controller.abort();
    return true;
  });
  // One page of the Functions list (at most 300), filtered by name or address.
  handle('workbench-functions', async (filter, offset, limit) => ({ ...filterFunctions(await benchFunctions(), filter, offset, limit), state: benchState().state }));
  // One function's pseudo-C, read from the cache folder by the function's address (never a path), at most 512 KB.
  async function benchCode(id) {
    const entry = findFunction(await benchFunctions(), id);
    const head = { id: entry.id, name: entry.name, address: entry.address, status: entry.status, ...(entry.size !== undefined ? { size: entry.size } : {}) };
    if (entry.status !== 'written') return { ...head, reason: entry.reason ?? '', code: '', lines: 0, truncated: false };
    const { text, truncated } = await readHead(functionPath(bench.folder, entry), codeLimit);
    return { ...head, ...displayCode(text), truncated };
  }
  handle('workbench-code', (id) => benchCode(id));

  // ── The workbench panels: Strings, Imports, Hex and Graph (see workbench-panels.mjs). Read-only. REA runs one
  // command at a time here, never beside decompile-all, with the fixed arguments of rea-run.mjs's panelArguments;
  // results are cached in <cache folder>\panels\, so a program opens its panels at once the next time. The window
  // names a string, an import or a function by its id from the lists, never a path or an offset of its own.
  const busyRea = 'The workbench is busy with REA. Wait for it to finish, or stop it first.';
  const panelState = () => (panelJob ? { kind: panelJob.kind, id: panelJob.id || '', state: panelJob.state, error: panelJob.error || '',
    elapsed: panelJob.running ? Date.now() - panelJob.startedAt : 0 } : { kind: '', id: '', state: 'none', error: '', elapsed: 0 });
  const sendPanel = () => { if (window && !window.isDestroyed?.()) window.webContents.send('workbench-panel-progress', panelState()); };
  const panelsOf = (run = bench) => (run.panels ??= {});
  const panelPath = (run, name) => join(run.folder, panelFolderName, name);
  async function readPanel(run, name) {
    try { const value = JSON.parse((await readHead(panelPath(run, name), 256 * 1024 * 1024)).text); return value && typeof value === 'object' && value.version === 1 ? value : undefined; } catch { return undefined; }
  }
  async function writePanel(run, name, value) {
    await mkdir(join(run.folder, panelFolderName), { recursive: true });
    await writeAtomically(panelPath(run, name), JSON.stringify({ ...value, version: 1 }) + '\n');
  }
  const requireBench = () => {
    if (preferences.uiMode !== 'advanced') throw new Error('The workbench is part of Advanced mode. Turn on Advanced first.');
    if (!bench) throw new Error('Open a program in the workbench first.');
    return bench;
  };
  // Starts one REA job for the panels. work(rea, run) does the runs and keeps the result; progress arrives on
  // workbench-panel-progress, and Stop (workbench-cancel) aborts it.
  async function startPanel(kind, id, work) {
    const run = requireBench();
    if (run.running || panelJob?.running) throw new Error(busyRea);
    const rea = await findRea();
    if (!rea.found) throw new Error('REA was not found. Choose its folder in Settings → Engines.');
    const controller = new AbortController();
    const job = { kind, id, state: 'running', running: true, startedAt: Date.now(), controller, error: '' };
    panelJob = job;
    sendPanel();
    const env = engineEnv(engineSettings.tools, process.env);
    const runOne = (options) => runPanelCommand({ script: rea.script, target: run.path, signal: controller.signal, env, ...options }).then((result) => {
      if (!result.ok) throw new Error(result.error.message);
      return result.json;
    });
    void (async () => {
      try { await work(runOne, run); job.state = 'ready'; }
      catch (error) { job.state = controller.signal.aborted ? 'canceled' : 'failed'; job.error = controller.signal.aborted ? '' : error.message; }
      finally { job.running = false; job.controller = undefined; if (panelJob === job) sendPanel(); }
    })();
    return panelState();
  }
  const jobFor = (kind, id = '') => (panelJob?.running && panelJob.kind === kind && panelJob.id === id ? panelState() : undefined);
  // The Strings or Imports list, from memory or from the cache folder; undefined until REA has been asked.
  async function panelList(kind, run = bench) {
    const panels = panelsOf(run);
    if (panels[kind]) return panels[kind];
    const saved = await readPanel(run, panelFiles[kind]);
    if (saved && kind === 'strings') panels.strings = cachedStrings(saved);
    if (saved && kind === 'imports') panels.imports = cachedImports(saved);
    return panels[kind];
  }
  handle('workbench-panel', async (kind) => {
    if (!isPanelKind(kind)) throw new Error('Choose Strings or Imports.');
    const run = requireBench();
    if (await panelList(kind, run)) return { kind, id: '', state: 'ready', error: '', elapsed: 0 };
    return jobFor(kind) ?? startPanel(kind, '', async (rea, owner) => {
      const json = await rea({ kind });
      const value = kind === 'strings' ? { items: parseStrings(json) } : parseImports(json);
      await writePanel(owner, panelFiles[kind], value);
      panelsOf(owner)[kind] = kind === 'strings' ? value.items : value;
    });
  });
  // The code index: who calls whom, and which strings each function names, from the pseudo-C REA wrote. Built once
  // per state of the function list and kept in panels\code-index.json; while decompiling, an index that already
  // exists is used as it is.
  async function codeIndex(run = bench) {
    const panels = panelsOf(run);
    const functions = await benchFunctions();
    if (panels.index && (indexFits(panels.index, functions) || run.running)) return panels.index;
    panels.indexing ??= (async () => {
      let index = await readPanel(run, panelFiles.index);
      if (!indexFits(index, functions) && !(index?.calls && run.running)) {
        index = await buildCodeIndex(functions, async (entry) => (await readHead(functionPath(run.folder, entry), codeLimit)).text);
        await writePanel(run, panelFiles.index, index).catch(() => {});
      }
      panels.index = index;
      panels.callers = callersOf(index);
      return index;
    })().finally(() => { panels.indexing = undefined; });
    return panels.indexing;
  }
  const listOf = async (kind) => {
    const list = await panelList(kind, requireBench());
    if (!list) throw new Error('Load this list first.');
    return list;
  };
  handle('workbench-strings', async (filter, offset, limit) => {
    const strings = await listOf('strings');
    const index = await codeIndex();
    return filterStrings(strings, filter, offset, limit, (entry) => stringUsers(index, entry).length);
  });
  handle('workbench-string', async (id) => {
    const entry = findString(await listOf('strings'), id);
    const index = await codeIndex();
    return { ...entry, users: functionRows(await benchFunctions(), stringUsers(index, entry)) };
  });
  handle('workbench-imports', async (filter) => {
    const imports = await listOf('imports');
    const index = await codeIndex();
    const functions = await benchFunctions();
    const callers = panelsOf().callers;
    return filterImports(imports, filter, (fn, library) => importUsers(index, functions, fn.name, callers, library.name).length);
  });
  handle('workbench-import', async (id) => {
    const entry = findImport(await listOf('imports'), id);
    const index = await codeIndex();
    const functions = await benchFunctions();
    return { ...entry, users: functionRows(functions, importUsers(index, functions, entry.name, panelsOf().callers, entry.dll)) };
  });
  // Hex: one page (at most 4 KB) of a function's bytes, from its start. The start's file offset comes from REA's
  // address-to-file-offset (one run per function, cached); the bytes are read here from the picked file, inside
  // its size. A function without a file offset (an external one) has no bytes to show.
  async function offsetOf(run, address) {
    const panels = panelsOf(run);
    panels.offsets ??= (await readPanel(run, panelFiles.offsets))?.offsets ?? {};
    return Object.hasOwn(panels.offsets, address) ? panels.offsets[address] : undefined;
  }
  // start: true lets REA run when the offset is not known yet; otherwise the answer is { state: 'needed' }.
  handle('workbench-hex', async (id, page, start = false) => {
    const run = requireBench();
    const entry = findFunction(await benchFunctions(), id);
    if (!Number.isInteger(page) || page < 0 || page > 1e6 || typeof start !== 'boolean') throw new Error('Those bytes are outside this program file.');
    if (entry.status === 'external') throw new Error('This function has no bytes in the program file.');
    const known = await offsetOf(run, entry.address);
    if (known === undefined) {
      if (!start) return jobFor('offset', entry.id) ?? { state: 'needed', id: entry.id };
      return jobFor('offset', entry.id) ?? startPanel('offset', entry.id, async (rea, owner) => {
        const offset = parseFileOffset(await rea({ kind: 'offset', address: entry.address }), entry.address);
        const panels = panelsOf(owner);
        panels.offsets = { ...(panels.offsets ?? {}), [entry.address]: offset ?? null };
        await writePanel(owner, panelFiles.offsets, { offsets: panels.offsets });
      });
    }
    if (!Number.isSafeInteger(known)) throw new Error('This function has no bytes in the program file.');
    const file = await open(run.path);
    try {
      const { size } = await file.stat();
      const range = hexRange({ start: known, length: entry.size, page, size });
      const bytes = Buffer.alloc(range.length);
      const { bytesRead } = await file.read(bytes, 0, range.length, range.offset);
      return { state: 'ready', id: entry.id, name: entry.name, address: entry.address, start: known, page: range.page, pages: range.pages, total: range.total, rows: hexRows(bytes.subarray(0, bytesRead), range.offset) };
    } finally { await file.close(); }
  });
  // Graph: the function's callers and callees, at most 30 a side, from REA's procedure-references when they were
  // asked for (exact), else from the code index (found in the decompiled code).
  async function referencesOf(run, address) {
    const panels = panelsOf(run);
    panels.references ??= (await readPanel(run, panelFiles.references))?.references ?? {};
    return panels.references[address];
  }
  handle('workbench-graph', async (id) => {
    const run = requireBench();
    const functions = await benchFunctions();
    const entry = findFunction(functions, id);
    const exact = await referencesOf(run, entry.address);
    if (Array.isArray(exact?.callers) && Array.isArray(exact.callees)) return { ...graphView(functions, entry.id, exact), source: 'rea' };
    const index = await codeIndex(run);
    const callees = index.calls?.[entry.id];
    return { ...graphView(functions, entry.id, { callees: Array.isArray(callees) ? callees : [], callers: panelsOf(run).callers?.get(entry.id) ?? [] }), source: 'code' };
  });
  handle('workbench-references', async (id) => {
    const run = requireBench();
    const entry = findFunction(await benchFunctions(), id);
    if (Array.isArray((await referencesOf(run, entry.address))?.callers)) return { kind: 'references', id: entry.id, state: 'ready', error: '', elapsed: 0 };
    return jobFor('references', entry.id) ?? startPanel('references', entry.id, async (rea, owner) => {
      const callers = parseReferences(await rea({ kind: 'references', address: entry.address, direction: 'incoming' }), 'incoming');
      const callees = parseReferences(await rea({ kind: 'references', address: entry.address, direction: 'outgoing' }), 'outgoing');
      if (!callers || !callees) throw new Error('REA sent output TwinStudio could not read.');
      const panels = panelsOf(owner);
      panels.references = { ...(panels.references ?? {}), [entry.address]: { callers, callees } };
      await writePanel(owner, panelFiles.references, { references: panels.references });
    });
  });
  handle('workbench-panel-status', () => panelState());
  // Ask the AI about one function: a local or home-network AI only (a cloud id is refused), the question and the
  // function's code fitted to the model's context. It takes a build slot like Just ask, so it waits its turn.
  // Optionally with the string or import selected in its panel as extra context: named by kind and id, looked up in
  // the cached list, and sent to the same local AI only.
  handle('workbench-ask', async (id, question, builder, selected) => {
    const text = checkQuestion(question);
    checkWorkbenchBuilder(builder, localBuilders);
    requireEnabled(builder);
    if (!bench) throw new Error('Open a program in the workbench first.');
    let extra;
    if (selected !== undefined && selected !== null) {
      const fields = selected && typeof selected === 'object' && !Array.isArray(selected) ? Object.keys(selected) : [];
      if (fields.length !== 2 || !isContextKind(selected.kind) || typeof selected.id !== 'string') throw new Error('Choose a string or an import from this program.');
      const kind = selected.kind === 'string' ? 'strings' : 'imports';
      const list = await panelList(kind, bench);
      if (!list) throw new Error('Choose a string or an import from this program.');
      extra = askContext(selected.kind, selected.kind === 'string' ? findString(list, selected.id) : findImport(list, selected.id));
    }
    const fn = await benchCode(id);
    if (fn.status !== 'written' || !fn.code) throw new Error('This function has no readable code.');
    const settings = localBuilders.find((entry) => entry.id === builder);
    const connection = await localConnection(settings);
    const fitting = await localFit(settings, connection);
    const fitted = fitWorkbenchQuestion({ question: text, name: fn.name, address: fn.address, code: fn.code, extra }, { context: fitting.context, name: fitting.name });
    const job = buildQueue.enter('workbench', 'ask', bench.name);
    try {
      try { await job.ready; } catch { throw new Error(changeCanceled); }
      const fit = { budget: fitted.budget, tokens: fitted.tokens, context: fitting.context, name: fitting.name };
      let answer;
      let tooling;
      try {
        // Plugin tools: the workbench asks only a local or home-network AI, so they may be offered here.
        tooling = await pluginTooling('workbench', undefined, job.controller.signal);
        answer = await askWithLocalModel(fitted.text, fitted.instruction, connection, job.controller.signal, fit, tooling);
      } catch (error) {
        rememberContext(builder, error);
        if (job.controller.signal.aborted) throw new Error(changeCanceled);
        throw error;
      }
      return {
        id: fn.id, answer, lines: parseCitations(answer, fitted.linesSent), linesSent: fitted.linesSent, totalLines: fitted.totalLines, trimmed: fitted.trimmed, builder,
        tools: tooling?.calls ?? [], ...(tooling?.unsupported ? { pluginsUnsupported: true } : {}),
        ...(fit.usage ? { tokensIn: fit.usage.tokensIn, tokensOut: fit.usage.tokensOut } : { tokensIn: fitted.tokens, tokensOut: estimateTokens(answer), estimated: true }),
      };
    } finally { buildQueue.leave(job); }
  });
  handle('inspect-website', async (url) => {
    report = await inspectWebsite(url);
    return report;
  });
  handle('import-evidence', async () => {
    const result = await dialog.showOpenDialog(window, { properties: ['openFile'], filters: [{ name: dialogText(appLanguage()).filterJson, extensions: ['json'] }] });
    if (result.canceled) return null;
    const file = await open(result.filePaths[0]);
    try {
      const bytes = Buffer.alloc(4 * 1024 * 1024 + 1);
      const { bytesRead } = await file.read(bytes, 0, bytes.length, 0);
      if (bytesRead === bytes.length) throw new Error('Choose an REA JSON export smaller than 4 MiB.');
      const data = JSON.parse(bytes.subarray(0, bytesRead).toString('utf8').replace(/^\uFEFF/, ''));
      const records = [data, ...(Array.isArray(data?.records) ? data.records : []), ...(Array.isArray(data?.evidence) ? data.evidence : [])]
        .filter((entry) => /^ev_[a-f0-9]{64}$/i.test(entry?.evidence_id) && typeof entry.operation === 'string');
      if (!records.length) throw new Error('No supported REA evidence records were found in this JSON.');
      report = {
        kind: 'rea', count: records.length, records: records.slice(0, 50).map((entry) => ({
          id: entry.evidence_id,
          operation: /^[a-z][a-z0-9_]{0,80}$/i.test(entry.operation) ? entry.operation : 'Unknown operation',
          authority: ['shipped-artifact', 'controlled-replay', 'historical-reference', 'external-service', 'analyst-inference'].includes(entry.authority) ? entry.authority : 'Unspecified',
          sha256: subjectSha256(entry) || undefined,
          limitations: Array.isArray(entry.limitations) ? entry.limitations.length : 0,
        })),
      };
      return report;
    } finally { await file.close(); }
  });
  handle('export', async () => {
    if (!report) throw new Error('Inspect a target first.');
    const output = JSON.stringify(report, null, 2) + '\n';
    const result = await dialog.showSaveDialog(window, { defaultPath: 'twinstudio-inspection.json', filters: [{ name: dialogText(appLanguage()).filterJson, extensions: ['json'] }] });
    if (!result.canceled) await writeFile(result.filePath, output);
    return !result.canceled;
  });
  handle('save', (brief) => {
    const name = typeof brief?.name === 'string' ? brief.name.trim() : '';
    const prompt = typeof brief?.prompt === 'string' ? brief.prompt.trim() : '';
    if (!name || name.length > 100 || !prompt || prompt.length > 8000 || !['create', 'project'].includes(brief.mode)) throw new Error('Enter a name and describe your project.');
    if (brief.mode === 'project' && selection?.kind !== 'folder') throw new Error('Choose your project folder.');
    const kind = brief.mode === 'create' && ['website', 'app', 'game', 'code', 'fresh'].includes(brief.kind) ? brief.kind : undefined;
    const platforms = ['Windows', 'macOS', 'Linux', 'Android', 'iOS', 'Web browser'];
    const appPlatform = kind === 'app' && platforms.includes(brief.appPlatform)
      ? brief.appPlatform : undefined;
    const gamePlatform = kind === 'game' && platforms.includes(brief.gamePlatform)
      ? brief.gamePlatform : undefined;
    const codeToolType = kind === 'code' && ['Calculator', 'Text tool', 'Data formatter', 'Other'].includes(brief.codeToolType)
      ? brief.codeToolType : undefined;
    const builder = typeof brief.builder === 'string' ? brief.builder.trim().slice(0, 80) : '';
    if (!builder) throw new Error('Enter a builder name.');
    const tags = typeof brief.tags === 'string' ? [...new Set(brief.tags.slice(0, 250).split(',').map((tag) => tag.trim()).filter(Boolean))] : [];
    const images = Array.isArray(brief.images) ? [...new Set(brief.images.slice(0, 8))].flatMap((id) => imageSelections.has(id) ? [{ id, ...imageSelections.get(id) }] : []) : [];
    const target = brief.mode === 'project' ? selection.path : (typeof brief.target === 'string' ? brief.target.slice(0, 2048) : '');
    let referenceUrl;
    if (kind && kind !== 'fresh' && typeof brief.referenceUrl === 'string' && brief.referenceUrl.trim()) {
      let url;
      try { url = new URL(brief.referenceUrl.trim()); } catch { throw new Error('Enter a full HTTP or HTTPS reference URL.'); }
      if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.href.length > 2048) throw new Error('Use an HTTP or HTTPS reference link without embedded credentials.');
      referenceUrl = url.href;
    }
    // A study is attached only if it was made in this session and is not attached to another brief yet.
    let study;
    if (kind === 'website' && brief.studyId !== undefined && brief.studyId !== '') {
      study = typeof brief.studyId === 'string' ? pendingStudies.get(brief.studyId) : undefined;
      if (!study) throw new Error('That website study is no longer available. Study the site again.');
    }
    // A new Website project takes the study mode chosen beside Study website, or else the app-wide default.
    const studyMode = kind === 'website' ? (isStudyMode(brief.studyMode) ? brief.studyMode : preferences.studyMode) : undefined;
    const visualGoal = brief.visualGoal === true && brief.mode === 'create'
      && ((isLocalBuilder(builder) && (images.length > 0 || Boolean(study))) || (Object.hasOwn(cloudProviders, builder) && Boolean(study)));
    // A coding agent's model for this project (OpenCode: provider/model; Claude Code: an alias); absent means the
    // agent's default from Settings.
    const agentModel = isAgentId(builder) && isModelName(brief.agentModel) ? brief.agentModel : undefined;
    const item = { id: randomUUID(), name, prompt, mode: brief.mode, kind, appPlatform, gamePlatform, codeToolType, referenceUrl, target, builder, tags, images, visualGoal, studyMode, study: study?.summary, created: new Date().toISOString(), ...(agentModel ? { agentModel } : {}) };
    if (study) appendHistory(item, { type: 'study', ok: true, widths: study.summary.widths, mode: study.summary.mode, startedAt: study.startedAt, endedAt: study.endedAt });
    return (async () => {
      // A Game project built by a coding agent is a Godot 4 game: without Godot it is not saved, and the window says
      // where to get it (Settings → Engines). There is no quiet fallback to a single page.
      // With Rust chosen as its engine it is a Rust game (rust.mjs) instead, and Rust must be ready the same way.
      if (item.mode === 'create' && kind === 'game' && isAgentId(builder)) {
        if (brief.gameEngine === 'rust') {
          const rust = await findRust();
          if (!rust.found) throw new Error(rust.message ?? rustErrors.missing);
          item.engine = 'rust';
        } else if (brief.gameEngine === 'unreal') {
          const unreal = await findUnreal();
          if (!unreal.found) throw new Error(unreal.message ?? unrealErrors.missing);
          item.engine = 'unreal';
        } else if (brief.gameEngine === 'unity') {
          const unity = await findUnity();
          if (!unity.found) throw new Error(unity.message ?? unityErrors.missing);
          item.engine = 'unity';
        } else {
          const godot = await findGodot();
          if (!godot.found) throw new Error(godotErrors.missing);
          Object.assign(item, { engine: 'godot', ...(godot.version ? { godotVersion: godot.version } : {}) });
        }
      }
      const path = await queueBriefWork(async () => {
        const store = item.mode === 'create' ? projectDatabase(preferences.newProjectsFolder) : database();
        if (study) {
          if (pendingStudies.get(study.summary.id) !== study) throw new Error('That website study is no longer available. Study the site again.');
          const folder = studyFolder(store, study.summary.id);
          if (folder !== study.folder) {
            await moveFolder(study.folder, folder);
            study.folder = folder;
          }
        }
        await storeBrief(item, store);
        if (study) pendingStudies.delete(study.summary.id);
        return store;
      });
      if (item.mode === 'create' && isBuildable(builder)) return generateSavedBrief(item, path);
      return summarizeBrief(item);
    })();
  });
  window = new BrowserWindow({
    width: 1230, height: 860, minWidth: 760, minHeight: 600, backgroundColor: '#070913',
    title: 'TwinStudio', icon: join(root, 'assets', 'glass.png'), autoHideMenuBar: true,
    webPreferences: { preload: join(root, 'preload.cjs'), nodeIntegration: false, sandbox: true, contextIsolation: true },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.session.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
  await window.loadFile(join(root, 'index.html'));
}).catch((error) => {
  dialog.showErrorBox('TwinStudio could not start', error.message);
  app.quit();
});
app.on('window-all-closed', () => app.quit());

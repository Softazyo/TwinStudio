const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('studio', {
  choose: (kind) => ipcRenderer.invoke('choose', kind),
  attachImages: () => ipcRenderer.invoke('attach-images'),
  // Inspect software: the mode only (clean or deep); the main process picks the REA commands and the target.
  inspect: (mode) => ipcRenderer.invoke('inspect', mode),
  cancelInspect: () => ipcRenderer.invoke('cancel-inspect'),
  // The Inspect workbench (Advanced mode). It opens the file picked under Inspect, which main keeps; functions are
  // named by their address only, and Ask the AI takes a saved local or home-network AI's id.
  workbenchOpen: () => ipcRenderer.invoke('workbench-open'),
  workbenchStatus: () => ipcRenderer.invoke('workbench-status'),
  workbenchCancel: () => ipcRenderer.invoke('workbench-cancel'),
  workbenchFunctions: (filter, offset, limit) => ipcRenderer.invoke('workbench-functions', filter, offset, limit),
  workbenchCode: (id) => ipcRenderer.invoke('workbench-code', id),
  workbenchAsk: (id, question, builder, selected) => ipcRenderer.invoke('workbench-ask', id, question, builder, selected),
  // The panels beside Readable code: Strings, Imports, Hex and Graph. Strings and imports are named by their id from
  // the lists; Hex and Graph by a function's address. REA runs in main, one job at a time.
  workbenchLoad: (kind) => ipcRenderer.invoke('workbench-panel', kind),
  workbenchPanelStatus: () => ipcRenderer.invoke('workbench-panel-status'),
  workbenchStrings: (filter, offset, limit) => ipcRenderer.invoke('workbench-strings', filter, offset, limit),
  workbenchString: (id) => ipcRenderer.invoke('workbench-string', id),
  workbenchImports: (filter) => ipcRenderer.invoke('workbench-imports', filter),
  workbenchImport: (id) => ipcRenderer.invoke('workbench-import', id),
  workbenchHex: (id, page, start) => ipcRenderer.invoke('workbench-hex', id, page, start === true),
  workbenchGraph: (id) => ipcRenderer.invoke('workbench-graph', id),
  workbenchReferences: (id) => ipcRenderer.invoke('workbench-references', id),
  onWorkbenchPanelProgress: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.removeAllListeners('workbench-panel-progress');
    ipcRenderer.on('workbench-panel-progress', (_event, value) => callback({
      kind: ['strings', 'imports', 'offset', 'references'].includes(value?.kind) ? value.kind : '',
      id: typeof value?.id === 'string' ? value.id.slice(0, 80) : '',
      state: ['running', 'ready', 'failed', 'canceled', 'none'].includes(value?.state) ? value.state : 'none',
      error: typeof value?.error === 'string' ? value.error.slice(0, 400) : '', elapsed: Number(value?.elapsed) || 0,
    }));
  },
  onWorkbenchProgress: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.removeAllListeners('workbench-progress');
    ipcRenderer.on('workbench-progress', (_event, value) => callback({
      state: ['running', 'ready', 'partial', 'canceled', 'failed', 'none'].includes(value?.state) ? value.state : 'none',
      name: typeof value?.name === 'string' ? value.name.slice(0, 260) : '', done: Number(value?.done) || 0, functions: Number(value?.functions) || 0,
      total: Number.isInteger(value?.total) ? value.total : undefined, elapsed: Number(value?.elapsed) || 0,
      error: typeof value?.error === 'string' ? value.error.slice(0, 400) : '', engine: typeof value?.engine === 'string' ? value.engine.slice(0, 60) : '',
    }));
  },
  // Advanced mode's Full log: every stored step of a project, numbers only.
  projectLog: (id) => ipcRenderer.invoke('project-log', id),
  onInspectProgress: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.removeAllListeners('inspect-progress');
    ipcRenderer.on('inspect-progress', (_event, value) => callback({
      command: typeof value?.command === 'string' ? value.command.slice(0, 60) : '', index: Number(value?.index) || 0, count: Number(value?.count) || 0,
    }));
  },
  // Settings → Engines. Targets are 'rea', 'folder' or a tool id; paths come only from native dialogs in main.
  enginesStatus: () => ipcRenderer.invoke('engines-status'),
  checkRea: () => ipcRenderer.invoke('engines-check-rea'),
  chooseEngine: (target) => ipcRenderer.invoke('engines-choose', target),
  clearEngine: (target) => ipcRenderer.invoke('engines-clear', target),
  downloadEngine: (id) => ipcRenderer.invoke('engines-download', id),
  // Settings → Engines → Rust: download the Rust game kit after the confirmation in main. Resolves to the new status.
  setupRustKit: () => ipcRenderer.invoke('engines-rust-kit'),
  // Settings → Engines → Unreal Engine: let the safety box read Unreal's machine ID (main asks first), and the
  // graphics card for Play ('' = Automatic, else a card's name from the status). Both resolve to the new status.
  allowUnrealKey: () => ipcRenderer.invoke('engines-unreal-grant'),
  setUnrealAdapter: (name) => ipcRenderer.invoke('engines-unreal-adapter', typeof name === 'string' ? name.slice(0, 128) : ''),
  cancelEngineDownload: (id) => ipcRenderer.invoke('engines-cancel-download', id),
  openEnginePage: (id) => ipcRenderer.invoke('engines-open-page', id),
  onEngineProgress: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.removeAllListeners('engine-progress');
    ipcRenderer.on('engine-progress', (_event, value) => callback({
      id: typeof value?.id === 'string' ? value.id.slice(0, 40) : '', received: Number(value?.received) || 0, total: Number(value?.total) || 0, stage: value?.stage === 'unpack' ? 'unpack' : '',
    }));
  },
  inspectWebsite: (url) => ipcRenderer.invoke('inspect-website', url),
  studyWebsite: (request) => ipcRenderer.invoke('study-website', request),
  cancelStudy: () => ipcRenderer.invoke('cancel-study'),
  studyImage: (id, width, page) => ipcRenderer.invoke('study-image', id, width, page),
  // Progress lines from a running study. Only the stage name, width and page number reach the page, never the IPC event.
  onStudyProgress: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.removeAllListeners('study-progress');
    ipcRenderer.on('study-progress', (_event, value) => callback({
      stage: String(value?.stage ?? ''), width: Number(value?.width) || undefined, page: Number(value?.page) || undefined, pages: Number(value?.pages) || undefined,
    }));
  },
  // Compare and refine. Projects and versions are named by id and number only; the main process finds the files.
  compareProject: (id) => ipcRenderer.invoke('compare-project', id),
  refineProject: (id) => ipcRenderer.invoke('refine-project', id),
  cancelRefine: (id) => ipcRenderer.invoke('cancel-build', id),
  useVersion: (id, n) => ipcRenderer.invoke('use-version', id, n),
  pinVersion: (id, n, pinned) => ipcRenderer.invoke('pin-version', id, n, pinned),
  pinnedSize: () => ipcRenderer.invoke('pinned-size'),
  versionImage: (id, n, width) => ipcRenderer.invoke('version-image', id, n, width),
  projectPicture: (id, n) => ipcRenderer.invoke('project-picture', id, n),
  onCompareProgress: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.removeAllListeners('compare-progress');
    ipcRenderer.on('compare-progress', (_event, value) => callback({
      id: typeof value?.id === 'string' ? value.id : undefined,
      stage: String(value?.stage ?? ''), width: Number(value?.width) || undefined, round: Number(value?.round) || undefined, rounds: Number(value?.rounds) || undefined,
      // A request shortened to fit the model's context: its size, whether pictures were left out, and which AI.
      limit: Number.isInteger(value?.limit) ? value.limit : undefined, images: value?.images === true, builder: typeof value?.builder === 'string' ? value.builder : undefined,
    }));
  },
  // Ask for a change. The request text, the mode ('change' or 'ask'), and optionally the id of another saved AI
  // for this one request; the main process checks all of them. A change waits as a draft: keep, discard, preview
  // it, or show its screenshots ('old' or 'new', at 1440, 768 or 390 px).
  // model: a coding agent's model for this one request (OpenCode provider/model, or a Claude Code alias).
  changeProject: (id, request, mode, builder, model) => ipcRenderer.invoke('change-project', id, request, mode, builder, model),
  // Settings → AI Builders → Coding agents. A program path comes only from the native dialog in main.
  agentsStatus: () => ipcRenderer.invoke('agents-status'),
  agentsDetect: () => ipcRenderer.invoke('agents-detect'),
  chooseAgent: (id) => ipcRenderer.invoke('agents-choose', id),
  clearAgent: (id) => ipcRenderer.invoke('agents-clear', id),
  agentModel: (id, model) => ipcRenderer.invoke('agents-model', id, model),
  // A running agent's progress: the kind of step, a short relative path and short text. Text only.
  onAgentProgress: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.removeAllListeners('agent-progress');
    ipcRenderer.on('agent-progress', (_event, value) => callback({
      id: typeof value?.id === 'string' ? value.id.slice(0, 100) : '',
      kind: ['start', 'read', 'write', 'edit', 'search', 'step', 'text', 'done', 'error'].includes(value?.kind) ? value.kind : 'step',
      path: typeof value?.path === 'string' ? value.path.slice(0, 200) : '',
      text: typeof value?.text === 'string' ? value.text.slice(0, 300) : '',
    }));
  },
  keepDraft: (id) => ipcRenderer.invoke('keep-draft', id),
  discardDraft: (id) => ipcRenderer.invoke('discard-draft', id),
  previewDraft: (id) => ipcRenderer.invoke('preview-draft', id),
  draftImage: (id, side, width) => ipcRenderer.invoke('draft-image', id, side, width),
  // A Godot game: its files and the Godot found ('active' version or the waiting 'draft'), Play and Open in Godot.
  godotProject: (id, side) => ipcRenderer.invoke('godot-project', id, side),
  godotPlay: (id, side) => ipcRenderer.invoke('godot-play', id, side),
  godotOpen: (id, side) => ipcRenderer.invoke('godot-open', id, side),
  // Builds, refinements, changes and questions in progress or waiting for a build slot: project id, kind, name, state, how many ahead.
  buildQueue: () => ipcRenderer.invoke('build-queue'),
  onBuildQueue: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.removeAllListeners('build-queue');
    ipcRenderer.on('build-queue', (_event, list) => callback((Array.isArray(list) ? list : []).map((job) => ({
      id: String(job?.id ?? ''), kind: ['refine', 'change', 'ask'].includes(job?.kind) ? job.kind : 'build', name: String(job?.name ?? ''),
      state: job?.state === 'waiting' ? 'waiting' : 'running', ahead: Number.isInteger(job?.ahead) ? job.ahead : undefined,
    }))));
  },
  detectAi: () => ipcRenderer.invoke('detect-ai'),
  importEvidence: () => ipcRenderer.invoke('import-evidence'),
  saveFeedback: (feedback) => ipcRenderer.invoke('save-feedback', feedback),
  feedbackGithub: (feedback) => ipcRenderer.invoke('feedback-github', feedback),
  releaseInfo: () => ipcRenderer.invoke('release-info'),
  checkUpdate: (automatic) => ipcRenderer.invoke('check-update', automatic),
  openRelease: () => ipcRenderer.invoke('open-release'),
  save: (brief) => ipcRenderer.invoke('save', brief),
  retryBuild: (id, replacement) => ipcRenderer.invoke('retry-build', id, replacement),
  cancelBuild: (id) => ipcRenderer.invoke('cancel-build', id),
  deleteProject: (id) => ipcRenderer.invoke('delete-project', id),
  briefs: () => ipcRenderer.invoke('briefs'),
  notices: () => ipcRenderer.invoke('notices'),
  forgetCloudBuilder: (id) => ipcRenderer.invoke('forget-cloud-builder', id),
  removeBuilderSettings: (id) => ipcRenderer.invoke('remove-builder-settings', id),
  builderAvailable: () => ipcRenderer.invoke('builder-available'),
  builderSettings: () => ipcRenderer.invoke('builder-settings'),
  cloudBuilders: () => ipcRenderer.invoke('cloud-builders'),
  preferences: () => ipcRenderer.invoke('preferences'),
  savePreferences: (settings) => ipcRenderer.invoke('save-preferences', settings),
  projectFolderSetting: (key, clear) => ipcRenderer.invoke('project-folder-setting', key, clear),
  listCloudModels: (settings) => ipcRenderer.invoke('list-cloud-models', settings),
  saveCloudBuilder: (settings) => ipcRenderer.invoke('save-cloud-builder', settings),
  saveBuilderSettings: (settings) => ipcRenderer.invoke('save-builder-settings', settings),
  testBuilderSettings: (settings) => ipcRenderer.invoke('test-builder-settings', settings),
  // What each saved local or home-network AI can read at once: id, tokens and where the number came from.
  builderContext: () => ipcRenderer.invoke('builder-context'),
  previewProject: (id) => ipcRenderer.invoke('preview-project', id),
  exportProject: (id) => ipcRenderer.invoke('export-project', id),
  // The project page: rename in place, duplicate (the brief and the page in use) and open the project's folder.
  renameProject: (id, name) => ipcRenderer.invoke('rename-project', id, name),
  duplicateProject: (id, name) => ipcRenderer.invoke('duplicate-project', id, name),
  openProjectFolder: (id) => ipcRenderer.invoke('open-project-folder', id),
  // Settings → Safety. The owner's answers to the builder's questions (null lets the AI decide; otherwise one
  // choice index or null per question), the project's own choices ({ questions, autoMode }), and taking back
  // "Always for this project" for one project or for all of them. The main process checks every value.
  answerQuestions: (id, answers) => ipcRenderer.invoke('answer-questions', id, answers),
  projectSafety: (id, value) => ipcRenderer.invoke('project-safety', id, value),
  revokeCloudApproval: (id) => ipcRenderer.invoke('revoke-cloud-approval', id),
  revokeAllCloudApprovals: () => ipcRenderer.invoke('revoke-all-cloud-approvals'),
  // Settings → Plugins. Plugins are named by their name; the main process checks every value, keeps saved secrets
  // encrypted and never sends them back. Import scans return entries named by a key, and Add takes those keys.
  plugins: () => ipcRenderer.invoke('plugins-list'),
  savePlugin: (value, editing) => ipcRenderer.invoke('plugin-save', value, editing),
  removePlugin: (name) => ipcRenderer.invoke('plugin-remove', name),
  enablePlugin: (name, enabled) => ipcRenderer.invoke('plugin-enable', name, enabled),
  testPlugin: (name) => ipcRenderer.invoke('plugin-test', name),
  scanPluginImports: () => ipcRenderer.invoke('plugins-import-scan'),
  addPluginImports: (keys) => ipcRenderer.invoke('plugins-import-add', keys),
  // A tool call waiting for the owner: answer 'once', 'always' or 'deny'. Take back "Always allow this plugin".
  answerPluginApproval: (id, choice) => ipcRenderer.invoke('plugin-approval-answer', id, choice),
  revokePluginApproval: (id, plugin) => ipcRenderer.invoke('revoke-plugin-approval', id, plugin),
  addGameFiles: (id) => ipcRenderer.invoke('game-files-add', id),
  removeGameFile: (id, name) => ipcRenderer.invoke('game-files-remove', id, name),
  assetsState: () => ipcRenderer.invoke('assets-state'),
  assetsSave: (value) => ipcRenderer.invoke('assets-save', value),
  makeGameAsset: (id, value) => ipcRenderer.invoke('game-asset-make', id, value),
  setAssetBudget: (id, amount) => ipcRenderer.invoke('game-asset-budget', id, amount),
  makeWishList: (id, names) => ipcRenderer.invoke('game-wishlist-make', id, names),
  dismissWishList: (id) => ipcRenderer.invoke('game-wishlist-dismiss', id),
  revokeAllPluginApprovals: () => ipcRenderer.invoke('revoke-all-plugin-approvals'),
  // Only these fields reach the page: the request id, where it runs (a project id or 'workbench'), the plugin and
  // tool names, the arguments as plain text, and whether "Always" may be offered.
  onPluginApproval: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.removeAllListeners('plugin-approval');
    ipcRenderer.on('plugin-approval', (_event, value) => callback({
      id: typeof value?.id === 'string' ? value.id.slice(0, 64) : '', where: typeof value?.where === 'string' ? value.where.slice(0, 64) : '',
      plugin: typeof value?.plugin === 'string' ? value.plugin.slice(0, 40) : '', tool: typeof value?.tool === 'string' ? value.tool.slice(0, 128) : '',
      args: typeof value?.args === 'string' ? value.args.slice(0, 2000) : '', always: value?.always === true,
    }));
  },
  onPluginApprovalDone: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.removeAllListeners('plugin-approval-done');
    ipcRenderer.on('plugin-approval-done', (_event, value) => callback({ id: typeof value?.id === 'string' ? value.id.slice(0, 64) : '' }));
  },
  onPluginStatus: (callback) => {
    if (typeof callback !== 'function') return;
    ipcRenderer.removeAllListeners('plugin-status');
    ipcRenderer.on('plugin-status', (_event, value) => callback({
      name: typeof value?.name === 'string' ? value.name.slice(0, 40) : '',
      status: {
        state: ['idle', 'starting', 'running', 'stopped', 'error'].includes(value?.status?.state) ? value.status.state : 'idle',
        tools: Number.isInteger(value?.status?.tools) ? value.status.tools : undefined,
        toolNames: Array.isArray(value?.status?.toolNames) ? value.status.toolNames.filter((name) => typeof name === 'string').slice(0, 256).map((name) => name.slice(0, 128)) : undefined,
        error: typeof value?.status?.error === 'string' ? value.status.error.slice(0, 300) : undefined,
      },
    }));
  },
  export: () => ipcRenderer.invoke('export'),
});

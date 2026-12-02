// TwinStudio shortcuts for the change box on the project page. The same list opens from the Shortcuts button
// beside the box and when "/" is typed at the start of the box, filtered as you type. This file only says which
// items exist, when each is shown and when it can be chosen; studio.js runs each one through the button or call
// that already does the same thing on the page. Choosing an item never sends text to an AI by itself.
// An Advanced mode (not built yet) may later hide the Shortcuts button and keep only typing "/".
(() => {
  const root = typeof window === 'object' ? window : globalThis;
  // label and hint: catalogue keys (assets/i18n/<code>.json); studio.js may pick another label for the same item
  // (Compare with my pictures, Unpin this version).
  const items = Object.freeze([
    { id: 'refine', command: '/refine', group: 'work', label: 'refine.run', hint: 'sc.refine.hint' },
    { id: 'compare', command: '/compare', group: 'work', label: 'compare.run', hint: 'sc.compare.hint' },
    { id: 'study', command: '/study', group: 'work', label: 'sc.study', hint: 'sc.study.hint' },
    { id: 'undo', command: '/undo', group: 'work', label: 'sc.undo', hint: 'sc.undo.hint' },
    { id: 'pin', command: '/pin', group: 'work', label: 'project.pin', hint: 'sc.pin.hint' },
    { id: 'rename', command: '/rename', group: 'project', label: 'project.rename', hint: 'sc.rename.hint' },
    { id: 'duplicate', command: '/duplicate', group: 'project', label: 'project.duplicate', hint: 'sc.duplicate.hint' },
    { id: 'open', command: '/open', group: 'project', label: 'project.preview', hint: 'sc.open.hint' },
    { id: 'folder', command: '/folder', group: 'project', label: 'project.openFolder', hint: 'sc.folder.hint' },
    { id: 'export', command: '/export', group: 'project', label: 'project.export', hint: 'sc.export.hint' },
    { id: 'ask', command: '/ask', group: 'modes', label: 'pp.mode.ask', hint: 'sc.ask.hint' },
    { id: 'change', command: '/change', group: 'modes', label: 'pp.mode.change', hint: 'sc.change.hint' },
    { id: 'ai', command: '/ai', group: 'modes', label: 'sc.ai', hint: 'sc.ai.hint' },
  ].map((item) => Object.freeze(item)));
  const groups = Object.freeze(['work', 'project', 'modes']);

  // For each item: [shown, enabled] for a project in this state.
  //   built        the project has a page          comparable  a website with a study, or an app or game with pictures
  //   refineShown  the Refine button is on the page refineReady Refine can start (a model AI that is on and allowed)
  //   website      a Website project               studyUrl    it has an address to study
  //   previous     the version before the one in use, or undefined
  //   pinShown     the Pin button is on the page    working     a build, refinement, change, comparison or study runs
  //   studying     a website study runs anywhere    mode        'change' or 'ask'
  //   ais          how many AIs could take a change now
  const rules = {
    refine: (s) => [s.comparable && s.refineShown, s.refineReady && !s.working],
    compare: (s) => [s.comparable, !s.working],
    study: (s) => [s.website && s.studyUrl, !s.working && !s.studying],
    undo: (s) => [s.built && Number.isInteger(s.previous), !s.working],
    pin: (s) => [s.pinShown, !s.working],
    rename: (s) => [true, !s.working],
    duplicate: () => [true, true],
    open: (s) => [s.built, true],
    folder: () => [true, true],
    export: (s) => [s.built, true],
    ask: (s) => [s.built, s.mode !== 'ask'],
    change: (s) => [s.built, s.mode !== 'change'],
    ai: (s) => [s.built, s.ais > 0],
  };

  // The items that make sense for this project, in their groups' order, each with enabled: true or false.
  function shortcutList(state = {}) {
    return items.flatMap((item) => {
      const [shown, enabled] = rules[item.id](state);
      return shown ? [{ ...item, enabled: Boolean(enabled) }] : [];
    });
  }

  // What follows a "/" at the start of the box, while it is one word: the filter. Undefined when the list is closed.
  function shortcutQuery(value) {
    const text = typeof value === 'string' ? value : '';
    if (!text.startsWith('/') || /\s/.test(text)) return undefined;
    return text.slice(1).toLowerCase();
  }

  // Items whose command starts with the query, or whose label (in the window's language) contains it.
  function filterShortcuts(list, query, label = () => '') {
    const text = String(query ?? '').replace(/^\//, '').trim().toLowerCase();
    if (!text) return list;
    return list.filter((item) => item.command.slice(1).startsWith(text) || String(label(item)).toLowerCase().includes(text));
  }

  // The item a box holding exactly its command (such as "/undo") stands for, so Enter runs it instead of sending it.
  const commandItem = (list, value) => list.find((item) => item.command === String(value ?? '').trim().toLowerCase());

  root.TwinShortcuts = Object.freeze({ items, groups, shortcutList, shortcutQuery, filterShortcuts, commandItem });
})();

// TwinStudio presentation script (Claude). Presentation only: it never calls window.studio and never changes
// studio.js state. It keeps four attributes on <body> in step with the page so studio.css can style it:
//   data-view   home | work      the composer home screen, or the studio (brief + twin)
//   data-mode   create | project | inspect
//   data-flavor fresh | website | app | game | code | inspect
//   data-light  auto | trio | twin | cyan | violet | off
// studio.js sets data-page="project" and data-project-kind while a saved project is open; its section flavour
// then follows that project, and the view is always the studio.
(() => {
  const $ = (id) => document.getElementById(id);
  const body = document.body;
  const form = $('brief');
  if (!form) return;
  // Eyebrow, headline and line under it for each section, as catalogue keys (assets/i18n/<code>.json).
  const TEXT = {
    fresh: ['kind.fresh', 'flavor.fresh.title', 'flavor.fresh.description'],
    website: ['kind.website', 'flavor.website.title', 'flavor.website.description'],
    app: ['kind.app', 'flavor.app.title', 'flavor.app.description'],
    game: ['kind.gameShort', 'flavor.game.title', 'flavor.game.description'],
    code: ['kind.code', 'flavor.code.title', 'flavor.code.description'],
  };
  const t = (key) => window.I18N?.t(key) ?? key;
  const LIGHTS = {
    trio: ['#00e5ff', '#8b5cf6', '#3d7bff'], twin: ['#00e5ff', '#8b5cf6', '#00e5ff'],
    cyan: ['#00e5ff', '#00a3ff', '#7df3ff'], violet: ['#8b5cf6', '#6d3fe0', '#c4b5fd'],
  };
  let view = 'home';
  const setText = (node, text) => { if (node && node.textContent !== text) node.textContent = text; };
  const currentMode = () => document.querySelector('button[data-mode][aria-pressed="true"]')?.dataset.mode ?? 'create';

  function sync() {
    const mode = currentMode();
    const project = body.dataset.page === 'project' ? body.dataset.projectKind : undefined;
    const kind = project || form.elements.kind.value || 'fresh';
    if (mode !== 'create' || project) view = 'work';
    body.dataset.mode = mode;
    body.dataset.flavor = mode === 'inspect' ? 'inspect' : mode === 'project' ? 'fresh' : kind;
    body.dataset.view = view;
    if (mode === 'create') {
      const [eyebrow, title, description] = (TEXT[kind] ?? TEXT.fresh).map(t);
      setText($('ui-eyebrow'), eyebrow);
      setText($('title'), title);
      setText($('description'), description);
    } else setText($('ui-eyebrow'), t(mode === 'inspect' ? 'flavor.inspect.eyebrow' : 'nav.project'));
  }
  // studio.js redraws its own text first on a language change; then the section headline is drawn again here.
  document.addEventListener('twinstudio:language', () => sync());

  // Capture phase, so the view is decided before studio.js handles the same click.
  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    // studio.js ignores its own buttons while it is busy (body[data-busy]), so the view must not change either.
    if (body.dataset.busy === 'true' && !target.closest('#ui-continue')) return;
    if (target.closest('button[data-mode="create"]')) view = 'home';
    else if (target.closest('#ui-continue, #idea-list button, #saved button, #use-evidence')) view = 'work';
    else return;
    setTimeout(sync); // after studio.js has handled the same click and changed the project type
    if (target.closest('#ui-continue')) setTimeout(() => (form.elements.name.value ? form.elements.prompt : form.elements.name).focus());
  }, true);
  form.addEventListener('change', sync);
  // studio.js rewrites the title and the pressed workflow button in reset(); follow it.
  new MutationObserver(sync).observe(document.querySelector('.workflow-nav'), { attributes: true, subtree: true, attributeFilter: ['aria-pressed'] });
  new MutationObserver(sync).observe($('title'), { childList: true, characterData: true, subtree: true });
  new MutationObserver(sync).observe(body, { attributes: true, attributeFilter: ['data-page', 'data-project-kind'] });

  // Lighting: colour preset and strength, remembered between sessions.
  const swatches = [...document.querySelectorAll('#ui-lighting [data-light]')];
  const glow = $('ui-glow');
  function applyLight(light) {
    const colours = LIGHTS[light];
    body.dataset.light = light;
    ['--a1', '--a2', '--a3'].forEach((name, index) => (colours ? body.style.setProperty(name, colours[index]) : body.style.removeProperty(name)));
    for (const swatch of swatches) swatch.setAttribute('aria-pressed', String(swatch.dataset.light === light));
  }
  const applyGlow = () => body.style.setProperty('--str', String(glow.value / 100));
  const savedLight = localStorage.getItem('twinstudio-light');
  applyLight(swatches.some((swatch) => swatch.dataset.light === savedLight) ? savedLight : 'auto');
  const savedGlow = Number(localStorage.getItem('twinstudio-glow'));
  if (savedGlow >= 20 && savedGlow <= 140) glow.value = savedGlow;
  applyGlow();
  for (const swatch of swatches) swatch.addEventListener('click', () => {
    localStorage.setItem('twinstudio-light', swatch.dataset.light);
    applyLight(swatch.dataset.light);
  });
  glow.addEventListener('input', () => {
    localStorage.setItem('twinstudio-glow', glow.value);
    applyGlow();
  });

  sync();
})();

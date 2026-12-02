// TwinStudio website study. Opens a public HTTPS page in a hidden, sandboxed browser window with its own
// in-memory session, and keeps what a visitor sees at three widths: screenshots, design tokens, a layout
// outline, headings, links, form structure, visible text and accessibility counts. Full mode also keeps the
// page's rendered HTML, its style sheets and the list of requests it made. Skimmed never runs that code.
// main.mjs passes in the Electron objects, so these rules can be tested in plain Node.
import { randomUUID } from 'node:crypto';
import { lookup } from 'node:dns/promises';
import { mkdir, open, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { publicHostName, resolvePublicHost } from './website.mjs';
import { siteScheme } from './site-serve.mjs';

export const studyWidths = Object.freeze([1440, 768, 390]);
export const studyIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
export const studyLimits = Object.freeze({
  total: 90000, load: 20000, settle: 5000, widthSettle: 4000, viewportHeight: 900, shotHeight: 6000,
  text: 20000, html: 1024 * 1024, css: 1024 * 1024, requests: 300, shotBytes: 24 * 1024 * 1024,
});
const isolatedWorld = 1999;
const quietTypes = new Set(['webSocket', 'media', 'ping', 'cspReport']);
const cleanNote = 'Skimmed study: TwinStudio kept the visible result only, that is screenshots, design tokens, layout outline, headings, links, form structure, visible text and accessibility counts. It did not read the page\'s HTML, style sheets, scripts or network requests.';
const deepNote = 'Full: what a visitor sees, plus the rendered HTML, the style sheets and the list of requests the page made (deep.json). For your own site or one you are allowed to study.';

export const isPng = (buffer) => Buffer.isBuffer(buffer) && buffer.length > 8 && buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
const nodeLookup = (host) => lookup(host, { all: true, verbatim: true });

// The address typed by the user: HTTPS on the default port, no user name or password, and a host whose
// every address is public. Returns the URL without its fragment.
export async function checkStudyUrl(input, resolve) {
  if (typeof input !== 'string' || !input.trim() || input.length > 2048) throw new Error('Enter a public HTTPS website URL.');
  let url;
  try { url = new URL(input.trim()); } catch { throw new Error('Enter a full URL beginning with https://.'); }
  if (url.protocol !== 'https:') throw new Error('Only HTTPS websites can be studied. Enter an address beginning with https://.');
  if (url.username || url.password) throw new Error('Remove the user name or password from the address.');
  if (url.port) throw new Error('Use a public HTTPS address on the default port.');
  url.hash = '';
  await resolvePublicHost(url.hostname, resolve);
  return url;
}

// Decides each request the studied page makes. In-page data and blob addresses pass; everything else must be
// HTTPS or WSS to a public host. Host answers are kept for the rest of the study.
export function createRequestGuard(resolve) {
  const hosts = new Map();
  const hostAllowed = (hostname) => {
    if (!hosts.has(hostname)) hosts.set(hostname, resolvePublicHost(hostname, resolve).then(() => true, () => false));
    return hosts.get(hostname);
  };
  return async (address) => {
    let url;
    try { url = new URL(address); } catch { return false; }
    if (url.protocol === 'data:' || url.protocol === 'blob:' || url.href === 'about:blank') return true;
    if (!['https:', 'wss:'].includes(url.protocol) || url.username || url.password) return false;
    return hostAllowed(url.hostname);
  };
}

// Both the browser session's resolver (when Electron offers one) and the system resolver must agree that a
// host is public, so the check sees the answer the browser itself uses.
function sessionResolver(ses) {
  if (typeof ses.resolveHost !== 'function') return nodeLookup;
  return async (host) => {
    const [browser, system] = await Promise.allSettled([ses.resolveHost(host), nodeLookup(host)]);
    const addresses = [
      ...(browser.status === 'fulfilled' && Array.isArray(browser.value?.endpoints) ? browser.value.endpoints.map(({ address }) => address) : []),
      ...(system.status === 'fulfilled' ? system.value.map(({ address }) => address) : []),
    ];
    if (!addresses.length) throw new Error('Not found');
    return addresses;
  };
}

// ── Runs inside the studied page, in an isolated world, and only reads. Keep it self-contained. ──
function describePage() {
  const canvas = document.createElement('canvas');
  canvas.width = 1;
  canvas.height = 1;
  const paint = canvas.getContext('2d', { willReadFrequently: true });
  const colours = new Map();
  const toHex = (value) => {
    if (!value || value === 'transparent' || value === 'none') return null;
    if (colours.has(value)) return colours.get(value);
    let r; let g; let b; let a = 1;
    const m = /^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/.exec(value);
    if (m) {
      [r, g, b] = [Number(m[1]), Number(m[2]), Number(m[3])];
      if (m[4] !== undefined) a = m[5] ? Number(m[4]) / 100 : Number(m[4]);
    } else if (paint) {
      paint.clearRect(0, 0, 1, 1);
      paint.fillStyle = '#000000';
      paint.fillStyle = value;
      paint.fillRect(0, 0, 1, 1);
      const pixel = paint.getImageData(0, 0, 1, 1).data;
      [r, g, b, a] = [pixel[0], pixel[1], pixel[2], pixel[3] / 255];
    }
    let hex = null;
    if (r !== undefined && a > 0.02) {
      const two = (n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
      hex = '#' + two(r) + two(g) + two(b) + (a < 0.98 ? two(a * 255) : '');
    }
    colours.set(value, hex);
    return hex;
  };
  const counters = {};
  const bump = (name, value, weight = 1) => {
    if (value === null || value === undefined || value === '') return;
    const map = counters[name] ?? (counters[name] = new Map());
    map.set(value, (map.get(value) ?? 0) + weight);
  };
  const ranked = (name, n) => [...(counters[name] ?? new Map())].sort((x, y) => y[1] - x[1]).slice(0, n).map(([value, count]) => ({ value, count }));
  const clean = (text, n) => String(text ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  const visible = (el, cs = getComputedStyle(el)) => {
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse' || Number(cs.opacity) === 0) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };
  const [sx, sy, vw, vh] = [scrollX, scrollY, innerWidth, innerHeight];
  const box = (el) => {
    const rect = el.getBoundingClientRect();
    return { x: Math.round(rect.left + sx), y: Math.round(rect.top + sy), w: Math.round(rect.width), h: Math.round(rect.height) };
  };
  const ownText = (el) => [...el.childNodes].some((node) => node.nodeType === 3 && node.nodeValue.trim());
  const zero = /^0(?:px)?$/;
  const root = document.body ?? document.documentElement;

  let seen = 0;
  for (const el of root.getElementsByTagName('*')) {
    if (seen >= 5000) break;
    if (el.ownerSVGElement) continue;
    const cs = getComputedStyle(el);
    if (!visible(el, cs)) continue;
    seen++;
    if (ownText(el)) {
      bump('textColors', toHex(cs.color));
      bump('fonts', clean(cs.fontFamily, 160));
      bump('fontSizes', cs.fontSize);
      bump('fontWeights', String(cs.fontWeight));
    }
    bump('backgrounds', toHex(cs.backgroundColor));
    for (const side of ['Top', 'Right', 'Bottom', 'Left']) {
      if (parseFloat(cs['border' + side + 'Width']) > 0 && cs['border' + side + 'Style'] !== 'none') { bump('borders', toHex(cs['border' + side + 'Color'])); break; }
    }
    if (!zero.test(cs.borderTopLeftRadius)) bump('radii', cs.borderTopLeftRadius);
    for (const property of ['paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'marginTop', 'marginBottom', 'rowGap', 'columnGap']) {
      const value = cs[property];
      if (value && /px$/.test(value) && !zero.test(value)) bump('spacing', value);
    }
    if (cs.boxShadow && cs.boxShadow !== 'none') bump('shadows', clean(cs.boxShadow, 160));
    if (/px$/.test(cs.maxWidth)) bump('maxWidths', cs.maxWidth);
    if (el.matches('a[href], button, [role=button], input[type=submit], input[type=button]')) {
      bump('accents', toHex(cs.backgroundColor), 2);
      if (el.matches('a[href]')) bump('accents', toHex(cs.color));
    }
  }
  const pageBackground = toHex(getComputedStyle(root).backgroundColor) ?? toHex(getComputedStyle(document.documentElement).backgroundColor) ?? '#ffffff';

  const implicitRole = { header: 'banner', nav: 'navigation', main: 'main', footer: 'contentinfo', aside: 'complementary', form: 'form', section: 'region', dialog: 'dialog' };
  const outline = [];
  const picked = new Set();
  const consider = (el) => {
    if (picked.has(el) || outline.length >= 80 || !visible(el)) return;
    const b = box(el);
    if (b.w * b.h < 400) return;
    picked.add(el);
    const tag = el.tagName.toLowerCase();
    const heading = el.querySelector('h1,h2,h3');
    outline.push({ tag, role: el.getAttribute('role') || implicitRole[tag] || '', label: clean(el.getAttribute('aria-label') || heading?.textContent || '', 80), box: b, el });
  };
  document.querySelectorAll('header,nav,main,footer,aside,section,form,dialog[open],[role=banner],[role=navigation],[role=main],[role=contentinfo],[role=complementary],[role=search],[role=region]').forEach(consider);
  // Large blocks under the body and under main. A lone wrapper is followed down to the blocks inside it.
  const blocks = (parent, level) => {
    const large = [...parent.children].filter((child) => {
      const rect = child.getBoundingClientRect();
      return rect.width * rect.height >= vw * vh * 0.02;
    });
    for (const child of large) consider(child);
    if (large.length === 1 && level < 4) blocks(large[0], level + 1);
  };
  for (const parent of [document.body, document.querySelector('main')].filter(Boolean)) blocks(parent, 0);
  for (const item of outline) {
    let depth = 0;
    for (let parent = item.el.parentElement; parent; parent = parent.parentElement) if (picked.has(parent)) depth++;
    item.depth = depth;
  }
  outline.sort((x, y) => x.box.y - y.box.y || x.depth - y.depth);

  const headings = [];
  let previous = 0;
  let orderIssues = 0;
  let h1Count = 0;
  for (const heading of document.querySelectorAll('h1,h2,h3,h4,h5,h6')) {
    if (!visible(heading)) continue;
    const level = Number(heading.tagName[1]);
    if (level === 1) h1Count++;
    if (previous && level > previous + 1) orderIssues++;
    previous = level;
    if (level <= 3 && headings.length < 80) headings.push({ level, text: clean(heading.innerText || heading.textContent, 200) });
  }

  const links = [];
  const linkKeys = new Set();
  // Every visible link, also in-page ones such as "#contact" that the list below leaves out.
  let linkCount = 0;
  for (const a of document.querySelectorAll('a[href]')) { if (linkCount >= 2000) break; if (visible(a)) linkCount++; }
  for (const a of document.querySelectorAll('a[href]')) {
    if (links.length >= 150) break;
    if (!/^https?:/i.test(a.href) || !visible(a)) continue;
    const text = clean(a.innerText || a.getAttribute('aria-label') || a.title || a.querySelector('img[alt]')?.alt || '', 160);
    const key = text + ' ' + a.href;
    if (linkKeys.has(key)) continue;
    linkKeys.add(key);
    links.push({ text, href: a.href.slice(0, 500), nav: Boolean(a.closest('nav,[role=navigation],header,[role=banner]')) });
  }

  const buttonTypes = ['submit', 'button', 'image', 'reset'];
  const named = (field) => Boolean(field.labels?.length || field.getAttribute('aria-label') || field.getAttribute('aria-labelledby') || field.title);
  const labelOf = (field) => clean(field.labels?.[0]?.innerText || field.getAttribute('aria-label')
    || (field.getAttribute('aria-labelledby') || '').split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? '').join(' ')
    || field.getAttribute('placeholder') || field.title || '', 120);
  const fieldsIn = (scope) => [...scope.querySelectorAll('input,select,textarea')].filter((field) => field.type !== 'hidden' && !buttonTypes.includes(field.type) && visible(field));
  const describeField = (field) => ({ tag: field.tagName.toLowerCase(), type: field.tagName === 'INPUT' ? (field.getAttribute('type') || 'text').toLowerCase() : field.tagName.toLowerCase(), label: labelOf(field), required: field.required === true });
  const buttonsIn = (scope) => [...scope.querySelectorAll('button, input[type=submit], input[type=button]')].filter((button) => visible(button)).slice(0, 10)
    .map((button) => clean(button.innerText || button.value || button.getAttribute('aria-label') || '', 80));
  const forms = [];
  for (const form of document.querySelectorAll('form')) {
    if (forms.length >= 10) break;
    const fields = fieldsIn(form);
    const buttons = buttonsIn(form);
    if ((!fields.length && !buttons.length) || !visible(form)) continue;
    forms.push({ label: clean(form.getAttribute('aria-label') || form.querySelector('legend,h1,h2,h3')?.textContent || '', 120), fields: fields.slice(0, 30).map(describeField), buttons });
  }
  const loose = fieldsIn(root).filter((field) => !field.form);
  if (loose.length && forms.length < 10) forms.push({ label: 'Fields outside a form', fields: loose.slice(0, 30).map(describeField), buttons: [] });

  let imageCount = 0;
  let imagesWithoutAlt = 0;
  for (const image of document.images) {
    if (!visible(image)) continue;
    imageCount++;
    if (!image.hasAttribute('alt') && image.getAttribute('role') !== 'presentation' && image.getAttribute('aria-hidden') !== 'true') imagesWithoutAlt++;
  }
  const inputsWithoutLabel = fieldsIn(root).filter((field) => !named(field)).length;
  const buttonsWithoutName = [...root.querySelectorAll('button,[role=button]')].filter((button) => visible(button)
    && !clean(button.innerText, 10) && !button.getAttribute('aria-label') && !button.getAttribute('aria-labelledby') && !button.title && !button.querySelector('img[alt]:not([alt=""])')).length;
  const count = (selector) => [...document.querySelectorAll(selector)].filter((el) => visible(el)).length;
  const fontSize = (selector) => {
    const el = document.querySelector(selector);
    return el ? Math.round(parseFloat(getComputedStyle(el).fontSize)) || 0 : 0;
  };
  const html = document.documentElement;
  return {
    title: document.title,
    description: document.querySelector('meta[name="description" i]')?.content ?? '',
    lang: html.lang || '',
    dir: (html.dir || getComputedStyle(html).direction || 'ltr').toLowerCase(),
    page: { w: html.scrollWidth, h: Math.max(html.scrollHeight, document.body?.scrollHeight ?? 0) },
    viewport: { w: vw, h: vh },
    sidewaysScroll: html.scrollWidth > vw + 1,
    design: {
      pageBackground, textColors: ranked('textColors', 12), backgrounds: ranked('backgrounds', 12), borders: ranked('borders', 8),
      accents: ranked('accents', 8), fonts: ranked('fonts', 8), fontSizes: ranked('fontSizes', 12), fontWeights: ranked('fontWeights', 8),
      spacing: ranked('spacing', 16), radii: ranked('radii', 10), shadows: ranked('shadows', 6), maxWidths: ranked('maxWidths', 6),
    },
    type: { body: fontSize('body'), h1: fontSize('h1'), h2: fontSize('h2'), h3: fontSize('h3') },
    outline: outline.slice(0, 60).map(({ el, ...rest }) => rest),
    headings, links, linkCount, forms,
    text: String(root.innerText ?? '').replace(/[ \t ]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim().slice(0, 20000),
    accessibility: {
      imagesWithoutAlt, inputsWithoutLabel, buttonsWithoutName, headingOrderIssues: orderIssues, h1Count, langSet: Boolean(html.lang),
      landmarks: { header: count('header,[role=banner]'), nav: count('nav,[role=navigation]'), main: count('main,[role=main]'), footer: count('footer,[role=contentinfo]') },
    },
    images: { count: imageCount, withoutAlt: imagesWithoutAlt },
  };
}

// Scrolls down the page and back, as a visitor would, so images that load on scroll are present.
function visitPage() {
  return new Promise((done) => {
    const end = Math.min(document.documentElement.scrollHeight, 6000);
    let y = 0;
    const step = () => {
      y += innerHeight;
      scrollTo(0, y);
      if (y < end) setTimeout(step, 160);
      else setTimeout(() => { scrollTo(0, 0); setTimeout(() => done(true), 300); }, 200);
    };
    step();
  });
}

// Full only: the page's own source as rendered, and where its style sheets come from.
function readPageSource() {
  const html = document.documentElement.outerHTML;
  return {
    html: html.slice(0, 1048576), htmlChars: html.length,
    sheets: [...document.querySelectorAll('link[rel~="stylesheet" i][href]')].map((link) => link.href).filter((href) => /^https:/i.test(href)).slice(0, 40),
    inline: [...document.querySelectorAll('style')].map((style) => style.textContent || '').filter(Boolean).slice(0, 40),
  };
}

export const pageScripts = Object.freeze({
  describe: '(' + describePage.toString() + ')()',
  visit: '(' + visitPage.toString() + ')()',
  deep: '(' + readPageSource.toString() + ')()',
});

// ── Values returned by the page are untrusted: every field is checked, typed and capped here. ──
const controls = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;
const text = (value, limit) => (typeof value === 'string' ? value.replace(controls, '').trim().slice(0, limit) : '');
const whole = (value, min = 0, max = 1e7) => (Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : 0);
const items = (value, limit) => (Array.isArray(value) ? value.slice(0, limit) : []);
export const hexColour = (value) => (typeof value === 'string' && /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/.test(value) ? value : null);
const pixels = (value) => (typeof value === 'string' && /^-?\d{1,5}(?:\.\d{1,3})?px$/.test(value) ? value : null);
const radius = (value) => (typeof value === 'string' && /^\d{1,5}(?:\.\d{1,3})?(?:px|%)(?: \d{1,5}(?:\.\d{1,3})?(?:px|%)){0,3}$/.test(value) ? value : null);
const fontStack = (value) => (typeof value === 'string' && /^[\w\s"',.-]{1,160}$/.test(value) ? value.trim() : null);
const weight = (value) => (typeof value === 'string' && /^\d{3}$/.test(value) ? value : null);
const shadow = (value) => (typeof value === 'string' && /^[\w\s#(),.%-]{1,160}$/.test(value) ? value : null);
const tokens = (value, limit, check) => items(value, limit * 2).flatMap((entry) => {
  const checked = check(entry?.value);
  return checked ? [{ value: checked, count: whole(entry.count, 1) }] : [];
}).slice(0, limit);
const webAddress = (value) => {
  if (typeof value !== 'string' || value.length > 500) return '';
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password ? url.href : ''; } catch { return ''; }
};
const box = (value) => ({ x: whole(value?.x, -100000, 100000), y: whole(value?.y, -100000, 1000000), w: whole(value?.w, 0, 100000), h: whole(value?.h, 0, 1000000) });

export function sanitizePage(raw) {
  const page = raw !== null && typeof raw === 'object' ? raw : {};
  const design = page.design !== null && typeof page.design === 'object' ? page.design : {};
  const access = page.accessibility ?? {};
  return {
    title: text(page.title, 300),
    description: text(page.description, 500),
    lang: typeof page.lang === 'string' && /^[A-Za-z]{1,8}(?:-[A-Za-z0-9]{1,8}){0,3}$/.test(page.lang) ? page.lang : '',
    dir: page.dir === 'rtl' ? 'rtl' : 'ltr',
    page: { w: whole(page.page?.w, 0, 100000), h: whole(page.page?.h, 0, 1000000) },
    viewport: { w: whole(page.viewport?.w, 0, 100000), h: whole(page.viewport?.h, 0, 100000) },
    sidewaysScroll: page.sidewaysScroll === true,
    design: {
      pageBackground: hexColour(design.pageBackground) ?? '#ffffff',
      textColors: tokens(design.textColors, 12, hexColour), backgrounds: tokens(design.backgrounds, 12, hexColour),
      borders: tokens(design.borders, 8, hexColour), accents: tokens(design.accents, 8, hexColour),
      fonts: tokens(design.fonts, 8, fontStack), fontSizes: tokens(design.fontSizes, 12, pixels), fontWeights: tokens(design.fontWeights, 8, weight),
      spacing: tokens(design.spacing, 16, pixels), radii: tokens(design.radii, 10, radius), shadows: tokens(design.shadows, 6, shadow),
      maxWidths: tokens(design.maxWidths, 6, pixels),
    },
    type: { body: whole(page.type?.body, 0, 500), h1: whole(page.type?.h1, 0, 500), h2: whole(page.type?.h2, 0, 500), h3: whole(page.type?.h3, 0, 500) },
    outline: items(page.outline, 60).flatMap((entry) => (typeof entry?.tag === 'string' && /^[a-z][a-z0-9-]{0,30}$/.test(entry.tag)
      ? [{ tag: entry.tag, role: text(entry.role, 40), label: text(entry.label, 120), box: box(entry.box), depth: whole(entry.depth, 0, 30) }] : [])),
    headings: items(page.headings, 80).flatMap((entry) => ([1, 2, 3].includes(entry?.level) && text(entry.text, 200) ? [{ level: entry.level, text: text(entry.text, 200) }] : [])),
    links: items(page.links, 150).flatMap((entry) => {
      const href = webAddress(entry?.href);
      return href ? [{ text: text(entry.text, 160), href, ...(entry.nav === true ? { nav: true } : {}) }] : [];
    }),
    linkCount: whole(page.linkCount, 0, 2000),
    forms: items(page.forms, 10).map((form) => ({
      label: text(form?.label, 120),
      fields: items(form?.fields, 30).map((field) => ({
        tag: ['input', 'select', 'textarea'].includes(field?.tag) ? field.tag : 'input',
        type: typeof field?.type === 'string' && /^[a-z-]{1,20}$/.test(field.type) ? field.type : 'text',
        label: text(field?.label, 120), required: field?.required === true,
      })),
      buttons: items(form?.buttons, 10).map((label) => text(label, 80)).filter(Boolean),
    })),
    text: text(page.text, studyLimits.text),
    accessibility: {
      imagesWithoutAlt: whole(access.imagesWithoutAlt), inputsWithoutLabel: whole(access.inputsWithoutLabel), buttonsWithoutName: whole(access.buttonsWithoutName),
      headingOrderIssues: whole(access.headingOrderIssues), h1Count: whole(access.h1Count), langSet: access.langSet === true,
      landmarks: Object.fromEntries(['header', 'nav', 'main', 'footer'].map((name) => [name, whole(access.landmarks?.[name])])),
    },
    images: { count: whole(page.images?.count), withoutAlt: whole(page.images?.withoutAlt) },
  };
}

const capText = (value, bytes) => {
  let result = value.slice(0, bytes);
  while (Buffer.byteLength(result) > bytes) result = result.slice(0, Math.floor(result.length * 0.9));
  return result;
};

// The capture.json record. Data from the first width is kept in full; the other widths keep their layout.
export function buildCapture({ id, mode, url, finalUrl, captured, pages, shots, deepInfo, engine }) {
  const [first] = pages;
  return {
    tool: 'TwinStudio website study', version: 1, id, mode, url, finalUrl, captured,
    widths: pages.map(({ width }) => width),
    kept: mode === 'deep' ? deepNote : cleanNote,
    title: first.title, description: first.description, lang: first.lang, dir: first.dir,
    design: first.design,
    layouts: pages.map((page) => ({
      width: page.width, page: page.page, viewport: page.viewport, sidewaysScroll: page.sidewaysScroll, type: page.type, outline: page.outline,
      shot: { file: 'shot-' + page.width + '.png', w: shots[page.width]?.w ?? 0, h: shots[page.width]?.h ?? 0, method: shots[page.width]?.method ?? 'none' },
    })),
    headings: first.headings, links: first.links, linkCount: first.linkCount, forms: first.forms, text: first.text,
    accessibility: first.accessibility, images: first.images,
    ...(mode === 'deep' && deepInfo ? { deep: { file: 'deep.json', ...deepInfo } } : {}),
    ...(engine ? { engine } : {}),
  };
}

const timeLimit = (promise, ms, message) => {
  let timer;
  return Promise.race([promise, new Promise((_resolve, reject) => { timer = setTimeout(() => reject(new Error(message)), ms); })]).finally(() => clearTimeout(timer));
};

// What the shared capture core says when it stops. A website study and a build comparison word it differently.
const studyWords = Object.freeze({
  canceled: 'Study canceled.',
  tooLong: (seconds) => 'The study took longer than ' + seconds + ' seconds and was stopped.',
  crashed: (reason) => 'The page stopped working while it was studied (' + reason + ').',
  redirected: 'The site sent TwinStudio to an address that is not a public HTTPS website, so the study stopped.',
  open: (code) => 'The website could not be opened (' + code + ').',
  noPage: 'The website did not open a page.',
});
const compareWords = Object.freeze({
  canceled: 'Comparison canceled.',
  tooLong: (seconds) => 'The comparison took longer than ' + seconds + ' seconds and was stopped.',
  crashed: (reason) => 'Your build stopped working while it was compared (' + reason + ').',
  redirected: 'Your build did not open in the comparison window.',
  open: () => 'Your build did not open in the comparison window.',
  noPage: 'Your build did not open in the comparison window.',
});

// Opens, captures and closes. Returns { capture, shots, deep }. The window and its session are destroyed and
// cleared afterwards, also after an error, a cancel or the overall time limit.
export async function captureWebsite(url, options) {
  const { id = randomUUID(), mode = 'clean', resolve, limits = studyLimits, widths = studyWidths } = options;
  const run = await captureInWindow(url.href, {
    ...options, mode, limits, widths, words: studyWords, partitionPrefix: 'study-', title: 'TwinStudio website study',
    // While loading, HTTPS redirects are allowed (the request guard checks every host).
    redirectsWhileLoading: true,
    makeGuard: (ses) => createRequestGuard(resolve ?? sessionResolver(ses)),
    checkFinal: (finalUrl) => {
      if (finalUrl.protocol !== 'https:' || !publicHostName(finalUrl.hostname)) throw new Error('The website did not stay on a public HTTPS address.');
    },
  });
  const capture = buildCapture({
    id, mode, url: url.href, finalUrl: run.finalUrl.href, captured: new Date().toISOString(), pages: run.pages, shots: run.shots,
    deepInfo: run.deepData && { htmlChars: run.deepData.htmlChars, stylesheets: run.deepData.stylesheets.length, requests: run.requests.length },
    engine: { renderer: 'offscreen', colorScheme: 'light', notes: run.notes },
  });
  return { capture, shots: run.shots, deep: mode === 'deep' ? { ...run.deepData, requests: [...run.requests] } : undefined };
}

// ── Extra pages of the same site (Settings → Builds → Extra website pages) ──
export const extraPageLimit = 6;
// Each extra page gets its own full capture; the whole study may take this much longer per page, up to a cap.
export const extraPageTime = 60000;
export const studyTimeCap = 360000;
const fileLike = /\.(?:pdf|zip|rar|7z|gz|tgz|bz2|xz|tar|exe|msi|dmg|pkg|apk|iso|img|png|jpe?g|gif|webp|avif|svg|ico|bmp|tiff?|mp3|wav|ogg|flac|m4a|mp4|m4v|mov|avi|mkv|webm|docx?|xlsx?|pptx?|odt|ods|odp|csv|json|xml|rss|atom|txt|ics|epub)$/i;
const skippedWords = ['login', 'logout', 'signin', 'signout', 'signup', 'register', 'cart', 'basket', 'checkout', 'account', 'accounts', 'myaccount', 'search', 'auth', 'oauth', 'oauth2', 'password', 'admin', 'wp-admin', 'wp-login'];
const skippedPart = (segment) => {
  let value = segment;
  try { value = decodeURIComponent(segment); } catch {}
  const lower = value.toLowerCase();
  if (skippedWords.includes(lower.replace(/[-_]/g, '')) || skippedWords.includes(lower)) return true;
  // Names such as "Special:UserLogin", "my_account" or "user-login.php".
  return lower.split(/[^a-z0-9]+/).some((word) => ['login', 'logout', 'signin', 'signout', 'signup', 'checkout', 'search', 'password'].includes(word) || /(?:login|logout|account|checkout)$/.test(word));
};
const pagePath = (url) => url.pathname.replace(/\/+$/, '') || '/';

// Up to `count` other pages of the same site, from the links of the first page: same origin over HTTPS, no
// anchors, files, sign-in, sign-out, cart, checkout, account or search pages, no query-only variants (one page
// per path), links in the main navigation or page header first, then in page order.
export function pickExtraPages(base, links, count) {
  let origin;
  try { origin = new URL(base); } catch { return []; }
  const wanted = Math.max(0, Math.min(extraPageLimit, Number.isInteger(count) ? count : 0));
  if (!wanted) return [];
  const seen = new Set([pagePath(origin)]);
  const candidates = [];
  for (const [index, link] of (Array.isArray(links) ? links : []).entries()) {
    let url;
    try { url = new URL(String(link?.href ?? ''), origin); } catch { continue; }
    if (url.protocol !== 'https:' || url.origin !== origin.origin || url.username || url.password) continue;
    const path = pagePath(url);
    // Sign-in, account and search pages are also found by their query values (index.php?title=Special:UserLogin),
    // and edit, history and similar actions are not pages a visitor reads.
    const values = [...url.searchParams.values()];
    if (seen.has(path) || fileLike.test(path) || path.split('/').some(skippedPart) || values.some((value) => value.split('/').some(skippedPart))
      || /^(?:edit|history|submit|raw|delete|protect|watch|unwatch|info|purge)$/i.test(url.searchParams.get('action') ?? '')) continue;
    seen.add(path);
    url.hash = '';
    candidates.push({ href: url.href, nav: link?.nav === true, index });
  }
  candidates.sort((a, b) => Number(b.nav) - Number(a.nav) || a.index - b.index);
  return candidates.slice(0, wanted).map(({ href }) => href);
}

const pageCounts = (capture) => ({ headings: (capture.headings ?? []).length, links: (capture.links ?? []).length, forms: (capture.forms ?? []).length });

// A website study with extra pages: the page given, then up to extraPages other pages of the same site, each
// through checkStudyUrl and its own captureWebsite (its own window, session, request guard and mode rules).
// Progress carries the page number. Returns the first page's result with `pages`, the extra page results.
export async function captureStudy(url, options) {
  const { extraPages = 0, limits = studyLimits, signal, onProgress = () => {}, resolve } = options;
  const extra = Math.max(0, Math.min(extraPageLimit, Number.isInteger(extraPages) ? extraPages : 0));
  const started = Date.now();
  const budget = Math.min(limits.total + extra * extraPageTime, Math.max(limits.total, studyTimeCap));
  let planned = 1 + extra;
  const progress = (page) => (value) => onProgress({ ...value, ...(extra ? { page, pages: planned } : {}) });
  const first = await captureWebsite(url, { ...options, limits, onProgress: progress(1) });
  const targets = pickExtraPages(first.capture.finalUrl || url.href, first.capture.links, extra);
  planned = 1 + targets.length;
  const notes = [];
  const pages = [];
  for (const [index, target] of targets.entries()) {
    const n = pages.length + 2;
    const remaining = budget - (Date.now() - started);
    if (remaining < 15000) { notes.push('Page ' + n + ' and later were skipped: the study time limit was reached.'); break; }
    try {
      const address = await checkStudyUrl(target, resolve);
      const result = await captureWebsite(address, { ...options, id: first.capture.id, limits: { ...limits, total: Math.min(limits.total, remaining) }, onProgress: progress(index + 2) });
      if (new URL(result.capture.finalUrl).origin !== new URL(first.capture.finalUrl).origin) notes.push('Page ' + n + ' (' + target.slice(0, 200) + ') was skipped: it led to another site.');
      else pages.push({ n: pages.length + 2, ...result });
    } catch (error) {
      if (signal?.aborted) throw error;
      notes.push('Page ' + n + ' (' + target.slice(0, 200) + ') was skipped: ' + String(error?.message ?? error).slice(0, 160));
    }
  }
  if (extra) {
    first.capture.pages = [
      { n: 1, url: first.capture.finalUrl || first.capture.url, title: first.capture.title, counts: pageCounts(first.capture) },
      ...pages.map(({ n, capture }) => ({ n, url: capture.finalUrl || capture.url, title: capture.title, counts: pageCounts(capture) })),
    ];
    if (notes.length) first.capture.engine = { ...first.capture.engine, pageNotes: notes.slice(0, 8) };
  }
  return { ...first, pages };
}

// Limits for a page TwinStudio generated itself: it loads from memory, so it settles much sooner than a website.
export const generatedLimits = Object.freeze({ ...studyLimits, total: 60000, load: 15000, settle: 1500, widthSettle: 800, quiet: 300 });

// Photographs and describes a generated page with the same read-only scripts as a Skimmed study. The page is
// loaded from a data: address in its own in-memory session that refuses every request except data: (the policy
// the preview window uses) and every navigation. The caller applies the generated-page content policy first.
export async function captureGeneratedPage(html, options) {
  const { id = randomUUID(), limits = generatedLimits, widths = studyWidths } = options;
  if (typeof html !== 'string' || !html) throw new Error('This brief has no generated project.');
  const address = 'data:text/html;charset=utf-8;base64,' + Buffer.from(html).toString('base64');
  const run = await captureInWindow(address, {
    ...options, mode: 'clean', limits, widths, words: compareWords, partitionPrefix: 'compare-', title: 'TwinStudio build comparison',
    redirectsWhileLoading: false,
    makeGuard: () => async (requested) => typeof requested === 'string' && requested.startsWith('data:'),
    checkFinal: (finalUrl) => { if (finalUrl.protocol !== 'data:') throw new Error('Your build did not open in the comparison window.'); },
  });
  const capture = buildCapture({
    id, mode: 'clean', url: 'generated', finalUrl: 'generated', captured: new Date().toISOString(), pages: run.pages, shots: run.shots,
    engine: { renderer: 'offscreen', colorScheme: 'light', notes: run.notes },
  });
  return { capture, shots: run.shots };
}

// A version that is a folder of files (a coding agent's project): its index.html is opened through TwinStudio's own
// scheme (site-serve.mjs), so relative CSS, scripts and pictures load from that folder and from nothing else.
// sites: the registry of folders being shown (createSiteRegistry); the token is given back when the run ends.
export async function captureGeneratedSite(root, options) {
  const { id = randomUUID(), limits = generatedLimits, widths = studyWidths, sites } = options;
  if (!sites || typeof root !== 'string' || !root) throw new Error('This brief has no generated project.');
  const token = sites.add(root);
  try {
    const run = await captureInWindow(sites.entry(token), {
      ...options, mode: 'clean', limits, widths, words: compareWords, partitionPrefix: 'compare-', title: 'TwinStudio build comparison',
      redirectsWhileLoading: false,
      makeGuard: (ses) => {
        ses.protocol?.handle?.(siteScheme, (request) => sites.respond(request));
        return async (requested) => typeof requested === 'string' && (requested.startsWith('data:') || (sites.allows(requested) && new URL(requested).host === token));
      },
      checkFinal: (finalUrl) => { if (finalUrl.protocol !== siteScheme + ':' || finalUrl.host !== token) throw new Error('Your build did not open in the comparison window.'); },
    });
    const capture = buildCapture({
      id, mode: 'clean', url: 'generated', finalUrl: 'generated', captured: new Date().toISOString(), pages: run.pages, shots: run.shots,
      engine: { renderer: 'offscreen', colorScheme: 'light', notes: run.notes },
    });
    return { capture, shots: run.shots };
  } finally { sites.remove(token); }
}

// The capture core shared by a website study and a build comparison: a hidden, sandboxed, offscreen window with
// no preload, a fresh in-memory session, every permission, download, dialog and new window refused, and every
// request decided by the guard the caller makes for that session.
async function captureInWindow(address, options) {
  const { mode, BrowserWindow, session, signal, onProgress = () => {}, limits, widths, words, partitionPrefix, title, redirectsWhileLoading, makeGuard, checkFinal } = options;
  const deep = mode === 'deep';
  const overall = AbortSignal.any([AbortSignal.timeout(limits.total), ...(signal ? [signal] : [])]);
  const stopped = new Promise((_resolve, reject) => {
    const fail = () => reject(new Error(signal?.aborted ? words.canceled : words.tooLong(Math.round(limits.total / 1000))));
    if (overall.aborted) fail();
    else overall.addEventListener('abort', fail, { once: true });
  });
  stopped.catch(() => {});
  let processGone;
  const gone = new Promise((_resolve, reject) => { processGone = reject; });
  gone.catch(() => {});
  const guarded = (promise) => Promise.race([promise, stopped, gone]);
  const delay = (ms) => guarded(new Promise((done) => setTimeout(done, ms)));

  const partition = partitionPrefix + randomUUID(); // no "persist:" prefix, so the session lives in memory only
  const ses = session.fromPartition(partition, { cache: false });
  const guard = makeGuard(ses);
  const inflight = new Set();
  const requests = [];
  let blockedMain = '';
  let loaded = false;
  ses.setPermissionRequestHandler((_contents, _permission, answer) => answer(false));
  ses.setPermissionCheckHandler(() => false);
  ses.setDevicePermissionHandler?.(() => false);
  if (typeof ses.getUserAgent === 'function') ses.setUserAgent(ses.getUserAgent().replace(/\s(?:Electron|twinstudio)\/\S+/gi, ''));
  const refuseDownload = (event, item) => { event.preventDefault(); try { item.cancel(); } catch {} };
  ses.on('will-download', refuseDownload);
  ses.webRequest.onBeforeRequest((details, answer) => {
    guard(details.url).then((allowed) => {
      if (!allowed && details.resourceType === 'mainFrame') blockedMain = details.url;
      if (allowed && !quietTypes.has(details.resourceType)) inflight.add(details.id);
      answer({ cancel: !allowed });
    }, () => answer({ cancel: true }));
  });
  const finished = (details, extra) => {
    inflight.delete(details.id);
    if (deep && requests.length < limits.requests) requests.push({ url: String(details.url).slice(0, 500), type: String(details.resourceType).slice(0, 30), method: String(details.method).slice(0, 10), ...extra });
  };
  ses.webRequest.onCompleted((details) => finished(details, { status: whole(details.statusCode, 0, 999) }));
  ses.webRequest.onErrorOccurred((details) => finished(details, { error: String(details.error).slice(0, 80) }));

  const window = new BrowserWindow({
    show: false, width: widths[0], height: limits.viewportHeight, useContentSize: true, skipTaskbar: true, focusable: false,
    paintWhenInitiallyHidden: true, title,
    webPreferences: {
      offscreen: true, partition, sandbox: true, contextIsolation: true, nodeIntegration: false, nodeIntegrationInWorker: false, nodeIntegrationInSubFrames: false,
      webviewTag: false, javascript: true, images: true, disableDialogs: true, safeDialogs: true, spellcheck: false,
      backgroundThrottling: false, navigateOnDragDrop: false, autoplayPolicy: 'document-user-activation-required',
    },
  });
  const contents = window.webContents;
  let debuggerAttached = false;
  const started = Date.now();
  const notes = [];
  const note = (message) => { if (notes.length < 16) notes.push(Math.round((Date.now() - started) / 100) / 10 + ' s: ' + String(message).slice(0, 160)); };
  const command = async (method, params) => {
    if (!debuggerAttached) return undefined;
    try { return await guarded(timeLimit(contents.debugger.sendCommand(method, params), 10000, method + ' timed out')); }
    catch (error) { if (overall.aborted) throw error; note(method + ' failed: ' + error.message); return undefined; }
  };
  try {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp');
    contents.setAudioMuted?.(true);
    // A study follows HTTPS redirects while the page loads; a generated page never navigates. After the page has
    // loaded, every further navigation is refused.
    const navigation = (event, target) => {
      let parsed;
      try { parsed = new URL(target); } catch { event.preventDefault(); return; }
      if (loaded || !redirectsWhileLoading || parsed.protocol !== 'https:') event.preventDefault();
    };
    contents.on('will-navigate', navigation);
    contents.on('will-redirect', navigation);
    contents.on('login', (event, ...args) => { event.preventDefault(); const answer = args.at(-1); if (typeof answer === 'function') answer(); });
    contents.on('select-client-certificate', (event, _url, _list, answer) => { event.preventDefault(); try { answer(); } catch {} });
    contents.on('select-bluetooth-device', (event, _devices, answer) => { event.preventDefault(); answer(''); });
    contents.on('render-process-gone', (_event, details) => processGone(new Error(words.crashed(String(details?.reason ?? 'unknown')))));
    contents.setFrameRate?.(30);
    // The browser's own debugging protocol, driven from here, sets each width and takes full-page screenshots.
    // The page cannot reach it. A visitor with a light system theme is assumed.
    try { contents.debugger.attach('1.3'); debuggerAttached = true; } catch (error) { note('debugger unavailable: ' + error.message); }
    // Before the first page exists these answer only once it does, so they are sent now and checked after load.
    const media = { features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] };
    if (debuggerAttached) {
      contents.debugger.sendCommand('Emulation.setDeviceMetricsOverride', { width: widths[0], height: limits.viewportHeight, deviceScaleFactor: 1, mobile: false }).catch(() => {});
      contents.debugger.sendCommand('Emulation.setEmulatedMedia', media).catch(() => {});
      contents.debugger.sendCommand('Emulation.setScrollbarsHidden', { hidden: true }).catch(() => {});
    }
    const run = (code) => (typeof contents.executeJavaScriptInIsolatedWorld === 'function'
      ? contents.executeJavaScriptInIsolatedWorld(isolatedWorld, [{ code }])
      : contents.executeJavaScript(code));
    const waitQuiet = async (max) => {
      const end = Date.now() + max;
      let quietSince = Date.now();
      while (Date.now() < end) {
        await delay(100);
        if (inflight.size > 2) quietSince = Date.now();
        else if (Date.now() - quietSince >= (limits.quiet ?? 600)) return;
      }
    };

    onProgress({ stage: 'open' });
    const loading = contents.loadURL(address);
    loading.catch(() => {});
    const outcome = await guarded(Promise.race([
      loading.then(() => 'loaded', (error) => error),
      new Promise((done) => setTimeout(() => done('timeout'), limits.load)),
    ]));
    if (blockedMain) throw new Error(words.redirected);
    if (outcome instanceof Error && !(/ERR_ABORTED/.test(outcome.message) && contents.getURL())) {
      throw new Error(words.open(String(outcome.message).replace(/^.*?(ERR_[A-Z_]+).*$/s, '$1').slice(0, 80)));
    }
    if (outcome === 'timeout') contents.stop();
    let finalUrl;
    try { finalUrl = new URL(contents.getURL()); } catch { throw new Error(words.noPage); }
    checkFinal(finalUrl);
    loaded = true;
    note('loaded (' + outcome + ')');
    await command('Emulation.setEmulatedMedia', media);
    await command('Emulation.setScrollbarsHidden', { hidden: true });

    onProgress({ stage: 'settle' });
    await waitQuiet(limits.settle);
    await guarded(timeLimit(run(pageScripts.visit), 8000, 'scroll timed out').catch((error) => { if (overall.aborted) throw error; note(error.message); }));
    await waitQuiet(Math.min(2000, limits.settle));
    note('settled');

    const pages = [];
    const shots = {};
    let deepData;
    for (const width of widths) {
      onProgress({ stage: 'capture', width });
      window.setContentSize(width, limits.viewportHeight);
      await command('Emulation.setDeviceMetricsOverride', { width, height: limits.viewportHeight, deviceScaleFactor: 1, mobile: false });
      await delay(400);
      await waitQuiet(limits.widthSettle);
      const page = sanitizePage(await guarded(timeLimit(run(pageScripts.describe), 15000, 'The page took too long to describe.')));
      const height = Math.min(Math.max(page.page.h, limits.viewportHeight), limits.shotHeight);
      shots[width] = await screenshot(width, height);
      note('captured ' + width + ' (' + shots[width].method + ', viewport ' + page.viewport.w + ')');
      pages.push({ width, ...page });
      if (deep && !deepData) {
        onProgress({ stage: 'deep' });
        deepData = await readDeep();
      }
    }
    return { pages, shots, finalUrl, notes, deepData, requests };

    async function screenshot(width, height) {
      if (debuggerAttached) {
        try {
          const { data } = await guarded(timeLimit(contents.debugger.sendCommand('Page.captureScreenshot', {
            format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height, scale: 1 },
          }), 20000, 'Screenshot timed out.'));
          const buffer = Buffer.from(String(data), 'base64');
          if (isPng(buffer) && buffer.length <= limits.shotBytes) return { buffer, w: width, h: height, method: 'full page' };
          note('full-page screenshot was not a usable PNG');
        } catch (error) { if (overall.aborted) throw error; note('full-page screenshot failed: ' + error.message); }
      }
      const image = await guarded(timeLimit(contents.capturePage(undefined, { stayHidden: true }), 20000, 'Screenshot timed out.'));
      const buffer = image.toPNG();
      const size = image.getSize();
      if (!isPng(buffer)) throw new Error('The page could not be photographed.');
      return { buffer, w: size.width, h: size.height, method: 'viewport' };
    }

    // Full only. Never called in Skimmed, and never for a generated page.
    async function readDeep() {
      const raw = await guarded(timeLimit(run(pageScripts.deep), 15000, 'The page source took too long to read.'));
      const html = typeof raw?.html === 'string' ? capText(raw.html, limits.html) : '';
      let budget = limits.css;
      const stylesheets = [];
      for (const css of items(raw?.inline, 40)) {
        if (typeof css !== 'string' || budget <= 0) continue;
        const kept = capText(css, budget);
        budget -= Buffer.byteLength(kept);
        stylesheets.push({ url: 'inline', css: kept });
      }
      for (const href of items(raw?.sheets, 40)) {
        if (budget <= 0) break;
        const entry = { url: webAddress(href) };
        if (!entry.url) continue;
        try {
          if (!(await guard(entry.url)) || !entry.url.startsWith('https:')) throw new Error('not a public HTTPS address');
          if (typeof ses.fetch !== 'function') throw new Error('not available in this version');
          const response = await guarded(timeLimit(ses.fetch(entry.url, { redirect: 'error' }), 10000, 'timed out'));
          if (!response.ok) throw new Error('HTTP ' + response.status);
          const reader = response.body.getReader();
          const chunks = [];
          let length = 0;
          try {
            for (;;) {
              const { done, value } = await guarded(reader.read());
              if (done) break;
              chunks.push(value);
              length += value.length;
              if (length >= budget) break;
            }
          } finally { await reader.cancel().catch(() => {}); }
          entry.css = capText(Buffer.concat(chunks).toString('utf8'), budget);
          budget -= Buffer.byteLength(entry.css);
        } catch (error) {
          if (overall.aborted) throw error;
          entry.error = String(error?.message ?? error).slice(0, 80);
        }
        stylesheets.push(entry);
      }
      return { html, htmlChars: whole(raw?.htmlChars, 0, 1e9), stylesheets };
    }
  } finally {
    if (debuggerAttached) { try { contents.debugger.detach(); } catch {} }
    try { if (!window.isDestroyed()) window.destroy(); } catch {}
    ses.webRequest.onBeforeRequest(null);
    ses.webRequest.onCompleted(null);
    ses.webRequest.onErrorOccurred(null);
    ses.removeListener?.('will-download', refuseDownload);
    await Promise.allSettled([ses.closeAllConnections?.(), ses.clearStorageData?.(), ses.clearCache?.()]);
  }
}

export async function writeAtomically(path, data) {
  const pending = path + '.' + randomUUID() + '.pending';
  await writeFile(pending, data);
  await rename(pending, path);
}

// Writes shot-<width>.png for each width, deep.json for a Full study only, and capture.json last, each by a
// temporary file and a rename. A failed save removes the folder.
// Extra pages go to pages\<n>\ with the same files, written before the main capture.json.
export async function saveStudy(folder, { capture, shots, deep, pages = [] }) {
  await mkdir(folder, { recursive: true });
  try {
    for (const page of pages) {
      const target = join(folder, 'pages', String(page.n));
      await mkdir(target, { recursive: true });
      for (const [width, shot] of Object.entries(page.shots)) await writeAtomically(join(target, 'shot-' + width + '.png'), shot.buffer);
      if (page.capture.mode === 'deep' && page.deep) await writeAtomically(join(target, 'deep.json'), JSON.stringify(page.deep));
      await writeAtomically(join(target, 'capture.json'), JSON.stringify(page.capture, null, 2) + '\n');
    }
    for (const [width, shot] of Object.entries(shots)) await writeAtomically(join(folder, 'shot-' + width + '.png'), shot.buffer);
    if (capture.mode === 'deep' && deep) await writeAtomically(join(folder, 'deep.json'), JSON.stringify(deep));
    await writeAtomically(join(folder, 'capture.json'), JSON.stringify(capture, null, 2) + '\n');
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
}

export async function readLimited(path, limit) {
  const file = await open(path);
  try {
    const { size } = await file.stat();
    if (size > limit) throw new Error('The study file is too large.');
    const buffer = Buffer.alloc(size);
    const { bytesRead } = await file.read(buffer, 0, size, 0);
    return buffer.subarray(0, bytesRead);
  } finally { await file.close(); }
}

export const readStudyCapture = async (folder) => JSON.parse((await readLimited(join(folder, 'capture.json'), 8 * 1024 * 1024)).toString('utf8'));
// The folder of page n of a study: the study folder itself for page 1, pages\<n> for the extra pages.
export const studyPageFolder = (folder, n) => (n === undefined || n === 1 ? folder : join(folder, 'pages', String(n)));
export const isStudyPage = (n) => n === undefined || (Number.isInteger(n) && n >= 1 && n <= extraPageLimit + 1);
export const readStudyDeep = async (folder) => JSON.parse((await readLimited(join(folder, 'deep.json'), 8 * 1024 * 1024)).toString('utf8'));

const firstFamily = (stack) => String(stack ?? '').split(',')[0].replace(/["']/g, '').trim().slice(0, 60);
const plural = (count, word) => count + ' ' + word + (count === 1 ? '' : 's');

// The short record kept on the brief and shown in the study panel. It never holds Full data.
export function studySummary(capture) {
  const design = capture.design ?? {};
  const colours = [...new Set([design.pageBackground, ...[design.textColors, design.backgrounds, design.accents].flatMap((list) => (list ?? []).slice(0, 4).map(({ value }) => value))]
    .filter((value) => hexColour(value)).map((value) => value.slice(0, 7)))].slice(0, 8);
  const fonts = [...new Set((design.fonts ?? []).map(({ value }) => firstFamily(value)).filter(Boolean))].slice(0, 4);
  const access = capture.accessibility ?? {};
  const summary = {
    id: capture.id, mode: capture.mode === 'deep' ? 'deep' : 'clean', url: capture.finalUrl || capture.url, title: text(capture.title, 200),
    captured: capture.captured, widths: (capture.layouts ?? []).map(({ width }) => width),
    colors: colours, fonts,
    counts: {
      headings: (capture.headings ?? []).length, links: (capture.links ?? []).length, forms: (capture.forms ?? []).length,
      imagesWithoutAlt: whole(access.imagesWithoutAlt), inputsWithoutLabel: whole(access.inputsWithoutLabel), headingOrderIssues: whole(access.headingOrderIssues),
    },
    ...(Array.isArray(capture.pages) && capture.pages.length > 1 ? { pages: studyPages(capture.pages) } : {}),
  };
  return { ...summary, notes: studyNotes(summary) };
}

// The pages list kept on a summary: number, address, title and counts, each checked.
function studyPages(value) {
  const seen = new Set();
  return items(value, extraPageLimit + 1).flatMap((page) => {
    if (!isStudyPage(page?.n) || page.n === undefined || seen.has(page.n)) return [];
    seen.add(page.n);
    const counts = page.counts ?? {};
    return [{ n: page.n, url: webAddress(page.url), title: text(page.title, 200), counts: { headings: whole(counts.headings), links: whole(counts.links), forms: whole(counts.forms) } }];
  });
}

export function studyNotes(summary) {
  const { counts } = summary;
  return [
    'Website study (' + (summary.mode === 'deep' ? 'Full' : 'Skimmed') + ') of ' + summary.url + (summary.title ? ': "' + summary.title.slice(0, 120) + '".' : '.'),
    'Colours: ' + (summary.colors.join(', ') || 'none found') + '.',
    'Fonts: ' + (summary.fonts.join(', ') || 'none found') + '.',
    plural(counts.headings, 'heading') + ', ' + plural(counts.links, 'link') + ', ' + plural(counts.forms, 'form') + '.',
    'Accessibility: ' + plural(counts.imagesWithoutAlt, 'image') + ' without alt text, ' + plural(counts.inputsWithoutLabel, 'input') + ' without a label, ' + plural(counts.headingOrderIssues, 'heading order issue') + '.',
    'Screenshots at ' + summary.widths.join(', ') + ' px.',
    summary.pages?.length > 1 ? plural(summary.pages.length - 1, 'other page') + ' of the site studied the same way.' : '',
  ].filter(Boolean).join(' ').slice(0, 900);
}

// A study summary read back from a briefs file, checked before it reaches the window.
export function publicStudy(value) {
  if (value === null || typeof value !== 'object' || typeof value.id !== 'string' || !studyIdPattern.test(value.id)) return undefined;
  const counts = value.counts ?? {};
  return {
    id: value.id, mode: value.mode === 'deep' ? 'deep' : 'clean', url: webAddress(value.url), title: text(value.title, 200),
    captured: typeof value.captured === 'string' && !Number.isNaN(Date.parse(value.captured)) ? value.captured : '',
    widths: items(value.widths, 3).filter((width) => studyWidths.includes(width)),
    colors: items(value.colors, 8).filter((colour) => typeof colour === 'string' && /^#[0-9a-f]{6}$/.test(colour)),
    fonts: items(value.fonts, 4).map((font) => text(font, 60)).filter(Boolean),
    counts: Object.fromEntries(['headings', 'links', 'forms', 'imagesWithoutAlt', 'inputsWithoutLabel', 'headingOrderIssues'].map((name) => [name, whole(counts[name])])),
    ...(Array.isArray(value.pages) && value.pages.length > 1 ? { pages: studyPages(value.pages) } : {}),
    notes: text(value.notes, 900),
  };
}

// A screenshot for a model: kept as PNG when it fits, otherwise the top of the page as a smaller JPEG.
export function fitStudyImage(buffer, nativeImage, limit = 2 * 1024 * 1024) {
  if (!isPng(buffer)) return null;
  if (buffer.length <= limit) return { mime: 'image/png', data: buffer };
  if (!nativeImage) return null;
  let image = nativeImage.createFromBuffer(buffer);
  if (image.isEmpty()) return null;
  const { width, height } = image.getSize();
  const tallest = Math.max(width * 3, 2400);
  if (height > tallest) image = image.crop({ x: 0, y: 0, width, height: tallest });
  for (const target of [1280, 1024, 800, 600]) {
    const scaled = width > target ? image.resize({ width: target, quality: 'good' }) : image;
    const jpeg = scaled.toJPEG(80);
    if (jpeg.length <= limit) return { mime: 'image/jpeg', data: jpeg };
  }
  return null;
}

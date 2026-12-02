// TwinStudio compare and refine. Photographs a generated page in the same hidden, sandboxed window a website
// study uses (no network, no navigation), and scores how much it looks and is built like the studied original.
// Everything here is plain JavaScript on raw bitmaps and capture records, so it can be tested in plain Node;
// main.mjs passes in the Electron objects.
import { applyPreviewPolicy } from './build-project.mjs';
import { captureGeneratedPage, captureGeneratedSite, hexColour, studyWidths } from './study-website.mjs';
import { godotCheckRecord } from './godot.mjs';

// ── Weights. Likeness = visual × 0.5 + structure × 0.5, each 0–100. ──
// Visual, per width: 70 % an SSIM-style score on grayscale thumbnails, 30 % a colour-histogram similarity.
// Structure: palette 25, font 10, headings 15, sections 15, forms 10, links 10, visible text 15 (out of 100).
export const likenessWeights = Object.freeze({ visual: 0.5, structure: 0.5 });
export const visualWeights = Object.freeze({ ssim: 0.7, colour: 0.3 });
export const structureWeights = Object.freeze({ palette: 25, font: 10, headings: 15, sections: 15, forms: 10, links: 10, text: 15 });
// Screenshots are compared from the top, over 2.5 viewports of 900 px, reduced to 96 px wide.
export const thumbnailSpec = Object.freeze({ width: 96, viewportHeight: 900, viewports: 2.5, tile: 8 });
export const differenceLimit = 12;
export const versionLimit = 10;

// English text of every difference, used in the model prompt. en.json holds the same text under the same keys
// for the window; test/compare-refine.test.mjs checks that they match.
export const differenceText = Object.freeze({
  'compare.diff.visual': 'At {width} px the build looks only {score}% like the original.',
  'compare.diff.background': 'The page background is {build}; the original uses {original}.',
  'compare.diff.missingColour': 'The original\'s colour {colour} is missing.',
  'compare.diff.font': 'The main font is {build}; the original uses {original}.',
  'compare.diff.headingCount': 'Headings: {build} in the build, {original} in the original.',
  'compare.diff.missingHeading': 'Missing heading: "{text}".',
  'compare.diff.missingSection': 'Missing section: {section}.',
  'compare.diff.sectionCount': 'Sections: {build} in the build, {original} in the original.',
  'compare.diff.missingForm': 'The original has a form (fields: {fields}); the build has none.',
  'compare.diff.missingField': 'Missing form field: {field}.',
  'compare.diff.links': 'Links: {build} in the build, {original} in the original.',
  'compare.diff.text': 'Only {percent}% of the original\'s words appear in the build.',
  'compare.diff.pageHeight': 'At {width} px the build is {percent}% as tall as the original.',
  'compare.diff.sideways': 'At {width} px the build scrolls sideways; the original does not.',
  'compare.diff.picture': 'Picture {n} looks only {score}% like the build (closest at {width} px).',
});
// Section names used in compare.diff.missingSection, translated in the window as compare.section.<name>.
export const sectionNames = Object.freeze(['header', 'nav', 'main', 'footer', 'aside', 'form', 'search']);
const sectionEnglish = { header: 'header', nav: 'navigation', main: 'main content', footer: 'footer', aside: 'sidebar', form: 'form', search: 'search' };

export function describeDifference({ key, vars = {} }) {
  const template = differenceText[key];
  if (!template) return '';
  const values = { ...vars, ...(vars.section ? { section: sectionEnglish[vars.section] ?? vars.section } : {}) };
  return template.replace(/\{(\w+)\}/g, (match, name) => (Object.hasOwn(values, name) ? String(values[name]) : match));
}

const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, Number.isFinite(value) ? value : low));
const round = (value) => Math.round(value);
const list = (value) => (Array.isArray(value) ? value : []);
const clip = (value, limit) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, limit);

// ── Visual similarity ──

// A decoded screenshot, cropped to the top 2.5 viewports. cssWidth is the page width it was taken at, so a
// screenshot with a different pixel density is cropped to the same part of the page.
export function decodeShot(buffer, nativeImage, cssWidth) {
  if (!nativeImage || !Buffer.isBuffer(buffer)) return null;
  const image = nativeImage.createFromBuffer(buffer);
  if (!image || image.isEmpty()) return null;
  const { width, height } = image.getSize();
  if (!width || !height) return null;
  const target = Math.max(1, Math.round(width * thumbnailSpec.viewports * thumbnailSpec.viewportHeight / cssWidth));
  const cropped = height > target ? image.crop({ x: 0, y: 0, width, height: target }) : image;
  const size = cropped.getSize();
  const data = cropped.toBitmap();
  if (!Buffer.isBuffer(data) || data.length < size.width * size.height * 4) return null;
  return { width: size.width, height: size.height, data, targetHeight: target };
}

const hexToRgb = (hex) => {
  const value = hexColour(hex) ?? '#ffffff';
  return [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16));
};

// Box-filtered thumbnail of a BGRA bitmap (Electron's toBitmap order on Windows): grayscale and RGB, 96 px wide.
// Rows below the end of a short page are filled with its page background, as a visitor would see it.
export function thumbnail(bitmap, fill = '#ffffff', outWidth = thumbnailSpec.width) {
  const { width, height, data } = bitmap;
  const targetHeight = Math.max(1, bitmap.targetHeight ?? height);
  const outHeight = Math.max(1, Math.round(outWidth * targetHeight / width));
  const sums = new Float64Array(outWidth * outHeight * 3);
  const counts = new Uint32Array(outWidth * outHeight);
  const [fr, fg, fb] = hexToRgb(fill);
  const columns = new Uint32Array(width);
  for (let x = 0; x < width; x++) columns[x] = Math.min(outWidth - 1, Math.floor(x * outWidth / width));
  for (let y = 0; y < targetHeight; y++) {
    const rowOut = Math.min(outHeight - 1, Math.floor(y * outHeight / targetHeight)) * outWidth;
    const inside = y < height;
    const offset = y * width * 4;
    for (let x = 0; x < width; x++) {
      const cell = rowOut + columns[x];
      const i = offset + x * 4;
      sums[cell * 3] += inside ? data[i + 2] : fr;
      sums[cell * 3 + 1] += inside ? data[i + 1] : fg;
      sums[cell * 3 + 2] += inside ? data[i] : fb;
      counts[cell]++;
    }
  }
  const gray = new Float32Array(outWidth * outHeight);
  const rgb = new Uint8Array(outWidth * outHeight * 3);
  for (let cell = 0; cell < counts.length; cell++) {
    const n = counts[cell] || 1;
    const r = sums[cell * 3] / n;
    const g = sums[cell * 3 + 1] / n;
    const b = sums[cell * 3 + 2] / n;
    rgb[cell * 3] = r; rgb[cell * 3 + 1] = g; rgb[cell * 3 + 2] = b;
    gray[cell] = 0.299 * r + 0.587 * g + 0.114 * b;
  }
  return { width: outWidth, height: outHeight, gray, rgb };
}

// Mean SSIM over 8 × 8 tiles of two grayscale thumbnails of the same size (per-tile mean, variance, covariance).
export function tileSsim(a, b, width, height, tile = thumbnailSpec.tile) {
  const c1 = (0.01 * 255) ** 2;
  const c2 = (0.03 * 255) ** 2;
  let total = 0;
  let tiles = 0;
  for (let ty = 0; ty + tile <= height; ty += tile) {
    for (let tx = 0; tx + tile <= width; tx += tile) {
      let ma = 0; let mb = 0;
      for (let y = ty; y < ty + tile; y++) for (let x = tx; x < tx + tile; x++) { ma += a[y * width + x]; mb += b[y * width + x]; }
      const n = tile * tile;
      ma /= n; mb /= n;
      let va = 0; let vb = 0; let cov = 0;
      for (let y = ty; y < ty + tile; y++) {
        for (let x = tx; x < tx + tile; x++) {
          const da = a[y * width + x] - ma;
          const db = b[y * width + x] - mb;
          va += da * da; vb += db * db; cov += da * db;
        }
      }
      va /= n - 1; vb /= n - 1; cov /= n - 1;
      total += ((2 * ma * mb + c1) * (2 * cov + c2)) / ((ma * ma + mb * mb + c1) * (va + vb + c2));
      tiles++;
    }
  }
  return tiles ? clamp(total / tiles) : 0;
}

// 1 minus half the L1 distance between two 64-bin colour histograms (4 levels per channel).
export function histogramSimilarity(a, b) {
  const histogram = (rgb) => {
    const bins = new Float64Array(64);
    const pixels = rgb.length / 3;
    for (let i = 0; i < rgb.length; i += 3) bins[(rgb[i] >> 6) * 16 + (rgb[i + 1] >> 6) * 4 + (rgb[i + 2] >> 6)]++;
    for (let i = 0; i < 64; i++) bins[i] /= pixels || 1;
    return bins;
  };
  const ha = histogram(a);
  const hb = histogram(b);
  let distance = 0;
  for (let i = 0; i < 64; i++) distance += Math.abs(ha[i] - hb[i]);
  return clamp(1 - distance / 2);
}

// Visual similarity of two decoded screenshots at one width, 0–100.
export function visualSimilarity(original, build, { originalFill = '#ffffff', buildFill = '#ffffff' } = {}) {
  const a = thumbnail(original, originalFill);
  const b = thumbnail({ ...build, targetHeight: Math.round(build.width * a.height / a.width) }, buildFill, a.width);
  const height = Math.min(a.height, b.height);
  const ssim = tileSsim(a.gray, b.gray, a.width, height);
  const colour = histogramSimilarity(a.rgb.subarray(0, a.width * height * 3), b.rgb.subarray(0, b.width * height * 3));
  return { score: round(100 * (visualWeights.ssim * ssim + visualWeights.colour * colour)), ssim: Math.round(ssim * 1000) / 1000, colour: Math.round(colour * 1000) / 1000 };
}

// ── Structure ──

function lab(hex) {
  const [r, g, b] = hexToRgb(hex).map((value) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b);
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
export const colourDistance = (a, b) => {
  const [l1, a1, b1] = lab(a);
  const [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
};
const hex6 = (value) => (hexColour(value) ? value.slice(0, 7).toLowerCase() : null);
const topColours = (design, each) => [...new Set([design?.pageBackground, ...['textColors', 'backgrounds', 'accents', 'borders'].flatMap((name) => list(design?.[name]).slice(0, each).map((entry) => entry?.value))]
  .map(hex6).filter(Boolean))];
const families = (design) => list(design?.fonts).flatMap((entry) => String(entry?.value ?? '').split(',')).map((name) => name.replace(/["']/g, '').trim().toLowerCase()).filter(Boolean);
const firstFamily = (design) => String(list(design?.fonts)[0]?.value ?? '').split(',')[0].replace(/["']/g, '').trim().slice(0, 60);
const words = (text, limit = 20000) => new Set((String(text ?? '').slice(0, limit).toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? []).slice(0, 4000));
const jaccard = (a, b) => {
  if (!a.size && !b.size) return 1;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared++;
  return shared / (a.size + b.size - shared || 1);
};
const ratio = (a, b) => (a === b ? 1 : Math.min(a, b) / Math.max(a, b));
const linkCount = (capture) => (Number.isFinite(capture?.linkCount) && capture.linkCount > 0 ? capture.linkCount : list(capture?.links).length);
const roleSection = { banner: 'header', navigation: 'nav', main: 'main', contentinfo: 'footer', complementary: 'aside', form: 'form', search: 'search' };
const tagSection = { header: 'header', nav: 'nav', main: 'main', footer: 'footer', aside: 'aside', form: 'form' };
function sectionsOf(capture) {
  const kinds = new Set();
  let regions = 0;
  const marks = capture?.accessibility?.landmarks ?? {};
  for (const name of ['header', 'nav', 'main', 'footer']) if (marks[name] > 0) kinds.add(name);
  for (const block of list(capture?.layouts?.[0]?.outline)) {
    const kind = roleSection[block?.role] ?? tagSection[block?.tag];
    if (kind) kinds.add(kind);
    if (block?.tag === 'section' || block?.role === 'region') regions++;
  }
  if (list(capture?.forms).some((form) => list(form?.fields).length)) kinds.add('form');
  return { kinds, regions };
}
const fieldName = (field) => clip(field?.label, 60) || clip(field?.type, 20);

// Structural score 0–100 and the differences behind it, each with the points it costs.
export function structureDifferences(original, build) {
  const parts = {};
  const differences = [];
  const add = (part, list) => {
    const lost = structureWeights[part] * (1 - parts[part]);
    for (const entry of list) differences.push({ ...entry, impact: (lost * likenessWeights.structure) / (list.length || 1) });
  };

  // Palette: every top colour of the original against the nearest colour of the build (Lab distance).
  const theirs = topColours(original?.design, 3).slice(0, 8);
  const ours = topColours(build?.design, 6);
  const nearest = (colour) => (ours.length ? Math.min(...ours.map((other) => colourDistance(colour, other))) : 100);
  const originalBackground = hex6(original?.design?.pageBackground) ?? '#ffffff';
  const buildBackground = hex6(build?.design?.pageBackground) ?? '#ffffff';
  const backgroundDistance = colourDistance(originalBackground, buildBackground);
  const scores = theirs.map((colour) => clamp(1 - nearest(colour) / 40));
  const backgroundScore = clamp(1 - backgroundDistance / 40);
  parts.palette = (2 * backgroundScore + scores.reduce((sum, value) => sum + value, 0)) / (2 + scores.length);
  const paletteDiffs = [];
  if (backgroundDistance > 12) paletteDiffs.push({ key: 'compare.diff.background', vars: { original: originalBackground, build: buildBackground } });
  for (const colour of theirs.filter((value) => value !== originalBackground && nearest(value) > 25).slice(0, 3)) paletteDiffs.push({ key: 'compare.diff.missingColour', vars: { colour } });
  add('palette', paletteDiffs);

  // Font: the original's main family must appear in the build's font stacks.
  const font = firstFamily(original?.design);
  const buildFonts = families(build?.design);
  parts.font = !font || buildFonts.includes(font.toLowerCase()) ? 1 : 0;
  add('font', parts.font < 1 ? [{ key: 'compare.diff.font', vars: { original: font, build: firstFamily(build?.design) || '—' } }] : []);

  // Headings: count and how many of the original's h1–h2 have a close match in the build.
  const theirHeadings = list(original?.headings);
  const ourHeadings = list(build?.headings).map((heading) => words(heading?.text));
  // The original's h1–h2, each text once (pages often repeat a heading for another screen size).
  const key = [...new Map(theirHeadings.filter((heading) => heading?.level <= 2)
    .map((heading) => [clip(heading?.text, 200).toLowerCase(), heading])).values()].slice(0, 12);
  const matched = key.filter((heading) => {
    const set = words(heading?.text);
    return ourHeadings.some((other) => jaccard(set, other) >= 0.5);
  });
  const countScore = ratio(theirHeadings.length, list(build?.headings).length);
  parts.headings = key.length ? 0.4 * countScore + 0.6 * (matched.length / key.length) : countScore;
  const headingDiffs = [];
  if (countScore < 0.75) headingDiffs.push({ key: 'compare.diff.headingCount', vars: { original: theirHeadings.length, build: list(build?.headings).length } });
  for (const heading of key.filter((entry) => !matched.includes(entry)).slice(0, 3)) headingDiffs.push({ key: 'compare.diff.missingHeading', vars: { text: clip(heading.text, 80).replace(/[\s.!?:;,]+$/, '') } });
  add('headings', headingDiffs);

  // Sections: landmark kinds present, and the number of sections.
  const theirSections = sectionsOf(original);
  const ourSections = sectionsOf(build);
  const missing = [...theirSections.kinds].filter((kind) => !ourSections.kinds.has(kind));
  const kindsScore = theirSections.kinds.size ? 1 - missing.length / theirSections.kinds.size : 1;
  const regionScore = ratio(theirSections.regions, ourSections.regions);
  parts.sections = 0.6 * kindsScore + 0.4 * regionScore;
  const sectionDiffs = missing.filter((kind) => kind !== 'form').map((section) => ({ key: 'compare.diff.missingSection', vars: { section } }));
  if (regionScore < 0.6) sectionDiffs.push({ key: 'compare.diff.sectionCount', vars: { original: theirSections.regions, build: ourSections.regions } });
  add('sections', sectionDiffs);

  // Forms: the original's fields, matched by type, in any form of the build.
  const theirFields = list(original?.forms).flatMap((form) => list(form?.fields));
  const ourFields = list(build?.forms).flatMap((form) => list(form?.fields));
  const formDiffs = [];
  if (!theirFields.length) parts.forms = 1;
  else {
    const pool = ourFields.map((field) => field?.type);
    const absent = theirFields.filter((field) => {
      const index = pool.indexOf(field?.type);
      if (index === -1) return true;
      pool.splice(index, 1);
      return false;
    });
    parts.forms = 0.3 * (ourFields.length ? 1 : 0) + 0.7 * (1 - absent.length / theirFields.length);
    if (!ourFields.length) formDiffs.push({ key: 'compare.diff.missingForm', vars: { fields: theirFields.length } });
    else for (const field of absent.slice(0, 3)) formDiffs.push({ key: 'compare.diff.missingField', vars: { field: fieldName(field) } });
  }
  add('forms', formDiffs);

  // Links: how many there are.
  const theirLinks = linkCount(original);
  const ourLinks = linkCount(build);
  parts.links = ratio(theirLinks, ourLinks);
  add('links', parts.links < 0.6 ? [{ key: 'compare.diff.links', vars: { original: theirLinks, build: ourLinks } }] : []);

  // Visible text: the square root of the word-set Jaccard index of the capped texts (a rebuild rarely repeats
  // every word, so the root keeps a fair share of shared words from scoring near zero).
  const overlap = jaccard(words(original?.text), words(build?.text));
  parts.text = Math.sqrt(overlap);
  add('text', overlap < 0.4 ? [{ key: 'compare.diff.text', vars: { percent: round(overlap * 100) } }] : []);

  const total = Object.entries(structureWeights).reduce((sum, [name, weight]) => sum + weight * clamp(parts[name]), 0);
  const sum = Object.values(structureWeights).reduce((a, b) => a + b, 0);
  return {
    score: round(100 * total / sum),
    parts: Object.fromEntries(Object.entries(parts).map(([name, value]) => [name, Math.round(clamp(value) * 1000) / 1000])),
    differences,
  };
}

// Layout differences per width that the screenshots alone do not explain: page height and sideways scrolling.
function layoutDifferences(original, build, widths) {
  const differences = [];
  for (const width of widths) {
    const theirs = list(original?.layouts).find((layout) => layout?.width === width);
    const ours = list(build?.layouts).find((layout) => layout?.width === width);
    if (!theirs || !ours) continue;
    const theirHeight = Number(theirs.page?.h) || 0;
    const ourHeight = Number(ours.page?.h) || 0;
    if (theirHeight > 0 && ourHeight > 0) {
      const share = ourHeight / theirHeight;
      if (share < 0.5 || share > 2) differences.push({ key: 'compare.diff.pageHeight', vars: { width, percent: round(share * 100) }, impact: 1.5 });
    }
    if (ours.sidewaysScroll && !theirs.sidewaysScroll) differences.push({ key: 'compare.diff.sideways', vars: { width }, impact: 3 });
  }
  return differences;
}

// The whole comparison of one version: likeness 0–100, the per-width breakdown and the ranked differences.
export function computeLikeness({ original, build, visuals }) {
  const widths = Object.keys(visuals).map(Number).filter((width) => studyWidths.includes(width)).sort((a, b) => b - a);
  const structure = structureDifferences(original, build);
  const visual = widths.length ? widths.reduce((sum, width) => sum + visuals[width].score, 0) / widths.length : 0;
  const likeness = round(likenessWeights.visual * visual + likenessWeights.structure * structure.score);
  const perWidth = widths.map((width) => ({
    width, visual: visuals[width].score, ssim: visuals[width].ssim, colour: visuals[width].colour,
    likeness: round(likenessWeights.visual * visuals[width].score + likenessWeights.structure * structure.score),
  }));
  const differences = [...structure.differences, ...layoutDifferences(original, build, widths)];
  const weakest = [...perWidth].sort((a, b) => a.visual - b.visual)[0];
  if (weakest && weakest.visual < 70) differences.push({ key: 'compare.diff.visual', vars: { width: weakest.width, score: weakest.visual }, impact: (likenessWeights.visual * (100 - weakest.visual)) / widths.length });
  differences.sort((a, b) => b.impact - a.impact);
  return {
    likeness, visual: round(visual), structure: structure.score, parts: structure.parts, widths: perWidth,
    differences: differences.slice(0, differenceLimit).map(({ key, vars, impact }) => ({ key, vars, impact: Math.round(impact * 10) / 10 })),
    weights: { likeness: likenessWeights, visual: visualWeights, structure: structureWeights },
  };
}

// Photographs a version of a project. The generated-page policy is applied again here, whatever the html says.
export function captureBuild(html, options) {
  return captureGeneratedPage(applyPreviewPolicy(html), options);
}
// Photographs a version that is a folder of files (a coding agent's project), served from that folder only.
export function captureBuildSite(root, options) {
  return captureGeneratedSite(root, options);
}

// ── Match my pictures (apps and games): the build against the owner's own pictures ──
// Visual part only, with the same SSIM and colour-histogram method: each picture is compared with the build at
// every width and keeps its best match; the likeness is the mean over the pictures. No structure part.
export function pictureLikeness(scores) {
  const pictures = list(scores).filter((entry) => Number.isFinite(entry?.score)).map((entry, index) => ({
    n: Number.isInteger(entry.n) ? entry.n : index + 1, score: round(entry.score), width: studyWidths.includes(entry.width) ? entry.width : 1440,
    ssim: entry.ssim, colour: entry.colour,
  }));
  const likeness = pictures.length ? round(pictures.reduce((sum, entry) => sum + entry.score, 0) / pictures.length) : 0;
  const differences = pictures.filter((entry) => entry.score < 80)
    .map((entry) => ({ key: 'compare.diff.picture', vars: { n: entry.n, score: entry.score, width: entry.width }, impact: Math.round(((100 - entry.score) / pictures.length) * 10) / 10 }))
    .sort((a, b) => b.impact - a.impact).slice(0, differenceLimit);
  return { mode: 'pictures', likeness, visual: likeness, pictures, widths: [], differences, weights: { visual: visualWeights } };
}

// ── Versions kept on a brief ──
// A version is { n, builder, createdAt, likeness?, widths?, differences? }. Its page is the brief's inline html
// while it is the active one; every version that has been compared or refined also has versions\<n>\page.html.

const versionNumber = (value) => (Number.isInteger(value) && value >= 1 && value <= 1e6 ? value : undefined);
export const isVersionNumber = (value) => versionNumber(value) !== undefined;

// The versions of a brief, read from a briefs file of any origin. A brief with only html is version 1.
export function versionsOf(item) {
  const hasHtml = typeof item?.html === 'string' && item.html !== '';
  const saved = list(item?.versions).filter((entry) => versionNumber(entry?.n) !== undefined);
  const unique = [...new Map(saved.map((entry) => [entry.n, entry])).values()].sort((a, b) => a.n - b.n);
  if (!unique.length) return hasHtml ? [{ n: 1, builder: typeof item.builder === 'string' ? item.builder : '', createdAt: typeof item.created === 'string' ? item.created : '' }] : [];
  return unique;
}
export function activeVersionOf(item) {
  const versions = versionsOf(item);
  const wanted = versionNumber(item?.activeVersion);
  return versions.find((entry) => entry.n === wanted) ?? versions.at(-1);
}

const publicDifference = (entry) => {
  if (typeof entry?.key !== 'string' || !Object.hasOwn(differenceText, entry.key)) return undefined;
  const vars = {};
  for (const [name, value] of Object.entries(entry.vars ?? {})) {
    if (!/^[a-z]{1,12}$/.test(name)) continue;
    if (typeof value === 'number' && Number.isFinite(value)) vars[name] = Math.round(value);
    else if (typeof value === 'string') vars[name] = clip(value, 120);
  }
  if (vars.section !== undefined && !sectionNames.includes(vars.section)) return undefined;
  return { key: entry.key, vars };
};
const score = (value) => (Number.isFinite(value) ? Math.max(0, Math.min(100, Math.round(value))) : undefined);

// What the window may see of the versions: numbers, builders, times, scores and differences; never file paths.
export function publicVersions(item) {
  const versions = versionsOf(item).map((entry) => ({
    n: entry.n, builder: clip(entry.builder, 80), createdAt: typeof entry.createdAt === 'string' && !Number.isNaN(Date.parse(entry.createdAt)) ? entry.createdAt : '',
    likeness: score(entry.likeness), ...(entry.pinned === true ? { pinned: true } : {}),
    // A coding agent's version is a folder of files: how many, and the model it used. Never a path.
    ...(entry.tree === true ? { tree: true, ...(Number.isInteger(entry.files) && entry.files >= 0 ? { files: entry.files } : {}) } : {}),
    ...(typeof entry.model === 'string' && entry.model ? { model: clip(entry.model, 200) } : {}),
    // A Godot game's version (godot.mjs), a Rust game's (rust.mjs), an Unreal game's (unreal.mjs) or a Unity game's (unity.mjs): the engine, and
    // the result of TwinStudio's check.
    ...(entry.tree === true && ['godot', 'rust', 'unreal', 'unity'].includes(entry.engine) ? { engine: entry.engine, ...(godotCheckRecord(entry[entry.engine]) ? { [entry.engine]: godotCheckRecord(entry[entry.engine]) } : {}) } : {}),
  }));
  const active = activeVersionOf(item);
  const comparison = active && score(active.likeness) !== undefined ? {
    n: active.n, likeness: score(active.likeness), visual: score(active.visual), structure: score(active.structure),
    mode: active.mode === 'pictures' ? 'pictures' : 'website',
    widths: list(active.widths).filter((entry) => studyWidths.includes(entry?.width)).map((entry) => ({ width: entry.width, likeness: score(entry.likeness) ?? 0, visual: score(entry.visual) ?? 0 })),
    ...(active.mode === 'pictures' ? { pictures: list(active.pictures).slice(0, 8).filter((entry) => Number.isInteger(entry?.n) && entry.n >= 1 && entry.n <= 8)
      .map((entry) => ({ n: entry.n, score: score(entry.score) ?? 0, width: studyWidths.includes(entry.width) ? entry.width : 1440 })) } : {}),
    differences: list(active.differences).slice(0, differenceLimit).map(publicDifference).filter(Boolean),
  } : undefined;
  return { versions, activeVersion: active?.n, comparison };
}

// Adds a version and keeps the newest versionLimit, never dropping the active one, the one kept as best or a
// pinned one. Returns the numbers that were dropped, so their files can be removed.
export function addVersion(item, entry, keep = []) {
  const versions = versionsOf(item);
  versions.push(entry);
  const protect = new Set([versionNumber(item.activeVersion), entry.n, ...keep, ...versions.filter((candidate) => candidate.pinned === true).map(({ n }) => n)].filter(Boolean));
  const dropped = [];
  while (versions.length > versionLimit) {
    const index = versions.findIndex((candidate) => !protect.has(candidate.n));
    if (index === -1) break;
    dropped.push(versions.splice(index, 1)[0].n);
  }
  item.versions = versions;
  if (versionNumber(item.activeVersion) === undefined) item.activeVersion = versions[0]?.n;
  return dropped;
}
export const nextVersionNumber = (item) => Math.max(0, ...versionsOf(item).map(({ n }) => n)) + 1;

// The comparison fields kept on a version entry in the brief.
export const comparisonFields = (result) => ({
  likeness: result.likeness, visual: result.visual, structure: result.structure,
  ...(result.mode === 'pictures' ? { mode: 'pictures', pictures: result.pictures.map(({ n, score: value, width }) => ({ n, score: value, width })) } : {}),
  widths: result.widths.map(({ width, likeness, visual }) => ({ width, likeness, visual })),
  differences: result.differences.map(({ key, vars }) => ({ key, vars })),
  compared: new Date().toISOString(),
});
// The fields a version keeps when its score no longer applies (the study it was compared with was replaced).
export const unscoredVersion = ({ n, builder, createdAt, pinned, tree, files, bytes, model }) => ({ n, builder, createdAt, ...(pinned === true ? { pinned: true } : {}),
  ...(tree === true ? { tree: true, files, bytes } : {}), ...(model ? { model } : {}) });

// When to stop refining: the goal is reached, the rounds are used up, or two rounds in a row did not beat the
// best score by at least one point.
export function refineDecision({ likeness, best, stalled, round: done, rounds, goal }) {
  const improved = likeness >= best + 1;
  const nextStalled = improved ? 0 : stalled + 1;
  if (likeness >= goal) return { stop: 'goal', stalled: nextStalled };
  if (nextStalled >= 2) return { stop: 'stalled', stalled: nextStalled };
  if (done >= rounds) return { stop: 'rounds', stalled: nextStalled };
  return { stop: undefined, stalled: nextStalled };
}

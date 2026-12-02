// Generated game assets: pictures and 3D models made with fal.ai, paid from the owner's own fal.ai account. Plain
// JavaScript, so it can be tested without Electron or the network.
//
// Nothing is ever bought without the owner's OK in the window:
//   - Make with AI (Game files): the owner describes one picture or model, sees its price, and presses Make.
//   - The AI's shopping list: a coding agent that builds or changes a Godot game may write twinstudio-wishlist.json
//     (what it would like, and why). TwinStudio takes the file out of the game, prices each item and shows the list;
//     only the items the owner ticks and confirms are made.
// Every made file is checked like any other game file (godot.mjs gameFileProblem) before it is kept, and each
// project has a budget: a purchase that would go over it is refused until the owner raises the budget.
//
// fal.ai's queue API (fal.ai/docs, model-endpoints/queue, read 2026-11-29): POST https://queue.fal.run/<model> with
// "Authorization: Key <key>"; the reply has status_url and response_url; status is IN_QUEUE, IN_PROGRESS or
// COMPLETED; the result is fetched from response_url. Results are files on fal's CDN (https://*.fal.media/...).

export const assetErrors = Object.freeze({
  noKey: 'Add your fal.ai key in Settings → Builds → Game assets first.',
  badKey: 'fal.ai did not accept the key. Check it in Settings → Builds → Game assets.',
  noCredit: 'Your fal.ai account is out of credit. Add credit at fal.ai, then try again.',
  failed: 'fal.ai could not make it. Nothing was charged to this project. Try again, or describe it differently.',
  timeout: 'fal.ai took too long, so TwinStudio stopped waiting. Nothing was added.',
  budget: 'This would go over the project’s budget for generated pictures and models. Raise the budget first.',
  description: 'Describe the picture or model in 3 to 600 characters.',
  kind: 'Choose a picture or a 3D model.',
  amount: 'Enter a budget from 0 to 1,000 US dollars.',
  model: 'Choose a picture model.',
  unusable: 'fal.ai sent back a file TwinStudio cannot use, so nothing was added.',
  nothing: 'Tick at least one item to make.',
});

// Picture models the owner can choose, with what one square picture (about 1 megapixel) costs. Prices are fal.ai's
// published ones on 2026-11-29 and shown as estimates: fal.ai charges what it charges.
export const pictureModels = Object.freeze({
  'flux-schnell': { endpoint: 'fal-ai/flux/schnell', name: 'FLUX.1 schnell', usd: 0.01, input: (prompt) => ({ prompt, image_size: 'square_hd', num_images: 1, output_format: 'png', enable_safety_checker: true }) },
  'nano-banana-pro': { endpoint: 'fal-ai/nano-banana-pro', name: 'Nano Banana Pro', usd: 0.15, input: (prompt) => ({ prompt, num_images: 1, aspect_ratio: '1:1', output_format: 'png', resolution: '1K' }) },
});
// 3D models: Tripo P1 turns a picture into a low-poly game model (GLB). From a description, a picture is made first.
export const modelMaker = Object.freeze({ endpoint: 'tripo3d/p1/image-to-3d', name: 'Tripo P1', usd: 0.40, texturedUsd: 0.50, faces: 3000 });
export const assetDefaults = Object.freeze({ budget: 5, pictureModel: 'flux-schnell' });
export const assetLimits = Object.freeze({ items: 8, description: 600, budget: 1000, fileBytes: 20 * 1024 * 1024, timeout: 6 * 60 * 1000, poll: 2000 });

export const isPictureModel = (value) => typeof value === 'string' && Object.hasOwn(pictureModels, value);
export const isBudget = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= assetLimits.budget;
export const money = (usd) => Math.round(usd * 100) / 100;

// What one item costs: a picture; or a model, made from the owner's own picture or from a description (a picture
// first, then the model).
export function assetCost({ kind, textured = true, fromPicture = false }, pictureModel = assetDefaults.pictureModel) {
  if (kind === 'picture') return pictureModels[pictureModel]?.usd ?? pictureModels['flux-schnell'].usd;
  if (kind !== 'model') throw new Error(assetErrors.kind);
  const model = textured === false ? modelMaker.usd : modelMaker.texturedUsd;
  return money(model + (fromPicture ? 0 : pictureModels['flux-schnell'].usd));
}

// A file name for a made asset: a few words of the description, safe for any file system, with the right ending.
export function assetName(description, kind, taken = []) {
  const ending = kind === 'model' ? '.glb' : '.png';
  const words = String(description ?? '').toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, ' ').trim().split(/[\s_-]+/).filter(Boolean).slice(0, 4);
  const stem = (words.join('-') || (kind === 'model' ? 'model' : 'picture')).slice(0, 40);
  const used = new Set(taken.map((name) => String(name).toLowerCase()));
  let name = stem + ending;
  for (let n = 2; used.has(name.toLowerCase()); n++) name = stem + '-' + n + ending;
  return name;
}

export function checkDescription(text) {
  const value = typeof text === 'string' ? text.replace(/\s+/g, ' ').trim() : '';
  if (value.length < 3 || value.length > assetLimits.description) throw new Error(assetErrors.description);
  return value;
}

// ── The AI's shopping list ──
// twinstudio-wishlist.json, written by the agent at the top of the game folder:
//   { "items": [ { "name": "ship.glb", "kind": "model", "description": "…", "why": "…" }, … ] }
// Anything that does not fit is dropped; at most 8 items. Names get the right ending and a safe form.
export const wishListFile = 'twinstudio-wishlist.json';
export function parseWishList(text) {
  let data;
  try { data = JSON.parse(String(text ?? '')); } catch { return []; }
  const items = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
  const list = [];
  for (const entry of items) {
    if (list.length >= assetLimits.items) break;
    const kind = entry?.kind === 'model' || entry?.kind === 'picture' ? entry.kind : undefined;
    if (!kind || typeof entry.description !== 'string') continue;
    let description;
    try { description = checkDescription(entry.description); } catch { continue; }
    const why = typeof entry.why === 'string' ? entry.why.replace(/\s+/g, ' ').trim().slice(0, 200) : '';
    const wanted = typeof entry.name === 'string' ? entry.name.replace(/\.(png|glb)$/i, '') : '';
    const name = assetName(wanted || description, kind, list.map((item) => item.name));
    list.push({ name, kind, description, ...(why ? { why } : {}) });
  }
  return list;
}

// ── fal.ai ──
const queueHost = 'queue.fal.run';
const isQueueUrl = (value) => { try { const url = new URL(value); return url.protocol === 'https:' && url.hostname === queueHost; } catch { return false; } };
// Result files come from fal's CDN; Nano Banana Pro may answer from Google Cloud Storage.
export function isResultUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && (url.hostname === 'fal.media' || url.hostname.endsWith('.fal.media') || url.hostname === 'storage.googleapis.com');
  } catch { return false; }
}
export class AssetError extends Error {}
function falError(status, body) {
  const text = typeof body === 'string' ? body : JSON.stringify(body ?? '');
  if (status === 401 || status === 403) return new AssetError(/balance|credit|exhausted|locked/i.test(text) ? assetErrors.noCredit : assetErrors.badKey);
  if (status === 402 || /insufficient|balance|exhausted|credit/i.test(text)) return new AssetError(assetErrors.noCredit);
  return new AssetError(assetErrors.failed);
}
async function readJson(response) {
  const text = await response.text();
  if (text.length > 1024 * 1024) throw new AssetError(assetErrors.failed);
  try { return JSON.parse(text); } catch { return text; }
}
const pause = (ms, signal) => new Promise((resolve, reject) => {
  const timer = setTimeout(resolve, ms);
  signal?.addEventListener('abort', () => { clearTimeout(timer); reject(new AssetError('Canceled.')); }, { once: true });
});

// One request through fal's queue: submit, wait until it is done, fetch the result. Resolves to the result JSON.
export async function falRun({ key, endpoint, input, fetch = globalThis.fetch, signal, timeout = assetLimits.timeout, poll = assetLimits.poll, now = Date.now }) {
  if (!key) throw new AssetError(assetErrors.noKey);
  const headers = { Authorization: 'Key ' + key, 'Content-Type': 'application/json' };
  const submitted = await fetch('https://' + queueHost + '/' + endpoint, { method: 'POST', headers, body: JSON.stringify(input), signal, redirect: 'error' });
  const ticket = await readJson(submitted);
  if (!submitted.ok) throw falError(submitted.status, ticket);
  if (!isQueueUrl(ticket?.status_url) || !isQueueUrl(ticket?.response_url)) throw new AssetError(assetErrors.failed);
  const started = now();
  for (;;) {
    const checked = await fetch(ticket.status_url, { headers, signal, redirect: 'error' });
    const status = await readJson(checked);
    if (!checked.ok) throw falError(checked.status, status);
    if (status?.status === 'COMPLETED') {
      if (status.error) throw falError(0, status);
      break;
    }
    if (now() - started > timeout) throw new AssetError(assetErrors.timeout);
    await pause(poll, signal);
  }
  const answered = await fetch(ticket.response_url, { headers, signal, redirect: 'error' });
  const result = await readJson(answered);
  if (!answered.ok) throw falError(answered.status, result);
  return result;
}
// The file a result points to: the picture, or the GLB of a model.
export function resultFile(kind, result) {
  const url = kind === 'model'
    ? result?.model_urls?.glb?.url ?? (/\.glb(\?|$)/i.test(result?.model_mesh?.url ?? '') || /gltf-binary/i.test(result?.model_mesh?.content_type ?? '') ? result.model_mesh.url : undefined)
    : result?.images?.[0]?.url;
  if (!isResultUrl(url)) throw new AssetError(assetErrors.unusable);
  return url;
}
// Downloads a result file, at most fileBytes, never following a redirect off the allowed hosts.
export async function downloadResult(url, { fetch = globalThis.fetch, signal, limit = assetLimits.fileBytes } = {}) {
  if (!isResultUrl(url)) throw new AssetError(assetErrors.unusable);
  const response = await fetch(url, { signal, redirect: 'error' });
  if (!response.ok) throw new AssetError(assetErrors.failed);
  const declared = Number(response.headers?.get?.('content-length'));
  if (Number.isFinite(declared) && declared > limit) throw new AssetError(assetErrors.unusable);
  const data = Buffer.from(await response.arrayBuffer());
  if (data.length > limit || data.length === 0) throw new AssetError(assetErrors.unusable);
  return data;
}

// Makes one item and returns { data, cost }. pictureUrl: a picture to turn into a model (a data: URL of the owner's
// own picture); without it a model starts from a picture made from the description.
export async function makeAsset({ key, kind, description, textured = true, pictureUrl, pictureModel = assetDefaults.pictureModel, fetch, signal, poll, timeout }) {
  const run = (endpoint, input) => falRun({ key, endpoint, input, fetch, signal, poll, timeout });
  if (kind === 'picture') {
    const chosen = pictureModels[pictureModel] ?? pictureModels['flux-schnell'];
    const result = await run(chosen.endpoint, chosen.input(description + ', game art'));
    return { data: await downloadResult(resultFile('picture', result), { fetch, signal }), cost: chosen.usd };
  }
  if (kind !== 'model') throw new AssetError(assetErrors.kind);
  let image = pictureUrl;
  let cost = 0;
  if (!image) {
    const first = pictureModels['flux-schnell'];
    const picture = await run(first.endpoint, first.input(description + ', a single object on a plain white background, full view, game asset'));
    image = resultFile('picture', picture);
    cost += first.usd;
  }
  const result = await run(modelMaker.endpoint, { image_url: image, face_limit: modelMaker.faces, texture: textured !== false, enable_safety_checker: true });
  cost += textured === false ? modelMaker.usd : modelMaker.texturedUsd;
  return { data: await downloadResult(resultFile('model', result), { fetch, signal }), cost: money(cost) };
}

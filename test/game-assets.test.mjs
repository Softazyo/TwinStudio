// Generated game assets (game-assets.mjs): prices, names, the AI's shopping list and fal.ai's queue, with a fake
// fal.ai. No network and no real key.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { agentPrompt } from '../agents.mjs';
import { assetCost, assetErrors, assetName, downloadResult, falRun, isResultUrl, makeAsset, parseWishList, resultFile } from '../game-assets.mjs';

import { fakeFal, png } from './fixtures/fake-fal.mjs';

test('prices: a picture by the chosen model; a model with or without colours, plus a first picture when it starts from words', () => {
  assert.equal(assetCost({ kind: 'picture' }), 0.01);
  assert.equal(assetCost({ kind: 'picture' }, 'nano-banana-pro'), 0.15);
  assert.equal(assetCost({ kind: 'model' }), 0.51);
  assert.equal(assetCost({ kind: 'model', textured: false }), 0.41);
  assert.equal(assetCost({ kind: 'model', fromPicture: true }), 0.5);
  assert.throws(() => assetCost({ kind: 'sound' }), { message: assetErrors.kind });
});

test('names come from the description, safe and unique, with the right ending', () => {
  assert.equal(assetName('A small blue Spaceship, low-poly!', 'model'), 'a-small-blue-spaceship.glb');
  assert.equal(assetName('sky', 'picture', ['sky.png']), 'sky-2.png');
  assert.equal(assetName('../../etc/passwd', 'picture'), 'etc-passwd.png');
  assert.equal(assetName('سماء', 'picture'), 'picture.png');
});

test('the AI\'s shopping list keeps only pictures and models, at most 8, with safe names', () => {
  const list = parseWishList(JSON.stringify({ items: [
    { name: 'ship', kind: 'model', description: 'a small blue spaceship', why: 'the player' },
    { name: '../evil.exe', kind: 'picture', description: 'a starry night sky' },
    { kind: 'sound', description: 'an explosion' },
    { kind: 'model', description: 'x' },
    { kind: 'picture' },
    ...Array.from({ length: 10 }, (_, i) => ({ kind: 'picture', description: 'tile number ' + i })),
  ] }));
  assert.equal(list.length, 8);
  assert.deepEqual(list[0], { name: 'ship.glb', kind: 'model', description: 'a small blue spaceship', why: 'the player' });
  assert.equal(list[1].name, 'evil-exe.png');
  assert.ok(list.every((item) => /^[\w-]+\.(png|glb)$/.test(item.name) && (item.kind === 'picture' || item.kind === 'model')));
  assert.deepEqual(parseWishList('not json'), []);
  assert.deepEqual(parseWishList('{"items": 3}'), []);
});

test('fal.ai\'s queue: submit with the key, wait, fetch the result; only fal\'s own addresses are followed', async () => {
  const fal = fakeFal();
  const result = await falRun({ key: 'k', endpoint: 'fal-ai/flux/schnell', input: { prompt: 'sky' }, fetch: fal.fetch, poll: 1 });
  assert.equal(result.images[0].url, 'https://v3.fal.media/files/r1.png');
  assert.equal(fal.calls[0].url, 'https://queue.fal.run/fal-ai/flux/schnell');
  assert.ok(fal.calls.every((call) => call.auth === 'Key k'));
  assert.equal(fal.calls.filter((call) => call.url.endsWith('/status')).length, 2, 'it waited while the request was queued');
  // A reply that points somewhere else is not followed.
  const elsewhere = async (url, options) => (options?.method === 'POST'
    ? { ok: true, status: 200, text: async () => JSON.stringify({ status_url: 'https://evil.example/s', response_url: 'https://queue.fal.run/x' }) }
    : assert.fail('followed ' + url));
  await assert.rejects(falRun({ key: 'k', endpoint: 'x', input: {}, fetch: elsewhere }), { message: assetErrors.failed });
  // Key and credit problems say so.
  await assert.rejects(falRun({ key: 'k', endpoint: 'x', input: {}, fetch: fakeFal({ submit: 401 }).fetch }), { message: assetErrors.badKey });
  await assert.rejects(falRun({ key: 'k', endpoint: 'x', input: {}, fetch: fakeFal({ submit: 403, body: { detail: 'User is locked. Reason: Exhausted balance.' } }).fetch }), { message: assetErrors.noCredit });
  await assert.rejects(falRun({ key: '', endpoint: 'x', input: {} }), { message: assetErrors.noKey });
  // A request that never finishes is given up.
  let clock = 0;
  await assert.rejects(falRun({ key: 'k', endpoint: 'x', input: {}, fetch: fakeFal({ statuses: ['IN_PROGRESS'] }).fetch, poll: 1, timeout: 5, now: () => (clock += 10) }), { message: assetErrors.timeout });
});

test('result files: only from fal\'s CDN, within the size limit; a model must be a GLB', async () => {
  assert.equal(isResultUrl('https://v3.fal.media/files/a.png'), true);
  assert.equal(isResultUrl('https://fal.media/a.png'), true);
  assert.equal(isResultUrl('http://v3.fal.media/a.png'), false);
  assert.equal(isResultUrl('https://fal.media.evil.example/a.png'), false);
  assert.equal(isResultUrl('https://user:pw@v3.fal.media/a.png'), false);
  assert.throws(() => resultFile('model', { model_mesh: { url: 'https://v3.fal.media/a.fbx', content_type: 'application/octet-stream' } }), { message: assetErrors.unusable });
  assert.equal(resultFile('model', { model_mesh: { url: 'https://v3.fal.media/a.glb' } }), 'https://v3.fal.media/a.glb');
  const big = fakeFal({ pictureFile: Buffer.alloc(64) });
  await assert.rejects(downloadResult('https://v3.fal.media/files/x.png', { fetch: big.fetch, limit: 10 }), { message: assetErrors.unusable });
});

test('a model from words makes a picture first, then the model, and costs both', async () => {
  const fal = fakeFal();
  const { data, cost } = await makeAsset({ key: 'k', kind: 'model', description: 'a wooden crate', fetch: fal.fetch, poll: 1 });
  assert.equal(data.toString(), 'glTF');
  assert.equal(cost, 0.51);
  const posts = fal.calls.filter((call) => call.method === 'POST');
  assert.deepEqual(posts.map((call) => call.url), ['https://queue.fal.run/fal-ai/flux/schnell', 'https://queue.fal.run/tripo3d/p1/image-to-3d']);
  assert.equal(posts[1].body.image_url, 'https://v3.fal.media/files/r1.png');
  assert.equal(posts[1].body.texture, true);
  // From the owner's own picture: no first picture.
  const own = fakeFal();
  const second = await makeAsset({ key: 'k', kind: 'model', description: 'crate', pictureUrl: 'data:image/png;base64,AAAA', textured: false, fetch: own.fetch, poll: 1 });
  assert.equal(second.cost, 0.4);
  assert.deepEqual(own.calls.filter((call) => call.method === 'POST').map((call) => call.body.image_url), ['data:image/png;base64,AAAA']);
});

test('the agent may write a shopping list only when a fal.ai key is saved, and is told nothing is bought without the owner', () => {
  const without = agentPrompt({ mode: 'build', brief: {}, engine: 'godot' });
  assert.doesNotMatch(without, /twinstudio-wishlist\.json/);
  const withKey = agentPrompt({ mode: 'build', brief: {}, engine: 'godot', shop: true });
  assert.match(withKey, /twinstudio-wishlist\.json/);
  assert.match(withKey, /the owner may say no/);
  assert.match(withKey, /must work completely without them/);
  assert.doesNotMatch(agentPrompt({ mode: 'build', brief: {}, shop: true }), /wishlist/, 'web projects never get it');
});

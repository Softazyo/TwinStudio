// Fixes from the final end-to-end pass (30 Nov 2026).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { buildWithLocalModel } from '../build-project.mjs';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');

test('a model server that is down or closes mid-answer gives a plain message, not "fetch failed" or "terminated"', async () => {
  const saved = globalThis.fetch;
  const en = JSON.parse(await read('../assets/i18n/en.json'));
  try {
    for (const message of ['fetch failed', 'terminated']) {
      globalThis.fetch = async () => { throw new TypeError(message); };
      await assert.rejects(buildWithLocalModel({ name: 'A', prompt: 'B' }, { url: 'http://127.0.0.1:18999/v1', model: 'stand-in' }),
        (error) => error.message === en['error.modelUnreachable'].replace('{name}', 'The local AI builder'));
    }
    // Other errors pass through unchanged.
    globalThis.fetch = async () => { throw new TypeError('something else'); };
    await assert.rejects(buildWithLocalModel({ name: 'A', prompt: 'B' }, { url: 'http://127.0.0.1:18999/v1', model: 'stand-in' }), /^TypeError: something else$/);
  } finally { globalThis.fetch = saved; }
});

test('every built project lists its versions, not only projects that can be compared', async () => {
  const [markup, script] = await Promise.all([read('../index.html'), read('../studio.js')]);
  const compare = markup.slice(markup.indexOf('<section id="compare"'), markup.indexOf('</section>', markup.indexOf('<section id="compare"')));
  assert.doesNotMatch(compare, /id="versions"/, 'the list is outside the Compare panel');
  assert.match(markup, /<section id="versions-panel"[^>]*hidden[^>]*>\s*<h3 id="versions-heading" data-i18n="versions.heading">Versions<\/h3>\s*<ul id="versions"/);
  assert.match(script, /function renderVersions\(item\) \{\n  const panel = el\('versions-panel'\);\n  panel\.hidden = !\(mode === 'create' && item\?\.built && item\.versions\?\.length\);/);
  assert.match(script, /const piece = document\.createElement\('bdi'\);/, 'each part of a version line is isolated');
  assert.match(script, /function renderCompare\(\) \{\n  const item = shownBrief;\n  renderVersions\(item\);\n  const section = el\('compare'\);/);
});

test('one file is "1 file", in every language', async () => {
  const script = await read('../studio.js');
  assert.equal((script.match(/=== 1 \? 'versions\.files\.one' : 'versions\.files'/g) ?? []).length, 2);
  assert.match(script, /info\.total === 1 \? 'godot\.files\.count\.one' : 'godot\.files\.count'/);
  const en = JSON.parse(await read('../assets/i18n/en.json'));
  assert.equal(en['versions.files.one'], '{n} file');
  assert.equal(en['godot.files.count.one'], '{n} file, {size}');
});

test('game texts name every game engine, not Godot alone', async () => {
  const en = JSON.parse(await read('../assets/i18n/en.json'));
  for (const name of ['Godot 4', 'Rust', 'Unreal Engine 5', 'Unity 6']) assert.ok(en['engines.intro'].includes(name), name);
  assert.doesNotMatch(en['error.godotNoPreview'] + en['error.godotNoCompare'] + en['error.godotNotGodot'], /Godot/);
  const readme = await read('../README.md');
  assert.match(readme, /Games in Godot 4, Rust, Unreal Engine 5 or Unity 6/);
  assert.match(readme, /\*\*Unreal Engine 5\*\* for Unreal games/);
  assert.match(readme, /\*\*Unity 6\*\* for Unity games/);
});

test('Godot games play on the picked graphics card, counted as Godot counts them', async () => {
  const { godotGpuIndex, godotGpuArgs, usesCompatibility } = await import('../godot.mjs');
  const cards = [
    { index: 0, name: 'NVIDIA GeForce RTX 5080', software: false },
    { index: 1, name: 'NVIDIA GeForce RTX 5060 Ti', software: false },
    { index: 2, name: 'AMD Radeon(TM) Graphics', software: false },
    { index: 3, name: 'Microsoft Basic Render Driver', software: true },
  ];
  assert.equal(godotGpuIndex(cards, 'NVIDIA GeForce RTX 5060 Ti'), 1);
  assert.equal(godotGpuIndex([{ index: 0, name: 'Microsoft Basic Render Driver', software: true }, ...cards.slice(0, 2).map((c) => ({ ...c, index: c.index + 1 }))], 'NVIDIA GeForce RTX 5060 Ti'), 1, 'the software renderer is not counted');
  assert.equal(godotGpuIndex(cards, ''), undefined, 'Automatic');
  assert.equal(godotGpuIndex(cards, 'Microsoft Basic Render Driver'), undefined);
  assert.equal(godotGpuIndex(cards, 'Gone card'), undefined);
  assert.deepEqual(godotGpuArgs(1), ['--rendering-driver', 'd3d12', '--gpu-index', '1']);
  assert.deepEqual(godotGpuArgs(undefined), []);
  assert.deepEqual(godotGpuArgs(1, { compatibility: true }), ['--rendering-method', 'forward_plus', '--rendering-driver', 'd3d12', '--gpu-index', '1']);
  assert.ok(usesCompatibility('[rendering]\nrenderer/rendering_method="gl_compatibility"\n'));
  assert.ok(usesCompatibility('renderer/rendering_method.windows="gl_compatibility"'));
  assert.ok(!usesCompatibility('[rendering]\nrenderer/rendering_method="forward_plus"\n'));
  assert.ok(!usesCompatibility(''));
  const main = await readFile(new URL('../main.mjs', import.meta.url), 'utf8');
  assert.match(main, /args: \['--path', folder, \.\.\.gpu\]/, 'Play passes the card');
  assert.match(main, /args: \['-e', '--path', folder, \.\.\.gpu\]/, 'the editor too');
  const studio = await readFile(new URL('../studio.js', import.meta.url), 'utf8');
  assert.match(studio, /adapterChoice\(row, game\.gpu, 'godot\.engines\.adapter'/);
  assert.match(studio, /t\('rust\.engines\.card'\)/);
});

test('every Rust game starts from one fixed program, so one driver setting covers them all', async () => {
  const main = await readFile(new URL('../main.mjs', import.meta.url), 'utf8');
  assert.match(main, /const rustPlayProgram = \(\) => join\(tmpdir\(\), 'twinstudio-rust', 'play', 'twinstudio_game\.exe'\);/);
  assert.match(main, /const program = await placeRustGame\(built\.exe\);\n    const box = boxedRust\(\{ sandbox, program, args: \[\], read: \[folder, dirname\(program\)\], write: \[data\] \}\);/);
  assert.match(main, /catch \{ return built; \}/, 'a game still running there: the next starts from its own folder');
});

test('Rust games get ALLUSERSPROFILE, where the NVIDIA OpenGL driver finds its per-program settings', async () => {
  const { gameEnv } = await import('../rust.mjs');
  const env = gameEnv({ ALLUSERSPROFILE: 'C:\ProgramData', ProgramData: 'C:\ProgramData', USERPROFILE: 'C:\Users\someone', SystemRoot: 'C:\Windows' }, 'C:\d');
  assert.equal(env.ALLUSERSPROFILE, 'C:\ProgramData');
  assert.equal(env.USERPROFILE, undefined, 'still nothing of the owner\'s profile');
});

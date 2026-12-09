// Install OpenCode (Settings → AI Builders → Coding agents): the 1.x release is downloaded like an engine, found as a
// managed program, and offered TwinStudio's own AIs as models for one run only. Fake fetch and files only.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { agentCatalogue, agentCommand, cloudBaseUrls, detectAgent, isTwinStudioModel, twinStudioModels, twinStudioProvider, twinStudioProviderConfig } from '../agents.mjs';
import { downloadSources, isDownloadable, planDownload, settingsTools, toolById } from '../engines.mjs';

const opencode = agentCatalogue.find(({ id }) => id === 'agent-opencode');
const digest = 'sha256:' + 'a'.repeat(64);
const release = (tag, extra = {}) => ({
  tag_name: tag, draft: false, prerelease: false, ...extra,
  assets: [
    { name: 'opencode-windows-arm64.zip', size: 10, digest, browser_download_url: 'https://github.com/anomalyco/opencode/releases/download/' + tag + '/opencode-windows-arm64.zip' },
    { name: 'opencode-windows-x64-baseline.zip', size: 10, digest, browser_download_url: 'https://github.com/anomalyco/opencode/releases/download/' + tag + '/opencode-windows-x64-baseline.zip' },
    { name: 'opencode-windows-x64.zip', size: 82000000, digest, browser_download_url: 'https://github.com/anomalyco/opencode/releases/download/' + tag + '/opencode-windows-x64.zip' },
  ],
});

test('OpenCode is downloadable: the newest full 1.x release, its standard Windows x64 file', async () => {
  assert.ok(isDownloadable('opencode'));
  assert.ok(settingsTools.some(({ id }) => id === 'opencode'), 'saved in engines.json like an engine');
  assert.deepEqual(toolById('opencode').markers, ['opencode.exe']);
  const calls = [];
  const pages = [[release('v2.5.0'), release('cli-rs-v0.1.0-preview.4', { prerelease: true }), release('v1.20.0', { prerelease: true }), release('v1.20.0-beta', {})], [release('v2.3.2'), release('v1.19.6'), release('v1.19.5')]];
  const fetchImpl = async (url, options) => {
    calls.push({ url, options });
    const page = Number(new URL(url).searchParams.get('page'));
    return new Response(JSON.stringify(pages[page - 1] ?? []), { status: 200 });
  };
  const plan = await planDownload('opencode', { fetchImpl });
  assert.equal(calls[0].url, 'https://api.github.com/repos/anomalyco/opencode/releases?per_page=30&page=1');
  assert.equal(calls[0].options.headers['User-Agent'], 'TwinStudio');
  assert.equal(calls.length, 2, 'the second page held the first full 1.x release');
  assert.equal(plan.version, '1.19.6');
  assert.equal(plan.file, 'opencode-windows-x64.zip');
  assert.equal(plan.url, 'https://github.com/anomalyco/opencode/releases/download/v1.19.6/opencode-windows-x64.zip');
  assert.equal(plan.sha256, 'a'.repeat(64));
  // No 1.x release at all: refused with the official page, nothing downloaded.
  const none = async () => new Response(JSON.stringify([release('v2.5.0')]), { status: 200 });
  await assert.rejects(planDownload('opencode', { fetchImpl: none }), (error) => error.code === 'no-asset' && error.page === downloadSources.opencode.page);
});

test('an OpenCode TwinStudio installed is found first after your own choice; OpenCode 2 counts as not found', async () => {
  const folder = await mkdtemp(join(tmpdir(), 'twinstudio-oc-'));
  try {
    const exe = join(folder, 'opencode.exe');
    await writeFile(exe, 'MZ');
    const onPath = join(folder, 'path-opencode.exe');
    await writeFile(onPath, 'MZ');
    const found = await detectAgent(opencode, { managed: exe, where: async () => onPath, env: {} });
    assert.deepEqual([found.found, found.source, found.program], [true, 'managed', exe]);
    const notExe = await detectAgent(opencode, { managed: join(folder, 'opencode.cmd'), where: async () => '', env: {} });
    assert.equal(notExe.found, false, 'only an .exe is taken as the managed program');
    const say = (version) => (file, args, options, done) => done(null, version + '\n', '');
    const two = await detectAgent(opencode, { where: async () => onPath, env: {}, exec: say('2.5.0') });
    assert.deepEqual([two.found, two.tooNew], [false, '2.5.0']);
    const one = await detectAgent(opencode, { managed: exe, env: {}, exec: say('1.19.6') });
    assert.deepEqual([one.found, one.version], [true, '1.19.6']);
  } finally { await rm(folder, { recursive: true, force: true }); }
});

test("TwinStudio's own AIs become OpenCode models, and only the chosen one is passed to a run with its key", () => {
  const ais = [
    { builder: 'local-ai', label: 'qwen3-14b', baseURL: 'http://127.0.0.1:18700/v1', model: 'qwen3-14b', context: 40960 },
    { builder: 'local-ai:1b2c3d4e-0000-4000-8000-000000000000', label: 'Study PC', baseURL: 'http://192.168.1.20:8080/v1', model: 'llama' },
    { builder: 'cloud-openai', label: 'OpenAI · gpt-5-mini', baseURL: cloudBaseUrls['cloud-openai'], model: 'gpt-5-mini', context: 128000 },
    { builder: 'cloud-x', label: 'broken', baseURL: undefined, model: 'm' },
  ];
  const models = twinStudioModels(ais);
  assert.deepEqual(models.map(({ id, place, provider }) => [id, place, provider]), [
    ['twinstudio-local-ai/main', 'local', 'TwinStudio'],
    ['twinstudio-local-ai-1b2c3d4e-0000-4000-8000-000000000000/main', 'home', 'TwinStudio'],
    ['twinstudio-cloud-openai/main', 'cloud', 'TwinStudio'],
  ]);
  assert.equal(models[2].host, 'api.openai.com');
  assert.ok(models.every(({ id }) => isTwinStudioModel(id)));
  assert.equal(isTwinStudioModel('ollama/qwen3.5:4b'), false);
  assert.equal(twinStudioProvider('local-ai:1b2c'), 'twinstudio-local-ai-1b2c');
  const provider = twinStudioProviderConfig(ais[2], 'sk-test');
  const entry = provider['twinstudio-cloud-openai'];
  assert.equal(entry.npm, '@ai-sdk/openai-compatible');
  assert.deepEqual(entry.options, { baseURL: 'https://api.openai.com/v1', apiKey: 'sk-test' });
  assert.deepEqual(entry.models.main, { id: 'gpt-5-mini', name: 'OpenAI · gpt-5-mini', tool_call: true, limit: { context: 128000, output: 16384 } });
  // A local model without a key still gets a placeholder key (the OpenAI-compatible client wants one).
  assert.equal(twinStudioProviderConfig(ais[0])['twinstudio-local-ai'].options.apiKey, 'twinstudio');
  assert.deepEqual(twinStudioProviderConfig(ais[0])['twinstudio-local-ai'].models.main.limit, { context: 40960, output: 10240 });
  // The run: the provider joins the MCP switch-off in OPENCODE_CONFIG_CONTENT; no provider, no config content.
  const command = agentCommand({ agent: 'agent-opencode', mode: 'build', model: 'twinstudio-cloud-openai/main', tempDir: 'C:\\t', mcp: { rea: 'local' }, provider });
  const content = JSON.parse(command.env.OPENCODE_CONFIG_CONTENT);
  assert.deepEqual(Object.keys(content), ['mcp', 'provider']);
  assert.equal(content.provider['twinstudio-cloud-openai'].options.apiKey, 'sk-test');
  assert.ok(command.args.includes('--pure'));
  assert.deepEqual(command.args.slice(command.args.indexOf('--model'), command.args.indexOf('--model') + 2), ['--model', 'twinstudio-cloud-openai/main']);
  const plain = agentCommand({ agent: 'agent-opencode', mode: 'build', model: 'ollama/x', tempDir: 'C:\\t' });
  assert.equal(plain.env.OPENCODE_CONFIG_CONTENT, undefined);
});

test('the cloud addresses are the providers’ own OpenAI-compatible ones', () => {
  for (const [id, url] of Object.entries(cloudBaseUrls)) {
    assert.match(id, /^cloud-/);
    assert.equal(new URL(url).protocol, 'https:');
  }
});

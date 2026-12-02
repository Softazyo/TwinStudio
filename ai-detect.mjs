// TwinStudio Detect (Settings → AI). Looks for model servers and coding-agent tools on this computer only.
// Servers: one GET without a body to http://127.0.0.1:<port>/v1/models on each common port, plus /api/tags on
// Ollama's port, each with a 1.5-second limit. No prompt is ever sent and nothing is added by itself.
// Tools: `where.exe <name>` for a fixed list of names; they are listed only, never run.

export const detectPorts = Object.freeze([11434, 1234, 8080, 8000, 18600, 5000, 5001]);
export const agentTools = Object.freeze(['claude', 'codex', 'copilot', 'opencode', 'gemini', 'aider', 'goose', 'qwen']);
export const detectTimeout = 1500;

// Every request Detect makes, in order.
export const detectProbes = () => [
  ...detectPorts.map((port) => ({ port, path: '/v1/models' })),
  { port: 11434, path: '/api/tags' },
];

const clip = (value, limit) => (typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, limit) : '');

async function readJson(response, limit = 1024 * 1024) {
  const reader = response.body?.getReader();
  if (!reader) return undefined;
  const chunks = [];
  let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.length;
      if (length > limit) return undefined;
      chunks.push(value);
    }
  } finally { await reader.cancel().catch(() => {}); }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return undefined; }
}

// The kind of server, guessed from its port and what it answered.
function guessKind(port, models, tags) {
  const owners = (Array.isArray(models?.data) ? models.data : []).map((entry) => String(entry?.owned_by ?? '').toLowerCase());
  if (tags || port === 11434 || owners.includes('library') || owners.includes('ollama')) return 'ollama';
  if (port === 1234 || owners.includes('organization_owner') || owners.includes('lmstudio')) return 'lmstudio';
  if (owners.includes('llamacpp') || (Array.isArray(models?.data) && models.data.some((entry) => entry?.meta && typeof entry.meta === 'object'))) return 'llamacpp';
  if (owners.includes('vllm')) return 'vllm';
  return 'openai';
}

// Asks each port for its model list. Returns the servers that answered, with up to 30 model names each.
export async function detectServers(fetchImpl = globalThis.fetch, timeout = detectTimeout) {
  const answers = await Promise.all(detectProbes().map(async ({ port, path }) => {
    const url = 'http://127.0.0.1:' + port + path;
    try {
      const response = await fetchImpl(url, { method: 'GET', redirect: 'error', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(timeout) });
      if (!response.ok) { await response.body?.cancel().catch(() => {}); return undefined; }
      const json = await readJson(response);
      return json && typeof json === 'object' ? { port, path, json } : undefined;
    } catch { return undefined; }
  }));
  const servers = [];
  for (const port of detectPorts) {
    const models = answers.find((entry) => entry?.port === port && entry.path === '/v1/models')?.json;
    const tags = answers.find((entry) => entry?.port === port && entry.path === '/api/tags')?.json;
    const names = [
      ...(Array.isArray(models?.data) ? models.data.map((entry) => clip(entry?.id, 200)) : []),
      ...(Array.isArray(tags?.models) ? tags.models.map((entry) => clip(entry?.name ?? entry?.model, 200)) : []),
    ].filter(Boolean);
    if (!models && !tags) continue;
    if (models && !Array.isArray(models.data) && !tags) continue; // something answered, but not a model server
    servers.push({ port, kind: guessKind(port, models, tags), url: 'http://127.0.0.1:' + port + '/v1', models: [...new Set(names)].slice(0, 30) });
  }
  return servers;
}

// ── Context size: how many tokens a local or home-network server can read at once ──
// Only GET requests without a body and without a prompt, one at a time, each with a short limit and redirects
// refused; the first answer that names a size wins. llama.cpp: /props (default_generation_settings.n_ctx or n_ctx),
// then /slots (n_ctx of the first slot). LM Studio: /api/v0/models (loaded_context_length, else
// max_context_length, of the model). Ollama: /api/ps (context_length of the loaded model); nothing is posted to
// Ollama, so a model that is not loaded gives no answer. Ollama's port asks only Ollama, LM Studio's only LM Studio.
export const contextProbeTimeout = 2500;
const contextValue = (value) => (Number.isInteger(value) && value >= 256 && value <= 16777216 ? value : undefined);
const sameModel = (entry, model) => [entry?.id, entry?.name, entry?.model].some((name) => typeof name === 'string' && model && (name === model || name.split('/').pop() === String(model).split(/[\\/]/).pop()));
export const contextProbes = Object.freeze({
  props: { path: '/props', read: (json) => contextValue(json?.default_generation_settings?.n_ctx) ?? contextValue(json?.n_ctx) },
  slots: { path: '/slots', read: (json) => (Array.isArray(json) ? contextValue(json[0]?.n_ctx) : undefined) },
  lmstudio: {
    path: '/api/v0/models',
    read: (json, model) => {
      const list = Array.isArray(json?.data) ? json.data.filter((entry) => entry?.type !== 'embeddings') : [];
      const entry = list.find((item) => sameModel(item, model)) ?? (list.filter((item) => item?.state === 'loaded').length === 1 ? list.find((item) => item?.state === 'loaded') : undefined);
      return contextValue(entry?.loaded_context_length) ?? contextValue(entry?.max_context_length);
    },
  },
  ollama: {
    path: '/api/ps',
    read: (json, model) => {
      const list = Array.isArray(json?.models) ? json.models : [];
      const entry = list.find((item) => sameModel(item, model)) ?? (list.length === 1 ? list[0] : undefined);
      return contextValue(entry?.context_length);
    },
  },
});
// The server's root (the chat completions address without /v1/chat/completions) and the probes for its port.
export function contextPlan(url) {
  const root = new URL(url);
  root.pathname = root.pathname.replace(/\/+$/, '').replace(/\/chat\/completions$/, '').replace(/\/v1$/, '');
  root.search = '';
  root.hash = '';
  const names = root.port === '11434' ? ['ollama'] : root.port === '1234' ? ['lmstudio'] : ['props', 'slots', 'lmstudio', 'ollama'];
  return names.map((name) => ({ name, url: root.origin + root.pathname.replace(/\/+$/, '') + contextProbes[name].path }));
}
// Asks the server for its context size. Returns { tokens, probe } or undefined. key: the optional bearer key of a
// home-network AI. Each probe is one Request object: GET, no body.
export async function probeContext({ url, model }, { fetchImpl = globalThis.fetch, key, timeout = contextProbeTimeout } = {}) {
  for (const { name, url: address } of contextPlan(url)) {
    try {
      const request = new Request(address, { method: 'GET', redirect: 'error', headers: { Accept: 'application/json', ...(key ? { Authorization: 'Bearer ' + key } : {}) }, signal: AbortSignal.timeout(timeout) });
      const response = await fetchImpl(request);
      if (!response?.ok) { await response?.body?.cancel().catch(() => {}); continue; }
      const tokens = contextProbes[name].read(await readJson(response), model);
      if (tokens) return { tokens, probe: name };
    } catch {}
  }
  return undefined;
}

// `where.exe` through execFile, without a shell, with a short time limit. Resolves to the first path or ''.
export const whereWith = (execFile) => (name) => new Promise((resolve) => {
  try {
    execFile('where.exe', [name], { timeout: 2000, windowsHide: true }, (error, stdout) => {
      resolve(error ? '' : String(stdout ?? '').split(/\r?\n/).map((line) => line.trim()).find(Boolean) ?? '');
    });
  } catch { resolve(''); }
});

// The coding-agent tools found on PATH. Only their names are returned; TwinStudio does not run them.
export async function detectTools(where) {
  const found = await Promise.all(agentTools.map(async (name) => {
    try { return (await where(name)) ? name : undefined; } catch { return undefined; }
  }));
  return found.filter(Boolean);
}

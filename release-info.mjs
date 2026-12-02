// Where TwinStudio is published, the update check and the GitHub feedback link.
//
// githubRepo is "owner/name" of TwinStudio's GitHub repository. While it is empty (before the repository exists),
// the update check is off and feedback is saved as a text file only.
//
// The update check only tells the owner a newer version exists and opens its release page; nothing is downloaded
// or installed by TwinStudio. It runs only when the owner turned it on (Settings → General → Updates) or pressed
// Check now. It asks GitHub's public API for the releases list: GitHub sees the computer's internet address and that
// TwinStudio asked, and nothing else is sent.
//
// Feedback is never sent by TwinStudio: it opens GitHub's new-issue form in the browser with the report filled in,
// and the owner reads it and presses Submit there. An open-source app cannot hold a secret for posting by itself.
export const githubRepo = 'Softazyo/TwinStudio';

export const isRepo = (value) => typeof value === 'string' && /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[A-Za-z0-9._-]{1,100}$/.test(value) && !value.endsWith('/.') && !value.includes('..');
export const isUpdateSetting = (value) => value === 'ask' || value === 'on' || value === 'off';

// ── Versions: 1.2.3 or 1.2.3-beta.2, with or without a leading v ──
export function parseVersion(text) {
  const match = /^v?(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-([0-9A-Za-z-]{1,20}(?:\.[0-9A-Za-z-]{1,20}){0,4}))?$/.exec(String(text ?? '').trim());
  return match ? { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]), pre: match[4] ? match[4].split('.') : [] } : undefined;
}
// Semantic-version order: a release without a pre-release part is newer than any pre-release of the same number.
export function compareVersions(a, b) {
  const x = typeof a === 'string' ? parseVersion(a) : a;
  const y = typeof b === 'string' ? parseVersion(b) : b;
  if (!x || !y) throw new Error('Not a version.');
  for (const key of ['major', 'minor', 'patch']) if (x[key] !== y[key]) return x[key] < y[key] ? -1 : 1;
  if (!x.pre.length || !y.pre.length) return x.pre.length === y.pre.length ? 0 : x.pre.length ? -1 : 1;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i];
    const q = y.pre[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    const pn = /^\d+$/.test(p);
    const qn = /^\d+$/.test(q);
    if (pn && qn && Number(p) !== Number(q)) return Number(p) < Number(q) ? -1 : 1;
    if (pn !== qn) return pn ? -1 : 1;
    if (!pn && p !== q) return p < q ? -1 : 1;
  }
  return 0;
}

// Text from GitHub is shown with textContent only; it is still cut down and cleaned of control and direction marks.
const cleanText = (value, limit) => {
  const text = String(value ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f‎‏‪-‮⁦-⁩]/g, '').trim();
  return text.length > limit ? text.slice(0, limit - 1).trimEnd() + '…' : text;
};
export const updateLimits = Object.freeze({ bytes: 4 * 1024 * 1024, timeout: 10_000, notes: 1500, name: 120 });

// The newest release on GitHub that is newer than `current`, or undefined when there is none. Drafts are skipped;
// pre-releases count only while the installed version is a pre-release or below 1.0.0 (the public beta).
// Only the 10 newest releases are asked for (GitHub lists them newest first, each with its notes and files, so the
// answer can be a few megabytes for a busy project). Throws on a network failure, a time-out, a refused answer or
// one that is too large.
export async function latestRelease({ repo, current, fetch = globalThis.fetch, signal, limits = updateLimits }) {
  if (!isRepo(repo)) throw new Error('TwinStudio is not linked to a GitHub repository.');
  const installed = parseVersion(current);
  if (!installed) throw new Error('Not a version.');
  const beta = installed.pre.length > 0 || installed.major === 0;
  const timer = AbortSignal.timeout(limits.timeout);
  const response = await fetch('https://api.github.com/repos/' + repo + '/releases?per_page=10', {
    headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'TwinStudio-update-check' },
    redirect: 'error', credentials: 'omit', cache: 'no-store',
    signal: signal ? AbortSignal.any([signal, timer]) : timer,
  });
  if (!response.ok) throw new Error('GitHub answered ' + response.status + '.');
  const length = Number(response.headers.get('content-length'));
  if (Number.isFinite(length) && length > limits.bytes) throw new Error('The answer is too large.');
  const reader = response.body.getReader();
  const chunks = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limits.bytes) { await reader.cancel(); throw new Error('The answer is too large.'); }
    chunks.push(value);
  }
  const list = JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if (!Array.isArray(list)) throw new Error('GitHub sent something else.');
  const page = 'https://github.com/' + repo + '/releases/tag/';
  let best;
  for (const release of list.slice(0, 10)) {
    if (!release || typeof release !== 'object' || release.draft === true) continue;
    const version = parseVersion(release.tag_name);
    if (!version || (version.pre.length && !beta)) continue;
    // The page opened is always built here from the tag, never taken from the answer.
    const url = page + encodeURIComponent(String(release.tag_name).trim());
    if (compareVersions(version, installed) <= 0 || (best && compareVersions(version, best.parsed) <= 0)) continue;
    best = { parsed: version, version: String(release.tag_name).trim().replace(/^v/, ''), url, name: cleanText(release.name, limits.name), notes: cleanText(release.body, limits.notes) };
  }
  if (!best) return undefined;
  const { parsed: _parsed, ...shown } = best;
  return shown;
}
export const isReleasePage = (repo, url) => isRepo(repo) && typeof url === 'string' && url.startsWith('https://github.com/' + repo + '/releases/tag/') && !/[\s"'<>\\]/.test(url);

// ── Feedback through GitHub's issue forms (.github/ISSUE_TEMPLATE/bug_report.yml, feature_request.yml) ──
// Fields are filled through the link by their ids. GitHub refuses very long links, so when the details do not fit,
// the link carries the title and versions only and `cut` tells the window to put the details on the clipboard.
export const issueLinkLimit = 7500;
export const feedbackTemplates = Object.freeze({ bug: 'bug_report.yml', feature: 'feature_request.yml' });
export function issueLink({ repo, type, title, details, version, system, limit = issueLinkLimit }) {
  if (!isRepo(repo) || !feedbackTemplates[type]) throw new Error('TwinStudio is not linked to a GitHub repository.');
  const base = 'https://github.com/' + repo + '/issues/new?';
  const fields = { template: feedbackTemplates[type], title: String(title), version: String(version ?? ''), system: String(system ?? '') };
  const full = base + new URLSearchParams({ ...fields, details: String(details) }).toString();
  if (full.length <= limit) return { url: full, cut: false };
  return { url: base + new URLSearchParams(fields).toString(), cut: true };
}

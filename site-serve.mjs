// Preview and screenshots of a version that is a folder of files (a coding agent's project). Plain JavaScript, so
// it can be tested without Electron.
//
// The folder is served through TwinStudio's own scheme, twinstudio-site://<token>/<path>, where the token is a random
// name main gives one folder for as long as a preview window or a screenshot run needs it. Relative CSS, scripts and
// pictures load from that folder and from nowhere else: a path with "..", ".", an empty part, a drive letter, a
// backslash, a colon or a NUL is refused, a link is never followed, and the resolved file must lie inside the
// folder. Every page gets the content policy below, so it cannot reach the network (no CDNs, no fetch to other
// origins) or open WebRTC connections, exactly like a single-page project.
import { randomBytes } from 'node:crypto';
import { lstat, readFile, realpath } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';

export const siteScheme = 'twinstudio-site';
export const sitePolicy = "default-src 'none'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; worker-src 'self'; frame-src 'self'; form-action 'none'; base-uri 'none'; webrtc 'block'";
export const siteFileLimit = 32 * 1024 * 1024;
export const tokenPattern = /^[0-9a-f]{32}$/;

const types = {
  '.html': 'text/html; charset=utf-8', '.htm': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.map': 'application/json', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8', '.xml': 'application/xml', '.webmanifest': 'application/manifest+json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.avif': 'image/avif', '.ico': 'image/x-icon', '.bmp': 'image/bmp',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp4': 'video/mp4', '.webm': 'video/webm', '.wasm': 'application/wasm',
};
export const siteType = (path) => types[extname(path).toLowerCase()] ?? 'application/octet-stream';

// The file a URL path names inside root, or undefined when the path is not allowed. An empty path or one ending in
// "/" means index.html in that folder.
export function sitePath(root, pathname) {
  if (typeof root !== 'string' || !root || typeof pathname !== 'string' || !pathname.startsWith('/') || pathname.length > 2048) return undefined;
  const raw = pathname.slice(1).split('/');
  if (raw.at(-1) === '') raw[raw.length - 1] = 'index.html';
  if (raw.length > 64) return undefined;
  const parts = [];
  for (const piece of raw) {
    let part;
    try { part = decodeURIComponent(piece); } catch { return undefined; }
    if (!part || part === '.' || part === '..' || /[\\/:\u0000-\u001f*?"<>|]/.test(part) || /^[a-z]:/i.test(part) || /[. ]$/.test(part)) return undefined;
    parts.push(part);
  }
  const base = resolve(root);
  const path = resolve(base, ...parts);
  return path.startsWith(base + sep) ? path : undefined;
}

const refuse = (status) => new Response(status === 404 ? 'Not found' : 'Refused', { status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
// The answer to one request for a folder: the file with its type and the content policy, 404 when it is missing,
// 403 when the path is refused. GET (and HEAD) only.
export async function siteResponse(root, url, token, { method = 'GET' } = {}) {
  let address;
  try { address = new URL(url); } catch { return refuse(403); }
  if (address.protocol !== siteScheme + ':' || address.host !== token || !tokenPattern.test(token) || address.username || address.password) return refuse(403);
  if (method !== 'GET' && method !== 'HEAD') return refuse(403);
  const path = sitePath(root, address.pathname);
  if (!path) return refuse(403);
  let info;
  try { info = await lstat(path); } catch { return refuse(404); }
  if (info.isSymbolicLink() || !info.isFile()) return refuse(info.isDirectory() ? 404 : 403);
  if (info.size > siteFileLimit) return refuse(403);
  try {
    const [top, real] = await Promise.all([realpath(root), realpath(path)]);
    if (!real.startsWith(top + sep)) return refuse(403);
  } catch { return refuse(404); }
  const body = method === 'HEAD' ? null : await readFile(path);
  return new Response(body, {
    status: 200,
    headers: { 'Content-Type': siteType(path), 'Content-Security-Policy': sitePolicy, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' },
  });
}

// The folders being shown or photographed now: token -> root. A token is added for one preview window or one
// screenshot run and removed when it closes.
export function createSiteRegistry() {
  const roots = new Map();
  return {
    add(root) {
      const token = randomBytes(16).toString('hex');
      roots.set(token, resolve(root));
      return token;
    },
    remove: (token) => roots.delete(token),
    has: (token) => roots.has(token),
    rootFor: (token) => roots.get(token),
    entry: (token, path = 'index.html') => siteScheme + '://' + token + '/' + path,
    // Whether a URL belongs to a folder being shown now (data: is decided by the caller).
    allows(url) {
      try {
        const address = new URL(url);
        return address.protocol === siteScheme + ':' && roots.has(address.host);
      } catch { return false; }
    },
    async respond(request) {
      let token = '';
      try { token = new URL(request.url).host; } catch {}
      const root = roots.get(token);
      if (!root) return refuse(403);
      return siteResponse(root, request.url, token, { method: request.method });
    },
  };
}
export const siteRoot = (folder) => join(folder, 'site');

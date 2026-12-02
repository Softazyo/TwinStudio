import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { isIPv4, isIPv6 } from 'node:net';

// A public IPv4 address: not this-network, private, loopback, shared, link-local, documentation, benchmark,
// multicast or reserved.
export function publicAddress(address) {
  if (!isIPv4(address)) return false;
  const [a, b, c] = address.split('.').map(Number);
  return a >= 1 && a < 224 && ![10, 127].includes(a)
    && !(a === 100 && b >= 64 && b <= 127)
    && !(a === 169 && b === 254)
    && !(a === 172 && b >= 16 && b <= 31)
    && !(a === 192 && (b === 168 || (b === 0 && [0, 2].includes(c)) || (b === 88 && c === 99)))
    && !(a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100)))
    && !(a === 203 && b === 0 && c === 113);
}

// The eight 16-bit groups of an IPv6 address, or null. Accepts "::" shortening and a dotted IPv4 tail.
function ipv6Groups(address) {
  let text = String(address).replace(/^\[|\]$/g, '').replace(/%.*$/, '').toLowerCase();
  if (!isIPv6(text)) return null;
  const tail = text.match(/(\d+\.\d+\.\d+\.\d+)$/);
  if (tail) {
    const [a, b, c, d] = tail[1].split('.').map(Number);
    text = text.slice(0, -tail[1].length) + ((a << 8) | b).toString(16) + ':' + ((c << 8) | d).toString(16);
  }
  const [head, rest] = text.split('::');
  const left = head ? head.split(':') : [];
  const right = rest === undefined ? [] : rest ? rest.split(':') : [];
  const fill = rest === undefined ? [] : Array(8 - left.length - right.length).fill('0');
  const groups = [...left, ...fill, ...right].map((group) => parseInt(group, 16));
  return groups.length === 8 && groups.every((group) => group >= 0 && group <= 0xffff) ? groups : null;
}

const embeddedIPv4 = (high, low) => [high >> 8, high & 255, low >> 8, low & 255].join('.');

// A public IPv6 address: global unicast (2000::/3) only, without documentation, Teredo, benchmarking or ORCHID
// ranges, and with any embedded IPv4 address (mapped, 6to4, NAT64) checked as IPv4.
export function publicIPv6(address) {
  const g = ipv6Groups(address);
  if (!g) return false;
  if (g.slice(0, 5).every((group) => group === 0) && g[5] === 0xffff) return publicAddress(embeddedIPv4(g[6], g[7]));
  if (g[0] === 0x64 && g[1] === 0xff9b && g.slice(2, 6).every((group) => group === 0)) return publicAddress(embeddedIPv4(g[6], g[7]));
  if (g[0] === 0x2002) return publicAddress(embeddedIPv4(g[1], g[2]));
  if ((g[0] & 0xe000) !== 0x2000) return false; // loopback, unspecified, unique local, link-local, multicast, reserved
  if (g[0] === 0x2001 && (g[1] === 0x0db8 || g[1] < 0x0200)) return false; // documentation and the special 2001::/23 blocks
  if (g[0] === 0x3fff && g[1] < 0x1000) return false; // documentation 3fff::/20
  return true;
}

export const publicIP = (address) => (isIPv4(address) ? publicAddress(address) : publicIPv6(address));

// Refuses a host name that is not a public internet name before any lookup: local names, single-label intranet
// names and literal addresses outside the public ranges.
export function publicHostName(hostname) {
  const host = String(hostname).replace(/^\[|\]$/g, '').replace(/\.$/, '').toLowerCase();
  if (!host || host.length > 253) return false;
  if (isIPv4(host) || isIPv6(host)) return publicIP(host);
  if (host === 'localhost' || /\.(?:localhost|local|internal|intranet|lan|home|home\.arpa|corp|private)$/.test(host)) return false;
  return /^(?:[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9_])?\.)+[a-z0-9-]{2,63}$/.test(host);
}

// Every address the name resolves to must be public. Returns the addresses. `resolve` may be replaced, for
// example by the browser session's own resolver, so the check sees the answer the browser itself will use.
export async function resolvePublicHost(hostname, resolve = (host) => lookup(host, { all: true, verbatim: true })) {
  const host = String(hostname).replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (!publicHostName(host)) throw new Error('Choose a public website address. Local, private and intranet addresses are not studied.');
  if (isIPv4(host) || isIPv6(host)) return [host];
  let addresses;
  try { addresses = (await resolve(host)).map((entry) => (typeof entry === 'string' ? entry : entry?.address)); }
  catch { throw new Error('The website address could not be found. Check the spelling and your connection.'); }
  if (!addresses.length || !addresses.every((address) => typeof address === 'string' && publicIP(address))) {
    throw new Error('That address leads to a private or local network. Only public websites can be studied.');
  }
  return addresses;
}

// ── Home-network AI addresses. These rules apply only to the explicit "home network" builder kind. ──
// The website study and Inspect website keep refusing every private address (publicHostName, resolvePublicHost).

// A private home-network IPv4 address: 10.0.0.0/8, 172.16.0.0/12 or 192.168.0.0/16.
export function privateAddress(address) {
  if (!isIPv4(address)) return false;
  const [a, b] = address.split('.').map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

const homeLabel = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
const homeName = new RegExp('^(?:' + homeLabel + '|(?:' + homeLabel + '\\.)+local)$');

// A host a home-network AI may use, before any lookup: a private IPv4 address, a ".local" name or a single-label
// LAN name. Public, loopback and IPv6 addresses, "localhost" and ordinary internet names are refused.
export function homeHostName(hostname) {
  const host = String(hostname ?? '').replace(/\.$/, '').toLowerCase();
  if (!host || host.length > 253) return false;
  if (isIPv4(host)) return privateAddress(host);
  if (host.includes(':') || host.startsWith('[') || host === 'localhost') return false;
  return homeName.test(host);
}

export const homeAddressMessage = 'Use a private home-network address (10.x.x.x, 172.16-31.x.x or 192.168.x.x) or a .local name. Internet addresses are used only through the cloud providers.';

// Every IPv4 address the name resolves to must be private. Checked when the AI is saved and before every request.
export async function resolveHomeHost(hostname, resolve = (host) => lookup(host, { all: true, family: 4 })) {
  const host = String(hostname ?? '').replace(/\.$/, '');
  if (!homeHostName(host)) throw new Error(homeAddressMessage);
  if (isIPv4(host)) return [host];
  let addresses;
  try { addresses = (await resolve(host)).map((entry) => (typeof entry === 'string' ? entry : entry?.address)); }
  catch { throw new Error('That home-network name could not be found. Check the name, or enter the address of that computer.'); }
  if (!addresses.length || !addresses.every((address) => typeof address === 'string' && privateAddress(address))) {
    throw new Error('That name does not lead to a private home-network address, so TwinStudio will not use it.');
  }
  return addresses;
}

export async function inspectWebsite(input) {
  if (typeof input !== 'string' || input.length > 2048) throw new Error('Enter a public HTTPS website URL.');
  let url;
  try { url = new URL(input); } catch { throw new Error('Enter a full URL beginning with https://.'); }
  if (url.protocol !== 'https:' || url.port || url.username || url.password) throw new Error('Use a public HTTPS URL on the default port.');
  url.hash = '';
  const { address } = await lookup(url.hostname, { family: 4 });
  if (!publicAddress(address)) throw new Error('Choose a public website address.');

  return new Promise((resolve, reject) => {
    const req = request(url, {
      family: 4,
      lookup: (_hostname, _options, callback) => callback(null, address, 4),
      signal: AbortSignal.timeout(12000),
      headers: { Accept: 'text/html', 'User-Agent': 'TwinStudio/0.1' },
    }, async (response) => {
      try {
        const type = String(response.headers['content-type'] ?? '');
        if (response.statusCode >= 300 && response.statusCode < 400) {
          throw new Error('The website redirects. Enter its final HTTPS address.');
        }
        if (!type.toLowerCase().includes('text/html')) throw new Error('The server did not return an HTML page.');
        const chunks = [];
        let bytes = 0;
        for await (const chunk of response) {
          bytes += chunk.length;
          if (bytes > 1024 * 1024) throw new Error('The page exceeds the 1 MiB inspection limit.');
          chunks.push(chunk);
        }
        const markup = Buffer.concat(chunks).toString('utf8');
        const title = markup.match(/<title\b[^>]*>([^<]*)<\/title\s*>/i)?.[1].trim().slice(0, 200);
        resolve({ kind: 'website', url: url.href, status: response.statusCode, type, bytes, title });
      } catch (error) {
        response.destroy();
        reject(error);
      }
    });
    req.on('error', reject);
    req.end();
  });
}

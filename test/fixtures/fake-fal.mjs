// A fake fal.ai for the generated-assets tests: the queue and the CDN, every call recorded. No network.
export const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
// A fake fal.ai: answers the queue and the CDN, records every call.
export function fakeFal({ pictureFile = png, modelFile = Buffer.from('glTF'), submit = 200, statuses = ['IN_QUEUE', 'COMPLETED'], body } = {}) {
  const calls = [];
  const requests = new Map();
  let n = 0;
  const reply = (status, data) => ({
    ok: status >= 200 && status < 300, status,
    headers: { get: () => null },
    text: async () => (typeof data === 'string' ? data : JSON.stringify(data)),
    arrayBuffer: async () => { const bytes = Buffer.isBuffer(data) ? data : Buffer.from(String(data)); return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length); },
  });
  const fetch = async (address, options = {}) => {
    const url = String(address);
    calls.push({ url, method: options.method ?? 'GET', auth: options.headers?.Authorization, body: options.body ? JSON.parse(options.body) : undefined });
    if (options.method === 'POST') {
      if (submit !== 200) return reply(submit, body ?? { detail: 'refused' });
      const id = 'r' + ++n;
      requests.set(id, { endpoint: url.slice('https://queue.fal.run/'.length), polls: 0 });
      return reply(200, { request_id: id, status_url: 'https://queue.fal.run/app/requests/' + id + '/status', response_url: 'https://queue.fal.run/app/requests/' + id });
    }
    const status = /requests\/(r\d+)\/status$/.exec(url);
    if (status) {
      const request = requests.get(status[1]);
      return reply(200, { status: statuses[Math.min(request.polls++, statuses.length - 1)] });
    }
    const result = /requests\/(r\d+)$/.exec(url);
    if (result) {
      const { endpoint } = requests.get(result[1]);
      return reply(200, endpoint.startsWith('tripo3d/') ? { model_urls: { glb: { url: 'https://v3.fal.media/files/' + result[1] + '.glb' } } } : { images: [{ url: 'https://v3.fal.media/files/' + result[1] + '.png' }] });
    }
    if (url.startsWith('https://v3.fal.media/')) return reply(200, url.endsWith('.glb') ? modelFile : pictureFile);
    return reply(404, 'not found');
  };
  return { fetch, calls };
}


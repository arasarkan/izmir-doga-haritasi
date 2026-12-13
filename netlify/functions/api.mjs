// Netlify'da /api/* ve /uploads/* isteklerini karşılar. Veriler Netlify Blobs'ta tutulur.
import { getStore } from '@netlify/blobs';
import createApp from '../../lib/app.js';

const MAX_BODY = 4.5 * 1024 * 1024;
const RETRIES = 8;

function blobStore() {
  const data = getStore({ name: 'data', consistency: 'strong' });
  const files = getStore({ name: 'files', consistency: 'strong' });

  const get = key => data.get(key, { type: 'json' });
  return {
    get,
    set: (key, value) => data.setJSON(key, value),
    del: key => data.delete(key),
    // İyimser kilit: okuduğumuz sürüm hâlâ son sürümse yaz, değilse baştan dene.
    async update(key, fallback, fn) {
      for (let i = 0; i < RETRIES; i++) {
        const entry = await data.getWithMetadata(key, { type: 'json' });
        const current = entry ? entry.data : structuredClone(fallback);
        const next = fn(current) ?? current;
        const opts = entry ? { onlyIfMatch: entry.etag } : { onlyIfNew: true };
        const { modified } = await data.setJSON(key, next, opts);
        if (modified) return next;
        await new Promise(r => setTimeout(r, 20 + Math.random() * 60 * (i + 1)));
      }
      throw new Error(`Yoğunluk nedeniyle yazılamadı: ${key}`);
    },
    async add(key, value) {
      const { modified } = await data.setJSON(key, value, { onlyIfNew: true });
      return modified;
    },
    async list(prefix) {
      const { blobs } = await data.list({ prefix });
      return blobs.map(b => b.key);
    },
    async getFile(key) {
      const buf = await files.get(key, { type: 'arrayBuffer' });
      return buf ? Buffer.from(buf) : null;
    },
    putFile: (key, buf) => files.set(key, buf),
    delFile: key => files.delete(key),
  };
}

let handle = null;
let origin = '';

export default async (request, context) => {
  origin ||= new URL(request.url).origin;
  handle ||= createApp({
    store: blobStore(),
    env: process.env,
    loadDistricts: async () => (await (await fetch(new URL('/data/ilceler.geojson', origin))).json()).features,
    blocklist: () => (process.env.BLOCKLIST || '').split(',').map(s => s.trim().toLocaleLowerCase('tr')).filter(Boolean),
  });

  let raw = null;
  const out = await handle({
    method: request.method,
    url: new URL(request.url),
    headers: request.headers,
    ip: context.ip || '',
    async body() {
      raw ??= await request.text();
      if (raw.length > MAX_BODY) throw new createApp.HttpError(413, 'Dosya çok büyük');
      try { return JSON.parse(raw || '{}'); } catch { throw new createApp.HttpError(400, 'Geçersiz istek'); }
    },
  });
  return new Response(out.body, { status: out.status, headers: out.headers });
};

export const config = { path: ['/api/*', '/uploads/*'] };

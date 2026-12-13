// Yerel sunucu: node server.js → http://localhost:8080
// Yayındaki site Netlify'da çalışır (netlify/functions/api.mjs); ikisi de lib/app.js'i kullanır.
//
// Ortam değişkenleri: ADMIN_TOKEN, MODERATION (on/off), SECRET, PORT,
// TRUST_PROXY=1 (bir vekil sunucunun arkasındaysa IP'yi X-Forwarded-For'dan al).
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const createApp = require('./lib/app');
const fileStore = require('./lib/store-fs');

const PORT = +process.env.PORT || 8080;
const PUBLIC = path.join(__dirname, 'public');
const BLOCKLIST = path.join(__dirname, 'blocklist.txt');
const MAX_BODY = 4 * 1024 * 1024;

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.geojson': 'application/geo+json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon',
};

let extraWords = [];
function loadBlocklist() {
  try {
    extraWords = fs.readFileSync(BLOCKLIST, 'utf8').split(/\r?\n/)
      .map(s => s.trim().toLocaleLowerCase('tr')).filter(s => s && !s.startsWith('#'));
  } catch { extraWords = []; }
}
loadBlocklist();
fs.watchFile(BLOCKLIST, { interval: 5000 }, loadBlocklist);

const handle = createApp({
  store: fileStore(path.join(__dirname, 'storage')),
  loadDistricts: async () => JSON.parse(fs.readFileSync(path.join(PUBLIC, 'data', 'ilceler.geojson'), 'utf8')).features,
  blocklist: () => extraWords,
});

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', c => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new createApp.HttpError(413, 'Dosya çok büyük'));
        req.destroy();
      } else chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function clientIp(req) {
  if (process.env.TRUST_PROXY === '1' && req.headers['x-forwarded-for']) return String(req.headers['x-forwarded-for']).split(',')[0].trim();
  return req.socket.remoteAddress || '';
}

function serveStatic(url, res) {
  const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
  const file = path.normalize(path.join(PUBLIC, rel));
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Bulunamadı'); }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, {
      'Content-Type': TYPES[ext] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Cache-Control': ext === '.geojson' ? 'public, max-age=86400' : 'no-cache',
    });
    res.end(data);
  });
}

http.createServer((req, res) => {
  respond(req, res).catch(e => {
    console.error(e);
    if (!res.headersSent) res.writeHead(500);
    res.end();
  });
}).on('clientError', (e, socket) => socket.destroy()).listen(PORT, () => {
  console.log(`İzmir Doğa Haritası: http://localhost:${PORT}`);
  if (!process.env.ADMIN_TOKEN) console.log('ADMIN_TOKEN tanımlı değil; takım paneli kapalı.');
});

async function respond(req, res) {
  const url = new URL(req.url, 'http://localhost');
  if (!/^\/(api|uploads)\//.test(url.pathname)) return serveStatic(url, res);

  let raw = null;
  const out = await handle({
    method: req.method,
    url,
    headers: new Headers(Object.entries(req.headers).map(([k, v]) => [k, String(v)])),
    ip: clientIp(req),
    async body() {
      raw ??= await readBody(req);
      try { return JSON.parse(raw || '{}'); } catch { throw new createApp.HttpError(400, 'Geçersiz istek'); }
    },
  });
  res.writeHead(out.status, out.headers);
  res.end(out.body);
}

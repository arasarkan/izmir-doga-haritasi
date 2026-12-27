'use strict';
// API'nin kendisi. Yerelde server.js, yayında netlify/functions/api.mjs tarafından çağrılır.
//
//   GET    /api/form-token                 tek kullanımlık form anahtarı
//   GET    /api/community                  yayındaki gözlemler (takım anahtarıyla: hepsi)
//   GET    /api/community/status?ids=a,b   gönderenin kendi kayıtlarının durumu
//   POST   /api/community                  yeni gözlem
//   POST   /api/community/:id/report       uygunsuz içerik bildir
//   POST   /api/community/:id/approve      (takım) onayla
//   DELETE /api/community/:id              (takım) sil
//   GET    /api/events, POST (takım), DELETE /api/events/:id (takım)
//   GET    /api/agenda, DELETE /api/agenda/:id (takım) haberi gizle
//   GET    /api/admin                      takım anahtarı doğru mu
//   GET    /uploads/:file                  gözlem fotoğrafı
//   Quiz uçları için lib/game.js.
const crypto = require('crypto');
const { makeTextCheck, str, isDate, today, districtOf, meters } = require('./checks');
const createGame = require('./game');
const createAgenda = require('./agenda');

const LIMITS = {
  perHour: 8,
  perDay: 25,
  globalPerDay: 500,
  minFillMs: 4000,          // bundan hızlı doldurulan formlar bot sayılır
  tokenMaxAgeMs: 3 * 3600e3,
  duplicateMeters: 25,
  duplicateMs: 30 * 60e3,
  hideAfterReports: 3,
};
const GROUPS = ['Aves', 'Plantae', 'Insecta', 'Mammalia', 'Reptilia', 'Amphibia', 'Actinopterygii', 'Mollusca', 'Arachnida', 'Fungi', 'Other'];
const DAY = 864e5;

class HttpError extends Error {
  constructor(status, message, extra) { super(message); this.status = status; this.extra = extra; }
}
const fail = (status, message, extra) => { throw new HttpError(status, message, extra); };
// JSON olmayan yanıtlar (fotoğraflar) için.
class Raw { constructor(status, body, headers = {}) { Object.assign(this, { status, body, headers }); } }
// 200 dışındaki JSON yanıtlar için.
class Reply { constructor(status, data) { this.status = status; this.data = data; } }
const reply = (status, data) => new Reply(status, data);

// Hiçbir kayıt hiçbir zaman gönderenin IP özetini ya da bildirenleri dışarı vermez.
const publicView = ({ by, reports, photoHash, ...rest }) => rest;
const adminView = ({ by, reports, photoHash, ...rest }) => ({ ...rest, reportCount: reports.length });

module.exports = function createApp({ store, env = process.env, loadDistricts, blocklist }) {
  const ADMIN_TOKEN = env.ADMIN_TOKEN || '';
  const MODERATION = (env.MODERATION || 'on') !== 'off';
  const textProblem = makeTextCheck(blocklist);

  let secret = '';
  let districts = null;
  const ready = (async () => {
    secret = env.SECRET || await store.get('config/secret');
    if (!secret) {
      const fresh = crypto.randomBytes(32).toString('hex');
      await store.add('config/secret', fresh);
      secret = await store.get('config/secret');
    }
  })();

  const hmac = s => crypto.createHmac('sha256', secret).update(s).digest('base64url');
  const isAdmin = req => !!ADMIN_TOKEN && req.headers.get('x-admin-token') === ADMIN_TOKEN;

  // Hız sınırı. Belirli bir pencerede en fazla `max` olay; sınırdaysa olay kaydedilmez.
  async function limited(bucket, who, max, windowMs) {
    let blocked = false;
    await store.update(`limits/${bucket}/${who}`, [], list => {
      const now = Date.now();
      list = list.filter(t => now - t < windowMs);
      blocked = list.length >= max;
      if (!blocked) list.push(now);
      return list;
    });
    return blocked;
  }

  function makeToken() {
    const ts = Date.now(), nonce = crypto.randomBytes(9).toString('base64url');
    return `${ts}.${nonce}.${hmac(`${ts}.${nonce}`)}`;
  }
  async function checkToken(token) {
    const [ts, nonce, sig] = String(token || '').split('.');
    if (!ts || !nonce || !sig) return 'Form süresi doldu; sayfayı yenileyip tekrar dene.';
    const expected = hmac(`${ts}.${nonce}`);
    if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return 'Form doğrulanamadı; sayfayı yenile.';
    const age = Date.now() - +ts;
    if (age < LIMITS.minFillMs) return 'Biraz yavaş :) Formu tekrar gönder.';
    if (age > LIMITS.tokenMaxAgeMs) return 'Form süresi doldu; sayfayı yenileyip tekrar dene.';
    if (!await store.add(`tokens/${nonce}`, +ts + LIMITS.tokenMaxAgeMs)) return 'Bu form zaten gönderildi.';
    if (Math.random() < 0.02) sweep('tokens/', exp => exp < Date.now());
    return null;
  }
  // Ara sıra süresi dolmuş küçük kayıtları temizle.
  async function sweep(prefix, expired) {
    for (const key of await store.list(prefix)) {
      const v = await store.get(key);
      if (v === null || expired(v)) await store.del(key);
    }
  }

  const districtList = async () => districts ||= await loadDistricts();
  const districtFor = async (lat, lng) => districtOf(await districtList(), lat, lng);

  const ctx = { store, str, textProblem, checkToken, isAdmin, hmac, limited, sweep, fail, reply };
  const game = createGame(ctx);
  const agenda = createAgenda({ store, districts: districtList });

  async function community(req, id, action) {
    const list = () => store.get('community').then(l => l || []);

    if (req.method === 'GET' && !id) {
      const all = await list();
      return isAdmin(req) ? all.map(adminView) : all.filter(r => r.status === 'approved').map(publicView);
    }
    if (req.method === 'GET' && id === 'status') {
      const ids = new Set(String(req.url.searchParams.get('ids') || '').split(',').slice(0, 100));
      return Object.fromEntries((await list()).filter(r => ids.has(r.id)).map(r => [r.id, r.status]));
    }
    if (req.method === 'POST' && !id) return reply(201, await addObservation(req));

    if (req.method === 'POST' && action === 'report') {
      const who = req.who;
      await store.update('community', [], all => {
        const rec = all.find(r => r.id === id) || fail(404, 'Bulunamadı.');
        if (!rec.reports.includes(who)) rec.reports.push(who);
        if (rec.reports.length >= LIMITS.hideAfterReports && rec.status === 'approved') rec.status = 'hidden';
      });
      return { ok: true };
    }
    if (!isAdmin(req)) fail(403, 'Takım anahtarı gerekli.');
    if (req.method === 'POST' && action === 'approve') {
      let rec;
      await store.update('community', [], all => {
        rec = all.find(r => r.id === id) || fail(404, 'Bulunamadı.');
        rec.status = 'approved';
        rec.reports = [];
      });
      return adminView(rec);
    }
    if (req.method === 'DELETE' && id) {
      let rec;
      await store.update('community', [], all => {
        rec = all.find(r => r.id === id) || fail(404, 'Bulunamadı.');
        return all.filter(r => r !== rec);
      });
      if (rec.photo) await store.delFile(rec.photo);
      return { ok: true };
    }
    fail(404, 'Bulunamadı.');
  }

  async function addObservation(req) {
    const who = req.who;
    const b = await req.body();
    // Gizli alan: insanlar görmez, botlar doldurur. Bota başarılı gibi görün.
    if (str(b.website, 50)) return { id: crypto.randomUUID(), status: 'pending' };
    const tokenErr = await checkToken(b.token);
    if (tokenErr) fail(400, tokenErr, { retryToken: true });

    const lat = +b.lat, lng = +b.lng;
    if (!isFinite(lat) || !isFinite(lng)) fail(400, 'Konum eksik.');
    const district = await districtFor(lat, lng);
    if (!district) fail(400, 'Bu nokta İzmir sınırları dışında görünüyor.');

    const rec = {
      id: crypto.randomUUID(),
      lat: +lat.toFixed(5), lng: +lng.toFixed(5), district,
      sci: str(b.sci, 120), common: str(b.common, 120),
      taxonId: Number.isInteger(b.taxonId) ? b.taxonId : null,
      group: GROUPS.includes(b.group) ? b.group : 'Other',
      date: isDate(b.date) && b.date <= today() ? b.date : today(),
      note: str(b.note, 400), observer: str(b.observer, 40) || 'Anonim', school: str(b.school, 80),
      photo: '', created: new Date().toISOString(),
      status: MODERATION ? 'pending' : 'approved', reports: [], by: who,
    };
    const textErr = textProblem([rec.common, rec.sci, rec.note, rec.observer, rec.school]);
    if (textErr) fail(400, textErr);

    let photo = null;
    if (b.photo) {
      const m = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(b.photo);
      if (!m) fail(400, 'Fotoğraf JPEG olmalı.');
      photo = Buffer.from(m[1], 'base64');
      if (photo.length < 2000 || photo[0] !== 0xff || photo[1] !== 0xd8) fail(400, 'Fotoğraf okunamadı.');
      rec.photoHash = crypto.createHash('sha256').update(photo).digest('hex').slice(0, 32);
    }
    if (!rec.sci && !rec.common && !photo) fail(400, 'Bir tür adı ya da fotoğraf ekle.');

    const recent = await store.get(`limits/post/${who}`) || [];
    const now = Date.now();
    if (recent.filter(t => now - t < 36e5).length >= LIMITS.perHour) fail(429, 'Bir saatte çok fazla gönderi yaptın. Biraz sonra tekrar dene.');
    if (recent.filter(t => now - t < DAY).length >= LIMITS.perDay) fail(429, 'Bugünlük gönderi sınırına ulaştın. Yarın tekrar dene.');
    if (await limited('post', 'all', LIMITS.globalPerDay, DAY)) fail(429, 'Site bugün çok yoğun; lütfen yarın tekrar dene.');

    if (photo) rec.photo = `uploads/${crypto.randomUUID()}.jpg`;
    await store.update('community', [], all => {
      if (rec.photoHash && all.some(r => r.photoHash === rec.photoHash)) fail(409, 'Bu fotoğraf daha önce gönderilmiş.');
      const dup = all.find(r => r.by === who && now - Date.parse(r.created) < LIMITS.duplicateMs && meters(r, rec) < LIMITS.duplicateMeters);
      if (dup) fail(409, 'Aynı yerden az önce bir gözlem gönderdin. Farklı bir canlıysa konumu biraz değiştir.');
      all.push(rec);
    });
    if (photo) await store.putFile(rec.photo, photo);
    await store.update(`limits/post/${who}`, [], list => [...list.filter(t => now - t < DAY), now]);
    return publicView(rec);
  }

  async function events(req, id) {
    if (req.method === 'GET') return await store.get('events') || [];
    if (!isAdmin(req)) fail(403, 'Takım anahtarı gerekli.');
    if (req.method === 'POST') {
      const b = await req.body();
      if (!str(b.title, 120) || !isDate(b.date)) fail(400, 'Başlık ve tarih gerekli.');
      const ev = {
        id: crypto.randomUUID(), title: str(b.title, 120), date: b.date, place: str(b.place, 120),
        participants: Math.max(0, Math.min(100000, parseInt(b.participants, 10) || 0)),
        kind: str(b.kind, 40), note: str(b.note, 500), created: new Date().toISOString(),
      };
      await store.update('events', [], all => { all.push(ev); });
      return reply(201, ev);
    }
    if (req.method === 'DELETE' && id) {
      await store.update('events', [], all => all.filter(e => e.id !== id));
      return { ok: true };
    }
    fail(404, 'Bulunamadı.');
  }

  async function agendaRoute(req, id) {
    if (req.method === 'GET' && !id) {
      return new Raw(200, JSON.stringify(await agenda.get()), {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=120',
        'Netlify-CDN-Cache-Control': 'public, max-age=600, stale-while-revalidate=3600',
      });
    }
    if (!isAdmin(req)) fail(403, 'Takım anahtarı gerekli.');
    if (req.method === 'DELETE' && id) { await agenda.hide(id); return { ok: true }; }
    fail(404, 'Bulunamadı.');
  }

  async function photo(name) {
    if (!/^[\w-]+\.jpg$/.test(name || '')) return new Raw(404, 'Bulunamadı');
    const buf = await store.getFile(`uploads/${name}`);
    if (!buf) return new Raw(404, 'Bulunamadı');
    return new Raw(200, buf, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
  }

  async function route(req) {
    const [, root, resource, id, action] = req.url.pathname.split('/');
    if (root === 'uploads') return photo(resource);
    if (root !== 'api') fail(404, 'Bulunamadı.');
    if (resource === 'form-token' && req.method === 'GET') return { token: makeToken(), moderation: MODERATION };
    if (resource === 'community') return community(req, id, action);
    if (resource === 'events') return events(req, id);
    if (resource === 'agenda') return agendaRoute(req, id);
    if (resource === 'admin' && req.method === 'GET') return isAdmin(req) ? { ok: true, moderation: MODERATION } : reply(403, { ok: false });
    const out = await game(req, resource, id, action);
    if (out !== undefined) return out;
    fail(404, 'Bulunamadı.');
  }

  // req: { method, url (URL), headers (Headers), ip, body() }
  // Yanıt: { status, headers, body }
  return async function handle(req) {
    try {
      await ready;
      req.who = hmac('ip:' + req.ip).slice(0, 16); // IP saklanmaz, yalnızca bu özet
      const out = await route(req);
      if (out instanceof Raw) return out;
      return out instanceof Reply ? json(out.status, out.data) : json(200, out);
    } catch (e) {
      if (e instanceof HttpError) return json(e.status, { error: e.message, ...e.extra });
      console.error(e);
      return json(500, { error: 'Sunucu hatası.' });
    }
  };
};

function json(status, body) {
  return { status, body: JSON.stringify(body), headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } };
}
module.exports.HttpError = HttpError;

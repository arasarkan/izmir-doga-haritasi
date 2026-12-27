'use strict';
// Gündem: yerel doğa haberleri (RSS), depremler (EMSC), hava ve deniz (Open-Meteo), doğa olayları (NASA EONET).
// Sonuç depoda önbelleklenir. Bir kaynak yanıt vermezse son bilinen veri kalır.
const crypto = require('crypto');
const { str, districtOf, meters } = require('./checks');

const MIN = 60e3, DAY = 864e5;
const TIMEOUT = 6500;
const BOX = { lat1: 37.6, lat2: 39.6, lng1: 25.9, lng2: 28.7 };
const NEAR_KM = 40;
const NEWS_DAYS = 90, NEWS_MAX = 40;

// local: İzmir yayını; haberin özetinde yer adı geçmesi yeter. Diğerlerinde başlıkta geçmeli.
const FEEDS = [
  { name: 'İzmir Büyükşehir Belediyesi', url: 'https://www.izmir.bel.tr/tr/Rss/Haberler', local: true },
  { name: 'Yeni Asır', url: 'https://www.yeniasir.com.tr/rss/izmir.xml', local: true },
  { name: "Ege'de Sonsöz", url: 'https://www.egedesonsoz.com/rss', local: true },
  { name: "Ege'de Sonsöz", url: 'https://www.egedesonsoz.com/rss/izmir', local: true },
  { name: 'Yenigün', url: 'https://www.gazeteyenigun.com.tr/rss', local: true },
  { name: 'Dokuz Eylül', url: 'https://www.dokuzeylul.com/rss', local: true },
  { name: 'Dokuz Eylül', url: 'https://www.dokuzeylul.com/rss/cevre', local: true },
  { name: 'İz Gazete', url: 'https://www.izgazete.net/rss', local: true },
  { name: 'İz Gazete', url: 'https://www.izgazete.net/rss/cevre', local: true },
  { name: 'İklim Haber', url: 'https://www.iklimhaber.org/feed/' },
  { name: 'İklim Haber', url: 'https://www.iklimhaber.org/?s=izmir&feed=rss2' },
  { name: 'Doğa Derneği', url: 'https://dogadernegi.org/feed/' },
];

const PLACES = ['izmir', 'aliağa', 'balçova', 'bayındır', 'bergama', 'bornova', 'buca', 'çeşme', 'çiğli', 'dikili', 'foça', 'gaziemir',
  'güzelbahçe', 'karabağlar', 'karaburun', 'karşıyaka', 'kemalpaşa', 'kınık', 'kiraz', 'konak', 'menderes', 'menemen', 'narlıdere',
  'ödemiş', 'seferihisar', 'selçuk', 'tire', 'torbalı', 'urla', 'gediz', 'bozdağ', 'kuzey ege', 'yamanlar', 'nif dağı'];
// Kelime başından eşleşir; Türkçe ekler serbest. Sıra önemli: ilk uyan konu seçilir.
const TOPICS = [
  ['fire', 'orman(?:lık alan)? yangın|orman(?:da|lık alanda) yangın|yanan orman|kül olan orman'],
  ['wildlife', 'flamingo|pelikan|leylek|kuş(?!ad|ak|at|ku|bak)|yaban|caretta|kaplumba|akdeniz foku|fok(?!us|ur|ça)|yunus(?=lar| balı| sürü)|balina|köpek ?balı|balon ?balı|aslan ?balı|denizana|deniz ana|kirpi|tilki|karakulak|vaşak|bozayı|yılan|kelebek|doğal yaşam|istilacı tür|endemik|nesli|tür(?:ü|ler)? keşfed|biyoçeşitl|biyolojik çeşitl'],
  ['water', 'körfez|baraj|kurak|su kıtlı|sulak alan|delta|deniz çöp|deniz suyu|deniz kirli|müsilaj|balık ölüm|koku sorun|göl(?!cük|ge|marmara)|gölet|plaj|mavi bayrak|yeraltı su'],
  ['weather', 'fırtına|sağanak|kuvvetli yağış|dolu yağ|kar yağ|sel(?:i|e|in|ler)?(?!\\p{L})|su baskın|hortum|lodos|sıcak hava|aşırı sıcak|don uyarı|meteoroloji|yıldırım düş'],
  ['quake', 'büyüklüğünde|sallandı|deprem oldu|deprem meydana'],
  ['nature', 'orman(?! ?köy)|fidan|ağaç|zeytinlik|milli park|tabiat|doğa(?!l ?gaz|lgaz|ç)|erozyon|iklim|çevre kirli|hava kirli|ekoloji|geri dönüş|ges proje|res proje|maden (?:ocağı|proje|sahas)|taş ocağı|kıyı(?!m)'],
];
const SKIP = 'şehit|cinayet|öldür|bıçak|silahlı|taciz|istismar|uyuşturucu|göçmen|gözaltı|tutukla|sanık|hapis|transfer|maç|galatasaray|fenerbahçe|beşiktaş|göztepe|' +
  'milletvekil|parti(?!kül)|chp|akp|mhp|seçim|namaz|burç|kehanet|kesinti|hava durumu|personel alım|iş ilan|konut|piyango|altın fiyat|kursiyer|trafik kaza|kolej|sefer(?:i|leri) ';

const starts = src => new RegExp(`(?<!\\p{L})(?:${src})`, 'u');
const PLACE_RE = starts(PLACES.join('|'));
const SKIP_RE = starts(SKIP);
const TOPIC_RES = TOPICS.map(([id, src]) => [id, starts(src)]);
const lower = s => s.toLocaleLowerCase('tr').normalize('NFC');

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', ndash: '–', mdash: '—', hellip: '…' };
const codePoint = n => n > 31 && n < 0x110000 ? String.fromCodePoint(n) : ' ';
const decode = s => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, hex, dec, name) =>
  hex ? codePoint(parseInt(hex, 16)) : dec ? codePoint(+dec) : ENT[name] ?? m);
const plain = s => str(decode(decode(s)).replace(/<[^>]*>/g, ' '), 600);
// Çoğu büyük harfle yazılmış başlıkları okunur hale getir.
function calm(title) {
  const caps = title.match(/\p{Lu}{2,}/gu)?.join('').length || 0;
  if (caps < (title.match(/\p{L}/gu)?.length || 0) * 0.6) return title;
  return title.replace(/(['’]?)(\p{L}+)/gu, (m, q, w) => q + (q ? '' : w[0].toLocaleUpperCase('tr')) + w.slice(q ? 0 : 1).toLocaleLowerCase('tr'));
}
function tag(xml, name) {
  const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
  return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : '';
}

function topicOf(title, summary) {
  const head = lower(title);
  if (SKIP_RE.test(head) || !PLACE_RE.test(`${head} ${lower(summary)}`)) return null;
  return TOPIC_RES.find(([, re]) => re.test(head))?.[0] || null;
}

// Tarih vermeyen akışlarda haberin ilk görüldüğü an kullanılır (seen: id → zaman).
function parseFeed(xml, feed, seen = new Map(), now = Date.now()) {
  const site = new URL(feed.url).hostname.replace(/^www\./, '');
  const out = [];
  for (const item of xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || []) {
    const title = calm(plain(tag(item, 'title'))).slice(0, 220);
    let url;
    try { url = new URL(decode(tag(item, 'link'))); } catch { continue; }
    const id = crypto.createHash('sha256').update(url.href).digest('hex').slice(0, 16);
    const dated = tag(item, 'pubDate');
    const time = Date.parse(dated || seen.get(id) || new Date(now).toISOString());
    if (!title || !(time > now - NEWS_DAYS * DAY) || time > now + DAY) continue;
    if (!/^https?:$/.test(url.protocol) || !(url.hostname === site || url.hostname.endsWith('.' + site))) continue;
    const topic = topicOf(title, feed.local ? plain(tag(item, 'description')) : '');
    if (!topic) continue;
    out.push({
      id, title, url: url.href, source: feed.name, topic, time: new Date(Math.min(time, now)).toISOString(), ...(!dated && { undated: true }),
    });
  }
  return out;
}

// Aynı olayı anlatan ya da her gün yinelenen başlıklardan yalnızca en yenisi kalsın.
const words = title => new Set(lower(title).match(/\p{L}{4,}/gu)?.filter(w => !w.startsWith('izmir')).map(w => w.slice(0, 5)));
function similar(a, b) {
  const common = [...a].filter(w => b.has(w)).length;
  return common >= 3 && common / Math.min(a.size, b.size) >= 0.6;
}
function mergeNews(lists, now = Date.now()) {
  const kept = [];
  for (const n of lists.flat().sort((a, b) => b.time.localeCompare(a.time))) {
    if (Date.parse(n.time) < now - NEWS_DAYS * DAY || kept.length >= NEWS_MAX) break;
    const w = words(n.title);
    if (!kept.some(k => k.n.id === n.id || similar(k.w, w))) kept.push({ n, w });
  }
  return kept.map(k => k.n);
}

async function grab(url, type = 'json') {
  const r = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; RSS reader)' } });
  if (!r.ok) throw new Error(`${r.status} ${new URL(url).hostname}`);
  return r[type]();
}

module.exports = function createAgenda({ store, districts }) {
  // Noktanın ilçesi; il dışındaysa en yakın ilçe ve uzaklığı. Çok uzaksa null.
  async function placeOf(lat, lng) {
    const list = await districts();
    const inside = districtOf(list, lat, lng);
    if (inside) return { near: inside, km: 0 };
    let near = null, best = NEAR_KM * 1000;
    for (const f of list) for (const poly of f.geometry.coordinates) for (const [x, y] of poly[0]) {
      const d = meters({ lat, lng }, { lat: y, lng: x });
      if (d < best) { best = d; near = f.properties.name; }
    }
    return near && { near, km: Math.round(best / 1000) };
  }

  const SOURCES = {
    news: {
      ttl: 45 * MIN,
      async load(old) {
        const seen = new Map((old || []).map(n => [n.id, n.time]));
        const got = await Promise.allSettled(FEEDS.map(async f => parseFeed(await grab(f.url, 'text'), f, seen)));
        const ok = got.filter(r => r.status === 'fulfilled').map(r => r.value);
        if (!ok.length) throw new Error('Haber kaynakları yanıt vermedi');
        return mergeNews([...ok, old || []]);
      },
    },
    quakes: {
      ttl: 10 * MIN,
      async load() {
        const p = new URLSearchParams({
          format: 'json', start: new Date(Date.now() - 30 * DAY).toISOString().slice(0, 19), minmag: 3, limit: 100, orderby: 'time',
          minlat: BOX.lat1, maxlat: BOX.lat2, minlon: BOX.lng1, maxlon: BOX.lng2,
        });
        const j = await grab(`https://www.seismicportal.eu/fdsnws/event/1/query?${p}`);
        const out = [];
        for (const { id, properties: q } of j.features) {
          const place = await placeOf(q.lat, q.lon);
          if (place) out.push({ id: str(id, 40), time: q.time, mag: +q.mag, depth: Math.round(Math.abs(q.depth)), lat: +q.lat, lng: +q.lon, ...place });
        }
        return out.sort((a, b) => b.time.localeCompare(a.time)).slice(0, 25);
      },
    },
    weather: {
      ttl: 30 * MIN,
      async load() {
        const [w, sea] = await Promise.all([
          grab('https://api.open-meteo.com/v1/forecast?latitude=38.42&longitude=27.14&current=temperature_2m,weather_code' +
            '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_gusts_10m_max&timezone=Europe%2FIstanbul&forecast_days=4'),
          grab('https://marine-api.open-meteo.com/v1/marine?latitude=38.5&longitude=26.7&current=sea_surface_temperature&timezone=Europe%2FIstanbul').catch(() => null),
        ]);
        const d = w.daily;
        return {
          temp: w.current.temperature_2m, code: w.current.weather_code, sea: sea?.current?.sea_surface_temperature ?? null,
          days: d.time.map((date, i) => ({
            date, code: d.weather_code[i], max: d.temperature_2m_max[i], min: d.temperature_2m_min[i], rain: d.precipitation_sum[i], gust: d.wind_gusts_10m_max[i],
          })),
        };
      },
    },
    events: {
      ttl: 60 * MIN,
      async load() {
        const j = await grab(`https://eonet.gsfc.nasa.gov/api/v3/events?bbox=${BOX.lng1},${BOX.lat2},${BOX.lng2},${BOX.lat1}&days=30&status=all`);
        const out = [];
        for (const e of j.events) {
          const g = e.geometry?.at(-1);
          if (g?.type !== 'Point') continue;
          const [lng, lat] = g.coordinates;
          const place = await placeOf(lat, lng);
          if (place) out.push({ id: str(e.id, 40), kind: str(e.categories?.[0]?.id, 30), time: g.date, lat, lng, ...place });
        }
        return out;
      },
    },
  };

  async function read() {
    const saved = await store.get('agenda') || {};
    const due = Object.keys(SOURCES).filter(k => !(saved[k]?.next > Date.now()));
    if (!due.length) return saved;
    const fresh = {};
    await Promise.all(due.map(async k => {
      try {
        fresh[k] = { data: await SOURCES[k].load(saved[k]?.data), at: Date.now(), next: Date.now() + SOURCES[k].ttl };
      } catch (e) {
        console.error('Gündem:', k, e.message);
        fresh[k] = { data: saved[k]?.data ?? null, at: saved[k]?.at ?? null, next: Date.now() + 15 * MIN };
      }
    }));
    return store.update('agenda', {}, all => Object.assign(all, fresh));
  }

  return {
    async get() {
      const all = await read();
      const hidden = new Set(all.hidden);
      const out = {};
      for (const k of Object.keys(SOURCES)) out[k] = { at: all[k]?.at ?? null, data: all[k]?.data ?? null };
      if (out.news.data) out.news.data = out.news.data.filter(n => !hidden.has(n.id));
      return out;
    },
    hide: id => store.update('agenda', {}, all => { all.hidden = [...new Set([...(all.hidden || []), str(id, 16)])].slice(-300); }),
  };
};
Object.assign(module.exports, { topicOf, parseFeed, mergeNews });

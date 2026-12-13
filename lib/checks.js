'use strict';

const DEFAULT_BLOCK = ['casino', 'bahis', 'bet365', 'iddaa', 'slot', 'viagra', 'kredi', 'escort', 'porn', 'xxx', 'takipçi', 'bonus', 'kripto', 'bitcoin'];
const LINK_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|net|org|xyz|io|ru|top|site|online|link|info|biz|tk|me)\b)/i;
const CONTACT_RE = /([\w.+-]+@[\w-]+\.[\w.]+|(\+?90[\s-]?)?\(?0?5\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}|t\.me\/|wa\.me\/)/i;

function makeTextCheck(extraWords = () => []) {
  return function textProblem(fields) {
    const all = fields.join(' ');
    if (LINK_RE.test(all)) return 'Bağlantı (link) eklenemez.';
    if (CONTACT_RE.test(all)) return 'Telefon, e-posta gibi iletişim bilgisi eklenemez.';
    const low = all.toLocaleLowerCase('tr');
    if ([...DEFAULT_BLOCK, ...extraWords()].some(w => low.includes(w))) return 'Metin uygun görünmüyor.';
    if (/(.)\1{9,}/.test(all)) return 'Metin uygun görünmüyor.';
    return null;
  };
}

// Kontrol karakterlerini ve görünmez yön işaretlerini at, boşlukları sadeleştir.
const str = (v, max) => String(v ?? '')
  .replace(/[\u0000-\u001f​-‏‪-‮]/g, ' ')
  .replace(/\s+/g, ' ').trim().slice(0, max);

const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s));
const today = () => new Date().toISOString().slice(0, 10);

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function districtOf(features, lat, lng) {
  for (const f of features) for (const poly of f.geometry.coordinates) {
    if (inRing(lng, lat, poly[0]) && !poly.slice(1).some(h => inRing(lng, lat, h))) return f.properties.name;
  }
  // Sınırlar sadeleştirildiği için kıyıdaki noktalar dışarıda kalabiliyor; ~1.5 km pay bırak.
  let best = null, bestD = 0.015;
  for (const f of features) for (const poly of f.geometry.coordinates) for (const [x, y] of poly[0]) {
    const d = Math.hypot(x - lng, y - lat);
    if (d < bestD) { bestD = d; best = f.properties.name; }
  }
  return best;
}

function meters(a, b) {
  const dy = (a.lat - b.lat) * 111320;
  const dx = (a.lng - b.lng) * 111320 * Math.cos(a.lat * Math.PI / 180);
  return Math.hypot(dx, dy);
}

module.exports = { makeTextCheck, str, isDate, today, districtOf, meters };

// Ortak sabitler, durum ve yardımcılar.
'use strict';

const INAT_PLACE_ID = 12262;          // iNaturalist: İzmir ili
const GBIF_GADM = 'TUR.41_1';         // GBIF/GADM: İzmir ili
const GBIF_INAT_DATASET = '50c9509d-22c7-4a22-a47d-8c48425ef4a7'; // GBIF'teki iNaturalist kopyası
const INAT = 'https://api.inaturalist.org/v1';
const DOMESTIC = new Set(['Felis catus', 'Canis familiaris', 'Canis lupus familiaris', 'Homo sapiens', 'Equus caballus']);

// Canlı grupları: iNat ikonik takson adı, Türkçe ad, doğa tonlarında renk, GBIF taxonKey
const GROUPS = [
  { id: 'Aves',           tr: 'Kuşlar',         color: '#4a7fb5', gbif: 212 },
  { id: 'Plantae',        tr: 'Bitkiler',       color: '#4f8a3c', gbif: 6 },
  { id: 'Insecta',        tr: 'Böcekler',       color: '#d0892b', gbif: 216 },
  { id: 'Mammalia',       tr: 'Memeliler',      color: '#9a6a45', gbif: 359 },
  { id: 'Reptilia',       tr: 'Sürüngenler',    color: '#8a9a2e', gbif: 358 },
  { id: 'Amphibia',       tr: 'Amfibiler',      color: '#3a9a8c', gbif: 131 },
  { id: 'Actinopterygii', tr: 'Balıklar',       color: '#2f5f8f', gbif: 204 },
  { id: 'Mollusca',       tr: 'Yumuşakçalar',   color: '#c0627f', gbif: 52 },
  { id: 'Arachnida',      tr: 'Örümceğimsiler', color: '#7a5a9a', gbif: 367 },
  { id: 'Fungi',          tr: 'Mantarlar',      color: '#b5583a', gbif: 5 },
];
const OTHER = { id: 'Other', tr: 'Diğer', color: '#8b8f86' };
for (const g of [...GROUPS, OTHER]) g.tr = t(g.tr);
const groupById = Object.fromEntries([...GROUPS, OTHER].map(g => [g.id, g]));
const groupOf = id => groupById[id] || OTHER;

const MONTHS = LANG === 'en' ? ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'] : ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
// Bulunma hâli: "Aralık'ta", "Eylül'de"
const MONTHS_LOC = LANG === 'en' ? MONTHS : ["Ocak'ta", "Şubat'ta", "Mart'ta", "Nisan'da", "Mayıs'ta", "Haziran'da", "Temmuz'da", "Ağustos'ta", "Eylül'de", "Ekim'de", "Kasım'da", "Aralık'ta"];
const MONTHS_SHORT = LANG === 'en' ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] : ['Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz', 'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara'];
const state = {
  records: [],          // haritadaki açık veri kayıtları (iNat + GBIF)
  community: [],        // topluluk gözlemleri (kendi sunucumuz)
  taxonFilter: null,    // { id, name, common }
  districtFilter: null, // ilçe özellikleri { name, inat, gadm, area_km2 }
  sources: { inat: true, gbif: false, community: true },
  adminToken: localStorage.getItem('adminToken') || '',
};
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (v, d = 0) => v == null || Number.isNaN(v) ? '–' : Number(v).toLocaleString(LOCALE, { maximumFractionDigits: d });
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const daysAgoISO = n => { const d = new Date(Date.now() - n * 864e5); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };
const fmtDate = s => { if (!s) return ''; const [y, m, d] = s.split('-'); return `${+d} ${MONTHS[+m - 1]} ${y}`; };

const isMobile = matchMedia('(max-width: 820px)');
function setNote(el, msg, kind = '') {
  el = typeof el === 'string' ? $(el) : el;
  el.textContent = msg;
  el.className = 'note' + (kind ? ' ' + kind : '');
}

// 429/5xx gelirse bekleyip tekrar dener; yanıtlar 20 dk sessionStorage'da tutulur.
// iNaturalist saniyede 1-2 istekten fazlasını sevmediği için istekler sıraya girer,
// harita verisi ("high") rehber kartlarından ("low") önce gider.
const CACHE_TTL = 20 * 60 * 1000;
function cacheGet(url) {
  try {
    const c = JSON.parse(sessionStorage.getItem('c:' + url));
    if (c && Date.now() - c.t < CACHE_TTL) return c.v;
  } catch { /* yoksay */ }
  return null;
}
function cacheSet(url, text) {
  if (text.length > 400000) return;
  try { sessionStorage.setItem('c:' + url, `{"t":${Date.now()},"v":${text}}`); }
  catch { try { sessionStorage.clear(); } catch { /* yoksay */ } }
}

const inatTasks = [];
let inatBusy = false;
let inatLast = 0;
const PRIORITY = { high: 0, normal: 1, low: 2 };
async function pumpInat() {
  if (inatBusy) return;
  inatBusy = true;
  while (inatTasks.length) {
    inatTasks.sort((a, b) => a.p - b.p || a.n - b.n);
    const task = inatTasks.shift();
    if (task.signal?.aborted) { task.reject(new DOMException('İptal', 'AbortError')); continue; }
    const wait = 380 - (Date.now() - inatLast);
    if (wait > 0) await sleep(wait);
    inatLast = Date.now();
    await task.run().then(task.resolve, task.reject);
  }
  inatBusy = false;
}
let taskSeq = 0;

async function getJSON(url, { signal, priority = 'normal' } = {}) {
  const cached = cacheGet(url);
  if (cached) return cached;
  const run = async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const r = await fetch(url, { signal });
      if (r.ok) { const text = await r.text(); cacheSet(url, text); return JSON.parse(text); }
      if (r.status === 429 || r.status >= 500) { await sleep(1500 * (attempt + 1)); continue; }
      throw new Error(`${r.status} ${r.statusText}`);
    }
    throw new Error(t('Sunucu yanıt vermiyor (çok fazla istek?)'));
  };
  if (!url.startsWith(INAT)) return run();
  return new Promise((resolve, reject) => {
    inatTasks.push({ run, resolve, reject, signal, p: PRIORITY[priority] ?? 1, n: taskSeq++ });
    pumpInat();
  });
}

async function api(path, opts = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.adminToken) headers['X-Admin-Token'] = state.adminToken;
  if (state.playerKey) headers['X-Player-Key'] = state.playerKey;
  const r = await fetch(path, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  // Sunucu hataları Türkçe gelir; seçili dile çevrilir. retry: yeni form anahtarıyla tekrar denenebilir
  if (!r.ok) throw Object.assign(new Error(t(j.error || `${r.status}`)), { retry: !!j.retryToken });
  return j;
}

function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const csvCell = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
const toCSV = (head, rows) => '﻿' + [head.join(','), ...rows.map(r => r.map(csvCell).join(','))].join('\n');

// iNat takson otomatik tamamlama (Keşfet ve Katkı formunda ortak).
// Klavye: ↓/↑ öneriler arasında gezer, Enter seçer, Esc kapatır.
let acSeq = 0;
function taxonAutocomplete(input, list, onPick) {
  let timer, ctrl, items = [], active = -1;
  const close = () => { list.innerHTML = ''; items = []; active = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const highlight = i => {
    active = i;
    list.querySelectorAll('li').forEach((li, k) => li.setAttribute('aria-selected', k === i));
    if (i >= 0) { input.setAttribute('aria-activedescendant', list.children[i].id); list.children[i].scrollIntoView({ block: 'nearest' }); }
  };
  const pick = t => { close(); onPick(t); };
  input.addEventListener('input', () => {
    clearTimeout(timer);
    const q = input.value.trim();
    if (q.length < 2) { close(); return; }
    timer = setTimeout(async () => {
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        const j = await getJSON(`${INAT}/taxa/autocomplete?q=${encodeURIComponent(q)}&per_page=8&locale=${LANG}&place_id=${INAT_PLACE_ID}`, { signal: ctrl.signal, priority: 'high' });
        list.innerHTML = '';
        items = j.results;
        active = -1;
        items.forEach(t => {
          const li = document.createElement('li');
          li.id = `ac-${++acSeq}`;
          li.setAttribute('role', 'option');
          li.innerHTML = `${t.default_photo ? `<img src="${esc(t.default_photo.square_url)}" alt="" />` : '<img alt="" />'}
            <span>${esc(t.preferred_common_name || t.name)} <i>${esc(t.name)}</i></span>`;
          li.onclick = () => pick(t);
          list.appendChild(li);
        });
        input.setAttribute('aria-expanded', items.length ? 'true' : 'false');
      } catch { /* yoksay */ }
    }, 280);
  });
  input.addEventListener('keydown', e => {
    if (!items.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); highlight((active + 1) % items.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); highlight((active - 1 + items.length) % items.length); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); pick(items[active]); }
    else if (e.key === 'Escape') close();
  });
  document.addEventListener('click', e => { if (!e.target.closest('.ac')) close(); });
}

function groupChips(container, { all = t('Hepsi'), value = '', onChange, groups = GROUPS }) {
  const items = [...(all ? [{ id: '', tr: all }] : []), ...groups];
  container.innerHTML = '';
  for (const g of items) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (g.id === value ? ' on' : '');
    b.setAttribute('aria-pressed', g.id === value);
    b.dataset.id = g.id;
    b.innerHTML = `${g.color ? `<i style="background:${g.color}" aria-hidden="true"></i>` : ''}${esc(g.tr)}`;
    b.onclick = () => {
      container.querySelectorAll('.chip').forEach(c => { c.classList.toggle('on', c === b); c.setAttribute('aria-pressed', c === b); });
      onChange(g.id);
    };
    container.appendChild(b);
  }
  return { get value() { return container.querySelector('.chip.on')?.dataset.id || ''; } };
}

function pressOne(buttons, on) {
  buttons.forEach(x => { x.classList.toggle('on', x === on); x.setAttribute('aria-pressed', x === on); });
}

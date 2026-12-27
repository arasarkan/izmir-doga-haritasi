// Gündem sekmesi: doğa haberleri, hava ve deniz, depremler, gökyüzü takvimi.
'use strict';

const TOPICS = {
  wildlife: { label: t('Canlılar'), color: '#4a7fb5', icon: '<path d="M3 13c4 0 5-6 10-6 2 0 3 1 4 1l2-1-1 3c0 5-4 8-9 8-2 0-3-1-4-2M13 18v3"/>' },
  nature: { label: t('Doğa ve çevre'), color: '#4f8a3c', icon: '<path d="M5 20C5 10 11 5 20 4c0 9-5 15-15 16zM5 20l8-8"/>' },
  fire: { label: t('Orman yangını'), color: '#b9583a', icon: '<path d="M12 21c-4 0-6-3-6-6 0-4 4-5 4-11 4 2 8 6 8 11 0 3-2 6-6 6zM12 21c-1.5 0-2.5-1-2.5-2.5S12 15 12 13.5c1.5 1.5 2.5 3 2.5 5S13.5 21 12 21z"/>' },
  water: { label: t('Su ve deniz'), color: '#2f7f95', icon: '<path d="M12 3.5c3 4 5.5 7 5.5 10.5a5.5 5.5 0 0 1-11 0C6.5 10.5 9 7.5 12 3.5z"/>' },
  weather: { label: t('Hava olayları'), color: '#7a5a9a', icon: '<path d="M7 15a4 4 0 1 1 .8-7.900A5 5 0 0 1 17.3 9 3 3 0 0 1 17 15M9 18l-1 2.5M13 18l-1 2.5M17 18l-1 2.5"/>' },
  quake: { label: t('Deprem'), color: '#9a6a45', icon: '<path d="M2 12h4l2-6 4 12 3-9 2 3h5"/>' },
};
const topicIcon = id => `<i class="ag-ic" style="--c:${TOPICS[id].color}" aria-hidden="true"><svg viewBox="0 0 24 24">${TOPICS[id].icon}</svg></i>`;
const EVENT_KIND = { wildfires: 'fire', severeStorms: 'weather', floods: 'water', drought: 'water' };

// WMO hava kodları
const WMO = [[0, t('Açık')], [2, t('Az bulutlu')], [3, t('Bulutlu')], [48, t('Sisli')], [57, t('Çisenti')], [67, t('Yağmurlu')], [77, t('Karlı')], [82, t('Sağanak')], [86, t('Kar sağanağı')], [99, t('Gök gürültülü')]];
const weatherText = code => (WMO.find(([max]) => code <= max) || WMO[0])[1];
const weatherIcon = code => code === 0 ? '☀️' : code <= 2 ? '🌤️' : code === 3 ? '☁️' : code <= 48 ? '🌫️' : code <= 67 ? '🌧️' : code <= 77 ? '🌨️' : code <= 82 ? '🌦️' : code <= 86 ? '🌨️' : '⛈️';

let agenda = null;
let agendaAt = 0;
let newsTopic = '';
let newsShown = 6;
let quakesShown = 4;

const rtf = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });
function ago(iso) {
  const min = (new Date(iso) - Date.now()) / 6e4;
  if (min > -60) return rtf.format(Math.min(0, Math.round(min)), 'minute');
  if (min > -1440) return rtf.format(Math.round(min / 60), 'hour');
  if (min > -1440 * 14) return rtf.format(Math.round(min / 1440), 'day');
  return new Date(iso).toLocaleDateString(LOCALE, { day: 'numeric', month: 'long' });
}
const magText = m => m.toLocaleString(LOCALE, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const quakePlace = q => q.km ? t('{d} yakını, {n} km', { d: q.near, n: q.km }) : q.near;
const dayName = iso => iso === todayISO() ? t('Bugün') : new Date(iso + 'T12:00').toLocaleDateString(LOCALE, { weekday: 'long' });

// Tahminden türetilen kısa notlar; resmî uyarı değildir.
function weatherNotes(days) {
  const out = [];
  const hit = (test, make) => { const d = days.find(test); if (d) out.push(make(d, dayName(d.date))); };
  hit(d => d.gust >= 50, (d, day) => t('{day}: kuvvetli rüzgâr, hamlesi {n} km/sa', { day, n: fmt(d.gust) }));
  hit(d => d.rain >= 20, (d, day) => t('{day}: çok yağış, {n} mm', { day, n: fmt(d.rain) }));
  hit(d => d.max >= 37, (d, day) => t('{day}: aşırı sıcak, {n}°', { day, n: fmt(d.max) }));
  hit(d => d.min <= 1, (d, day) => t('{day}: don olabilir, {n}°', { day, n: fmt(d.min) }));
  return out;
}

// --- Gökyüzü takvimi (Meeus'un kısaltılmış formülleri; hata birkaç dakika) ---
const fromJD = jd => new Date((jd - 2440587.5) * 864e5);
function nextFullMoon(from) {
  const rad = Math.PI / 180;
  let k = Math.floor((from / 864e5 + 2440587.5 - 2451550.09766) / 29.530588861) - 0.5;
  for (;; k++) {
    const T = k / 1236.85;
    const M = (2.5534 + 29.1053567 * k) * rad, Mp = (201.5643 + 385.81693528 * k + 0.0107582 * T * T) * rad, F = (160.7108 + 390.67050284 * k) * rad;
    const E = 1 - 0.002516 * T;
    const jd = 2451550.09766 + 29.530588861 * k + 0.00015437 * T * T
      - 0.40614 * Math.sin(Mp) + 0.17302 * E * Math.sin(M) + 0.01614 * Math.sin(2 * Mp) + 0.01043 * Math.sin(2 * F)
      + 0.00734 * E * Math.sin(Mp - M) - 0.00515 * E * Math.sin(Mp + M);
    const d = fromJD(jd - 69 / 86400);
    if (d >= from) return d;
  }
}
const SEASONS = [
  [2451623.80984, 365242.37404, 0.05169, t('İlkbahar ekinoksu'), t('Gece ve gündüz neredeyse eşit; ilkbahar başlıyor.')],
  [2451716.56767, 365241.62603, 0.00325, t('Yaz gündönümü'), t('Yılın en uzun günü.')],
  [2451810.21715, 365242.01767, -0.11575, t('Sonbahar ekinoksu'), t('Gece ve gündüz neredeyse eşit; sonbahar başlıyor.')],
  [2451900.05952, 365242.74049, -0.06223, t('Kış gündönümü'), t('Yılın en uzun gecesi.')],
];
// Yıllık göktaşı yağmurlarının olağan doruk geceleri: ay, gün
const METEORS = [
  [1, 3, 'Quadrantid'], [4, 22, 'Lirid'], [5, 6, 'Eta Aquarid'], [8, 12, 'Perseid'], [10, 21, 'Orionid'], [11, 17, 'Leonid'], [12, 14, 'Geminid'],
];
function skyEvents(count = 4) {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const y = start.getFullYear(), list = [];
  const moon = nextFullMoon(start);
  list.push([moon, '🌕', t('Dolunay'), t('Gece yürüyüşü ve baykuş dinlemek için aydınlık bir gece.')]);
  list.push([nextFullMoon(new Date(+moon + 864e5)), '🌕', t('Dolunay'), '']);
  for (const year of [y, y + 1]) {
    const Y = (year - 2000) / 1000;
    for (const [a, b, c, name, note] of SEASONS) list.push([fromJD(a + b * Y + c * Y * Y), '🌗', name, note]);
    for (const [m, d, name] of METEORS) list.push([new Date(year, m - 1, d, 22), '☄️', t('{name} göktaşı yağmuru', { name }), t('Doruk gecesi. Şehir ışıklarından uzak bir yer seç.')]);
  }
  return list.filter(e => e[0] >= start).sort((a, b) => a[0] - b[0]).slice(0, count);
}

// --- Ekran ---
async function loadAgenda(force = false) {
  if (!force && agenda && Date.now() - agendaAt < 10 * 6e4) return;
  if (!agenda) $('ag-news').innerHTML = '<div class="skeleton" style="height:64px;margin-bottom:8px"></div>'.repeat(4);
  try {
    agenda = await api('/api/agenda' + (force ? `?t=${Date.now()}` : ''));
    agendaAt = Date.now();
  } catch (e) {
    console.error(e);
    if (!agenda) agenda = {};
  }
  renderAgenda();
}

function renderAgenda() {
  const now = new Date();
  $('ag-date').textContent = `${now.getDate()} ${MONTHS[now.getMonth()]} · ${now.toLocaleDateString(LOCALE, { weekday: 'long' })}`;
  renderNow();
  renderNews();
  renderQuakes();
  $('ag-sky').innerHTML = skyEvents().map(([d, icon, name, note]) => `<li>
      <time datetime="${d.toISOString()}"><b>${d.getDate()}</b>${MONTHS_SHORT[d.getMonth()]}</time>
      <span><strong><i aria-hidden="true">${icon}</i> ${esc(name)}</strong>${note ? `<small>${esc(note)}</small>` : ''}</span></li>`).join('');
  renderTeaser();
}

function renderNow() {
  const w = agenda.weather?.data;
  const big = agenda.quakes?.data;
  const cells = [];
  if (w) cells.push([`${fmt(w.temp)}°`, `${t('hava')} · ${weatherText(w.code).toLocaleLowerCase(LOCALE)}`]);
  if (w?.sea != null) cells.push([`${fmt(w.sea)}°`, t('deniz suyu, İzmir açıkları')]);
  if (big) cells.push([fmt(big.length), t('deprem (3+), son 30 gün', { n: big.length })]);
  $('ag-now').innerHTML = cells.map(([n, l]) => `<div class="pulse"><b>${n}</b><span>${esc(l)}</span></div>`).join('');

  const notes = w ? weatherNotes(w.days.filter(d => d.date >= todayISO())) : [];
  const events = (agenda.events?.data || []).map(e => `${EVENT_KIND[e.kind] ? TOPICS[EVENT_KIND[e.kind]].label : t('Doğa olayı')}: ${quakePlace(e)} · ${ago(e.time)} (NASA)`);
  $('ag-alerts').innerHTML = [...events, ...notes].map(n => `<li>${esc(n)}</li>`).join('');
  $('ag-days').innerHTML = !w ? '' : w.days.filter(d => d.date >= todayISO()).map(d => `<li>
      <span>${esc(dayName(d.date))}</span><i role="img" aria-label="${esc(weatherText(d.code))}">${weatherIcon(d.code)}</i>
      <b>${fmt(d.max)}°</b><small>${fmt(d.min)}°</small></li>`).join('');
  $('ag-wx').hidden = !w;
}

function renderNews() {
  const all = agenda.news?.data;
  const box = $('ag-news'), chips = $('ag-topics');
  if (!all) { chips.innerHTML = ''; box.innerHTML = `<div class="empty">${t('Haberler şu an alınamadı. Biraz sonra tekrar dene.')}</div>`; return; }
  const used = Object.keys(TOPICS).filter(id => all.some(n => n.topic === id));
  if (newsTopic && !used.includes(newsTopic)) newsTopic = '';
  chips.hidden = used.length < 2;
  groupChips(chips, { value: newsTopic, groups: used.map(id => ({ id, tr: TOPICS[id].label, color: TOPICS[id].color })), onChange: id => { newsTopic = id; newsShown = 6; renderNews(); } });
  const list = newsTopic ? all.filter(n => n.topic === newsTopic) : all;
  box.innerHTML = list.slice(0, newsShown).map(n => `<li>
      <a class="ag-item" href="${esc(n.url)}" target="_blank" rel="noopener">
        ${topicIcon(n.topic)}
        <span><strong lang="tr">${esc(n.title)}</strong><small>${esc(n.source)}${n.undated ? '' : ` · ${ago(n.time)}`}<span class="sr-only"> ${t('(yeni sekmede)')}</span></small></span>
      </a>
      ${state.adminToken ? `<button type="button" class="ag-hide" data-hide="${esc(n.id)}" aria-label="${t('Bu haberi gizle')}" title="${t('Bu haberi gizle')}">✕</button>` : ''}</li>`).join('')
    || `<li class="empty">${t('Son günlerde İzmir doğasıyla ilgili haber bulunamadı.')}</li>`;
  $('ag-more').hidden = list.length <= newsShown;
}

function renderQuakes() {
  const list = agenda.quakes?.data;
  const box = $('ag-quakes');
  if (!list?.length) {
    box.innerHTML = `<li class="empty">${list ? t('Son 30 günde 3 ve üzeri deprem yok.') : t('Deprem verisi şu an alınamadı.')}</li>`;
    $('ag-quakes-more').hidden = true;
    return;
  }
  box.innerHTML = list.slice(0, quakesShown).map((q, i) => `<li><button type="button" class="ag-item" data-quake="${i}">
      <b class="ag-mag${q.mag >= 4 ? ' big' : ''}">${magText(q.mag)}</b>
      <span><strong>${esc(quakePlace(q))}</strong><small>${ago(q.time)} · ${t('{n} km derinlik', { n: q.depth })}</small></span></button></li>`).join('');
  $('ag-quakes-more').hidden = list.length <= quakesShown;
}

// Bugün sekmesindeki tek satırlık özet
function renderTeaser() {
  const recent = (iso, days) => Date.now() - new Date(iso) < days * 864e5;
  const quake = agenda.quakes?.data?.find(q => q.mag >= 4 && recent(q.time, 2));
  const w = agenda.weather?.data;
  const note = w && weatherNotes(w.days.filter(d => d.date >= todayISO()).slice(0, 2))[0];
  const news = agenda.news?.data?.find(n => recent(n.time, 7));
  const pick = quake ? ['quake', t('{n} büyüklüğünde deprem: {p}', { n: magText(quake.mag), p: quakePlace(quake) })]
    : note ? ['weather', note] : news ? [news.topic, news.title] : null;
  const el = $('ag-teaser');
  el.hidden = !pick;
  if (pick) el.innerHTML = `${topicIcon(pick[0])}<span><small>${t('Gündem')}</small><strong>${esc(pick[1])}</strong></span><em aria-hidden="true">›</em>`;
}

function showQuake(q) {
  showMap();
  guideLayer.clearLayers();
  const c = L.circleMarker([q.lat, q.lng], { radius: 8 + q.mag * 3, color: '#9a6a45', weight: 2, fillColor: '#b9583a', fillOpacity: .3 }).addTo(guideLayer);
  c.bindPopup(`<div class="pop"><div class="cn">${t('{n} büyüklüğünde deprem', { n: magText(q.mag) })}</div>
    <div class="meta">${esc(quakePlace(q))}</div>
    <div class="meta">${new Date(q.time).toLocaleString(LOCALE, { dateStyle: 'long', timeStyle: 'short' })} · ${t('{n} km derinlik', { n: q.depth })}</div></div>`).openPopup();
  map.flyTo([q.lat, q.lng], 9, { duration: .9 });
}

$('ag-quakes').onclick = e => {
  const b = e.target.closest('[data-quake]');
  if (b) showQuake(agenda.quakes.data[+b.dataset.quake]);
};
$('ag-quakes-more').onclick = () => { quakesShown = 99; renderQuakes(); };
$('ag-more').onclick = () => { newsShown += 8; renderNews(); };
$('ag-news').onclick = async e => {
  const b = e.target.closest('[data-hide]');
  if (!b || !confirm(t('Bu haber sitede herkes için gizlensin mi?'))) return;
  try { await api('/api/agenda/' + b.dataset.hide, { method: 'DELETE' }); await loadAgenda(true); }
  catch (err) { alert(err.message); }
};
$('ag-teaser').onclick = () => switchTab('agenda');

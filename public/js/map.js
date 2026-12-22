// Harita, iNaturalist/GBIF verisi ve Keşfet sekmesi.
'use strict';
const map = L.map('map', { preferCanvas: true, zoomControl: true, zoomSnap: isMobile.matches ? .5 : 1 }).setView([38.42, 27.14], 9);
const OSM_CREDIT = '&copy; ' + t('OpenStreetMap katkıcıları');
const baseLayers = {
  [t('Doğa')]: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, attribution: 'Tiles &copy; Esri, HERE, Garmin, ' + OSM_CREDIT }),
  [t('Sokak')]: L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19, attribution: OSM_CREDIT }),
  [t('Uydu')]: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, attribution: 'Tiles &copy; Esri' }),
  [t('Topografik')]: L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    maxZoom: 17, attribution: '&copy; OpenTopoMap (CC-BY-SA)' }),
};
baseLayers[t('Doğa')].addTo(map);
L.control.layers(baseLayers, null, { position: 'topleft' }).addTo(map);
L.control.scale({ imperial: false, position: 'bottomright' }).addTo(map);

const canvas = L.canvas({ padding: 0.5 });
const clusterLayer = L.markerClusterGroup({
  chunkedLoading: true, maxClusterRadius: 50, showCoverageOnHover: false,
  iconCreateFunction: c => {
    const n = c.getChildCount();
    const s = n < 10 ? 32 : n < 100 ? 38 : 46;
    return L.divIcon({ html: `<div>${n}</div>`, className: 'cluster-leaf', iconSize: [s, s] });
  },
});
clusterLayer.on('clustermouseover', e => {
  const n = e.layer.getChildCount();
  e.layer.bindTooltip(t('<b>{n} gözlem</b> bu bölgede<br>Ayırmak için tıkla', { n: fmt(n) }), { direction: 'top', offset: [0, -16], className: 'dist-tip' }).openTooltip();
});
clusterLayer.on('clustermouseout', e => e.layer.unbindTooltip());
const pointLayer = L.layerGroup();
let heatLayer = null;
let viewMode = 'cluster';

fetch('data/izmir.geojson')
  .then(r => r.json())
  .then(geom => {
    const b = L.geoJSON(geom, { style: { color: '#2c5a37', weight: 2, fill: false, dashArray: '2 7', lineCap: 'round' }, interactive: false }).addTo(map);
    map.fitBounds(b.getBounds(), { padding: isMobile.matches ? [12, 12] : [30, 30] });
  })
  .catch(() => {});

function showLoading(on, text = t('Yükleniyor')) {
  const el = $('map-loading');
  el.hidden = !on;
  el.lastChild.textContent = text;
}
let exploreGroup = '';
function currentOpts() {
  return { group: exploreGroup, taxon: state.taxonFilter, research: $('research').checked, d1: $('d1').value, d2: $('d2').value };
}
function inatParams(opts, placeId) {
  const p = new URLSearchParams({ place_id: placeId, locale: LANG, geo: 'true', verifiable: 'true' });
  if (opts.research) p.set('quality_grade', 'research');
  if (opts.taxon?.id) p.set('taxon_id', opts.taxon.id);
  else if (opts.taxon) p.set('taxon_name', opts.taxon.name);
  else if (opts.group) p.set('iconic_taxa', opts.group);
  if (opts.d1) p.set('d1', opts.d1);
  if (opts.d2) p.set('d2', opts.d2);
  return p;
}
function gbifParams(opts, gadmGid) {
  const p = new URLSearchParams({ gadmGid, hasCoordinate: 'true', hasGeospatialIssue: 'false', occurrenceStatus: 'PRESENT' });
  if (opts.taxon) p.set('scientificName', opts.taxon.name);
  else if (opts.group) p.set('taxonKey', groupOf(opts.group).gbif);
  if (opts.d1 || opts.d2) p.set('eventDate', `${opts.d1 || '1800-01-01'},${opts.d2 || '2100-01-01'}`);
  return p;
}
function inatRecord(o) {
  const [lng, lat] = o.geojson.coordinates;
  const t = o.taxon || {};
  return {
    source: 'iNaturalist', id: o.id, lat, lng,
    sci: t.name || o.species_guess || window.t('Bilinmiyor'), common: t.preferred_common_name || '',
    taxonId: t.id, group: groupById[t.iconic_taxon_name] ? t.iconic_taxon_name : 'Other',
    date: o.observed_on || '', observer: o.user?.name || o.user?.login || '',
    photo: o.photos?.[0]?.url?.replace('square', 'medium') || '', thumb: o.photos?.[0]?.url || '',
    quality: o.quality_grade, url: `https://www.inaturalist.org/observations/${o.id}`,
  };
}
async function fetchINat(opts, limit, onProgress) {
  const out = [];
  const per = 200;
  let idBelow = null;
  while (out.length < limit) {
    const p = inatParams(opts, state.districtFilter ? state.districtFilter.inat : INAT_PLACE_ID);
    p.set('per_page', Math.min(per, limit - out.length));
    p.set('order_by', 'id');
    p.set('order', 'desc');
    if (idBelow) p.set('id_below', idBelow);
    const j = await getJSON(`${INAT}/observations?${p}`, { priority: 'high' });
    if (!j.results.length) break;
    for (const o of j.results) if (o.geojson) out.push(inatRecord(o));
    idBelow = j.results[j.results.length - 1].id;
    onProgress(out.length, j.total_results, out);
    if (j.results.length < per) break;
  }
  return out;
}
function gbifGroup(o) {
  if (o.kingdom === 'Plantae') return 'Plantae';
  if (o.kingdom === 'Fungi') return 'Fungi';
  if (o.phylum === 'Mollusca') return 'Mollusca';
  if (groupById[o.class]) return o.class;
  if (['Squamata', 'Testudines', 'Crocodylia'].includes(o.class)) return 'Reptilia';
  return 'Other';
}
async function fetchGBIF(opts, limit, onProgress) {
  const out = [];
  const per = 300;
  let offset = 0;
  while (out.length < limit) {
    const p = gbifParams(opts, state.districtFilter ? state.districtFilter.gadm : GBIF_GADM);
    p.set('limit', per);
    p.set('offset', offset);
    const j = await getJSON(`https://api.gbif.org/v1/occurrence/search?${p}`);
    for (const o of j.results) {
      if (o.datasetKey === GBIF_INAT_DATASET) continue; // iNat'tan zaten alıyoruz
      if (out.length >= limit) break;
      const img = (o.media || []).find(m => m.type === 'StillImage');
      out.push({
        source: 'GBIF', id: o.key, lat: o.decimalLatitude, lng: o.decimalLongitude,
        sci: o.species || o.scientificName || t('Bilinmiyor'), common: o.vernacularName || '', taxonId: null,
        group: gbifGroup(o), date: (o.eventDate || '').slice(0, 10), observer: o.recordedBy || '',
        photo: img?.identifier || '', thumb: img?.identifier || '', quality: o.basisOfRecord,
        dataset: o.datasetName || '', url: `https://www.gbif.org/occurrence/${o.key}`,
      });
    }
    onProgress(out.length, j.count);
    offset += per;
    // iNat kopyaları elendiği için sayfa sayısını sınırla
    if (j.endOfRecords || offset >= per * Math.ceil(limit / per) * 4) break;
  }
  return out;
}
let loadRun = 0;
let lastTotals = {};

function renderMapInfo() {
  const el = $('map-info');
  const n = state.records.length;
  const nc = state.sources.community ? state.community.length : 0;
  if (!n && !nc) { el.hidden = true; return; }
  const totalAll = Object.values(lastTotals).reduce((a, b) => a + (b || 0), 0);
  const partial = totalAll > n;
  const what = n
    ? (partial ? t('En yeni <b>{n}</b> / {total} gözlem', { n: fmt(n), total: fmt(totalAll) }) : t('<b>{n}</b> gözlem', { n: fmt(n) }))
    : t('Açık veri kapalı');
  const comm = nc ? t(' + <b>{n}</b> topluluk', { n: fmt(nc) }) : '';
  const key = viewMode === 'cluster'
    ? `<span class="mi-key"><i aria-hidden="true">12</i><span class="sr-only">${t('Gruplardaki sayı')}</span> ${t('= bölgedeki gözlem')}</span>`
    : viewMode === 'heat' ? `<span class="mi-key">${t('Renk koyulaştıkça gözlem artar')}</span>`
    : `<span class="mi-key">${t('Her nokta bir gözlem')}</span>`;
  el.innerHTML = `<span>${what}${comm}</span>${key}${partial ? `<button type="button">${t('Daha fazla')}</button>` : ''}`;
  el.querySelector('button')?.addEventListener('click', () => { switchTab('explore'); $('limit').closest('details').open = true; $('limit').focus(); });
  el.hidden = false;
}
async function loadOpenData() {
  const run = ++loadRun;
  const opts = currentOpts();
  const limit = +$('limit').value;
  const { inat, gbif } = state.sources;
  showLoading(true);
  const prog = {};
  const totals = {};
  const show = () => setNote('status', Object.entries(prog).map(([k, v]) => `${k}: ${v}`).join(' · '));
  const partial = {};
  const progress = name => (n, total, recs) => {
    prog[name] = `${fmt(n)} / ${fmt(total)}`;
    totals[name] = total;
    show();
    // İlk sayfa gelir gelmez haritaya çiz; kalan sayfalar arkadan gelsin
    if (recs && run === loadRun) {
      partial[name] = recs;
      state.records = Object.values(partial).flat();
      lastTotals = totals;
      if (districts.length) for (const r of state.records) r.district ??= findDistrict(r.lat, r.lng)?.properties.name || '';
      render();
    }
  };
  try {
    const jobs = [];
    if (inat) jobs.push(fetchINat(opts, limit, progress('iNaturalist')));
    if (gbif) jobs.push(fetchGBIF(opts, limit, progress('GBIF')));
    const results = await Promise.all(jobs);
    if (run !== loadRun) return;
    state.records = results.flat();
    await districtsReady;
    for (const r of state.records) r.district = findDistrict(r.lat, r.lng)?.properties.name || '';
    lastTotals = totals;
    render();
    refreshDistricts();
    if (distMode === 'full') computeFull();
    setNote('status', !inat && !gbif ? t('Açık veri kaynakları kapalı (üstteki çubuktan açabilirsin).')
      : t('{n} kayıt haritada.', { n: fmt(state.records.length) }) + (state.records.length ? '' : t(' Filtreleri gevşetmeyi dene.')));
  } catch (e) {
    console.error(e);
    if (run === loadRun) setNote('status', t('Hata: ') + e.message, 'err');
  } finally {
    if (run === loadRun) showLoading(false);
  }
}
function popupHTML(r) {
  const g = groupOf(r.group);
  const srcClass = r.source === 'Topluluk' ? 'community' : r.source === 'GBIF' ? 'gbif' : '';
  return `<div class="pop">
    ${r.photo ? `<img src="${esc(r.photo)}" alt="${esc(t('{name} fotoğrafı', { name: r.common || r.sci || t('Canlı') }))}" loading="lazy" />` : ''}
    <div class="cn">${esc(r.common || r.sci || t('Tanımlanmamış canlı'))}</div>
    ${r.common && r.sci ? `<div class="sn">${esc(r.sci)}</div>` : ''}
    <div class="meta">${esc(g.tr)} · ${esc(fmtDate(r.date) || t('tarih yok'))}${r.observer ? ' · ' + esc(r.observer === 'Anonim' ? t('Anonim') : r.observer) : ''}</div>
    ${r.district ? `<div class="meta">${esc(r.district)}${r.school ? ' · ' + esc(r.school) : ''}</div>` : ''}
    ${r.note ? `<div class="meta">“${esc(r.note)}”</div>` : ''}
    ${r.dataset ? `<div class="meta">${esc(r.dataset)}</div>` : ''}
    <div class="foot">
      <span class="src ${srcClass}">${r.source !== 'Topluluk' ? r.source
        : t(r.status === 'pending' ? 'Topluluk · onay bekliyor' : r.status === 'hidden' ? 'Topluluk · bildirildi, gizli' : 'Topluluk · doğrulanmadı')}</span>
      ${r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${t('Kaydı aç')}<span class="sr-only">${t(' (yeni sekmede)')}</span> ↗</a>` : ''}
    </div>
    ${r.source === 'Topluluk' ? `<div class="foot">${state.isAdmin
      ? `${r.status !== 'approved' ? `<button class="pop-btn ok" type="button" data-approve="${esc(r.id)}">${t('Onayla')}</button>` : ''}<button class="pop-btn del" type="button" data-del="${esc(r.id)}">${t('Sil')}</button>`
      : r.status === 'approved' && !state.mine.some(m => m.id === r.id)
        ? `<button class="pop-btn report" type="button" data-report="${esc(r.id)}" ${reported.has(r.id) ? 'disabled' : ''}>${t(reported.has(r.id) ? 'Bildirildi' : 'Uygunsuz mu? Bildir')}</button>` : ''}</div>` : ''}
  </div>`;
}

function makeMarker(r) {
  const g = groupOf(r.group);
  const gbif = r.source === 'GBIF';
  return L.circleMarker([r.lat, r.lng], {
    renderer: canvas, radius: 6, weight: gbif ? 1.5 : 1.2, color: gbif ? '#2d4a57' : '#fffaf0',
    fillColor: g.color, fillOpacity: .92,
  }).bindPopup(() => popupHTML(r), { maxWidth: 250 });
}

function render() {
  clusterLayer.clearLayers();
  pointLayer.clearLayers();
  if (heatLayer) { map.removeLayer(heatLayer); heatLayer = null; }
  const recs = state.records;
  clusterLayer.addLayers(recs.map(makeMarker));
  recs.forEach(r => pointLayer.addLayer(makeMarker(r)));
  heatLayer = L.heatLayer(recs.map(r => [r.lat, r.lng, .6]), {
    radius: 18, blur: 16, maxZoom: 13,
    gradient: { .2: '#c7e9c0', .45: '#74c476', .7: '#2c5a37', .9: '#e3a52b', 1: '#b9583a' },
  });
  applyView();
  renderStats();
  renderMapInfo();
}

function applyView() {
  [clusterLayer, pointLayer, heatLayer].forEach(l => l && map.hasLayer(l) && map.removeLayer(l));
  const l = { cluster: clusterLayer, points: pointLayer, heat: heatLayer }[viewMode];
  if (l) l.addTo(map);
}

function renderStats() {
  const recs = state.records;
  const species = new Map(), groups = new Map(), observers = new Set();
  for (const r of recs) {
    const s = species.get(r.sci) || { sci: r.sci, common: r.common, thumb: '', count: 0, taxonId: r.taxonId };
    s.count++;
    s.thumb ||= r.thumb; s.common ||= r.common; s.taxonId ||= r.taxonId;
    species.set(r.sci, s);
    groups.set(r.group, (groups.get(r.group) || 0) + 1);
    if (r.observer) observers.add(r.observer);
  }
  $('stats').innerHTML = [[recs.length, t('Gözlem')], [species.size, t('Takson')], [observers.size, t('Gözlemci')]]
    .map(([n, l]) => `<div class="stat"><b>${fmt(n)}</b><span>${l}</span></div>`).join('');
  $('groups').innerHTML = [...groups].sort((a, b) => b[1] - a[1])
    .map(([g, n]) => `<span class="chip"><i style="background:${groupOf(g).color}"></i>${esc(groupOf(g).tr)} ${n}</span>`).join('');
  const ol = $('top');
  ol.innerHTML = '';
  for (const s of [...species.values()].sort((a, b) => b.count - a.count).slice(0, 25)) {
    const li = document.createElement('li');
    li.innerHTML = `<img src="${esc(s.thumb)}" alt="" loading="lazy" onerror="this.removeAttribute('src')" />
      <span class="nm">${esc(s.common || s.sci)}${s.common ? `<i>${esc(s.sci)}</i>` : ''}</span><span class="ct">${s.count}</span>`;
    li.onclick = () => { showMap(); setTaxon({ id: s.taxonId, name: s.sci, common: s.common }); };
    ol.appendChild(li);
  }
}
function renderFilterChips() {
  const boxes = [$('filter-chips'), $('map-chips')];
  boxes.forEach(b => { b.innerHTML = ''; });
  const add = (label, onRemove) => boxes.forEach(box => {
    const c = document.createElement('span');
    c.className = 'chip removable';
    c.innerHTML = `${esc(label)} <button type="button" aria-label="${t('Kaldır')}">✕</button>`;
    c.querySelector('button').onclick = onRemove;
    box.appendChild(c);
  });
  if (state.taxonFilter) add(state.taxonFilter.common || state.taxonFilter.name, () => setTaxon(null));
  if (state.districtFilter) add(t('İlçe: ') + state.districtFilter.name, () => setDistrictFilter(null));
}

async function setTaxon(t, { reload = true } = {}) {
  $('taxon').value = '';
  if (t && !t.id) { // GBIF kaydından gelen tür: iNat kimliğini bul
    try { t.id = (await getJSON(`${INAT}/taxa?q=${encodeURIComponent(t.name)}&per_page=1`)).results?.[0]?.id; } catch { /* yoksay */ }
  }
  state.taxonFilter = t;
  renderFilterChips();
  if (reload) loadOpenData();
}
function setDistrictFilter(props) {
  state.districtFilter = props;
  renderFilterChips();
  renderDistrictDetail();
  loadOpenData();
}
const FIELDS = ['source', 'id', 'lat', 'lng', 'sci', 'common', 'group', 'district', 'date', 'observer', 'quality', 'url'];
function allVisibleRecords() {
  return [...state.records, ...(state.sources.community ? state.community.map(communityRecord) : [])];
}
$('exp-geojson').onclick = () => {
  const recs = allVisibleRecords();
  if (!recs.length) return setNote('status', t('Önce veri yükleyin.'), 'err');
  download('izmir-gozlemler.geojson', JSON.stringify({
    type: 'FeatureCollection',
    features: recs.map(r => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [r.lng, r.lat] },
      properties: Object.fromEntries(FIELDS.filter(f => f !== 'lat' && f !== 'lng').map(f => [f, r[f] ?? null])),
    })),
  }), 'application/geo+json');
};
$('exp-csv').onclick = () => {
  const recs = allVisibleRecords();
  if (!recs.length) return setNote('status', t('Önce veri yükleyin.'), 'err');
  download('izmir-gozlemler.csv', toCSV(FIELDS, recs.map(r => FIELDS.map(f => r[f]))), 'text/csv;charset=utf-8');
};
groupChips($('group-chips'), { onChange: id => { exploreGroup = id; } });
taxonAutocomplete($('taxon'), $('taxon-suggest'), t => setTaxon({ id: t.id, name: t.name, common: t.preferred_common_name }));
$('load').onclick = () => { showMap(); loadOpenData(); };
document.querySelectorAll('#view button').forEach(b => b.onclick = () => {
  pressOne(document.querySelectorAll('#view button'), b);
  viewMode = b.dataset.v;
  applyView();
  styleDistricts();
  renderMapInfo();
});

// iNat/GBIF değişince veri yeniden yüklenir; Topluluk yalnızca katmanı açıp kapatır
document.querySelectorAll('#source-bar button').forEach(b => b.onclick = () => {
  const src = b.dataset.src;
  state.sources[src] = !state.sources[src];
  b.classList.toggle('on', state.sources[src]);
  b.setAttribute('aria-pressed', state.sources[src]);
  if (src === 'community') { toggleCommunityLayer(); refreshDistricts(); renderMapInfo(); }
  else loadOpenData();
});

// İlçe katmanı. Sınırlar scripts/build-districts.js ile üretiliyor.
// iNaturalist ve GADM eski 28 ilçeyi kullanıyor: Bayraklı Karşıyaka'ya, Karabağlar Konak'a dahil.
'use strict';

const PALETTE = ['#f4f1e4', '#e3ecd3', '#c9dcb0', '#a6c88a', '#7fae63', '#5b9046', '#3f7234', '#2a5326'];
const METRIC_TR = { obs: t('Gözlem sayısı'), species: t('Tür sayısı'), density: t('Gözlem / km²'), community: t('Topluluk gözlemi') };
map.createPane('districts').style.zIndex = 350; // işaretlerin altında
const districtRenderer = L.svg({ pane: 'districts' });

let districts = [];
let districtLayer = null;
let districtStats = {};
let distMode = 'loaded';
let selectedDistrict = null;
let fullRun = 0;
const fullCache = new Map();
const legend = L.control({ position: 'bottomright' });
legend.onAdd = () => L.DomUtil.create('div', 'legend');

const districtsReady = fetch('data/ilceler.geojson')
  .then(r => r.json())
  .then(fc => {
    districts = fc.features;
    for (const f of districts) {
      let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (const poly of f.geometry.coordinates) for (const [x, y] of poly[0]) {
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      f._bbox = [x0, y0, x1, y1];
    }
    districtLayer = L.geoJSON(fc, {
      renderer: districtRenderer, pane: 'districts',
      style: () => ({ color: '#6b7a5c', weight: 1, fillOpacity: .5, fillColor: PALETTE[0] }),
      onEachFeature: (f, layer) => {
        f._layer = layer;
        layer.bindTooltip(() => distTooltip(f.properties.name), { sticky: true, className: 'dist-tip' });
        layer.on('click', e => {
          if (picking) return;
          if (isMobile.matches) districtPopup(f.properties.name, e.latlng, layer);
          else selectDistrict(f.properties.name, false);
        });
        layer.on('mouseover', () => layer.setStyle({ weight: 2.5, color: '#2c5a37' }));
        layer.on('mouseout', () => styleDistricts());
      },
    });
    if ($('dist-show').checked) { districtLayer.addTo(map); legend.addTo(map); }
    refreshDistricts();
  })
  .catch(e => { console.error(e); setNote('dist-note', t('İlçe sınırları yüklenemedi (data/ilceler.geojson).'), 'err'); });

function inRing(x, y, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function findDistrict(lat, lng) {
  for (const f of districts) {
    const [x0, y0, x1, y1] = f._bbox;
    if (lng < x0 || lng > x1 || lat < y0 || lat > y1) continue;
    for (const poly of f.geometry.coordinates) {
      if (inRing(lng, lat, poly[0]) && !poly.slice(1).some(h => inRing(lng, lat, h))) return f;
    }
  }
  return null;
}

function loadedStats() {
  const s = {};
  for (const f of districts) s[f.properties.name] = { obs: 0, sp: new Map(), groups: {}, community: 0 };
  for (const r of state.records) {
    const d = s[r.district];
    if (!d) continue;
    d.obs++;
    const sp = d.sp.get(r.sci) || { sci: r.sci, common: r.common, count: 0 };
    sp.count++;
    d.sp.set(r.sci, sp);
    d.groups[r.group] = (d.groups[r.group] || 0) + 1;
  }
  for (const c of state.community) if (s[c.district]) s[c.district].community++;
  return s;
}

function refreshDistricts() {
  if (!districts.length) return;
  const loaded = loadedStats();
  const full = distMode === 'full' ? fullCache.get(fullKey()) : null;
  districtStats = {};
  for (const f of districts) {
    const { name, area_km2 } = f.properties;
    const l = loaded[name];
    let obs = l.obs, species = l.sp.size;
    if (distMode === 'full') { obs = full?.[name]?.obs ?? null; species = full?.[name]?.species ?? null; }
    districtStats[name] = {
      name, area: area_km2, obs, species, community: l.community,
      density: obs == null ? null : obs / area_km2,
      groups: l.groups, top: [...l.sp.values()].sort((a, b) => b.count - a.count).slice(0, 5), loadedObs: l.obs,
      inat: full?.[name]?.inatObs, gbif: full?.[name]?.gbifObs,
    };
  }
  styleDistricts();
  renderDistrictTable();
  renderDistrictDetail();
  if (distMode === 'loaded') {
    setNote('dist-note', state.records.length
      ? t('Haritadaki {n} kayda göre. Gerçek dağılım için "Tüm kayıtlar"ı seç.', { n: fmt(state.records.length) })
      : t('Henüz kayıt yüklenmedi.'));
  }
}

const metricValues = () => {
  const m = $('dist-metric').value;
  return Object.fromEntries(Object.values(districtStats).map(d => [d.name, d[m]]));
};
function colorScale(vals) {
  const max = Math.max(0, ...Object.values(vals).filter(v => v != null));
  const L1 = Math.log1p(max) || 1;
  const color = v => v == null ? '#e6e1d2' : !v ? PALETTE[0]
    : PALETTE[Math.min(PALETTE.length - 1, 1 + Math.floor(Math.log1p(v) / L1 * (PALETTE.length - 1)))];
  return { max, color, L1 };
}

function styleDistricts() {
  if (!districtLayer) return;
  const vals = metricValues();
  const { max, color, L1 } = colorScale(vals);
  for (const f of districts) {
    const sel = f.properties.name === selectedDistrict;
    f._layer.setStyle({
      fillColor: color(vals[f.properties.name]),
      fillOpacity: viewMode === 'heat' ? .22 : .5,
      color: sel ? '#e3a52b' : '#6b7a5c', weight: sel ? 3.5 : 1,
    });
    if (sel) f._layer.bringToFront();
  }
  const el = legend.getContainer?.();
  if (el) {
    const m = $('dist-metric').value, d = m === 'density' ? 1 : 0;
    const steps = [0, .25, .5, .75, 1].map(t => Math.expm1(t * L1));
    el.innerHTML = `<b>${t('İlçe rengi: {m}', { m: METRIC_TR[m].toLocaleLowerCase(LOCALE) })}</b><div style="color:var(--ink-3);margin:-2px 0 3px">${t(distMode === 'full' ? 'tüm kayıtlar' : 'haritadaki kayıtlar')}</div>` + (max
      ? steps.map(v => `<div><i style="background:${color(v || 0)}"></i>${fmt(v, d)}${v === max ? '' : '+'}</div>`).join('')
      : `<div>${t('veri yok')}</div>`);
  }
}

function sortedDistricts() {
  const m = $('dist-metric').value;
  return Object.values(districtStats).sort((a, b) => (b[m] ?? -1) - (a[m] ?? -1) || a.name.localeCompare(b.name, 'tr'));
}

function renderDistrictTable() {
  const m = $('dist-metric').value;
  const { color } = colorScale(metricValues());
  document.querySelectorAll('#dist-table th[data-k]').forEach(th => { th.classList.toggle('on', th.dataset.k === m); th.setAttribute('aria-sort', th.dataset.k === m ? 'descending' : 'none'); });
  const tb = document.querySelector('#dist-table tbody');
  tb.innerHTML = '';
  sortedDistricts().forEach((d, i) => {
    const tr = document.createElement('tr');
    tr.classList.toggle('sel', d.name === selectedDistrict);
    tr.innerHTML = `<td>${i + 1}</td><td><span class="swatch" style="background:${color(d[m])}"></span>${esc(d.name)}</td>
      <td>${fmt(d.obs)}</td><td>${fmt(d.species)}</td><td>${fmt(d.density, 1)}</td>`;
    tr.tabIndex = 0;
    tr.setAttribute('aria-label', t('{name}: {obs} gözlem, {sp} tür. Ayrıntı için Enter', { name: d.name, obs: fmt(d.obs), sp: fmt(d.species) }));
    tr.onclick = () => selectDistrict(d.name, true);
    tr.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectDistrict(d.name, true); } };
    tb.appendChild(tr);
  });
}

function distTooltip(name) {
  const d = districtStats[name];
  if (!d) return `<b>${esc(name)}</b>`;
  return `<b>${esc(name)}</b><br>${t('{obs} gözlem · {sp} tür', { obs: fmt(d.obs), sp: fmt(d.species) })}` +
    `${d.community ? `<br>${t('{n} topluluk gözlemi', { n: fmt(d.community) })}` : ''}<br>${fmt(d.area)} km²`;
}

// Telefonda ilçeye dokunmak haritadan çıkarmasın: kısa bilgi, ayrıntı isteyene düğme
function districtPopup(name, latlng, layer) {
  layer.closeTooltip();
  const el = document.createElement('div');
  el.className = 'pop';
  el.innerHTML = `<div class="dist-pop">${distTooltip(name)}</div><button type="button" class="btn btn-soft wide">${t('İlçe ayrıntısı')}</button>`;
  el.querySelector('button').onclick = () => {
    map.closePopup();
    selectedDistrict = null;
    selectDistrict(name, false);
  };
  L.popup({ minWidth: 170 }).setLatLng(latlng).setContent(el).openOn(map);
}

function selectDistrict(name, zoom) {
  selectedDistrict = selectedDistrict === name && !zoom ? null : name;
  const f = districts.find(x => x.properties.name === selectedDistrict);
  if (f && zoom) map.flyToBounds(f._layer.getBounds(), { padding: [30, 30], duration: .8 });
  if (f) switchTab('districts');
  styleDistricts();
  renderDistrictTable();
  renderDistrictDetail();
}

function renderDistrictDetail() {
  const box = $('dist-detail');
  const d = districtStats[selectedDistrict];
  if (!d) { box.innerHTML = ''; return; }
  const m = $('dist-metric').value;
  const rank = sortedDistricts().findIndex(x => x.name === d.name) + 1;
  const groups = Object.entries(d.groups).sort((a, b) => b[1] - a[1])
    .map(([g, n]) => `<span class="chip"><i style="background:${groupOf(g).color}"></i>${esc(groupOf(g).tr)} ${n}</span>`).join('');
  const src = d.inat != null || d.gbif != null
    ? `<div class="rank">iNaturalist: ${fmt(d.inat)}${d.gbif != null ? ` · ${t('GBIF (diğer)')}: ${fmt(d.gbif)}` : ''}</div>` : '';
  const isFiltered = state.districtFilter?.name === d.name;
  box.innerHTML = `
    <h3>${esc(d.name)} <button title="${t('Kapat')}" aria-label="${t('Kapat')}">✕</button></h3>
    <div class="rank">${t('{m} sıralamasında {rank}. / {total}', { m: METRIC_TR[m], rank, total: districts.length })} · ${fmt(d.area)} km²</div>
    <div class="kv">
      <div><b>${fmt(d.obs)}</b><span>${t('Gözlem')}</span></div>
      <div><b>${fmt(d.species)}</b><span>${t('Tür')}</span></div>
      <div><b>${fmt(d.community)}</b><span>${t('Topluluk')}</span></div>
    </div>
    ${src}
    ${d.top.length ? `<div class="rank" style="margin-top:8px">${t('Haritadaki kayıtlarda en sık ({n} kayıt):', { n: fmt(d.loadedObs) })}</div>
      <ul>${d.top.map(s => `<li>${esc(s.common || s.sci)} <span class="rank">${s.count}</span></li>`).join('')}</ul>
      <div class="chips small">${groups}</div>` : `<div class="rank" style="margin-top:8px">${t('Bu ilçede haritada kayıt yok.')}</div>`}
    <div class="actions">
      <button class="btn btn-ghost" data-a="zoom">${t('Haritada göster')}</button>
      <button class="btn btn-soft" data-a="filter">${t(isFiltered ? 'İlçe filtresini kaldır' : 'Sadece bu ilçeyi yükle')}</button>
    </div>`;
  box.querySelector('h3 button').onclick = () => selectDistrict(null, false);
  box.querySelector('[data-a=zoom]').onclick = () => { selectDistrict(d.name, true); showMap(); };
  box.querySelector('[data-a=filter]').onclick = () => {
    if (!isFiltered) showMap();
    setDistrictFilter(isFiltered ? null : districts.find(x => x.properties.name === d.name).properties);
  };
}

// "Tüm kayıtlar": seçili filtrelerle her ilçenin API'deki toplamı
const fullKey = () => JSON.stringify([currentOpts(), state.sources.inat, state.sources.gbif]);

async function computeFull() {
  const key = fullKey();
  if (fullCache.has(key)) { refreshDistricts(); setFullNote(); return; }
  const run = ++fullRun;
  const opts = currentOpts();
  const { inat: useINat, gbif: useGBIF } = state.sources;
  const res = Object.fromEntries(districts.map(f => [f.properties.name, { obs: 0, species: null, inatObs: null, gbifObs: null }]));
  refreshDistricts();
  try {
    if (useGBIF) {
      setNote('dist-note', t('GBIF ilçe sayıları alınıyor…'));
      const facet = async extra => {
        const p = gbifParams(opts, GBIF_GADM);
        p.set('limit', 0); p.set('facet', 'gadmLevel2Gid'); p.set('facetLimit', 100);
        if (extra) p.set('datasetKey', extra);
        const j = await getJSON(`https://api.gbif.org/v1/occurrence/search?${p}`);
        return Object.fromEntries((j.facets[0]?.counts || []).map(c => [c.name, c.count]));
      };
      const [all, inatCopy] = await Promise.all([facet(), facet(GBIF_INAT_DATASET)]);
      for (const f of districts) {
        const n = Math.max(0, (all[f.properties.gadm] || 0) - (inatCopy[f.properties.gadm] || 0));
        res[f.properties.name].gbifObs = n;
        res[f.properties.name].obs += n;
      }
    }
    if (useINat) {
      let i = 0;
      for (const f of districts) {
        if (run !== fullRun) return;
        setNote('dist-note', t('iNaturalist ilçe sayımları: {i}/{n} ({name})…', { i, n: districts.length, name: f.properties.name }));
        const p = inatParams(opts, f.properties.inat);
        p.set('per_page', 0);
        const [o, s] = await Promise.all([
          getJSON(`${INAT}/observations?${p}`),
          getJSON(`${INAT}/observations/species_counts?${p}`),
        ]);
        const d = res[f.properties.name];
        d.inatObs = o.total_results;
        d.obs += o.total_results;
        d.species = s.total_results;
        i++;
      }
    }
    if (run !== fullRun) return;
    fullCache.set(key, res);
    if (distMode === 'full') { refreshDistricts(); setFullNote(); }
  } catch (e) {
    console.error(e);
    if (run === fullRun) setNote('dist-note', t('İlçe sayımları alınamadı: ') + e.message, 'err');
  }
}
function setFullNote() {
  const parts = [state.sources.inat && 'iNaturalist', state.sources.gbif && 'GBIF'].filter(Boolean);
  setNote('dist-note', parts.length
    ? t('{src} içindeki tüm kayıtlar (seçili filtrelerle).', { src: parts.join(' + ') }) + (state.sources.inat ? t(" Tür sayısı iNaturalist'ten.") : '')
    : t('Açık veri kaynakları kapalı.'));
}

document.querySelectorAll('#dist-mode button').forEach(b => b.onclick = () => {
  pressOne(document.querySelectorAll('#dist-mode button'), b);
  distMode = b.dataset.m;
  fullRun++;
  if (distMode === 'full') computeFull(); else refreshDistricts();
});
$('dist-metric').onchange = () => { styleDistricts(); renderDistrictTable(); renderDistrictDetail(); };
document.querySelectorAll('#dist-table th[data-k]').forEach(th => {
  th.tabIndex = 0;
  th.title = t('Bu sütuna göre sırala');
  th.onclick = () => { $('dist-metric').value = th.dataset.k; $('dist-metric').onchange(); };
  th.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); th.onclick(); } };
});
$('dist-show').onchange = e => {
  if (!districtLayer) return;
  if (e.target.checked) { districtLayer.addTo(map); legend.addTo(map); styleDistricts(); }
  else { map.removeLayer(districtLayer); legend.remove(); }
};
$('exp-dist').onclick = () => {
  const rows = sortedDistricts();
  if (!rows.length) return;
  download('izmir-ilce-istatistikleri.csv', toCSV(
    ['ilce', 'alan_km2', 'gozlem', 'tur', 'gozlem_km2', 'topluluk_gozlem', 'inaturalist_gozlem', 'gbif_diger_gozlem', 'kaynak'],
    rows.map(d => [d.name, d.area, d.obs, d.species, d.density?.toFixed(2), d.community, d.inat, d.gbif,
      distMode === 'full' ? 'tum_kayitlar' : 'haritadaki_kayitlar'])), 'text/csv;charset=utf-8');
};


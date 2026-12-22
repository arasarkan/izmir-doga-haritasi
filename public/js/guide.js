// Bugün sekmesi ve tür çekmecesi.
'use strict';

// Konumlar yaklaşık; tür sayıları iNaturalist'ten canlı gelir.
const SPOTS = [
  { name: 'İzmir Kuş Cenneti (Gediz Deltası)', where: 'Çiğli', note: 'Flamingolar ve su kuşları, tuzla ve sazlıklar', lat: 38.53, lng: 26.90, r: 7 },
  { name: 'Karagöl ve Yamanlar Dağı', where: 'Karşıyaka', note: 'Çam ormanıyla çevrili dağ gölü', lat: 38.553, lng: 27.157, r: 3 },
  { name: 'Homeros Vadisi', where: 'Bornova', note: 'Şehre yakın dere vadisi ve orman yolları', lat: 38.49, lng: 27.25, r: 2.5 },
  { name: 'Nif Dağı', where: 'Kemalpaşa', note: 'Kente yakın dağ ormanları', lat: 38.40, lng: 27.38, r: 7 },
  { name: 'Küçük Menderes Deltası ve Efes', where: 'Selçuk', note: 'Lagünler, sazlıklar ve antik kent çevresi', lat: 37.95, lng: 27.30, r: 7 },
  { name: 'Sığacık ve Doğanbey', where: 'Seferihisar', note: 'Kıyı, lagün ve zeytinlikler', lat: 38.10, lng: 26.86, r: 6 },
  { name: 'Karaburun Yarımadası', where: 'Karaburun', note: 'Kayalık kıyılar ve makilik yamaçlar', lat: 38.60, lng: 26.48, r: 14 },
  { name: 'Bozdağlar', where: 'Ödemiş', note: 'Yüksek dağ çayırları ve ormanlar', lat: 38.33, lng: 28.08, r: 10 },
];
SPOTS.forEach(s => { s.name = t(s.name); s.note = t(s.note); });

const now = new Date();
const MONTH = now.getMonth() + 1;
const MONTH_NAME = MONTHS[MONTH - 1];
const MONTH_LOC = MONTHS_LOC[MONTH - 1];
let seasonGroup = '';
let seasonItems = [];
let seasonShown = 0;
let seasonScope = null; // null = İzmir geneli, { lat, lng, r } = yakınım
let threatened = new Set();
const guideLayer = L.layerGroup().addTo(map);

function introducedOf(t) { return t.establishment_means?.establishment_means === 'introduced'; }
function renderHeader() {
  const day = now.toLocaleDateString(LOCALE, { weekday: 'long' });
  $('today-date').textContent = `${now.getDate()} ${MONTH_NAME} · ${day}`;
  $('today-title').textContent = t("{m} İzmir'de neler var?", { m: MONTH_LOC });
}
async function loadPulse() {
  const d1 = daysAgoISO(7);
  const pulse = $('today-pulse');
  pulse.innerHTML = '<div class="pulse skeleton" style="height:52px"></div>'.repeat(3);
  try {
    const base = `place_id=${INAT_PLACE_ID}&d1=${d1}&verifiable=true&locale=${LANG}`;
    const [obs, sp] = await Promise.all([
      getJSON(`${INAT}/observations?${base}&photos=true&per_page=16&order_by=observed_on`, { priority: 'low' }),
      getJSON(`${INAT}/observations/species_counts?${base}&per_page=0`, { priority: 'low' }),
    ]);
    const monthCommunity = state.community.filter(c => c.date?.slice(0, 7) === todayISO().slice(0, 7)).length;
    pulse.innerHTML = [
      [obs.total_results, t('gözlem, son 7 gün', { n: obs.total_results })],
      [sp.total_results, t('tür, son 7 gün')],
      [monthCommunity, t('topluluk gözlemi bu ay', { n: monthCommunity })],
    ].map(([n, l]) => `<div class="pulse"><b>${fmt(n)}</b><span>${l}</span></div>`).join('');
    const strip = $('recent-strip');
    strip.innerHTML = obs.results.map(o => {
      const t = o.taxon || {};
      const img = o.photos?.[0]?.url;
      return `<a href="https://www.inaturalist.org/observations/${o.id}" target="_blank" rel="noopener" title="${esc(fmtDate(o.observed_on))}">
        <img src="${esc(img)}" alt="" loading="lazy" /><span>${esc(t.preferred_common_name || t.name || window.t('Bilinmiyor'))}</span></a>`;
    }).join('') || `<div class="empty">${t('Son 7 günde fotoğraflı gözlem yok.')}</div>`;
  } catch (e) {
    console.error(e);
    pulse.innerHTML = '';
    $('recent-strip').innerHTML = `<div class="empty">${t('Son gözlemler alınamadı.')}</div>`;
  }
}
async function loadSeason() {
  const list = $('season-list');
  list.innerHTML = '<div class="skeleton" style="height:170px"></div>'.repeat(4);
  $('season-more').hidden = true;
  const p = new URLSearchParams({ month: MONTH, verifiable: 'true', locale: LANG, per_page: 80 });
  if (seasonScope) { p.set('lat', seasonScope.lat); p.set('lng', seasonScope.lng); p.set('radius', seasonScope.r); }
  else { p.set('place_id', INAT_PLACE_ID); p.set('quality_grade', 'research'); }
  if (seasonGroup) p.set('iconic_taxa', seasonGroup);
  try {
    const j = await getJSON(`${INAT}/observations/species_counts?${p}`);
    seasonItems = j.results.filter(r => !DOMESTIC.has(r.taxon.name));
    seasonShown = 0;
    list.innerHTML = '';
    if (!seasonItems.length) { list.innerHTML = `<div class="empty">${t('Bu ay için kayıt bulunamadı.')}</div>`; return; }
    if (!seasonScope && !seasonGroup) writeLede(seasonItems);
    showMoreSeason();
  } catch (e) {
    console.error(e);
    list.innerHTML = `<div class="empty">${t('Tür listesi alınamadı. İnternet bağlantını kontrol et.')}</div>`;
  }
}

function writeLede(items) {
  const names = items.slice(0, 3).map(r => r.taxon.preferred_common_name || r.taxon.name);
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} ${t('ve')} ${names.at(-1)}` : names[0];
  $('today-lede').innerHTML = t("Geçmiş yılların {m} gözlemlerine göre İzmir'de bu ay en sık <b>{list}</b> görülüyor. Bir türe dokun: ne zaman ve nerede görüleceğini göster.", { m: MONTH_NAME, list: esc(list) });
}

function showMoreSeason() {
  const list = $('season-list');
  const max = seasonItems[0]?.count || 1;
  const batch = seasonItems.slice(seasonShown, seasonShown + 8);
  batch.forEach((r, i) => {
    const t = r.taxon;
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'sp-card';
    card.style.animationDelay = `${i * 45}ms`;
    const badge = threatened.has(t.id) ? `<span class="badge threat">${window.t('Koruma altında')}</span>`
      : introducedOf(t) ? `<span class="badge intro">${window.t('Yabancı tür')}</span>` : '';
    card.innerHTML = `${badge}<img src="${esc(t.default_photo?.medium_url || t.default_photo?.square_url || '')}" alt="" loading="lazy" />
      <div class="body">
        <div class="cn">${esc(t.preferred_common_name || t.name)}</div>
        <div class="sn">${esc(t.name)}</div>
        <div class="meter"><i style="width:${Math.max(6, r.count / max * 100)}%"></i></div>
        <div class="freq">${window.t('{m} {n} gözlem', { m: MONTH_LOC, n: fmt(r.count) })}</div>
      </div>`;
    card.setAttribute('aria-label', window.t('{name}, {m} {n} gözlem. Ayrıntılar', { name: t.preferred_common_name || t.name, m: MONTH_LOC, n: fmt(r.count) }));
    card.onclick = () => openSpecies(t);
    list.appendChild(card);
  });
  seasonShown += batch.length;
  $('season-more').hidden = seasonShown >= seasonItems.length;
}

async function loadThreatened() {
  try {
    const j = await getJSON(`${INAT}/observations/species_counts?place_id=${INAT_PLACE_ID}&threatened=true&per_page=200`, { priority: 'low' });
    threatened = new Set(j.results.map(r => r.taxon.id));
  } catch { /* rozetsiz devam */ }
}
$('near-me').onclick = () => {
  if (seasonScope) {
    seasonScope = null;
    guideLayer.clearLayers();
    $('near-me').querySelector('span').textContent = t('Yakınımda ne var?');
    setNote('near-note', '');
    loadSeason();
    return;
  }
  if (!navigator.geolocation) return setNote('near-note', t('Tarayıcın konum paylaşımını desteklemiyor.'), 'err');
  setNote('near-note', t('Konum alınıyor…'));
  navigator.geolocation.getCurrentPosition(pos => {
    const { latitude: lat, longitude: lng } = pos.coords;
    seasonScope = { lat, lng, r: 5 };
    guideLayer.clearLayers();
    L.circle([lat, lng], { radius: 5000, color: '#e3a52b', weight: 2, fillColor: '#e3a52b', fillOpacity: .08, dashArray: '4 6' }).addTo(guideLayer);
    L.circleMarker([lat, lng], { radius: 7, color: '#fff', weight: 2.5, fillColor: '#e3a52b', fillOpacity: 1 }).addTo(guideLayer);
    map.flyTo([lat, lng], 12, { duration: 1 });
    setNote('near-note', t('5 km çevrende, geçmiş yılların {m} gözlemleri gösteriliyor.', { m: MONTH_NAME }), 'ok');
    $('near-me').querySelector('span').textContent = t('İzmir geneline dön');
    loadSeason();
  }, err => setNote('near-note', t(err.code === 1 ? 'Konum izni verilmedi.' : 'Konum alınamadı.'), 'err'),
  { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 });
};
function renderSpots() {
  const box = $('spots');
  box.innerHTML = '';
  SPOTS.forEach(s => {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'spot';
    el.innerHTML = `<div class="sp-n" aria-hidden="true"><b>·</b><span>${t('tür')}</span></div>
      <div class="sp-t"><strong>${esc(s.name)}</strong><small>${esc(s.where)} · ${esc(s.note)}</small><div class="thumbs"></div></div>`;
    el.onclick = () => focusSpot(s);
    box.appendChild(el);
    s._el = el;
  });
  // Liste görünür olunca sayımları sırayla çek
  const io = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting) {
      io.unobserve(e.target);
      const s = SPOTS.find(x => x._el === e.target);
      loadSpot(s);
    }
  }, { root: document.querySelector('.tab-body') });
  SPOTS.forEach(s => io.observe(s._el));
}

async function loadSpot(s) {
  try {
    const j = await getJSON(`${INAT}/observations/species_counts?lat=${s.lat}&lng=${s.lng}&radius=${s.r}&month=${MONTH}&verifiable=true&locale=${LANG}&per_page=6`, { priority: 'low' });
    s.total = j.total_results;
    s.top = j.results.filter(r => !DOMESTIC.has(r.taxon.name)).slice(0, 4);
    s._el.querySelector('.sp-n b').textContent = fmt(s.total);
    s._el.setAttribute('aria-label', t('{name}, {where}. Bu ay {n} tür gözlenmiş. Haritada göster.', { name: s.name, where: s.where, n: fmt(s.total) }));
    s._el.querySelector('.thumbs').innerHTML = s.top.map(r =>
      `<img src="${esc(r.taxon.default_photo?.square_url || '')}" alt="" title="${esc(r.taxon.preferred_common_name || r.taxon.name)}" />`).join('');
  } catch {
    s._el.querySelector('.sp-n b').textContent = '?';
  }
}

function focusSpot(s) {
  showMap();
  guideLayer.clearLayers();
  const c = L.circle([s.lat, s.lng], { radius: s.r * 1000, color: '#2c5a37', weight: 2, fillColor: '#5f8a3a', fillOpacity: .1, dashArray: '3 6' }).addTo(guideLayer);
  const tops = (s.top || []).map(r => `<li>${esc(r.taxon.preferred_common_name || r.taxon.name)} <span style="color:var(--ink-3)">${r.count}</span></li>`).join('');
  c.bindPopup(`<div class="pop"><div class="cn">${esc(s.name)}</div><div class="meta">${esc(s.note)}</div>
    ${s.total != null ? `<div class="meta">${t('<b>{n}</b> tür, geçmiş yılların {m} aylarında', { n: fmt(s.total), m: MONTH_NAME })}</div>` : ''}
    ${tops ? `<ul style="margin:6px 0 0;padding-left:16px;font-size:12px">${tops}</ul>` : ''}</div>`).openPopup();
  map.flyToBounds(c.getBounds(), { padding: [40, 40], duration: .9 });
}
const drawer = $('drawer');
let drawerReturn = null;
function closeDrawer() {
  if (drawer.hidden) return;
  drawer.classList.remove('open');
  setTimeout(() => { if (!drawer.classList.contains('open')) drawer.hidden = true; }, 350);
  drawerReturn?.focus?.();
}
$('drawer-close').onclick = closeDrawer;
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeDrawer(); });

async function openSpecies(t) {
  const body = $('drawer-body');
  body.innerHTML = `<img class="dr-hero" src="${esc(t.default_photo?.medium_url || '')}" alt="${esc(t.preferred_common_name || t.name)}" />
    <div class="dr-body"><h2 id="drawer-title">${esc(t.preferred_common_name || t.name)}</h2><div class="sn">${esc(t.name)}</div>
    <div class="skeleton" style="height:120px;margin-top:10px"></div></div>`;
  drawerReturn = document.activeElement;
  drawer.hidden = false;
  requestAnimationFrame(() => drawer.classList.add('open'));
  drawer.scrollTop = 0;
  $('drawer-close').focus();
  try {
    const [tj, hj] = await Promise.all([
      getJSON(`${INAT}/taxa/${t.id}?locale=${LANG}&preferred_place_id=${INAT_PLACE_ID}`, { priority: 'high' }),
      getJSON(`${INAT}/observations/histogram?taxon_id=${t.id}&place_id=${INAT_PLACE_ID}&interval=month_of_year&date_field=observed&verifiable=true`, { priority: 'high' }),
    ]);
    const tx = tj.results[0] || t;
    const hist = hj.results?.month_of_year || {};
    const counts = MONTHS.map((_, i) => hist[i + 1] || 0);
    const max = Math.max(1, ...counts);
    const best = counts.map((c, i) => [c, i]).sort((a, b) => b[0] - a[0]).filter(([c]) => c > 0).slice(0, 3).map(([, i]) => i);
    const photo = tx.default_photo;
    const summary = (tx.wikipedia_summary || '').replace(/<[^>]+>/g, '').trim();
    const g = groupOf(tx.iconic_taxon_name);
    const tags = [`<span>${esc(g.tr)}</span>`];
    if (threatened.has(tx.id)) tags.push(`<span class="threat">${window.t('Koruma altında')}</span>`);
    if (introducedOf(t) || introducedOf(tx)) tags.push(`<span class="intro">${window.t('Yabancı tür')}</span>`);
    const total = counts.reduce((a, b) => a + b, 0);
    body.innerHTML = `
      <img class="dr-hero" src="${esc(photo?.medium_url || t.default_photo?.medium_url || '')}" alt="${esc(tx.preferred_common_name || tx.name)}" />
      <div class="dr-body">
        <h2 id="drawer-title">${esc(tx.preferred_common_name || tx.name)}</h2>
        <div class="sn">${esc(tx.name)}</div>
        <div class="tags">${tags.join('')}</div>
        ${summary ? `<p>${esc(summary.length > 420 ? summary.slice(0, 420).replace(/\s\S*$/, '') + '…' : summary)}</p>` : ''}
        <h3 class="sec-title" style="margin-top:14px">${window.t('Ne zaman görülür?')} <span class="muted">${window.t('İzmir, {n} gözlem', { n: fmt(total) })}</span></h3>
        <div class="months" role="img" aria-label="${window.t('Aylara göre gözlem: ')}${counts.map((c, i) => `${MONTHS[i]} ${c}`).join(', ')}">${counts.map((c, i) => `<div class="${i === MONTH - 1 ? 'now' : best.includes(i) ? 'best' : ''}">
          <i style="height:${c / max * 100}%;animation-delay:${i * 30}ms" title="${MONTHS[i]}: ${c}"></i><span>${MONTHS_SHORT[i]}</span></div>`).join('')}</div>
        <p style="margin-top:8px">${best.length ? window.t('En çok <b>{m}</b> aylarında görülüyor.', { m: best.sort((a, b) => a - b).map(i => MONTHS[i]).join(', ') }) : window.t("İzmir'de henüz kaydı yok.")}
          ${counts[MONTH - 1] ? window.t(' Bu ay şansın {x}.', { x: window.t(counts[MONTH - 1] / max > .5 ? 'yüksek' : counts[MONTH - 1] / max > .2 ? 'orta' : 'düşük') }) : ''}</p>
        <div class="dr-actions">
          <button class="btn btn-primary" id="dr-map">${window.t('Haritada nerede?')}</button>
          <a class="btn btn-ghost" href="https://www.inaturalist.org/taxa/${tx.id}" target="_blank" rel="noopener">iNaturalist ↗</a>
        </div>
        ${photo?.attribution ? `<p class="attr">${window.t('Fotoğraf: ')}${esc(photo.attribution)}</p>` : ''}
      </div>`;
    $('dr-map').onclick = () => {
      closeDrawer();
      setTaxon({ id: tx.id, name: tx.name, common: tx.preferred_common_name });
      switchTab('explore');
      if (isMobile.matches) showMap();
    };
  } catch (e) {
    console.error(e);
    body.querySelector('.skeleton')?.replaceWith(Object.assign(document.createElement('p'), { textContent: window.t('Ayrıntılar alınamadı.') }));
  }
}
function initGuide() {
  renderHeader();
  groupChips($('season-groups'), {
    groups: GROUPS.filter(g => ['Aves', 'Plantae', 'Insecta', 'Mammalia', 'Reptilia', 'Fungi', 'Mollusca'].includes(g.id)),
    onChange: id => { seasonGroup = id; loadSeason(); },
  });
  $('season-more').onclick = showMoreSeason;
  renderSpots();
  // Koruma listesi rozetler için önce gelsin, sonra liste
  loadThreatened().then(loadSeason);
  loadPulse();
}

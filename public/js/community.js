// Topluluk gözlemleri ve katkı formu.
'use strict';

const communityLayer = L.layerGroup();
let communityOnline = true;
let picking = false;
let pickMarker = null;
let picked = null;        // { lat, lng }
let pickedTaxon = null;   // { id, name, common }
let photoData = '';       // küçültülmüş JPEG (data URL)
let contribGroup = '';
let formToken = '';
let moderationOn = true;
state.modQueue = [];      // takım: onay bekleyen / gizlenen kayıtlar
state.mine = JSON.parse(localStorage.getItem('myPending') || '[]'); // kendi onay bekleyen gönderilerim
const reported = new Set(JSON.parse(localStorage.getItem('reported') || '[]'));
const saveMine = () => localStorage.setItem('myPending', JSON.stringify(state.mine));

function communityRecord(c) {
  return { ...c, source: 'Topluluk', quality: 'topluluk', photo: c.photo || '', thumb: c.photo || '', url: '' };
}

const leafIcon = (cls = '', label = t('Topluluk gözlemi')) => L.divIcon({
  className: 'c-marker ' + cls, html: `<div role="img" aria-label="${esc(label)}"></div>`,
  iconSize: [30, 30], iconAnchor: [15, 28], popupAnchor: [0, -26],
});

function communityMarker(c, fresh = false) {
  const pending = c.status && c.status !== 'approved';
  const label = `${c.common || c.sci || t('Topluluk gözlemi')}${pending ? t(', onay bekliyor') : ''}`;
  const m = L.marker([c.lat, c.lng], {
    icon: leafIcon([fresh && 'fresh', pending && 'pending'].filter(Boolean).join(' '), label),
    riseOnHover: true, zIndexOffset: 500, keyboard: true, title: label, alt: label,
  });
  m.bindPopup(() => popupHTML(communityRecord(c)), { maxWidth: 250 });
  m._cid = c.id;
  return m;
}

function renderCommunity() {
  communityLayer.clearLayers();
  for (const c of state.community) communityLayer.addLayer(communityMarker(c));
  // Onay bekleyen kendi gönderilerim yalnızca bu tarayıcıda görünür
  const shown = new Set(state.community.map(c => c.id));
  for (const c of [...state.mine, ...state.modQueue]) {
    if (shown.has(c.id)) continue;
    shown.add(c.id);
    communityLayer.addLayer(communityMarker(c));
  }
  $('community-count').textContent = state.community.length ? fmt(state.community.length) : '';
  renderMapInfo();
}

function toggleCommunityLayer() {
  if (state.sources.community) communityLayer.addTo(map);
  else map.removeLayer(communityLayer);
}

async function loadCommunity() {
  try {
    const all = await api('/api/community');
    state.community = all.filter(r => !r.status || r.status === 'approved');
    state.modQueue = all.filter(r => r.status && r.status !== 'approved');
    communityOnline = true;
    // Kendi bekleyenlerimin durumunu sor; onaylanan ya da silinenleri listeden çıkar
    if (state.mine.length) {
      const st = await api(`/api/community/status?ids=${state.mine.map(r => r.id).join(',')}`).catch(() => ({}));
      state.mine = state.mine.filter(r => st[r.id] === 'pending');
      saveMine();
    }
  } catch {
    state.community = [];
    communityOnline = false;
    setNote('c-status', t('Topluluk sunucusuna ulaşılamadı. Site "node server.js" ile çalışıyor olmalı.'), 'err');
  }
  renderCommunity();
  toggleCommunityLayer();
  renderModQueue();
}

map.on('popupopen', e => {
  const el = e.popup.getElement();
  el?.querySelector('[data-del]')?.addEventListener('click', ev => removeCommunity(ev.currentTarget.dataset.del));
  el?.querySelector('[data-approve]')?.addEventListener('click', ev => approveCommunity(ev.currentTarget.dataset.approve));
  el?.querySelector('[data-report]')?.addEventListener('click', async ev => {
    const btn = ev.currentTarget, id = btn.dataset.report;
    if (!confirm(t('Bu gözlemi uygunsuz ya da sahte olarak bildirmek istiyor musun?'))) return;
    try {
      await api(`/api/community/${id}/report`, { method: 'POST' });
      reported.add(id);
      localStorage.setItem('reported', JSON.stringify([...reported]));
      btn.textContent = t('Bildirildi, teşekkürler');
      btn.disabled = true;
    } catch (err) { alert(t('Bildirilemedi: ') + err.message); }
  });
});

async function removeCommunity(id) {
  if (!confirm(t('Bu topluluk gözlemi kalıcı olarak silinsin mi? Fotoğrafı da silinir.'))) return;
  try {
    await api(`/api/community/${id}`, { method: 'DELETE' });
    state.community = state.community.filter(c => c.id !== id);
    state.modQueue = state.modQueue.filter(c => c.id !== id);
    map.closePopup();
    renderCommunity(); refreshDistricts(); renderImpact(); renderModQueue();
  } catch (err) { alert(t('Silinemedi: ') + err.message); }
}
async function approveCommunity(id) {
  try {
    const rec = await api(`/api/community/${id}/approve`, { method: 'POST' });
    state.modQueue = state.modQueue.filter(c => c.id !== id);
    state.community.push(rec);
    map.closePopup();
    renderCommunity(); refreshDistricts(); renderImpact(); renderModQueue();
  } catch (err) { alert(t('Onaylanamadı: ') + err.message); }
}
function setPicked(lat, lng) {
  picked = { lat: +lat.toFixed(5), lng: +lng.toFixed(5) };
  if (!pickMarker) {
    pickMarker = L.marker([lat, lng], { icon: leafIcon('pick-marker fresh', t('Seçilen konum')), draggable: true, zIndexOffset: 1000 }).addTo(map);
    pickMarker.on('dragend', () => { const p = pickMarker.getLatLng(); setPicked(p.lat, p.lng); });
  } else pickMarker.setLatLng([lat, lng]);
  const d = findDistrict(lat, lng);
  if (!d) picked = null; // İzmir dışı nokta seçili kalmasın
  setNote('c-loc', d ? t(isMobile.matches ? 'Seçildi: {d}. Değiştirmek için yeniden seç.' : 'Seçildi: {d}. Yanlışsa işareti sürükle.', { d: d.properties.name }) : t('Bu nokta İzmir sınırları dışında. Lütfen İzmir içinde bir yer seç.'), d ? 'ok' : 'err');
}

function stopPicking() {
  picking = false;
  $('pick-hint').hidden = true;
  $('map-wrap').classList.remove('picking');
  document.removeEventListener('keydown', pickKeys);
}
function pickKeys(e) {
  if (e.key === 'Enter' && !e.target.closest('input, textarea, select, button')) {
    e.preventDefault();
    const c = map.getCenter();
    setPicked(c.lat, c.lng);
    endPick();
  } else if (e.key === 'Escape') endPick();
}
function endPick() {
  showPanel();
  $('c-pick').focus();
}
$('c-pick').onclick = () => {
  showMap();
  map.closePopup();
  picking = true;
  $('pick-hint').hidden = false;
  $('map-wrap').classList.add('picking');
  document.addEventListener('keydown', pickKeys);
  $('map').focus();
};
$('pick-cancel').onclick = endPick;
$('pick-ok').onclick = () => {
  const c = map.getCenter();
  setPicked(c.lat, c.lng);
  endPick();
};
map.on('click', e => {
  if (!picking) return;
  setPicked(e.latlng.lat, e.latlng.lng);
  endPick();
});
$('c-gps').onclick = () => {
  if (!navigator.geolocation) return setNote('c-loc', t('Tarayıcın konum paylaşımını desteklemiyor.'), 'err');
  setNote('c-loc', t('Konum alınıyor…'));
  navigator.geolocation.getCurrentPosition(p => {
    setPicked(p.coords.latitude, p.coords.longitude);
    map.flyTo([p.coords.latitude, p.coords.longitude], 15, { duration: .8 });
  }, err => setNote('c-loc', t(err.code === 1 ? 'Konum izni verilmedi. Haritadan seçebilirsin.' : 'Konum alınamadı.'), 'err'),
  { enableHighAccuracy: true, timeout: 15000 });
};
$('c-photo').onchange = async e => {
  const file = e.target.files[0];
  if (!file) return;
  if (!file.type.startsWith('image/')) return setNote('c-status', t('Lütfen bir fotoğraf seç.'), 'err');
  try {
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => createImageBitmap(file));
    const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    photoData = c.toDataURL('image/jpeg', .82);
    const img = $('c-preview');
    img.src = photoData;
    img.alt = t('Seçilen fotoğrafın önizlemesi');
    img.hidden = false;
    $('photo-drop').classList.add('has');
    $('photo-label').textContent = t('Fotoğrafı değiştir');
  } catch {
    setNote('c-status', t('Fotoğraf okunamadı; başka bir dosya dene.'), 'err');
  }
};
groupChips($('c-groups'), { all: t('Bilmiyorum'), groups: [...GROUPS, OTHER], onChange: id => { contribGroup = id; } });
taxonAutocomplete($('c-taxon'), $('c-suggest'), t => {
  pickedTaxon = { id: t.id, name: t.name, common: t.preferred_common_name || '' };
  $('c-taxon').value = t.preferred_common_name ? `${t.preferred_common_name} (${t.name})` : t.name;
  const g = groupById[t.iconic_taxon_name] ? t.iconic_taxon_name : 'Other';
  $('c-groups').querySelector(`[data-id="${g}"]`)?.click();
});
$('c-taxon').addEventListener('input', () => { pickedTaxon = null; });

$('c-date').value = todayISO();
$('c-date').max = todayISO();
$('c-name').value = localStorage.getItem('contribName') || '';
$('c-school').value = localStorage.getItem('contribSchool') || '';
async function fetchFormToken() {
  try {
    const j = await api('/api/form-token');
    formToken = j.token;
    moderationOn = j.moderation;
    $('c-moderation').hidden = !moderationOn;
  } catch { formToken = ''; }
}

$('contrib-form').onsubmit = async e => {
  e.preventDefault();
  if (!communityOnline) return setNote('c-status', t('Topluluk sunucusuna ulaşılamıyor.'), 'err');
  const typed = $('c-taxon').value.trim();
  if (!photoData && !typed) { setNote('c-status', t('1. adım eksik: bir fotoğraf ya da tür adı ekle.'), 'err'); return $('c-photo').focus(); }
  if (!picked) { setNote('c-status', t('2. adım eksik: gözlemin yerini seç.'), 'err'); return $('c-pick').focus(); }
  if (!formToken) await fetchFormToken();
  const btn = $('c-submit');
  btn.disabled = true;
  setNote('c-status', t('Gönderiliyor…'));
  const body = () => JSON.stringify({
    token: formToken, website: $('c-website').value,
    lat: picked.lat, lng: picked.lng,
    sci: pickedTaxon?.name || '', common: pickedTaxon?.common || (pickedTaxon ? '' : typed),
    taxonId: pickedTaxon?.id ?? null, group: contribGroup || 'Other',
    date: $('c-date').value, note: $('c-note').value,
    observer: $('c-name').value, school: $('c-school').value, photo: photoData,
  });
  try {
    let rec;
    try { rec = await api('/api/community', { method: 'POST', body: body() }); }
    catch (err) {
      // Anahtar süresi dolduysa ya da form çok hızlı doldurulduysa: yeni anahtar alıp bir kez daha dene
      if (!err.retry) throw err;
      await fetchFormToken();
      await sleep(4200);
      rec = await api('/api/community', { method: 'POST', body: body() });
    }
    localStorage.setItem('contribName', $('c-name').value);
    localStorage.setItem('contribSchool', $('c-school').value);
    const pending = rec.status === 'pending';
    if (pending) { state.mine.push(rec); saveMine(); } else state.community.push(rec);
    const m = communityMarker(rec, true);
    if (state.sources.community) communityLayer.addLayer(m);
    $('community-count').textContent = state.community.length ? fmt(state.community.length) : '';
    const r = btn.getBoundingClientRect();
    leafBurst(r.left + r.width / 2, r.top + r.height / 2);
    resetContrib();
    setNote('c-status', pending
      ? t('Teşekkürler! Gözlemin alındı ({d}). Takım kontrol ettikten sonra herkes görecek; o zamana kadar haritada yalnızca sana görünür.', { d: rec.district })
      : t('Teşekkürler! Gözlemin haritaya eklendi ({d}).', { d: rec.district }), 'ok');
    if (isMobile.matches) {
      const see = Object.assign(document.createElement('button'), { type: 'button', className: 'btn btn-soft wide', textContent: t('Haritada göster') });
      see.onclick = showMap;
      $('c-status').append(see);
    }
    map.flyTo([rec.lat, rec.lng], Math.max(map.getZoom(), 13), { duration: .8 });
    setTimeout(() => m.openPopup(), 900);
    refreshDistricts();
    renderImpact();
    renderMapInfo();
  } catch (err) {
    setNote('c-status', t('Gönderilemedi: ') + err.message, 'err');
  } finally {
    btn.disabled = false;
    formToken = '';
    fetchFormToken();
  }
};

function resetContrib() {
  photoData = '';
  picked = null;
  pickedTaxon = null;
  if (pickMarker) { map.removeLayer(pickMarker); pickMarker = null; }
  $('c-photo').value = '';
  $('c-preview').hidden = true;
  $('photo-drop').classList.remove('has');
  $('photo-label').textContent = t('Fotoğraf ekle');
  $('c-taxon').value = '';
  $('c-note').value = '';
  $('c-date').value = todayISO();
  $('c-groups').querySelector('[data-id=""]')?.click();
  setNote('c-loc', t('Henüz seçilmedi'));
}

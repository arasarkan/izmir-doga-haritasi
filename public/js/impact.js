// Etki sekmesi ve takım paneli.
'use strict';

state.events = [];
state.isAdmin = false;

function impactSummary() {
  const c = state.community;
  const people = new Set(c.map(r => r.observer).filter(n => n && n !== 'Anonim'));
  const schools = new Map();
  for (const r of c) if (r.school) schools.set(r.school, (schools.get(r.school) || 0) + 1);
  const species = new Set(c.map(r => (r.sci || r.common || '').toLocaleLowerCase('tr')).filter(Boolean));
  const dists = new Set(c.map(r => r.district).filter(Boolean));
  const participants = state.events.reduce((s, e) => s + (e.participants || 0), 0);
  return { obs: c.length, people: people.size, schools, species: species.size, districts: dists.size, events: state.events.length, participants };
}

function renderImpact() {
  const s = impactSummary();
  $('impact-stats').innerHTML = [
    [s.obs, t('topluluk gözlemi', { n: s.obs })], [s.people, t('katkı veren kişi', { n: s.people })], [s.species, t('farklı tür')],
    [`${s.districts}/${districts.length || 28}`, t('ilçeye ulaştı', { n: s.districts })], [s.events, t('etkinlik', { n: s.events })], [s.participants, t('katılımcı', { n: s.participants })],
  ].map(([n, l]) => `<div class="stat"><b>${typeof n === 'number' ? fmt(n) : n}</b><span>${l}</span></div>`).join('');

  // Son 12 ay: katkının yapıldığı aya göre
  const months = [];
  const d = new Date();
  d.setDate(1);
  for (let i = 11; i >= 0; i--) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
    months.push({ key: `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`, label: MONTHS_SHORT[m.getMonth()], n: 0 });
  }
  for (const r of state.community) {
    const mo = months.find(m => m.key === (r.created || r.date || '').slice(0, 7));
    if (mo) mo.n++;
  }
  const max = Math.max(1, ...months.map(m => m.n));
  $('impact-chart').innerHTML = months.map((m, i) => `<div class="bar${i === 11 ? ' now' : ''}" title="${m.key}: ${m.n}">
      ${m.n ? `<b>${m.n}</b>` : ''}<i style="height:${m.n / max * 82}%;animation-delay:${i * 35}ms"></i></div>`).join('')
    + '';
  let x = $('impact-chart').nextElementSibling;
  if (!x?.classList.contains('bars-x')) {
    x = document.createElement('div');
    x.className = 'bars-x';
    $('impact-chart').after(x);
  }
  x.innerHTML = months.map(m => `<span>${m.label}</span>`).join('');

  const top = [...s.schools].sort((a, b) => b[1] - a[1]).slice(0, 8);
  $('impact-schools').innerHTML = top.length
    ? top.map(([n, c]) => `<li><span>${esc(n)}</span><b>${fmt(c)}</b></li>`).join('')
    : `<li class="empty">${t('Henüz okul ya da kulüp adıyla katkı yok.')}</li>`;

  const ev = [...state.events].sort((a, b) => b.date.localeCompare(a.date));
  $('events').innerHTML = ev.length ? ev.map(e => `<li>
      <div class="ev-d">${esc(fmtDate(e.date))}${e.kind ? ' · ' + esc(e.kind) : ''}${state.isAdmin ? ` <button class="ev-x" data-ev="${esc(e.id)}">${t('sil')}</button>` : ''}</div>
      <div class="ev-t">${esc(e.title)}</div>
      <div class="ev-m">${[e.place, e.participants ? t('{n} katılımcı', { n: fmt(e.participants) }) : ''].filter(Boolean).map(esc).join(' · ')}</div>
      ${e.note ? `<div class="ev-m">${esc(e.note)}</div>` : ''}
    </li>`).join('') : `<li class="empty">${t('Henüz etkinlik eklenmedi.')}</li>`;
  document.querySelectorAll('[data-ev]').forEach(b => b.onclick = async () => {
    if (!confirm(t('Etkinlik silinsin mi?'))) return;
    try {
      await api(`/api/events/${b.dataset.ev}`, { method: 'DELETE' });
      state.events = state.events.filter(e => e.id !== b.dataset.ev);
      renderImpact();
    } catch (err) { alert(t('Silinemedi: ') + err.message); }
  });
}

async function loadEvents() {
  try { state.events = await api('/api/events'); } catch { state.events = []; }
  renderImpact();
}
async function checkAdmin(token) {
  if (!token) return false;
  try {
    const r = await fetch('/api/admin', { headers: { 'X-Admin-Token': token } });
    return r.ok;
  } catch { return false; }
}
function setAdmin(on) {
  state.isAdmin = on;
  $('team-locked').hidden = on;
  $('team-open').hidden = !on;
  renderImpact();
}

// Onay sırası: bekleyen ve bildirilip gizlenen topluluk gözlemleri
function renderModQueue() {
  const box = $('mod-queue');
  if (!box) return;
  const q = [...state.modQueue].sort((a, b) => (b.reportCount || 0) - (a.reportCount || 0) || a.created.localeCompare(b.created));
  $('mod-count').textContent = q.length ? t('{n} kayıt', { n: q.length }) : '';
  box.innerHTML = q.length ? '' : `<li class="empty">${t('Onay bekleyen gözlem yok.')}</li>`;
  for (const r of q) {
    const li = document.createElement('li');
    li.innerHTML = `${r.photo ? `<img src="${esc(r.photo)}" alt="${esc(t('{name} fotoğrafı', { name: r.common || r.sci || t('Gözlem') }))}" />` : '<div class="no-photo" aria-hidden="true"></div>'}
      <div class="mq-t">
        <strong>${esc(r.common || r.sci || t('Adsız gözlem'))}</strong>
        <small>${esc(r.district)} · ${esc(r.observer === 'Anonim' ? t('Anonim') : r.observer)}${r.school ? ' · ' + esc(r.school) : ''} · ${esc(fmtDate(r.date))}</small>
        ${r.note ? `<small>“${esc(r.note)}”</small>` : ''}
        ${r.status === 'hidden' ? `<small class="warn">${t('{n} kişi bildirdi, gizlendi', { n: r.reportCount })}</small>` : ''}
        <div class="mq-a">
          <button type="button" class="btn btn-primary" data-a="ok">${t('Onayla')}</button>
          <button type="button" class="btn btn-ghost" data-a="show">${t('Haritada')}</button>
          <button type="button" class="btn btn-ghost danger" data-a="del">${t('Sil')}</button>
        </div>
      </div>`;
    li.querySelector('[data-a=ok]').onclick = () => approveCommunity(r.id);
    li.querySelector('[data-a=del]').onclick = () => removeCommunity(r.id);
    li.querySelector('[data-a=show]').onclick = () => {
      showMap();
      map.flyTo([r.lat, r.lng], 15, { duration: .8 });
      setTimeout(() => communityLayer.eachLayer(m => { if (m._cid === r.id) m.openPopup(); }), 900);
    };
    box.appendChild(li);
  }
}
$('admin-login').onclick = async () => {
  const token = $('admin-token').value.trim();
  if (await checkAdmin(token)) {
    state.adminToken = token;
    localStorage.setItem('adminToken', token);
    setAdmin(true);
    await loadCommunity();
  } else setNote('admin-note', t('Anahtar geçersiz (sunucu ADMIN_TOKEN ile başlatılmış olmalı).'), 'err');
};
$('e-date').value = todayISO();
$('event-form').onsubmit = async e => {
  e.preventDefault();
  try {
    const ev = await api('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        title: $('e-title').value, date: $('e-date').value, place: $('e-place').value,
        participants: $('e-count').value, kind: $('e-kind').value, note: $('e-note').value,
      }),
    });
    state.events.push(ev);
    ['e-title', 'e-place', 'e-count', 'e-note'].forEach(id => { $(id).value = ''; });
    renderImpact();
  } catch (err) { alert(t('Kaydedilemedi: ') + err.message); }
};
$('exp-impact').onclick = () => {
  const s = impactSummary();
  const rows = [
    ['ozet', 'topluluk_gozlemi', s.obs, '', ''], ['ozet', 'katki_veren_kisi', s.people, '', ''],
    ['ozet', 'farkli_tur', s.species, '', ''], ['ozet', 'ulasilan_ilce', s.districts, '', ''],
    ['ozet', 'toplam_katilimci', s.participants, '', ''],
    ...[...s.schools].map(([n, c]) => ['okul', n, c, '', '']),
    ...state.events.map(e => ['etkinlik', e.title, e.participants, e.date, [e.kind, e.place, e.note].filter(Boolean).join(' | ')]),
  ];
  download('izmir-doga-etki-raporu.csv', toCSV(['tur', 'ad', 'deger', 'tarih', 'aciklama'], rows), 'text/csv;charset=utf-8');
};

$('admin-logout').onclick = () => {
  state.adminToken = '';
  localStorage.removeItem('adminToken');
  state.modQueue = [];
  setAdmin(false);
  renderCommunity();
  renderModQueue();
};

async function initImpact() {
  if (state.adminToken && await checkAdmin(state.adminToken)) setAdmin(true);
  else if (state.adminToken) { state.adminToken = ''; localStorage.removeItem('adminToken'); }
  await loadEvents();
}

// Quiz sekmesi. Şifre yok; kurtarma kodu localStorage'da ('playerKey') durur.
'use strict';
const HOUSES = {
  flamingo: {
    name: t('Flamingo Hanesi'), motto: t('Tek ayak üstünde bile dimdik.'), color: '#d06a88',
    desc: t("Gediz Deltası'nın pembe kalabalığı. Sosyal, renkli, biraz gürültülü; yalnız kalmayı hiç sevmez."),
  },
  caretta: {
    name: t('Caretta Hanesi'), motto: t('Yavaş ama hep geri döneriz.'), color: '#2b8a84',
    desc: t('Doğduğu kumsala yıllar sonra bile dönen sadık gezginler. Sabırlı, kararlı, yönünü hiç kaybetmez.'),
  },
  fok: {
    name: t('Fok Hanesi'), motto: t('Görünmeyiz ama buradayız.'), color: '#557392',
    desc: t("Karaburun'un mağaralarında saklanan gizemli sakinler. Az konuşur, derin düşünür, en zor soruyu sessizce çözer."),
  },
  zeytin: {
    name: t('Zeytin Hanesi'), motto: t('Bin yıl dayanırız.'), color: '#76843a',
    desc: t("Ege'nin köklü ve inatçı ağaçları. Kuraklık, rüzgâr, sınav haftası: hiçbiri sökemez."),
  },
};
const HOUSE_IDS = Object.keys(HOUSES);

function crest(h, size = 44) {
  const c = HOUSES[h]?.color || '#888';
  const W = '#fffaf0';
  const glyph = {
    flamingo: `<ellipse cx="28.5" cy="29" rx="7" ry="4.6" fill="${W}" stroke="none"/>
      <path d="M22.5 28 C16.5 26 15.5 18 19.5 14.5 C22 12.5 26 13.5 25 17"/><path d="M25 17 l-2.6 2.8"/><path d="M28.5 33.5 V43 M28.5 38 l3.2 2.2"/>`,
    caretta: `<ellipse cx="24" cy="28.5" rx="8" ry="9" fill="${W}" stroke="none"/><circle cx="24" cy="16.6" r="3.1" fill="${W}" stroke="none"/>
      <path d="M16.5 23 l-5 -3 M31.5 23 l5 -3 M17.5 35 l-4 4 M30.5 35 l4 4"/><path d="M24 22.5 l4 2.6 v5.4 l-4 2.6 l-4 -2.6 v-5.4 Z" stroke="${c}" stroke-width="1.4"/>`,
    fok: `<path d="M11 32 C12 23.5 22 19 31 21 C36 22 38.5 26 36.5 29 C33.5 33 24 34.5 11 32 Z" fill="${W}" stroke="none"/>
      <path d="M11 32 l-3.5 -4 M11 32 l-3.5 3"/><circle cx="33" cy="24.6" r="1.1" fill="${c}" stroke="none"/><path d="M37 27 l4 -1.2 M37 28.2 l4 1"/>
      <path d="M9 40 c3 -2 5 -2 8 0 s5 2 8 0 s5 -2 8 0 s4 2 6 0" stroke-width="1.6"/>`,
    zeytin: `<path d="M13.5 41 C19 32 26 23.5 34.5 13.5"/>
      <path d="M20 31 C14 30.5 11.5 25.5 13.5 22 C18 23.5 20.2 27 20 31Z" fill="${W}"/><path d="M26.5 23.5 C32.5 23 35.5 18.5 34.5 14.5 C29.5 15.5 27 19.5 26.5 23.5Z" fill="${W}"/>
      <path d="M23 28 C28.5 29.5 31.5 33.5 30.5 37 C26 35.5 23.5 32 23 28Z" fill="${W}"/><ellipse cx="17" cy="36.5" rx="2.7" ry="3.5" fill="${c}" stroke="${W}" stroke-width="1.4"/>`,
  }[h] || '';
  return `<svg class="crest" viewBox="0 0 48 52" width="${size}" height="${Math.round(size * 52 / 48)}" aria-hidden="true">
    <path d="M24 2 L44 8 V26 C44 39 35 47 24 50 C13 47 4 39 4 26 V8 Z" fill="${c}"/>
    <path d="M24 6.5 L40 11.3 V26 C40 36 33 42.6 24 45.6 C15 42.6 8 36 8 26 V11.3 Z" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="1.2"/>
    <g fill="none" stroke="${W}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${glyph}</g></svg>`;
}
const SORTING = [
  { q: t('Hafta sonu planın?'), a: {
    flamingo: t('Kalabalık bir grupla festivale gitmek'), caretta: t('Sahilde uzun, sakin bir yürüyüş'),
    fok: t('Kimsenin bilmediği bir koyda yüzmek'), zeytin: t('Bahçede bir şeyler dikip yetiştirmek') } },
  { q: t('Grup ödevinde sen hangisisin?'), a: {
    flamingo: t('Sunumu yapan'), caretta: t('Teslim tarihini asla kaçırmayan'),
    fok: t('Sessizce en zor kısmı çözen'), zeytin: t('Herkesi bir arada tutan') } },
  { q: t('Bir süper gücün olsa?'), a: {
    flamingo: t('Tek ayak üstünde saatlerce durabilmek'), caretta: t('Nereye gidersen git yolunu bulabilmek'),
    fok: t('Nefesini çok uzun süre tutabilmek'), zeytin: t('Yüzlerce yıl yaşayabilmek') } },
  { q: t('Robot yarışmasından bir gece önce?'), a: {
    flamingo: t('Pit alanında herkesle sohbet'), caretta: t('Kontrol listesini üçüncü kez gözden geçirmek'),
    fok: t('Kulaklıkla, tek başına son kod düzeltmesi'), zeytin: t('Erken yatmak; sağlam kalan kazanır') } },
  { q: t('Hangi renk seni anlatır?'), a: {
    flamingo: t('Pembe'), caretta: t('Turkuaz'), fok: t('Gri-mavi'), zeytin: t('Zeytin yeşili') } },
];
state.playerKey = localStorage.getItem('playerKey') || '';
state.me = null;
let quizList = [];
let board = null;
let qzView = 'home';   // home | sort | reveal | key | login | play | result
let sortStep = 0, sortVotes = {}, sortHouse = null;
let joinToken = '';
let newKey = '';
let play = null;       // { attempt, title, questions, i, correct, max, best, answered }
let lastResult = null;
const box = () => $('qz');
const LQ = () => (LANG === 'en' ? '?lang=en' : '');

function houseName(h) { return HOUSES[h]?.name || h; }
async function loadMe() {
  if (!state.playerKey) { state.me = null; return; }
  try { state.me = await api('/api/me'); }
  catch (e) {
    // Profil silinmiş ya da kod geçersiz: yerel kodu bırak
    if (/Profil|bulunamadı|not found/i.test(e.message)) { state.playerKey = ''; localStorage.removeItem('playerKey'); }
    state.me = null;
  }
}
async function loadBoard() {
  try { board = await api('/api/leaderboard'); } catch { board = null; }
}
async function loadQuizzes() {
  try { quizList = await api('/api/quizzes' + LQ()); } catch { quizList = []; }
}
async function refreshQuiz() {
  await Promise.all([loadMe(), loadBoard(), quizList.length ? null : loadQuizzes()]);
  if (qzView === 'home' || qzView === 'result') renderQuiz();
}
function renderQuiz() {
  const el = box();
  if (!el) return;
  const view = {
    sort: renderSort, reveal: renderReveal, key: renderKey, login: renderLogin, play: renderPlay, result: renderResult,
  }[qzView];
  if (view) return view(el);
  return state.me ? renderHome(el) : renderWelcome(el);
}

function boardHTML() {
  if (!board) return `<p class="empty">${t('Lider tablosu şu an alınamadı.')}</p>`;
  const maxH = Math.max(1, ...board.houses.map(h => h.points));
  const cup = board.houses.map((h, i) => `<li class="cup-row">
      ${crest(h.house, 26)}
      <div class="cup-t"><strong>${esc(houseName(h.house))}</strong>
        <div class="cup-bar"><i style="width:${Math.max(3, h.points / maxH * 100)}%;background:${HOUSES[h.house].color};animation-delay:${i * 80}ms"></i></div>
        <small>${t('{n} üye', { n: fmt(h.members) })}</small></div>
      <b>${fmt(h.points)}</b></li>`).join('');
  const top = board.top.length ? board.top.map(p => `<li class="lb-row${state.me?.id === p.id ? ' me' : ''}">
      <span class="lb-rank">${p.rank}</span>${crest(p.house, 20)}
      <button type="button" class="lb-name" data-profile="${esc(p.id)}">${esc(p.nick)}</button>
      <b>${fmt(p.points)}</b>
      ${state.isAdmin ? `<button type="button" class="ev-x" data-del-player="${esc(p.id)}" aria-label="${esc(t('{name} profilini sil', { name: p.nick }))}">${t('sil')}</button>` : ''}
    </li>`).join('') : `<li class="empty">${t('Henüz kimse puan almadı. İlk sen ol!')}</li>`;
  return `<h3 class="sec-title">${t('Hane Kupası')}</h3><ol class="cup">${cup}</ol>
    <h3 class="sec-title">${t('Lider tablosu')} <span class="muted">${t('{n} oyuncu', { n: fmt(board.players) })}</span></h3><ol class="lb">${top}</ol>`;
}

function renderWelcome(el) {
  el.innerHTML = `
    <div class="intro-card qz-hero">
      <h2 class="display">${t('Haneni bul, quiz çöz')}</h2>
      <p>${t("İzmir'in doğası üzerine kısa quizler. Her doğru cevap haneni Hane Kupası'nda yukarı taşır.")}</p>
      <div class="qz-crests">${HOUSE_IDS.map((h, i) => `<span style="animation-delay:${i * 90}ms">${crest(h, 40)}<small>${esc(houseName(h))}</small></span>`).join('')}</div>
    </div>
    <button class="btn btn-primary wide big" id="qz-start" type="button">${t('Haneni bul')}</button>
    <button class="btn btn-ghost wide" id="qz-login" type="button">${t('Kurtarma kodum var')}</button>
    <p class="fine">${t('E-posta ya da şifre istemiyoruz. Yalnızca bir takma ad seçiyorsun; profilin bir kurtarma koduyla korunuyor.')}</p>
    ${boardHTML()}`;
  $('qz-start').onclick = startSorting;
  $('qz-login').onclick = () => { qzView = 'login'; renderQuiz(); };
  bindBoard(el);
}

function startSorting() {
  qzView = 'sort'; sortStep = 0; sortVotes = {}; sortHouse = null;
  api('/api/form-token').then(j => { joinToken = j.token; }).catch(() => { joinToken = ''; });
  renderQuiz();
}

function renderSort(el) {
  const s = SORTING[sortStep];
  const opts = Object.entries(s.a).sort(() => Math.random() - .5);
  el.innerHTML = `
    <div class="qz-top"><button type="button" class="link-btn" id="qz-back">← ${t('Vazgeç')}</button>
      <span class="qz-step">${t('Hane seçimi')} · ${sortStep + 1} / ${SORTING.length}</span></div>
    <div class="qz-progress"><i style="width:${sortStep / SORTING.length * 100}%"></i></div>
    <h2 class="display qz-q" tabindex="-1">${esc(s.q)}</h2>
    <div class="qz-choices">${opts.map(([h, txt]) => `<button type="button" class="qz-choice" data-h="${h}">${esc(txt)}</button>`).join('')}</div>`;
  $('qz-back').onclick = () => { qzView = 'home'; renderQuiz(); };
  el.querySelectorAll('[data-h]').forEach(b => b.onclick = () => {
    sortVotes[b.dataset.h] = (sortVotes[b.dataset.h] || 0) + 1;
    if (++sortStep < SORTING.length) return renderQuiz();
    const best = Math.max(...Object.values(sortVotes));
    const tied = HOUSE_IDS.filter(h => sortVotes[h] === best);
    sortHouse = tied[Math.floor(Math.random() * tied.length)];
    qzView = 'reveal';
    renderQuiz();
  });
  el.querySelector('.qz-q').focus();
}

function renderReveal(el) {
  const H = HOUSES[sortHouse];
  el.innerHTML = `
    <div class="qz-reveal" style="--hc:${H.color}">
      <div class="qz-big-crest">${crest(sortHouse, 96)}</div>
      <p class="qz-step">${t('Senin hanen')}</p>
      <h2 class="display" tabindex="-1">${esc(H.name)}</h2>
      <p class="qz-motto">“${esc(H.motto)}”</p>
      <p>${esc(H.desc)}</p>
    </div>
    <form id="qz-join" novalidate>
      <label class="field"><span>${t('Takma adın')}</span>
        <input id="qz-nick" maxlength="20" autocomplete="off" placeholder="${t('örn. GeceKuşu')}" required /></label>
      <div class="hp" aria-hidden="true"><label>Web <input id="qz-web" tabindex="-1" autocomplete="off" /></label></div>
      <p class="fine">${t('Gerçek adını yazma. Takma adın lider tablosunda herkese görünür.')}</p>
      <button class="btn btn-primary wide big" type="submit">${t('{house} hanesine katıl', { house: H.name.replace(/ (Hanesi|House)$/, '').replace(/^House /, '') })}</button>
      <button class="btn btn-ghost wide" type="button" id="qz-resort">${t('Testi baştan yap')}</button>
      <div class="note" id="qz-join-note" role="status" aria-live="polite"></div>
    </form>`;
  el.querySelector('h2').focus();
  $('qz-resort').onclick = startSorting;
  $('qz-join').onsubmit = async e => {
    e.preventDefault();
    const nick = $('qz-nick').value.trim();
    if (nick.length < 3) return setNote('qz-join-note', t('Takma ad en az 3 karakter olmalı.'), 'err');
    const btn = e.submitter || el.querySelector('[type=submit]');
    btn.disabled = true;
    setNote('qz-join-note', t('Profil oluşturuluyor…'));
    const send = () => api('/api/players', { method: 'POST', body: JSON.stringify({ token: joinToken, website: $('qz-web').value, nick, house: sortHouse }) });
    try {
      let r;
      try { r = await send(); }
      catch (err) {
        if (!err.retry) throw err;
        joinToken = (await api('/api/form-token')).token;
        await sleep(4200);
        r = await send();
      }
      state.playerKey = r.key;
      localStorage.setItem('playerKey', r.key);
      state.me = r.player;
      newKey = r.key;
      qzView = 'key';
      loadBoard();
      renderQuiz();
    } catch (err) {
      setNote('qz-join-note', err.message, 'err');
      btn.disabled = false;
    }
  };
}

function renderKey(el) {
  el.innerHTML = `
    <div class="intro-card">
      <h2 class="display" tabindex="-1">${t('Kurtarma kodun')}</h2>
      <p>${t('Şifre yok; profilinin tek anahtarı bu kod. Başka bir cihazdan girmek ya da tarayıcı verisi silinirse profilini geri almak için gerekir. Bir yere yaz ya da ekran görüntüsünü al; kimseyle paylaşma.')}</p>
    </div>
    <div class="qz-key" id="qz-key-code">${esc(newKey)}</div>
    <div class="row">
      <button class="btn btn-soft" id="qz-copy" type="button">${t('Kopyala')}</button>
      <button class="btn btn-primary" id="qz-done" type="button">${t('Kaydettim, devam')}</button>
    </div>
    <div class="note" id="qz-key-note" role="status" aria-live="polite"></div>`;
  el.querySelector('h2').focus();
  $('qz-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(newKey); setNote('qz-key-note', t('Kopyalandı.'), 'ok'); }
    catch { setNote('qz-key-note', t('Kopyalanamadı; kodu elle yaz.'), 'err'); }
  };
  $('qz-done').onclick = () => {
    const r = $('qz-done').getBoundingClientRect();
    leafBurst(r.left + r.width / 2, r.top + r.height / 2);
    qzView = 'home';
    renderQuiz();
  };
}

function renderLogin(el) {
  el.innerHTML = `
    <div class="qz-top"><button type="button" class="link-btn" id="qz-back">← ${t('Geri')}</button></div>
    <h2 class="display">${t('Kurtarma koduyla gir')}</h2>
    <form id="qz-login-form" novalidate>
      <label class="field"><span>${t('Kurtarma kodu')}</span>
        <input id="qz-key-in" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" /></label>
      <button class="btn btn-primary wide" type="submit">${t('Giriş')}</button>
      <div class="note" id="qz-login-note" role="status" aria-live="polite"></div>
    </form>`;
  $('qz-back').onclick = () => { qzView = 'home'; renderQuiz(); };
  $('qz-key-in').focus();
  $('qz-login-form').onsubmit = async e => {
    e.preventDefault();
    const key = $('qz-key-in').value.trim();
    try {
      const r = await api('/api/login', { method: 'POST', body: JSON.stringify({ key }) });
      state.playerKey = key;
      localStorage.setItem('playerKey', key);
      state.me = r.player;
      qzView = 'home';
      renderQuiz();
    } catch (err) { setNote('qz-login-note', err.message, 'err'); }
  };
}

function renderHome(el) {
  const me = state.me, H = HOUSES[me.house];
  const quizzes = quizList.map(q => {
    const best = me.scores?.[q.id];
    const done = best != null;
    const perfect = best === q.max;
    return `<li class="qz-card${perfect ? ' perfect' : ''}">
      <div class="qz-card-t"><strong>${esc(q.title)}</strong><small>${esc(q.blurb)}</small>
        <small class="qz-best">${done ? t('En iyi: {b} / {m}', { b: best, m: q.max }) : t('{n} soru · en fazla {m} puan', { n: q.count, m: q.max })}${perfect ? ' ★' : ''}</small></div>
      <button type="button" class="btn ${done ? 'btn-soft' : 'btn-primary'}" data-quiz="${esc(q.id)}">${t(done ? 'Tekrar' : 'Başla')}</button>
    </li>`;
  }).join('');
  el.innerHTML = `
    <div class="profile-card" style="--hc:${H.color}">
      ${crest(me.house, 56)}
      <div class="pc-t">
        <strong class="pc-nick">${esc(me.nick)}</strong>
        <small>${esc(H.name)} · “${esc(H.motto)}”</small>
        <div class="pc-stats">
          <span><b>${fmt(me.points)}</b> ${t('puan')}</span>
          <span><b>${me.rank}.</b> / ${fmt(me.players)}</span>
          <span><b>${me.perfect}</b> ★</span>
        </div>
      </div>
    </div>
    <div class="row pc-actions">
      <button class="btn btn-soft" id="qz-share" type="button">${t('Profilimi paylaş')}</button>
      <button class="btn btn-ghost" id="qz-more" type="button" aria-expanded="false" aria-controls="qz-acct">${t('Hesap')}</button>
    </div>
    <div class="note" id="qz-share-note" role="status" aria-live="polite"></div>
    <div id="qz-acct" class="qz-acct" hidden>
      <p class="fine">${t('Kurtarma kodun:')} <code>${esc(state.playerKey)}</code></p>
      <div class="row">
        <button class="btn btn-ghost" id="qz-logout" type="button">${t('Bu cihazdan çık')}</button>
        <button class="btn btn-ghost danger" id="qz-delete" type="button">${t('Profilimi sil')}</button>
      </div>
    </div>
    <h3 class="sec-title">${t('Quizler')} <span class="muted">${t('her quizden en iyi puanın sayılır')}</span></h3>
    <ul class="qz-list">${quizzes || `<li class="empty">${t('Quizler yüklenemedi.')}</li>`}</ul>
    ${boardHTML()}`;
  el.querySelectorAll('[data-quiz]').forEach(b => b.onclick = () => startQuiz(b.dataset.quiz));
  $('qz-share').onclick = () => shareProfile(me);
  $('qz-more').onclick = () => {
    const a = $('qz-acct'); a.hidden = !a.hidden; $('qz-more').setAttribute('aria-expanded', !a.hidden);
  };
  $('qz-logout').onclick = () => {
    if (!confirm(t('Bu cihazdan çıkılsın mı? Geri girmek için kurtarma kodun gerekecek.'))) return;
    state.playerKey = ''; state.me = null; localStorage.removeItem('playerKey');
    renderQuiz();
  };
  $('qz-delete').onclick = async () => {
    if (!confirm(t('Profilin ve puanların kalıcı olarak silinsin mi? Bu geri alınamaz.'))) return;
    try {
      await api('/api/me', { method: 'DELETE' });
      state.playerKey = ''; state.me = null; localStorage.removeItem('playerKey');
      await loadBoard();
      renderQuiz();
    } catch (err) { alert(t('Silinemedi: ') + err.message); }
  };
  bindBoard(el);
}

function bindBoard(el) {
  el.querySelectorAll('[data-profile]').forEach(b => b.onclick = () => openProfile(b.dataset.profile));
  el.querySelectorAll('[data-del-player]').forEach(b => b.onclick = async () => {
    if (!confirm(t('Bu profil kalıcı olarak silinsin mi?'))) return;
    try { await api(`/api/players/${b.dataset.delPlayer}`, { method: 'DELETE' }); await loadBoard(); renderQuiz(); }
    catch (err) { alert(t('Silinemedi: ') + err.message); }
  });
}
async function startQuiz(id) {
  try {
    const r = await api(`/api/quizzes/${id}/start${LQ()}`, { method: 'POST' });
    play = { ...r, id, i: 0, correct: 0, answered: null };
    qzView = 'play';
    renderQuiz();
  } catch (err) { alert(err.message); }
}

function renderPlay(el) {
  const q = play.questions[play.i];
  const n = play.questions.length;
  el.innerHTML = `
    <div class="qz-top"><button type="button" class="link-btn" id="qz-back">← ${t('Quizlere dön')}</button>
      <span class="qz-step">${esc(play.title)} · ${play.i + 1} / ${n}</span></div>
    <div class="qz-progress"><i style="width:${play.i / n * 100}%"></i></div>
    <h2 class="display qz-q" tabindex="-1">${esc(q.q)}</h2>
    <div class="qz-choices" role="group" aria-label="${t('Seçenekler')}">${q.choices.map((c, i) => `<button type="button" class="qz-choice" data-i="${i}">${esc(c)}</button>`).join('')}</div>
    <div class="qz-explain" id="qz-explain" role="status" aria-live="polite"></div>`;
  $('qz-back').onclick = () => {
    if (play.answered === null && play.i > 0 && !confirm(t('Quizden çıkılsın mı? Bu deneme sayılmaz.'))) return;
    qzView = 'home'; play = null; renderQuiz();
  };
  el.querySelector('.qz-q').focus();
  el.querySelectorAll('.qz-choice').forEach(b => b.onclick = () => answer(+b.dataset.i));
}

async function answer(choice) {
  const el = box();
  const btns = [...el.querySelectorAll('.qz-choice')];
  btns.forEach(b => { b.disabled = true; });
  try {
    const r = await api(`/api/attempts/${play.attempt}/answer`, { method: 'POST', body: JSON.stringify({ index: play.i, choice }) });
    if (r.correct) play.correct++;
    btns[r.answer]?.classList.add('right');
    if (!r.correct) btns[choice]?.classList.add('wrong');
    btns.forEach((b, i) => {
      if (i === r.answer) b.setAttribute('aria-label', b.textContent + ' — ' + t('doğru cevap'));
      else if (i === choice) b.setAttribute('aria-label', b.textContent + ' — ' + t('senin cevabın, yanlış'));
    });
    const last = !!r.done;
    $('qz-explain').innerHTML = `<p class="${r.correct ? 'ok' : 'no'}"><b>${t(r.correct ? 'Doğru!' : 'Olmadı.')}</b> ${esc(r.explain)}</p>
      <button class="btn btn-primary wide" id="qz-next" type="button">${t(last ? 'Sonucu gör' : 'Sonraki soru')}</button>`;
    $('qz-next').focus();
    $('qz-next').onclick = () => {
      if (last) { lastResult = r; qzView = 'result'; play.answered = true; refreshAfterQuiz(); return; }
      play.i++;
      renderQuiz();
    };
  } catch (err) {
    $('qz-explain').innerHTML = `<p class="no">${esc(err.message)}</p>`;
  }
}

async function refreshAfterQuiz() {
  renderQuiz();
  await Promise.all([loadMe(), loadBoard()]);
  renderQuiz();
}

function renderResult(el) {
  const r = lastResult;
  const perfect = r.score === r.max;
  el.innerHTML = `
    <div class="qz-result${perfect ? ' perfect' : ''}">
      <p class="qz-step">${esc(play?.title || '')}</p>
      <div class="qz-score"><b>${r.score}</b><span>/ ${r.max}</span></div>
      <h2 class="display" tabindex="-1">${t(perfect ? 'Kusursuz!' : r.score >= r.max * .6 ? 'Güzel iş!' : 'İyi deneme!')}</h2>
      <p>${r.gained > 0 ? t('Hanene <b>+{n}</b> puan kazandırdın.', { n: r.gained }) : t('En iyi puanın {b}. Onu geçersen puanın artar.', { b: r.best })}</p>
      <p class="muted">${t('Toplam {p} puan · {r}. sıradasın', { p: fmt(r.points), r: r.rank })}</p>
    </div>
    <div class="row">
      <button class="btn btn-ghost" id="qz-again" type="button">${t('Tekrar çöz')}</button>
      <button class="btn btn-primary" id="qz-home" type="button">${t('Quizlere dön')}</button>
    </div>`;
  el.querySelector('h2').focus();
  if (perfect) { const b = el.querySelector('.qz-score').getBoundingClientRect(); leafBurst(b.left + b.width / 2, b.top + b.height / 2); }
  const id = play?.id;
  $('qz-again').onclick = () => startQuiz(id);
  $('qz-home').onclick = () => { qzView = 'home'; play = null; renderQuiz(); };
}
function profileURL(id) { return `${location.origin}${location.pathname}?profil=${encodeURIComponent(id)}`; }
async function shareProfile(me) {
  const url = profileURL(me.id);
  const text = t('{nick} · {house} · {p} puan. Sen de haneni bul!', { nick: me.nick, house: houseName(me.house), p: fmt(me.points) });
  try {
    if (navigator.share) { await navigator.share({ title: t('İzmir Doğa Haritası'), text, url }); return; }
    await navigator.clipboard.writeText(`${text} ${url}`);
    setNote('qz-share-note', t('Bağlantı kopyalandı.'), 'ok');
  } catch (e) {
    if (e.name !== 'AbortError') setNote('qz-share-note', url, '');
  }
}

const pdlg = $('profile-dlg');
let pdlgReturn = null;
async function openProfile(id) {
  pdlgReturn = document.activeElement;
  const body = $('pd-body');
  body.innerHTML = `<div class="skeleton" style="height:160px"></div>`;
  pdlg.hidden = false;
  requestAnimationFrame(() => pdlg.classList.add('open'));
  $('pd-close').focus();
  try {
    const p = await api(`/api/players/${encodeURIComponent(id)}`);
    const H = HOUSES[p.house];
    const mine = state.me?.id === p.id;
    body.innerHTML = `
      <div class="qz-reveal" style="--hc:${H.color}">
        <div class="qz-big-crest">${crest(p.house, 84)}</div>
        <h2 class="display" id="pd-title">${esc(p.nick)}</h2>
        <p class="qz-motto">${esc(H.name)} · “${esc(H.motto)}”</p>
        <div class="pc-stats center">
          <span><b>${fmt(p.points)}</b> ${t('puan')}</span>
          <span><b>${p.rank}.</b> / ${fmt(p.players)}</span>
          <span><b>${p.perfect}</b> ★</span>
          <span><b>${p.played}</b> ${t('quiz')}</span>
        </div>
        <p class="muted">${t('Katılım: {d}', { d: new Date(p.since + '-01T12:00').toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' }) })}</p>
      </div>
      ${mine ? '' : `<button class="btn btn-primary wide" id="pd-cta" type="button">${t(state.me ? 'Quizlere git' : 'Sen de haneni bul')}</button>`}`;
    $('pd-cta')?.addEventListener('click', () => { closeProfile(); switchTab('quiz'); if (!state.me) startSorting(); });
  } catch (err) {
    body.innerHTML = `<p class="empty" id="pd-title">${esc(err.message)}</p>`;
  }
}
function closeProfile() {
  pdlg.classList.remove('open');
  setTimeout(() => { pdlg.hidden = true; }, 300);
  pdlgReturn?.focus?.();
}
$('pd-close').onclick = closeProfile;
pdlg.addEventListener('click', e => { if (e.target === pdlg) closeProfile(); });
pdlg.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); closeProfile(); } });
async function initQuiz() {
  const shared = new URLSearchParams(location.search).get('profil');
  await Promise.all([loadMe(), loadQuizzes()]);
  if (shared) {
    switchTab('quiz');
    openProfile(shared);
    history.replaceState(null, '', location.pathname); // bağlantı paylaşılınca tekrar açılmasın
  }
}

// Sekmeler ve açılış sırası.
'use strict';

const tabButtons = [...document.querySelectorAll('.tabs [role=tab]')];

function moveInk(btn) {
  if (!btn) return;
  const ink = document.querySelector('.tab-ink');
  ink.style.left = btn.offsetLeft + 8 + 'px';
  ink.style.width = btn.offsetWidth - 16 + 'px';
}
// Telefonda alt çubuk: harita ve paneller ayrı ekranlar. Bir düğmede birden çok sekme olabilir.
const NAV = { today: ['today'], agenda: ['agenda'], map: ['explore', 'districts'], contribute: ['contribute'], social: ['quiz', 'impact'] };
const SUB_LABEL = { explore: t('Filtreler'), districts: t('İlçeler'), quiz: t('Quiz'), impact: t('Etki') };
const navButtons = [...document.querySelectorAll('#bottom-nav button')];
const lastOf = {};
let currentTab = 'today';
const navOf = tab => Object.keys(NAV).find(k => NAV[k].includes(tab));

function setView(view) {
  $('app').dataset.view = view;
  const active = view === 'map' ? 'map' : navOf(currentTab);
  navButtons.forEach(b => b.dataset.nav === active ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
}
function showMap() { closeDrawer(); setView('map'); }
function showPanel() {
  if (picking) stopPicking();
  setView('panel');
}
function renderSubNav() {
  const tabs = NAV[navOf(currentTab)];
  const box = $('sub-nav');
  box.hidden = tabs.length < 2;
  const back = tabs === NAV.map ? `<button type="button" data-sub="map">‹ ${t('Harita')}</button>` : '';
  box.innerHTML = tabs.length < 2 ? '' : back + tabs.map(n =>
    `<button type="button" data-sub="${n}" class="${n === currentTab ? 'on' : ''}" aria-pressed="${n === currentTab}">${SUB_LABEL[n]}</button>`).join('');
}
$('sub-nav').onclick = e => {
  const name = e.target.closest('[data-sub]')?.dataset.sub;
  if (name === 'map') return showMap();
  if (!name || name === currentTab) return;
  switchTab(name);
  document.querySelector(`[data-sub="${name}"]`).focus();
};
navButtons.forEach(b => b.onclick = () => {
  const nav = b.dataset.nav;
  if (nav === 'map') return showMap();
  // Haritadan aynı bölüme dönünce kaldığı yerden devam etsin
  if (navOf(currentTab) === nav && $('app').dataset.view === 'map') return showPanel();
  switchTab(lastOf[nav] || NAV[nav][0]);
});

$('map-tools').onclick = e => {
  const name = e.target.closest('[data-open]')?.dataset.open;
  if (name) switchTab(name);
};

function placeCredits() {
  const c = document.querySelector('.credits');
  if (isMobile.matches) $('tab-body').append(c); else $('panel').append(c);
}
isMobile.addEventListener('change', placeCredits);

function switchTab(name) {
  currentTab = name;
  lastOf[navOf(name)] = name;
  tabButtons.forEach(b => {
    const on = b.dataset.tab === name;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on);
    b.tabIndex = on ? 0 : -1;
    if (on) moveInk(b);
  });
  document.querySelectorAll('.tab-pane').forEach(p => {
    const on = p.id === 'tab-' + name;
    p.classList.toggle('on', on);
    p.hidden = !on;
  });
  $('tab-body').scrollTop = 0;
  showPanel();
  renderSubNav();
  if (name === 'contribute' && !formToken) fetchFormToken();
  if (name === 'quiz') refreshQuiz();
  if (name === 'agenda') loadAgenda();
}
tabButtons.forEach((b, i) => {
  b.onclick = () => switchTab(b.dataset.tab);
  // Ok tuşlarıyla sekme değiştirme
  b.onkeydown = e => {
    const n = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    let j = n ? (i + n + tabButtons.length) % tabButtons.length : e.key === 'Home' ? 0 : e.key === 'End' ? tabButtons.length - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    tabButtons[j].focus();
    switchTab(tabButtons[j].dataset.tab);
  };
});
addEventListener('resize', () => moveInk(document.querySelector('.tabs .on')));
document.fonts?.ready.then(() => moveInk(document.querySelector('.tabs .on')));

(async function init() {
  addVines($('map-wrap'));
  placeCredits();
  moveInk(document.querySelector('.tabs .on'));
  initOnboarding();
  // Harita verisi önce
  loadOpenData();
  await loadCommunity();
  initGuide();
  loadAgenda();
  initImpact();
  initQuiz();
  await districtsReady;
  refreshDistricts();
})();

// Sekmeler ve açılış sırası.
'use strict';

const tabButtons = [...document.querySelectorAll('.tabs [role=tab]')];

function moveInk(btn) {
  if (!btn) return;
  const ink = document.querySelector('.tab-ink');
  ink.style.left = btn.offsetLeft + 8 + 'px';
  ink.style.width = btn.offsetWidth - 16 + 'px';
}
function switchTab(name) {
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
  if (name !== 'contribute' && picking) stopPicking();
  if (name === 'contribute' && !formToken) fetchFormToken();
  if (name === 'quiz') refreshQuiz();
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
  moveInk(document.querySelector('.tabs .on'));
  initOnboarding();
  // Harita verisi önce
  loadOpenData();
  await loadCommunity();
  initGuide();
  initImpact();
  initQuiz();
  await districtsReady;
  refreshDistricts();
})();

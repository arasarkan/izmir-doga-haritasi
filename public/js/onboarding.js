// İlk ziyaretteki tanıtım; "?" düğmesiyle yeniden açılır.
'use strict';

const OB_ART = {
  hello: `<svg viewBox="0 0 220 120">
      <path class="ob-hill" d="M0 120 C 40 80, 80 86, 120 100 S 190 78, 220 92 V120 Z"/>
      <path class="ob-stem" d="M110 112 C 108 90, 112 70, 110 46" />
      <g class="ob-leaf l1"><path d="M110 80 C 90 74, 76 58, 74 44 C 92 46, 106 60, 110 80 Z"/></g>
      <g class="ob-leaf l2"><path d="M110 66 C 128 60, 142 46, 146 32 C 126 34, 112 48, 110 66 Z"/></g>
      <g class="ob-leaf l3"><path d="M110 48 C 100 38, 98 24, 104 12 C 116 22, 116 36, 110 48 Z"/></g>
      <circle class="ob-sun" cx="182" cy="30" r="14"/>
    </svg>`,
  today: `<svg viewBox="0 0 220 120">
      <rect class="ob-card-a" x="28" y="22" width="74" height="84" rx="10"/>
      <rect class="ob-card-b" x="118" y="22" width="74" height="84" rx="10"/>
      <circle class="ob-dot-a" cx="65" cy="54" r="18"/>
      <path class="ob-bird" d="M140 58 c 8 -10, 18 -10, 26 -2 c 6 -6, 14 -6, 18 0" />
      <rect class="ob-bar" x="38" y="86" width="40" height="6" rx="3"/>
      <rect class="ob-bar" x="128" y="86" width="28" height="6" rx="3"/>
    </svg>`,
  map: `<svg viewBox="0 0 220 120">
      <path class="ob-land" d="M30 30 C 60 14, 110 20, 140 30 S 196 26, 200 60 S 170 108, 120 100 S 40 110, 28 80 Z"/>
      <g class="ob-pop p1"><circle class="ob-cluster" cx="84" cy="58" r="17"/><text x="84" y="63">24</text></g>
      <g class="ob-pop p2"><circle class="ob-pt" cx="138" cy="44" r="6"/><circle class="ob-pt b" cx="150" cy="70" r="6"/></g>
      <g class="ob-pop p3"><path class="ob-cleaf" d="M168 52 l0 -14 a 9 9 0 1 1 9 9 Z" transform="rotate(45 172 46)"/></g>
    </svg>`,
  add: `<svg viewBox="0 0 220 120">
      <rect class="ob-phone" x="80" y="10" width="60" height="104" rx="12"/>
      <rect class="ob-screen" x="87" y="22" width="46" height="62" rx="5"/>
      <path class="ob-stem" d="M110 76 C 108 64, 112 54, 110 42" />
      <g class="ob-leaf l1"><path d="M110 62 C 100 58, 94 50, 94 42 C 104 44, 110 52, 110 62 Z"/></g>
      <g class="ob-leaf l2"><path d="M110 52 C 120 48, 126 40, 126 32 C 116 34, 110 42, 110 52 Z"/></g>
      <circle class="ob-shutter" cx="110" cy="98" r="7"/>
      <g class="ob-pop p3"><path class="ob-cleaf" d="M170 66 l0 -14 a 9 9 0 1 1 9 9 Z" transform="rotate(45 174 60)"/></g>
    </svg>`,
};

const OB_STEPS = [
  {
    art: 'hello', title: t("İzmir'in canlılarını keşfet"),
    text: LANG === 'en' ? t('ob-hello') : '<p>Bu harita İzmir\'de görülen kuşları, bitkileri, böcekleri ve daha fazlasını tek yerde topluyor.</p><p>Verilerin çoğu <b>iNaturalist</b> ve <b>GBIF</b>\'ten, bir kısmı da senin gibi gönüllülerden geliyor.</p><p class="ob-team"><b>FRC Takımı #9021</b>\'in Impact projesidir.</p>',
  },
  {
    art: 'today', title: t('Bugün ne görebilirim?'),
    text: LANG === 'en' ? t('ob-today') : '<p><b>Bugün</b> sekmesi bu ay en sık görülen türleri ve gidebileceğin doğa noktalarını gösterir.</p><p>Bir türe dokun: ne zaman ve nerede görüleceğini öğren.</p>',
  },
  {
    art: 'map', title: t('Haritayı okumak kolay'),
    text: `<ul class="ob-legend">
        <li><i class="k-cluster">24</i><span>${t('Yakın gözlemler bir arada. Sayı, o bölgedeki gözlem sayısı. Dokununca açılır.')}</span></li>
        <li><i class="k-dot"></i><span>${t('Tek bir gözlem. Rengi canlı grubunu gösterir.')}</span></li>
        <li><i class="k-leaf"></i><span>${t('Sarı yaprak: gönüllülerin eklediği topluluk gözlemi.')}</span></li>
      </ul>`,
  },
  {
    art: 'add', title: t('Sen de ekle'),
    text: LANG === 'en' ? t('ob-add') : '<p>Bir canlı gördüysen <b>Ekle</b> sekmesinden fotoğrafını ve yerini gönder. Tür adını bilmen gerekmez.</p><p>Takım kısa bir kontrol yaptıktan sonra gözlemin haritada herkese görünür.</p>',
  },
];

let obIndex = 0;
let obReturn = null;
const ob = $('onboard');

function renderOnboard(dir = 1) {
  const s = OB_STEPS[obIndex];
  const art = $('ob-art');
  art.innerHTML = OB_ART[s.art];
  art.style.setProperty('--dir', dir);
  $('ob-step').textContent = `${obIndex + 1} / ${OB_STEPS.length}`;
  $('ob-title').textContent = s.title;
  $('ob-text').innerHTML = s.text;
  const body = ob.querySelector('.ob-body');
  body.classList.remove('slide');
  void body.offsetWidth; // animasyonu yeniden başlat
  body.classList.add('slide');
  body.style.setProperty('--dir', dir);
  $('ob-dots').innerHTML = OB_STEPS.map((_, i) => `<i class="${i === obIndex ? 'on' : ''}"></i>`).join('');
  const last = obIndex === OB_STEPS.length - 1;
  $('ob-next').textContent = t(last ? 'Keşfetmeye başla' : 'İleri');
  $('ob-skip').textContent = t(last ? 'Gözlem ekle' : 'Geç');
}

function openOnboard() {
  obIndex = 0;
  obReturn = document.activeElement;
  ob.hidden = false;
  renderOnboard();
  requestAnimationFrame(() => ob.classList.add('open'));
  $('ob-next').focus();
}
function closeOnboard(goTo) {
  localStorage.setItem('onboarded', '1');
  ob.classList.remove('open');
  setTimeout(() => { ob.hidden = true; }, 300);
  if (goTo) switchTab(goTo);
  (goTo ? document.querySelector(`[data-tab="${goTo}"]`) : obReturn)?.focus?.();
}

$('ob-next').onclick = () => {
  if (obIndex < OB_STEPS.length - 1) { obIndex++; renderOnboard(1); }
  else closeOnboard('today');
};
$('ob-skip').onclick = () => closeOnboard(obIndex === OB_STEPS.length - 1 ? 'contribute' : null);
$('help-btn').onclick = openOnboard;

ob.addEventListener('keydown', e => {
  if (e.key === 'Escape') { e.stopPropagation(); closeOnboard(); }
  else if (e.key === 'ArrowRight' && obIndex < OB_STEPS.length - 1) { obIndex++; renderOnboard(1); }
  else if (e.key === 'ArrowLeft' && obIndex > 0) { obIndex--; renderOnboard(-1); }
  else if (e.key === 'Tab') { // odağı pencerede tut
    const f = [...ob.querySelectorAll('button')];
    const i = f.indexOf(document.activeElement);
    if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
  }
});
ob.addEventListener('click', e => { if (e.target === ob) closeOnboard(); });

function initOnboarding() {
  if (!localStorage.getItem('onboarded')) setTimeout(openOnboard, 600);
}

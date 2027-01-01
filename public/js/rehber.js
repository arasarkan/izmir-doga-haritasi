// Rehber sayfası: şehir arama, kopyalama düğmeleri, kontrol listesi, büyüyen sarmaşık.
'use strict';

const EN = document.documentElement.lang === 'en';
const L10N = EN ? {
  wait: 'Looking…', none: 'Nothing found. Try the name without accents, or in English.', err: 'Couldn’t reach iNaturalist. Try again in a minute.',
  kinds: { 0: 'country', 10: 'province / state', 20: 'district / county', 30: 'town', 100: 'park' }, other: 'area',
  open: 'See it on the mini map', inat: 'iNaturalist number', gadm: 'GBIF code', copy: 'Copy', copied: 'Copied', many: 'several matches, check by hand:',
} : {
  wait: 'Bakıyorum…', none: 'Bulamadım. Bir de Türkçe harf kullanmadan ya da İngilizcesiyle dene.', err: "iNaturalist'e ulaşamadım. Bir dakika sonra tekrar dene.",
  kinds: { 0: 'ülke', 10: 'il', 20: 'ilçe', 30: 'belde', 100: 'park' }, other: 'alan',
  open: 'Mini haritada gör', inat: 'iNaturalist numarası', gadm: 'GBIF kodu', copy: 'Kopyala', copied: 'Kopyalandı', many: 'birkaç aday var, elle bak:',
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const plain = s => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').trim();

// --- Şehir arama ---
const form = document.getElementById('find');
form.onsubmit = async e => {
  e.preventDefault();
  const q = form.elements.q.value.trim();
  const out = document.getElementById('found');
  if (q.length < 2) return;
  out.innerHTML = `<p class="muted">${L10N.wait}</p>`;
  try {
    const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(r.status); return (await r.json()).results; };
    const [places, gadm] = await Promise.all([
      get(`https://api.inaturalist.org/v1/places/autocomplete?q=${encodeURIComponent(q)}&per_page=20`),
      get(`https://api.gbif.org/v1/geocode/gadm/search?limit=20&q=${encodeURIComponent(q)}`).catch(() => []),
    ]);
    const official = places.filter(p => p.admin_level != null);
    const exact = p => plain(p.name || p.display_name) === plain(q) ? 0 : 1;
    const list = (official.length ? official : places).sort((a, b) => exact(a) - exact(b) || a.admin_level - b.admin_level).slice(0, 4);
    if (!list.length) { out.innerHTML = `<p class="muted">${L10N.none}</p>`; return; }
    out.innerHTML = list.map(p => {
      const name = p.name || p.display_name;
      const level = { 10: 1, 20: 2 }[p.admin_level];
      const codes = gadm.filter(g => g.gadmLevel === level && [g.name, ...(g.variantName || [])].some(n => plain(n) === plain(name))).map(g => g.id);
      return `<div class="hit"><b>${esc(p.display_name)}</b> <span class="muted">${esc(L10N.kinds[p.admin_level] || L10N.other)}</span>
        <dl><dt>${L10N.inat}</dt><dd><code>${Number(p.id)}</code></dd>
        ${codes.length ? `<dt>${L10N.gadm}</dt><dd>${codes.length > 1 ? `<span class="muted">${L10N.many}</span> ` : ''}${codes.slice(0, 4).map(c => `<code>${esc(c)}</code>`).join(' ')}</dd>` : ''}</dl>
        <a href="mini-harita.html?yer=${Number(p.id)}&ad=${encodeURIComponent(name)}" target="_blank" rel="noopener">${L10N.open}</a></div>`;
    }).join('');
  } catch (err) {
    console.error(err);
    out.innerHTML = `<p class="muted">${L10N.err}</p>`;
  }
};

// --- Kod kutuları ---
document.querySelectorAll('pre').forEach(pre => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'copy';
  b.textContent = L10N.copy;
  b.onclick = async () => {
    await navigator.clipboard.writeText(pre.querySelector('code').textContent);
    b.textContent = L10N.copied;
    setTimeout(() => { b.textContent = L10N.copy; }, 1600);
  };
  pre.append(b);
});

// --- Kontrol listesi bu tarayıcıda hatırlanır ---
const boxes = [...document.querySelectorAll('#todo input')];
let done = [];
try { done = JSON.parse(localStorage.getItem('rehber-todo')) || []; } catch { /* yoksay */ }
boxes.forEach((b, i) => {
  b.checked = done.includes(i);
  b.onchange = () => localStorage.setItem('rehber-todo', JSON.stringify(boxes.flatMap((x, k) => x.checked ? [k] : [])));
});

// --- Okudukça uzayan sarmaşık ---
const stem = document.querySelector('.vine .stem');
if (stem) {
  const leaves = [...document.querySelectorAll('.vine .lf')];
  const len = stem.getTotalLength();
  stem.style.strokeDasharray = len;
  const grow = () => {
    const room = document.documentElement.scrollHeight - innerHeight;
    const k = Math.min(1, .08 + .92 * (room > 0 ? scrollY / room : 1));
    stem.style.strokeDashoffset = len * (1 - k);
    leaves.forEach((l, i) => l.classList.toggle('out', k > (i + 1) / (leaves.length + 1)));
  };
  addEventListener('scroll', grow, { passive: true });
  addEventListener('resize', grow);
  grow();
}

// Köşelerdeki sarmaşıklar ve yaprak efektleri.
'use strict';

const LEAF_COLORS = ['#5f8a3a', '#6f9a46', '#4c7232', '#86ad5c', '#3f6a2e', '#79a34e'];
const SVGNS = 'http://www.w3.org/2000/svg';

function seeded(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

function el(tag, attrs = {}, parent) {
  const n = document.createElementNS(SVGNS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  parent?.appendChild(n);
  return n;
}

function leafShape(g, size, color) {
  const s = size;
  el('path', { d: `M0 0 C ${s * .22} ${-s * .32}, ${s * .7} ${-s * .36}, ${s} 0 C ${s * .7} ${s * .36}, ${s * .22} ${s * .32}, 0 0 Z`, fill: color }, g);
  el('path', { class: 'vein', d: `M${s * .06} 0 L ${s * .82} 0 M ${s * .35} 0 l ${s * .14} ${-s * .12} M ${s * .55} 0 l ${s * .12} ${s * .1}` }, g);
}

function flower(svg, x, y, delay, rnd) {
  const g = el('g', { class: 'berry', style: `animation-delay:${delay}s` }, svg);
  g.setAttribute('transform', `translate(${x} ${y})`);
  const inner = el('g', {}, g);
  for (let i = 0; i < 5; i++) {
    el('ellipse', { cx: 0, cy: -3.6, rx: 2.4, ry: 3.6, fill: '#fbf6e4', transform: `rotate(${i * 72 + rnd() * 10})`, stroke: 'rgba(34,48,31,.15)', 'stroke-width': .5 }, inner);
  }
  el('circle', { r: 1.9, fill: '#e3a52b' }, inner);
}

function growVine(svg, d, { leaves = 9, size = [14, 24], thin = false, start = 0, dur = 2.6, flowers = 0, tendrils = 0, seed = 7, from = 0.06 } = {}) {
  const rnd = seeded(seed);
  const stem = el('path', { d, class: 'stem' + (thin ? ' thin' : '') }, svg);
  const len = stem.getTotalLength();
  stem.style.setProperty('--len', len);
  stem.style.animationDelay = `${start}s`;
  stem.style.animationDuration = `${dur}s`;

  const placeAt = t => {
    const p = stem.getPointAtLength(t * len);
    const q = stem.getPointAtLength(Math.min(len, t * len + 1));
    return { p, ang: Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI };
  };

  for (let i = 0; i < leaves; i++) {
    const t = from + (1 - from) * (i + rnd() * .5) / leaves;
    const { p, ang } = placeAt(Math.min(.98, t));
    const side = i % 2 ? 1 : -1;
    const s = size[0] + rnd() * (size[1] - size[0]);
    const g = el('g', { transform: `translate(${p.x} ${p.y}) rotate(${ang + side * (38 + rnd() * 30)})` }, svg);
    const lf = el('g', { class: 'lf' }, g);
    lf.style.animationDelay = `${start + t * dur * .95}s, ${start + t * dur + .9}s`;
    lf.style.setProperty('--sway', `${5 + rnd() * 3.5}s`);
    leafShape(lf, s, LEAF_COLORS[Math.floor(rnd() * LEAF_COLORS.length)]);
  }
  for (let i = 0; i < tendrils; i++) {
    const t = .25 + rnd() * .6;
    const { p, ang } = placeAt(t);
    const r = 5 + rnd() * 4, side = rnd() > .5 ? 1 : -1;
    const tp = el('path', {
      class: 'tendril',
      d: tendrilPath(r, side),
      transform: `translate(${p.x} ${p.y}) rotate(${ang + side * 70})`,
    }, svg);
    tp.style.setProperty('--len', tp.getTotalLength());
    tp.style.animationDelay = `${start + t * dur + .3}s`;
  }
  for (let i = 0; i < flowers; i++) {
    const t = .3 + rnd() * .65;
    const { p } = placeAt(t);
    flower(svg, p.x + (rnd() - .5) * 8, p.y + (rnd() - .5) * 8, start + t * dur + .5, rnd);
  }
}

function tendrilPath(r, side) {
  const n = v => +v.toFixed(2);
  return `M0 0 c ${n(r)} ${n(-side * r * .4)}, ${n(r * 1.8)} ${n(side * r * .6)}, ${n(r)} ${n(side * r)} ` +
    `c ${n(-r * .6)} ${n(side * r * .4)}, ${n(-r * .9)} ${n(-side * r * .3)}, ${n(-r * .4)} ${n(-side * r * .5)}`;
}

function addVines(container) {
  // Sağ üst: kenardan sarkan sarmaşık
  const tr = el('svg', { class: 'vine tr', viewBox: '0 0 230 300', 'aria-hidden': 'true' }, container);
  growVine(tr, 'M232 6 C 186 14, 150 34, 166 76 S 210 132, 186 176 S 144 232, 170 296', { leaves: 15, size: [16, 27], flowers: 2, tendrils: 2, seed: 11 });
  growVine(tr, 'M230 12 C 196 26, 150 8, 104 20 S 46 38, 14 22', { leaves: 10, size: [12, 20], thin: true, start: .5, dur: 2.2, flowers: 1, tendrils: 1, seed: 29 });

  // Sol alt: aşağıdan tırmanan sarmaşık
  const bl = el('svg', { class: 'vine bl', viewBox: '0 0 260 230', 'aria-hidden': 'true' }, container);
  growVine(bl, 'M2 232 C 22 196, 8 160, 38 128 S 96 98, 82 58 S 104 16, 128 6', { leaves: 14, size: [15, 26], flowers: 2, tendrils: 2, seed: 5, start: .3 });
  growVine(bl, 'M-2 224 C 46 210, 92 230, 140 214 S 214 198, 258 220', { leaves: 11, size: [12, 20], thin: true, start: .8, dur: 2.2, flowers: 1, seed: 43 });
}

function leafBurst(x, y, n = 16) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < n; i++) {
    const d = document.createElement('div');
    d.className = 'leaf-burst';
    const a = Math.random() * Math.PI * 2, r = 60 + Math.random() * 90;
    d.style.left = x + 'px';
    d.style.top = y + 'px';
    d.style.background = [...LEAF_COLORS, '#e3a52b'][i % (LEAF_COLORS.length + 1)];
    d.style.setProperty('--dx', `${Math.cos(a) * r}px`);
    d.style.setProperty('--dy', `${Math.sin(a) * r + 40}px`);
    d.style.setProperty('--rot', `${(Math.random() - .5) * 540}deg`);
    d.style.animationDelay = `${Math.random() * .12}s`;
    document.body.appendChild(d);
    setTimeout(() => d.remove(), 1900);
  }
}

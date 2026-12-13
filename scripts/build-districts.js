// İlçe sınırlarını iNaturalist'ten indirir, GBIF/GADM kodlarıyla eşleştirir,
// sadeleştirir ve public/data/ilceler.geojson dosyasına yazar.
//   node scripts/build-districts.js
'use strict';
const fs = require('fs');
const path = require('path');

const INAT_IDS = [106121, ...Array.from({ length: 29 }, (_, i) => 106498 + i)];
const TOLERANCE = 0.0004; // derece (~40 m)

const norm = s => s.toLocaleLowerCase('tr').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/ı/g, 'i').replace(/[^a-z]/g, '');

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

// Douglas–Peucker
function simplify(pts, tol) {
  if (pts.length < 5) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, ay] = pts[a], [bx, by] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-12;
    let max = 0, idx = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + bx * ay - by * ax) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > tol) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  const out = pts.filter((_, i) => keep[i]).map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]);
  return out.length >= 4 ? out : pts.map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]);
}

// Halka alanı, km² (küresel yaklaşım)
function ringArea(ring) {
  const R = 6371.0088, rad = Math.PI / 180;
  let s = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [x1, y1] = ring[i], [x2, y2] = ring[i + 1];
    s += (x2 - x1) * rad * (2 + Math.sin(y1 * rad) + Math.sin(y2 * rad));
  }
  return Math.abs(s * R * R / 2);
}

(async () => {
  const inat = (await getJSON(`https://api.inaturalist.org/v1/places/${INAT_IDS.join(',')}`)).results
    .filter(p => p.ancestor_place_ids.includes(12262) && p.admin_level === 20);

  const gadm = {};
  for (let i = 1; i <= 40; i++) {
    try {
      const g = await getJSON(`https://api.gbif.org/v1/geocode/gadm/TUR.41.${i}_1`);
      gadm[norm(g.name)] = g.id;
    } catch { /* yok */ }
  }

  const features = inat.map(p => {
    const polys = p.geometry_geojson.type === 'Polygon' ? [p.geometry_geojson.coordinates] : p.geometry_geojson.coordinates;
    const simple = polys.map(poly => poly.map(r => simplify(r, TOLERANCE)))
      .filter(poly => ringArea(poly[0]) > 0.05); // çok küçük adacıkları at
    const area = simple.reduce((s, poly) => s + ringArea(poly[0]) - poly.slice(1).reduce((h, r) => h + ringArea(r), 0), 0);
    const gid = gadm[norm(p.name)];
    if (!gid) console.warn('GADM eşleşmesi yok:', p.name);
    return {
      type: 'Feature',
      properties: { name: p.name, inat: p.id, gadm: gid || null, area_km2: Math.round(area) },
      geometry: { type: 'MultiPolygon', coordinates: simple },
    };
  }).sort((a, b) => a.properties.name.localeCompare(b.properties.name, 'tr'));

  const out = path.join(__dirname, '..', 'public', 'data', 'ilceler.geojson');
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, JSON.stringify({ type: 'FeatureCollection', features }));
  console.log(`${features.length} ilçe → ${out} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
  // İl sınırı (harita açılışında ayrıca indirilmesin diye)
  const il = (await getJSON('https://api.inaturalist.org/v1/places/12262')).results[0].geometry_geojson;
  const ilPolys = (il.type === 'Polygon' ? [il.coordinates] : il.coordinates).map(poly => poly.map(r => simplify(r, TOLERANCE)));
  const ilOut = path.join(__dirname, '..', 'public', 'data', 'izmir.geojson');
  fs.writeFileSync(ilOut, JSON.stringify({ type: 'Feature', properties: { name: 'İzmir' }, geometry: { type: 'MultiPolygon', coordinates: ilPolys } }));
  console.log(`İl sınırı → ${ilOut} (${(fs.statSync(ilOut).size / 1024).toFixed(0)} KB)`);
  console.log('GADM eşleşmeyen GADM kodları:', Object.entries(gadm).filter(([, id]) => !features.some(f => f.properties.gadm === id)));
})();

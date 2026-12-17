// Builds src/europeGeo.ts from Natural Earth 50m country outlines.
// Data source: Natural Earth (public domain) https://www.naturalearthdata.com/
import fs from 'node:fs';
import path from 'node:path';

const SRC = process.env.NE_GEOJSON || '/private/var/folders/_z/gmjndbhd1yxgl0mkjmkm6w300000gn/T/opencode/countries50.geojson';
const OUT = path.resolve('src/europeGeo.ts');
const data = JSON.parse(fs.readFileSync(SRC, 'utf8'));

const LON0 = -14.5, LON1 = 44.5, LAT0 = 34.5, LAT1 = 71.2;
const W = 1000, H = 700, PAD = 10;

const D = Math.PI / 180;
const PHI1 = 40 * D, PHI2 = 65 * D, PHI0 = 52 * D, LAM0 = 15 * D;
const N = (Math.sin(PHI1) + Math.sin(PHI2)) / 2;
const C = Math.cos(PHI1) ** 2 + 2 * N * Math.sin(PHI1);
const RHO0 = Math.sqrt(C - 2 * N * Math.sin(PHI0)) / N;
function rawProject(lon, lat) {
  const rho = Math.sqrt(C - 2 * N * Math.sin(lat * D)) / N;
  const th = N * (lon * D - LAM0);
  return [rho * Math.sin(th), RHO0 - rho * Math.cos(th)];
}

function clipRing(ring, xmin, ymin, xmax, ymax) {
  const inside = [(p) => p[0] >= xmin, (p) => p[0] <= xmax, (p) => p[1] >= ymin, (p) => p[1] <= ymax];
  const inter = [
    (a, b) => { const t = (xmin - a[0]) / (b[0] - a[0]); return [xmin, a[1] + t * (b[1] - a[1])]; },
    (a, b) => { const t = (xmax - a[0]) / (b[0] - a[0]); return [xmax, a[1] + t * (b[1] - a[1])]; },
    (a, b) => { const t = (ymin - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), ymin]; },
    (a, b) => { const t = (ymax - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), ymax]; },
  ];
  let out = ring;
  for (let e = 0; e < 4; e++) {
    const inp = out; out = [];
    if (inp.length === 0) break;
    for (let i = 0; i < inp.length; i++) {
      const cur = inp[i], prev = inp[(i + inp.length - 1) % inp.length];
      const curIn = inside[e](cur), prevIn = inside[e](prev);
      if (curIn) { if (!prevIn) out.push(inter[e](prev, cur)); out.push(cur); }
      else if (prevIn) out.push(inter[e](prev, cur));
    }
  }
  return out;
}

function simplify(points, tol) {
  if (points.length < 3) return points;
  const keep = new Array(points.length).fill(false);
  keep[0] = keep[points.length - 1] = true;
  const stack = [[0, points.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let maxDist = 0, idx = -1;
    const ax = points[a][0], ay = points[a][1], bx = points[b][0], by = points[b][1];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    for (let i = a + 1; i < b; i++) {
      let d;
      if (len2 === 0) d = Math.hypot(points[i][0] - ax, points[i][1] - ay);
      else d = Math.abs(dy * points[i][0] - dx * points[i][1] + bx * ay - by * ax) / Math.sqrt(len2);
      if (d > maxDist) { maxDist = d; idx = i; }
    }
    if (maxDist > tol && idx !== -1) { keep[idx] = true; stack.push([a, idx], [idx, b]); }
  }
  return points.filter((_, i) => keep[i]);
}
function ringArea(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) { const p = ring[i], q = ring[(i + 1) % ring.length]; a += p[0] * q[1] - q[0] * p[1]; }
  return Math.abs(a) / 2;
}

const ELIGIBLE = new Set([
  'Austria', 'Belgium', 'Bulgaria', 'Croatia', 'Cyprus', 'Czechia', 'Denmark', 'Estonia', 'Finland',
  'France', 'Germany', 'Greece', 'Hungary', 'Ireland', 'Italy', 'Latvia', 'Lithuania', 'Luxembourg',
  'Malta', 'Netherlands', 'Poland', 'Portugal', 'Romania', 'Slovakia', 'Slovenia', 'Spain', 'Sweden',
  'United Kingdom', 'Norway', 'Switzerland', 'Ukraine',
]);
const INCLUDE = new Set([...ELIGIBLE,
  'Russia', 'Belarus', 'Turkey', 'Moldova', 'Serbia', 'Bosnia and Herz.', 'Montenegro', 'Kosovo',
  'Albania', 'North Macedonia', 'Andorra', 'Monaco', 'Liechtenstein', 'San Marino', 'Vatican',
  'Jersey', 'Guernsey', 'Isle of Man', 'N. Cyprus', 'Åland',
]);
const NAME_OVERRIDES = { 'Bosnia and Herz.': 'Bosnia' };

// First pass: clip + raw project every ring, find true bounds.
const raw = [];
let rminx = 1e9, rmaxx = -1e9, rminy = 1e9, rmaxy = -1e9;
for (const f of data.features) {
  const p = f.properties;
  if (!INCLUDE.has(p.NAME)) continue;
  const g = f.geometry;
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.coordinates;
  const outPolys = [];
  for (const poly of polys) {
    const rings = [];
    for (const ring of poly) {
      const clipped = clipRing(ring, LON0, LAT0, LON1, LAT1);
      if (clipped.length < 3) continue;
      const proj = clipped.map(([lon, lat]) => rawProject(lon, lat));
      for (const [x, y] of proj) { if (x < rminx) rminx = x; if (x > rmaxx) rmaxx = x; if (y < rminy) rminy = y; if (y > rmaxy) rmaxy = y; }
      rings.push(proj);
    }
    if (rings.length) outPolys.push(rings);
  }
  if (outPolys.length) raw.push({ p, outPolys });
}
const scale = Math.min((W - 2 * PAD) / (rmaxx - rminx), (H - 2 * PAD) / (rmaxy - rminy));
const ox = PAD + ((W - 2 * PAD) - (rmaxx - rminx) * scale) / 2 - rminx * scale;
const oy = PAD + ((H - 2 * PAD) - (rmaxy - rminy) * scale) / 2 + rmaxy * scale;
function project(lon, lat) { const [x, y] = rawProject(lon, lat); return [x * scale + ox, -y * scale + oy]; }
console.log('raw bounds', { rminx, rmaxx, rminy, rmaxy, scale, ox, oy });

const tinyCountries = ['Malta', 'Cyprus', 'N. Cyprus', 'Vatican', 'Monaco', 'San Marino', 'Liechtenstein', 'Andorra', 'Jersey', 'Guernsey', 'Isle of Man', 'Luxembourg'];
const countries = [];
for (const { p, outPolys } of raw) {
  const keptPolys = [];
  for (const rings of outPolys) {
    const keptRings = [];
    for (const proj of rings) {
      const simp = simplify(proj.map(([x, y]) => [x * scale + ox, -y * scale + oy]), 0.9);
      if (simp.length < 3) continue;
      if (!tinyCountries.includes(p.NAME) && ringArea(simp) < 4) continue;
      keptRings.push(simp);
    }
    if (keptRings.length) keptPolys.push(keptRings);
  }
  if (!keptPolys.length) continue;
  let d = '', minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, pts = 0;
  for (const rings of keptPolys) for (const ring of rings) {
    d += 'M' + ring.map(([x, y]) => {
      pts++;
      if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      return `${Math.round(x * 10) / 10} ${Math.round(y * 10) / 10}`;
    }).join('L') + 'Z';
  }
  countries.push({
    id: p.ISO_A3 !== '-99' ? p.ISO_A3 : p.NAME.replace(/\W+/g, '').slice(0, 3).toUpperCase(),
    name: NAME_OVERRIDES[p.NAME] || p.NAME,
    full: p.NAME,
    eligible: ELIGIBLE.has(p.NAME),
    label: [Math.round(((minX + maxX) / 2) * 10) / 10, Math.round(((minY + maxY) / 2) * 10) / 10],
    bbox: [Math.round(minX), Math.round(minY), Math.round(maxX), Math.round(maxY)],
    d, pts,
  });
}
countries.sort((a, b) => a.name.localeCompare(b.name));

const out = `// Generated by scripts/build-geo.mjs from Natural Earth 50m admin-0 countries.
// Natural Earth is public domain: https://www.naturalearthdata.com/
export const MAP_W = ${W};
export const MAP_H = ${H};
const D = Math.PI / 180;
const PHI1 = 40 * D, PHI2 = 65 * D, PHI0 = 52 * D, LAM0 = 15 * D;
const N = (Math.sin(PHI1) + Math.sin(PHI2)) / 2;
const C = Math.cos(PHI1) ** 2 + 2 * N * Math.sin(PHI1);
const RHO0 = Math.sqrt(C - 2 * N * Math.sin(PHI0)) / N;
const SCALE = ${scale.toFixed(8)};
const OX = ${ox.toFixed(8)};
const OY = ${oy.toFixed(8)};
export function project(lon: number, lat: number): [number, number] {
  const rho = Math.sqrt(C - 2 * N * Math.sin(lat * D)) / N;
  const th = N * (lon * D - LAM0);
  const x = rho * Math.sin(th);
  const y = RHO0 - rho * Math.cos(th);
  return [x * SCALE + OX, -y * SCALE + OY];
}
export type Country = {
  id: string; name: string; full: string; eligible: boolean;
  label: [number, number]; bbox: [number, number, number, number]; d: string; pts: number;
};
export const COUNTRIES: Country[] = ${JSON.stringify(countries)};
`;
fs.writeFileSync(OUT, out);
console.log('wrote', OUT, 'countries', countries.length, 'bytes', out.length);
for (const c of countries) console.log(c.id, c.name, c.eligible ? 'EU' : 'ctx', c.pts, c.bbox.join(','));

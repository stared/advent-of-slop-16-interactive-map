import './style.css';
import { COUNTRIES, MAP_H, MAP_W, project } from './europeGeo';
import type { Country } from './europeGeo';
import {
  CONTEXT_LABELS,
  COUNTRY_LABELS,
  GRID_LINKS,
  PLANTS,
  PLACES,
  ROUTES,
  SEA_LABELS,
} from './data';
import type { GridLink, Plant, PlantType, Route } from './data';

const fmt = (n: number) => Math.round(n * 10) / 10;

type Pt = [number, number];

function xy(lon: number, lat: number): Pt {
  return project(lon, lat);
}

function place(id: string): (typeof PLACES)[string] {
  const p = PLACES[id];
  if (p === undefined) throw new Error(`Unknown place: ${id}`);
  return p;
}

function placeXY(id: string): Pt {
  const p = place(id);
  return xy(p.lon, p.lat);
}

function smoothPath(points: Pt[]): string {
  const n = points.length;
  if (n === 0) return '';
  if (n === 1) return `M${fmt(points[0]![0])} ${fmt(points[0]![1])}`;
  if (n === 2) {
    return `M${fmt(points[0]![0])} ${fmt(points[0]![1])}L${fmt(points[1]![0])} ${fmt(points[1]![1])}`;
  }
  let d = `M${fmt(points[0]![0])} ${fmt(points[0]![1])}`;
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]!;
    const p1 = points[i]!;
    const p2 = points[i + 1]!;
    const p3 = points[Math.min(n - 1, i + 2)]!;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${fmt(c1x)} ${fmt(c1y)},${fmt(c2x)} ${fmt(c2y)},${fmt(p2[0])} ${fmt(p2[1])}`;
  }
  return d;
}

/** A sagging overhead cable between two points, with its midpoint. */
function sagCable(a: Pt, b: Pt): { d: string; mid: Pt } {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  let nx = -dy / len;
  let ny = dx / len;
  if (ny < 0) {
    nx = -nx;
    ny = -ny;
  }
  const sag = Math.min(24, Math.max(7, len * 0.07));
  const cx = (a[0] + b[0]) / 2 + nx * sag;
  const cy = (a[1] + b[1]) / 2 + ny * sag;
  const d = `M${fmt(a[0])} ${fmt(a[1])}Q${fmt(cx)} ${fmt(cy)} ${fmt(b[0])} ${fmt(b[1])}`;
  return { d, mid: [(a[0] + 2 * cx + b[0]) / 4, (a[1] + 2 * cy + b[1]) / 4] };
}

// ---------- art ----------

const PLANT_ART: Record<PlantType, string> = {
  nuclear: `
    <g fill="#e8f4fa" stroke="#6c99ad" stroke-width="1">
      <circle cx="9" cy="8" r="2.7"/><circle cx="16" cy="5.8" r="3.4"/><circle cx="23" cy="8.2" r="2.5"/>
    </g>
    <g stroke="#2a2118" stroke-width="1.5" stroke-linejoin="round">
      <path d="M8 27 Q10 19 10.5 13 Q16 9.5 21.5 13 Q22 19 24 27 Z" fill="#f5ecda"/>
      <path d="M8 27 L24 27" fill="none" stroke-width="1.8"/>
      <circle cx="16" cy="17" r="2.3" fill="#8b5cf6" stroke-width="1"/>
      <path d="M16 14.4 L16 19.6 M14 17 L18 17 M14.6 15.1 L17.4 18.9 M17.4 15.1 L14.6 18.9" stroke="#fff8e7" stroke-width=".7" fill="none"/>
    </g>`,
  hydro: `
    <g stroke="#2a2118" stroke-width="1.4" stroke-linejoin="round">
      <path d="M9 10 Q16 5.5 23 10 L21 23 Q16 21 11 23 Z" fill="#bfe3f2"/>
      <path d="M8 24 Q16 28 24 24" fill="none" stroke="#2f86aa" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M11 23 L8.5 28 M16 24 L16 29 M21 23 L23.5 28" fill="none" stroke="#2f86aa" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M12 17 Q16 20 20 17" fill="none" stroke="#fff8e7" stroke-width="1.3"/>
    </g>`,
  wind: `
    <g stroke="#2a2118" stroke-width="1.3" stroke-linejoin="round">
      <path d="M16 14 L16 29 M12 29 L20 29" fill="none" stroke-width="1.9" stroke-linecap="round"/>
      <g fill="#14b8a6">
        <path d="M16 13 L15 3.5 Q16.5 1.5 17.5 4 L17.2 13 Z"/>
        <path d="M16 13 L15 3.5 Q16.5 1.5 17.5 4 L17.2 13 Z" transform="rotate(120 16 13)"/>
        <path d="M16 13 L15 3.5 Q16.5 1.5 17.5 4 L17.2 13 Z" transform="rotate(240 16 13)"/>
      </g>
      <circle cx="16" cy="13" r="1.7" fill="#fff8e7"/>
    </g>`,
  solar: `
    <g stroke="#2a2118" stroke-width="1.2">
      <circle cx="24" cy="8" r="4.4" fill="#ffd23f"/>
      <path d="M24 2 L24 0.8 M30 8 L31.2 8 M18 8 L16.8 8 M28.2 3.8 L29.1 2.9 M19.8 3.8 L18.9 2.9" stroke="#ffd23f" stroke-width="1.2" stroke-linecap="round"/>
      <g transform="rotate(-12 14 21)">
        <rect x="4.5" y="14" width="19" height="12" rx="1.5" fill="#2f5fa8"/>
        <path d="M11 14 L11 26 M15.5 14 L15.5 26 M20 14 L20 26 M4.5 18 L23.5 18 M4.5 22 L23.5 22" stroke="#bfe3f2" stroke-width=".8" fill="none"/>
      </g>
    </g>`,
  fossil: `
    <g fill="#e8f4fa" stroke="#6c99ad" stroke-width="1">
      <circle cx="8" cy="7.5" r="2.8"/><circle cx="14" cy="5.2" r="3.4"/><circle cx="19.5" cy="7.5" r="2.6"/>
    </g>
    <g stroke="#2a2118" stroke-width="1.5" stroke-linejoin="round">
      <path d="M12 29 L13.5 11 L17 11 L18.5 29 Z" fill="#9b9184"/>
      <path d="M12 29 L18.5 29" fill="none" stroke-width="1.8"/>
      <path d="M14.4 17 L17 17 M13.8 22 L17.6 22" stroke="#e9dfc7" stroke-width="1" fill="none"/>
    </g>`,
};

const PLANT_FX_ART: Record<PlantType, string> = {
  nuclear: `
    <g fill="#e8f4fa" stroke="#6c99ad" stroke-width="1">
      <g class="fx-steam"><circle cx="9" cy="8" r="2.7"/><circle cx="16" cy="5.8" r="3.4"/><circle cx="23" cy="8.2" r="2.5"/></g>
    </g>
    <g stroke="#2a2118" stroke-width="1.5" stroke-linejoin="round">
      <path d="M8 27 Q10 19 10.5 13 Q16 9.5 21.5 13 Q22 19 24 27 Z" fill="#f5ecda"/>
      <path d="M8 27 L24 27" fill="none" stroke-width="1.8"/>
      <circle cx="16" cy="17" r="2.3" fill="#8b5cf6" stroke-width="1"/>
      <g class="fx-atom"><path d="M16 14.4 L16 19.6 M14 17 L18 17 M14.6 15.1 L17.4 18.9 M17.4 15.1 L14.6 18.9" stroke="#fff8e7" stroke-width=".7" fill="none"/></g>
    </g>`,
  hydro: `
    <g stroke="#2a2118" stroke-width="1.4" stroke-linejoin="round">
      <path d="M9 10 Q16 5.5 23 10 L21 23 Q16 21 11 23 Z" fill="#bfe3f2"/>
      <path class="fx-wave" d="M8 24 Q16 28 24 24" fill="none" stroke="#2f86aa" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="1.6 3.2"/>
      <path d="M11 23 L8.5 28 M16 24 L16 29 M21 23 L23.5 28" fill="none" stroke="#2f86aa" stroke-width="1.8" stroke-linecap="round"/>
      <g class="fx-ripple"><path d="M12 17 Q16 20 20 17" fill="none" stroke="#fff8e7" stroke-width="1.3"/></g>
    </g>`,
  wind: `
    <g stroke="#2a2118" stroke-width="1.3" stroke-linejoin="round">
      <path d="M16 14 L16 29 M12 29 L20 29" fill="none" stroke-width="1.9" stroke-linecap="round"/>
      <g class="fx-rotor"><g fill="#14b8a6">
        <path d="M16 13 L15 3.5 Q16.5 1.5 17.5 4 L17.2 13 Z"/>
        <path d="M16 13 L15 3.5 Q16.5 1.5 17.5 4 L17.2 13 Z" transform="rotate(120 16 13)"/>
        <path d="M16 13 L15 3.5 Q16.5 1.5 17.5 4 L17.2 13 Z" transform="rotate(240 16 13)"/>
      </g></g>
      <circle cx="16" cy="13" r="1.7" fill="#fff8e7"/>
    </g>`,
  solar: `
    <g stroke="#2a2118" stroke-width="1.2">
      <circle class="fx-sun" cx="24" cy="8" r="4.4" fill="#ffd23f"/>
      <g class="fx-rays"><path d="M24 2 L24 0.8 M30 8 L31.2 8 M18 8 L16.8 8 M28.2 3.8 L29.1 2.9 M19.8 3.8 L18.9 2.9" stroke="#ffd23f" stroke-width="1.2" stroke-linecap="round"/></g>
      <g transform="rotate(-12 14 21)">
        <rect class="fx-panel" x="4.5" y="14" width="19" height="12" rx="1.5" fill="#2f5fa8"/>
        <path d="M11 14 L11 26 M15.5 14 L15.5 26 M20 14 L20 26 M4.5 18 L23.5 18 M4.5 22 L23.5 22" stroke="#bfe3f2" stroke-width=".8" fill="none"/>
      </g>
    </g>`,
  fossil: `
    <g fill="#e8f4fa" stroke="#6c99ad" stroke-width="1">
      <g class="fx-smoke"><circle cx="8" cy="7.5" r="2.8"/><circle cx="14" cy="5.2" r="3.4"/><circle cx="19.5" cy="7.5" r="2.6"/></g>
    </g>
    <g stroke="#2a2118" stroke-width="1.5" stroke-linejoin="round">
      <path d="M12 29 L13.5 11 L17 11 L18.5 29 Z" fill="#9b9184"/>
      <path d="M12 29 L18.5 29" fill="none" stroke-width="1.8"/>
      <path d="M14.4 17 L17 17 M13.8 22 L17.6 22" stroke="#e9dfc7" stroke-width="1" fill="none"/>
    </g>`,
};

const TRAIN_ART = `
  <rect x="1.5" y="3.5" width="33" height="10.5" rx="3" fill="currentColor" stroke="#2a2118" stroke-width="1.3"/>
  <rect x="5.5" y="5.5" width="6" height="4" rx="1.2" fill="#fff8e7" stroke="#2a2118" stroke-width=".7"/>
  <rect x="14.5" y="5.5" width="6" height="4" rx="1.2" fill="#fff8e7" stroke="#2a2118" stroke-width=".7"/>
  <rect x="23.5" y="5.5" width="7.5" height="4" rx="1.2" fill="#fff8e7" stroke="#2a2118" stroke-width=".7"/>
  <path d="M30.5 8.2 L34 8.2" stroke="#fff8e7" stroke-width="1.2" stroke-linecap="round"/>
  <circle cx="8.5" cy="14.4" r="2.4" fill="#2a2118"/>
  <circle cx="8.5" cy="14.4" r=".9" fill="#fff8e7"/>
  <circle cx="27.5" cy="14.4" r="2.4" fill="#2a2118"/>
  <circle cx="27.5" cy="14.4" r=".9" fill="#fff8e7"/>`;

const PYLON_ART = `
  <path d="M8 1 L5.2 19 M8 1 L10.8 19 M4.2 6 L11.8 6 M3 10 L13 10 M1.8 14 L14.2 14 M6.2 6 L9.8 10 M9.8 6 L6.2 10" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round"/>`;

const BOLT_ART = `
  <path d="M7.2 1 L2.2 9 L6 9 L4.6 15 L10 7 L6.2 7 Z" fill="#ffd23f" stroke="#2a2118" stroke-width=".75" stroke-linejoin="round"/>`;

const BOAT_ART = `
  <path d="M2 13 Q8 16 14 13 Z" fill="#b8232f" stroke="#2a2118" stroke-width=".8"/>
  <path d="M8 2 L8 12 M8 3 L3 11 L8 11 Z M8 4 L13 11 L8 11 Z" fill="#fff8e7" stroke="#2a2118" stroke-width=".7" stroke-linejoin="round"/>`;

// ---------- helpers for text ----------

const FRIENDS = new Set(['United Kingdom', 'Norway', 'Switzerland', 'Ukraine', 'Turkey']);
const MICROSTATES = new Set([
  'Andorra', 'Monaco', 'Liechtenstein', 'San Marino', 'Vatican',
  'Jersey', 'Guernsey', 'Isle of Man',
]);
const CANDIDATES = new Set([
  'Serbia', 'Bosnia and Herz.', 'Montenegro', 'Kosovo', 'Albania', 'North Macedonia',
]);

function countryStatus(c: Country): string {
  if (FRIENDS.has(c.full)) return 'EU + close partner';
  if (CANDIDATES.has(c.full)) return 'EU candidate / partner';
  if (c.eligible) return 'EU member';
  if (c.full === 'Åland') return 'part of Finland (EU)';
  if (c.full === 'N. Cyprus') return 'north Cyprus — not EU-administered';
  if (MICROSTATES.has(c.full)) return 'microstate';
  return 'shown greyed for context';
}

const COUNTRY_NOTES: Record<string, string> = {
  France: 'SNCF runs one of Europe’s biggest high-speed networks, with TGV lines fanning out from Paris.',
  Germany: 'Deutsche Bahn’s ICE network forms the continent’s busiest rail crossroads.',
  Spain: 'Renfe’s AVE high-speed lines link Madrid with Barcelona, Seville and Valencia.',
  Italy: 'Trenitalia and Italo share Italy’s high-speed spine from Milan to Naples.',
  'United Kingdom': 'Britain is where the railway age began, and London is the hub of its main lines.',
  Norway: 'Norway’s hydro-rich mountains and fjords make its railways famously scenic — and its grid mostly hydro-powered.',
  Switzerland: 'Switzerland sits at the heart of the Alps and runs the Gotthard route south to Milan.',
  Ukraine: 'Ukrzaliznytsia connects Kyiv with Lviv, Kharkiv, Dnipro and Odesa across the country.',
  Poland: 'PKP’s Pendolino trains run on the Central Rail Line from Warsaw to Kraków and Gdańsk.',
  Sweden: 'SJ’s X2000 trains link Stockholm, Gothenburg and Copenhagen.',
  Finland: 'Finland’s main line runs north from Helsinki through Tampere to Oulu.',
  Denmark: 'Denmark’s intercity trains connect Copenhagen with Odense and Hamburg.',
  Austria: 'ÖBB Railjet trains radiate from Vienna — west to Zurich, east to Budapest.',
  Czechia: 'Czech railways connect Prague with Brno, Ostrava and Vienna.',
  Hungary: 'Budapest is the hub of Hungary’s rail lines to Vienna, Bratislava and Zagreb.',
  Romania: 'Romania’s main line climbs from Bucharest through the Carpathians to Cluj-Napoca.',
  Bulgaria: 'Bulgaria’s main eastbound line runs from Sofia through Plovdiv to Burgas.',
  Greece: 'Greece’s main northern line links Athens with Thessaloniki.',
  Portugal: 'Portugal’s Alfa Pendular runs along the Atlantic coast from Lisbon to Porto.',
  Ireland: 'Dublin is the hub of Ireland’s intercity lines to Cork and Galway.',
  Croatia: 'Croatia’s main lines run from Zagreb to Split and Rijeka.',
  Slovenia: 'Ljubljana links the Alps with Zagreb and the Adriatic.',
  Slovakia: 'Slovakia’s main trunk line runs from Bratislava through Žilina to Košice.',
  Estonia: 'Estonia’s intercity train runs from Tallinn via Tartu to Riga.',
  Latvia: 'Riga is the Baltic hub, linked by rail with Tallinn and Vilnius.',
  Lithuania: 'Lithuania’s main line links Vilnius with Kaunas and Klaipėda.',
  Netherlands: 'The Dutch high-speed line links Amsterdam, Rotterdam and Brussels.',
  Belgium: 'Brussels is a crossroads for Eurostar, Thalys and ICE trains.',
  Luxembourg: 'A tiny EU member: its railways are not shown on this main-line map.',
  Malta: 'A tiny EU island state with no railways on this map.',
  Cyprus: 'An EU island state with no railways on this map.',
  Turkey: 'Türkiye’s high-speed lines link Istanbul with Eskişehir, Ankara, Konya and Sivas.',
  Russia: 'Shown greyed for context.',
  Belarus: 'Shown greyed for context.',
  Moldova: 'Shown greyed for context.',
  Serbia: 'Serbia’s main lines run from Belgrade to Novi Sad, Niš and the Montenegrin coast.',
  'Bosnia and Herz.': 'Bosnia’s main rail line follows the Neretva valley from Sarajevo to Mostar and Ploče.',
  Montenegro: 'The Belgrade–Bar railway crosses Montenegro’s mountains down to the Adriatic.',
  Kosovo: 'Kosovo’s railway links Prishtina with Skopje and the wider region.',
  Albania: 'Albania’s coastal line connects Tirana with Durrës and Shkodër.',
  'North Macedonia': 'North Macedonia’s main line runs from Skopje south to Thessaloniki.',
  'Åland': 'An autonomous island region of Finland, inside the EU.',
  'N. Cyprus': 'The northern part of Cyprus, outside EU law in practice.',
};

function countryNote(c: Country): string {
  return COUNTRY_NOTES[c.full] ?? 'Shown greyed for context.';
}

const PLANT_TYPE_LABEL: Record<PlantType, string> = {
  nuclear: 'Nuclear',
  hydro: 'Hydro',
  wind: 'Offshore wind',
  solar: 'Solar',
  fossil: 'Fossil',
};

// ---------- markup ----------

const COUNTRY_FILL: Record<string, string> = {
  PRT: '#f3d9ae', ESP: '#f8e2b7', FRA: '#f7e4bd', IRL: '#f4dcaa', GBR: '#f7dfb0',
  NOR: '#f1d9a6', SWE: '#f8e8c3', FIN: '#f3ddb2', DNK: '#f8e3b8', NLD: '#f5dca8',
  BEL: '#f9e8c5', DEU: '#f6e1b6', POL: '#f5dcab', CZE: '#f8e5bd', AUT: '#f3d9a8',
  CHE: '#f9e9c6', SVK: '#f6dfb1', HUN: '#f8e4b9', SVN: '#f5dba9', HRV: '#f9e6c1',
  ITA: '#f7e2b8', ROU: '#f4dcae', BGR: '#f8e5bc', GRC: '#f6e0b3', EST: '#f9e7c2',
  LVA: '#f5dcaa', LTU: '#f7e3b9', UKR: '#f9e8c4', CYP: '#f4dcaa', MLT: '#f7e3b9', TUR: '#f8e5bc',
  SRB: '#f6e0b3', BIH: '#f9e7c2', MNE: '#f5dcaa', KOS: '#f7e3b9', ALB: '#f8e5bc', MKD: '#f4dcae',
  LUX: '#f9e8c5', ALA: '#f3ddb2', NCY: '#f4dcaa',
};
const FALLBACK_FILL = '#f7e3b9';

function buildMapSvg(): string {
  const countriesById = new Map(COUNTRIES.map((c) => [c.id, c]));

  const countryMarkup = COUNTRIES.map((c) => {
    const isSpecial = c.id === 'ALA' || c.id === 'NCY';
    const fill = isSpecial
      ? COUNTRY_FILL[c.id] ?? FALLBACK_FILL
      : c.eligible
        ? COUNTRY_FILL[c.id] ?? FALLBACK_FILL
        : 'url(#hatch)';
    const cls = isSpecial ? 'country special' : c.eligible ? 'country eu' : 'country ctx';
    return `<path class="${cls}" data-kind="country" data-id="${c.id}" d="${c.d}" fill="${fill}" fill-rule="evenodd"><title>${c.name}</title></path>`;
  }).join('');

  const countryLabels = COUNTRY_LABELS.map((l) => {
    const [x, y] = xy(l.lon, l.lat);
    return `<text class="country-label" x="${fmt(x)}" y="${fmt(y)}" text-anchor="middle">${l.name}</text>`;
  }).join('');

  const contextLabels = CONTEXT_LABELS.map((l) => {
    const [x, y] = xy(l.lon, l.lat);
    return `<text class="country-label ctx-label" x="${fmt(x)}" y="${fmt(y)}" text-anchor="middle">${l.name}</text>`;
  }).join('');

  const seaLabels = SEA_LABELS.map((l) => {
    const [x, y] = xy(l.lon, l.lat);
    return `<text class="sea-label" x="${fmt(x)}" y="${fmt(y)}" text-anchor="middle" transform="rotate(${l.rotate ?? 0} ${fmt(x)} ${fmt(y)})">${l.text}</text>`;
  }).join('');

  const cityMarkup = Object.entries(PLACES)
    .filter(([, p]) => p.city === true)
    .map(([id, p]) => {
      const [x, y] = xy(p.lon, p.lat);
      const star = p.capital === true
        ? `<path class="city-star" d="M0 -3.4 L0.8 -0.8 L3.4 0 L0.8 0.8 L0 3.4 L-0.8 0.8 L-3.4 0 L-0.8 -0.8 Z"/>`
        : `<circle class="city-dot" r="2"/>`;
      const halo = `<circle class="city-halo" r="${p.capital === true ? 5.4 : 4.2}"/>`;
      return `<g class="city${p.context === true ? ' ctx' : ''}${p.capital === true ? ' capital' : ''}" data-kind="city" data-id="${id}" transform="translate(${fmt(x)} ${fmt(y)})">${halo}${star}</g>`;
    }).join('');

  const cityLabels = Object.entries(PLACES)
    .filter(([, p]) => p.label === true)
    .map(([, p]) => {
      const [x, y] = xy(p.lon, p.lat);
      const tx = x + (p.dx ?? 0);
      const ty = y + (p.dy ?? -7);
      return `<text class="city-label" x="${fmt(tx)}" y="${fmt(ty)}" text-anchor="${p.anchor ?? 'middle'}">${p.name}</text>`;
    }).join('');

  const gridMarkup = GRID_LINKS.map((g) => {
    const a = placeXY(g.from);
    const b = placeXY(g.to);
    let d: string;
    let mid: Pt;
    if (g.kind === 'ac') {
      const sag = sagCable(a, b);
      d = sag.d;
      mid = sag.mid;
    } else {
      d = `M${fmt(a[0])} ${fmt(a[1])}L${fmt(b[0])} ${fmt(b[1])}`;
      mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    }
    const icon = g.kind === 'ac'
      ? `<use class="grid-icon" href="#pylon-icon" x="${fmt(mid[0] - 6.5)}" y="${fmt(mid[1] - 8.5)}" width="13" height="17"/>`
      : `<use class="grid-icon" href="#bolt-icon" x="${fmt(mid[0] - 5)}" y="${fmt(mid[1] - 7)}" width="10" height="14"/>`;
    return `<g class="grid-link ${g.kind}" data-kind="grid" data-id="${g.id}"><path class="grid-path" d="${d}"/><path class="grid-pulse" d="${d}"/>${icon}<path class="grid-hit" d="${d}"/></g>`;
  }).join('');

  const routeMarkup = ROUTES.map((r) => {
    const pts = r.cities.map(placeXY);
    const d = smoothPath(pts);
    return `<g class="route" data-kind="route" data-id="${r.id}" style="--c:${r.color}"><path class="rail-casing" d="${d}"/><path class="rail-color" d="${d}"/><path class="rail-ties" d="${d}"/><path class="rail-hit" d="${d}"/></g>`;
  }).join('');

  const plantMarkup = PLANTS.map((p) => {
    const [x, y] = xy(p.lon, p.lat);
    return `<g class="plant ${p.type}" data-kind="plant" data-id="${p.id}" transform="translate(${fmt(x)} ${fmt(y)})"><circle class="plant-halo" r="11"/><use href="#plant-${p.type}" x="-10.5" y="-10.5" width="21" height="21"/></g>`;
  }).join('');

  // little sailboats for charm
  const boats = [
    { lon: -4.6, lat: 45.6, rot: -8, s: 1 },
    { lon: 2.4, lat: 57.8, rot: 6, s: 0.95 },
    { lon: 17.6, lat: 36.7, rot: -4, s: 0.9 },
  ].map((b) => {
    const [x, y] = xy(b.lon, b.lat);
    return `<g class="boat" transform="translate(${fmt(x)} ${fmt(y)}) rotate(${b.rot}) scale(${b.s})">${BOAT_ART}</g>`;
  }).join('');

  const compass = `<g class="compass" transform="translate(66 610)">
    <circle r="27" fill="#f6ecd6" fill-opacity=".78" stroke="#3b2d1f" stroke-width="1.3"/>
    <circle r="21" fill="none" stroke="#3b2d1f" stroke-width=".6" stroke-dasharray="2 3" opacity=".6"/>
    <path d="M0 -20 L4 -4 L20 0 L4 4 L0 20 L-4 4 L-20 0 L-4 -4 Z" fill="#b8232f" stroke="#3b2d1f" stroke-width="1"/>
    <path d="M0 -20 L0 20 M-20 0 L20 0" stroke="#fff8e7" stroke-width=".8"/>
    <text x="0" y="-33" text-anchor="middle" class="compass-n">N</text>
    <text x="0" y="41" text-anchor="middle" class="compass-note">not to scale</text>
  </g>`;

  return `
  <defs>
    <pattern id="waves" width="46" height="24" patternUnits="userSpaceOnUse">
      <path d="M0 12 q5.5 -4 11 0 t11 0 M22 19 q5.5 -4 11 0 t11 0" fill="none" stroke="#86b7d2" stroke-width="1.2" opacity=".38"/>
    </pattern>
    <pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
      <rect width="7" height="7" fill="#d9d3c6"/>
      <path d="M0 0 L7 0" stroke="#b9b1a2" stroke-width="1.3" opacity=".55"/>
    </pattern>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="1.2" stdDeviation="1" flood-color="#3b2d1f" flood-opacity=".3"/>
    </filter>
    <symbol id="pylon-icon" viewBox="0 0 16 20">${PYLON_ART}</symbol>
    <symbol id="bolt-icon" viewBox="0 0 12 16">${BOLT_ART}</symbol>
    ${(['nuclear', 'hydro', 'wind', 'solar', 'fossil'] as PlantType[]).map((t) => `<symbol id="plant-${t}" viewBox="0 0 32 32">${PLANT_ART[t]}</symbol>`).join('')}
    <symbol id="train-icon" viewBox="0 0 36 18">${TRAIN_ART}</symbol>
  </defs>

  <rect class="sea-bg" width="${MAP_W}" height="${MAP_H}" fill="#b8dceb"/>
  <rect width="${MAP_W}" height="${MAP_H}" fill="url(#waves)"/>

  <g class="layer-countries">${countryMarkup}</g>
  <g class="layer-grid">${gridMarkup}</g>
  <g class="layer-routes">${routeMarkup}</g>
  <g class="layer-cities">${cityMarkup}</g>
  <g class="layer-labels">${seaLabels}${countryLabels}${contextLabels}</g>
  <g class="layer-city-labels">${cityLabels}</g>
  <g class="layer-plants">${plantMarkup}</g>
  <g class="layer-decor">${boats}${compass}</g>
  `;
}

type Box = { x: number; y: number; w: number; h: number };

function overlapArea(a: Box, b: Box, pad: number): number {
  const x = Math.min(a.x + a.w, b.x + b.w + pad) - Math.max(a.x, b.x - pad);
  const y = Math.min(a.y + a.h, b.y + b.h + pad) - Math.max(a.y, b.y - pad);
  return x > 0 && y > 0 ? x * y : 0;
}

/**
 * Pylon and bolt markers sit at the midpoint of each power link by default,
 * which often lands them on a city label, plant icon or another marker.
 * Slide each marker along its own cable and keep it where it covers the least
 * of what is already drawn; short links that cannot fit one get none.
 */
function placeGridIcons(svg: SVGSVGElement): void {
  const blocked: Box[] = [];
  for (const el of svg.querySelectorAll<SVGGraphicsElement>('.city-label, .country-label, .sea-label')) {
    const b = el.getBBox();
    blocked.push({ x: b.x - 1, y: b.y - 1, w: b.width + 2, h: b.height + 2 });
  }
  for (const g of svg.querySelectorAll<SVGGElement>('.plant')) {
    const m = /translate\(([-0-9.]+) ([-0-9.]+)\)/.exec(g.getAttribute('transform') ?? '');
    if (m === null) continue;
    blocked.push({ x: Number(m[1]) - 9, y: Number(m[2]) - 9, w: 18, h: 18 });
  }
  for (const g of svg.querySelectorAll<SVGGElement>('.city')) {
    const m = /translate\(([-0-9.]+) ([-0-9.]+)\)/.exec(g.getAttribute('transform') ?? '');
    if (m === null) continue;
    blocked.push({ x: Number(m[1]) - 3, y: Number(m[2]) - 3, w: 6, h: 6 });
  }
  blocked.push({ x: 39, y: 567, w: 54, h: 85 }); // compass

  const placed: Box[] = [];
  const links = [...svg.querySelectorAll<SVGGElement>('.grid-link')];

  for (const link of links) {
    const path = link.querySelector<SVGPathElement>('.grid-path');
    const icon = link.querySelector<SVGUseElement>('.grid-icon');
    if (path === null || icon === null) continue;
    const isAc = link.classList.contains('ac');
    const w = isAc ? 13 : 10;
    const h = isAc ? 17 : 14;
    const len = path.getTotalLength();
    if (len < 22) {
      icon.style.display = 'none';
      continue;
    }

    let best: { px: number; py: number; cost: number; overlap: number } | null = null;
    for (let i = 0; i <= 32; i++) {
      const t = 0.06 + (0.88 * i) / 32;
      const pt = path.getPointAtLength(len * t);
      const box: Box = { x: pt.x - w / 2, y: pt.y - h / 2, w, h };
      if (box.x < 6 || box.y < 6 || box.x + w > MAP_W - 6 || box.y + h > MAP_H - 6) continue;
      let overlap = 0;
      for (const b of blocked) overlap += overlapArea(box, b, 1);
      for (const b of placed) overlap += overlapArea(box, b, 1) * 4;
      const cost = overlap * 40 + Math.abs(t - 0.5) * len; // clean beats central
      if (best === null || cost < best.cost) best = { px: pt.x, py: pt.y, cost, overlap };
    }

    if (best === null || best.overlap > 120) {
      icon.style.display = 'none';
      continue;
    }
    icon.setAttribute('x', String(fmt(best.px - w / 2)));
    icon.setAttribute('y', String(fmt(best.py - h / 2)));
    placed.push({ x: best.px - w / 2, y: best.py - h / 2, w, h });
  }
}

function legendIcon(type: PlantType): string {
  return `<svg viewBox="0 0 32 32" class="legend-plant-icon" aria-hidden="true">${PLANT_ART[type]}</svg>`;
}

function panelMarkup(): string {
  const euCount = COUNTRIES.filter((c) => c.eligible).length;
  return `
  <div class="panel-inner">
    <header class="panel-head">
      <div class="kicker">DAY 16 · CARTOON ATLAS</div>
      <h1>Europe, <em>railed</em> &amp; <em>wired</em></h1>
      <p class="lede">Real main-line railways, cross-border power links and big power plants — drawn like a sticker book. The EU, its close partners and the Western Balkans.</p>
    </header>

    <div class="layer-bar" role="group" aria-label="Map layers">
      <button class="layer-btn" data-layer="rail" aria-pressed="true"><svg class="swatch swatch-rail" viewBox="0 0 18 10" aria-hidden="true"><defs><linearGradient id="sw-rail" x1="0" x2="1"><stop offset="0" stop-color="#d63f5c"/><stop offset=".5" stop-color="#8b5cf6"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs><path d="M1 5H17" stroke="#3b2d1f" stroke-width="5.4" opacity=".55" stroke-linecap="round"/><path d="M1 5H17" stroke="url(#sw-rail)" stroke-width="3.4" stroke-linecap="round"/><path d="M1 5H17" stroke="#fff8e7" stroke-width="3.4" stroke-dasharray="1 3"/></svg>Rails</button>
      <button class="layer-btn" data-layer="grid" aria-pressed="true"><svg class="swatch swatch-grid" viewBox="0 0 18 10" aria-hidden="true"><path d="M1 5H17" stroke="#2f4052" stroke-width="1.7" opacity=".75"/><path d="M1 5H17" stroke="#ffc93c" stroke-width="2.4" stroke-dasharray="2.2 4" stroke-linecap="round"/></svg>Grid</button>
      <button class="layer-btn" data-layer="plants" aria-pressed="true"><svg class="swatch swatch-plant" viewBox="0 0 18 10" aria-hidden="true"><circle cx="9" cy="5" r="4" fill="#fff8e7" stroke="#8b5cf6" stroke-width="1.3"/><circle cx="9" cy="5" r="1.4" fill="#8b5cf6"/></svg>Plants</button>
      <button class="layer-btn" data-layer="labels" aria-pressed="true">Labels</button>
    </div>

    <div class="info-wrap">
      <div id="info" class="info-card"></div>
    </div>

    <div class="legend">
      <div class="legend-title">Key</div>
      <div class="legend-note">Each corridor has its own colour so lines stay distinct.</div>
      <div class="legend-row">
        <svg viewBox="0 0 64 18" class="legend-line" aria-hidden="true">
          <defs><linearGradient id="legend-rail" x1="0" x2="1"><stop offset="0" stop-color="#d63f5c"/><stop offset=".5" stop-color="#8b5cf6"/><stop offset="1" stop-color="#0ea5e9"/></linearGradient></defs>
          <path d="M3 9 L61 9" stroke="#3b2d1f" stroke-width="7.5" opacity=".55" stroke-linecap="round"/>
          <path d="M3 9 L61 9" stroke="url(#legend-rail)" stroke-width="5.2" stroke-linecap="round"/>
          <path d="M3 9 L61 9" stroke="#fff8e7" stroke-width="5.2" stroke-dasharray="1.2 7.5"/>
        </svg>
        <span>Rail corridor — click for the route</span>
      </div>
      <div class="legend-row">
        <svg viewBox="0 0 64 18" class="legend-line" aria-hidden="true">
          <path d="M3 9 L61 9" stroke="#2f4052" stroke-width="1.8" opacity=".75"/>
          <path d="M3 9 L61 9" stroke="#ffc93c" stroke-width="2.3" stroke-dasharray="2.2 12.8" stroke-linecap="round"/>
          <circle cx="32" cy="9" r="4.6" fill="#f6ecd6" stroke="#3b2d1f" stroke-width=".9"/>
          <text x="32" y="11.3" text-anchor="middle" font-size="7" font-weight="700" fill="#2a2118">⚡</text>
        </svg>
        <span>Power link — yellow pulse = power flow</span>
      </div>
      <div class="legend-plants">
        ${(['nuclear', 'hydro', 'wind', 'solar', 'fossil'] as PlantType[]).map((t) => `<div class="legend-plant">${legendIcon(t)}<span>${PLANT_TYPE_LABEL[t]}</span></div>`).join('')}
      </div>
    </div>

    <div class="stat-strip">${euCount} countries · ${ROUTES.length} main routes · ${GRID_LINKS.length} power links · ${PLANTS.length} plants</div>
    <div class="footnote">A curated cartoon, not a complete network. Geography from Natural Earth; plant and grid figures are approximate. Not for navigation.</div>
  </div>`;
}

// ---------- interaction ----------

type Item =
  | { kind: 'route'; route: Route }
  | { kind: 'grid'; link: GridLink }
  | { kind: 'plant'; plant: Plant }
  | { kind: 'country'; country: Country };

const routesById = new Map(ROUTES.map((r) => [r.id, r]));
const gridById = new Map(GRID_LINKS.map((g) => [g.id, g]));
const plantsById = new Map(PLANTS.map((p) => [p.id, p]));
const countriesById = new Map(COUNTRIES.map((c) => [c.id, c]));

function itemFromElement(el: Element | null): Item | null {
  if (el === null) return null;
  const holder = el.closest('[data-kind]');
  if (holder === null) return null;
  const kind = holder.getAttribute('data-kind');
  const id = holder.getAttribute('data-id');
  if (kind === null || id === null) return null;
  if (kind === 'route') {
    const route = routesById.get(id);
    return route ? { kind: 'route', route } : null;
  }
  if (kind === 'grid') {
    const link = gridById.get(id);
    return link ? { kind: 'grid', link } : null;
  }
  if (kind === 'plant') {
    const plant = plantsById.get(id);
    return plant ? { kind: 'plant', plant } : null;
  }
  if (kind === 'country') {
    const country = countriesById.get(id);
    return country ? { kind: 'country', country } : null;
  }
  return null;
}

function tipFor(item: Item): { title: string; sub: string } {
  if (item.kind === 'route') {
    return { title: item.route.name, sub: item.route.tag };
  }
  if (item.kind === 'grid') {
    return {
      title: item.link.name,
      sub: `${item.link.kind === 'hvdc' ? 'HVDC interconnector' : 'AC corridor'} · ${item.link.gw}`,
    };
  }
  if (item.kind === 'plant') {
    return {
      title: item.plant.name,
      sub: `${PLANT_TYPE_LABEL[item.plant.type]} · ${item.plant.cap}`,
    };
  }
  return { title: item.country.name, sub: countryStatus(item.country) };
}

function infoFor(item: Item): { chip: string; title: string; sub: string; body: string } {
  if (item.kind === 'route') {
    const r = item.route;
    const first = PLACES[r.cities[0]!]?.name ?? r.cities[0]!;
    const last = PLACES[r.cities[r.cities.length - 1]!]?.name ?? r.cities[r.cities.length - 1]!;
    const chip = `<span class="info-chip route-chip" style="background:${r.color}"></span>`;
    return {
      chip,
      title: r.name,
      sub: `${r.tag} · ${first} → ${last}`,
      body: r.desc,
    };
  }
  if (item.kind === 'grid') {
    const g = item.link;
    const chip = `<span class="info-chip grid-chip">⚡</span>`;
    return {
      chip,
      title: g.name,
      sub: `${g.kind === 'hvdc' ? 'HVDC interconnector' : 'AC cross-border corridor'} · ${g.gw}`,
      body: `${g.desc} Ends: ${place(g.from).name} – ${place(g.to).name}.`,
    };
  }
  if (item.kind === 'plant') {
    const p = item.plant;
    const chip = `<span class="info-chip plant-chip">${legendIcon(p.type)}</span>`;
    return {
      chip,
      title: p.name,
      sub: `${PLANT_TYPE_LABEL[p.type]} · ${p.cap}`,
      body: p.desc,
    };
  }
  const c = item.country;
  const chip = `<span class="info-chip country-chip ${c.eligible ? 'eu' : 'ctx'}">${c.id === 'GBR' ? '★' : '●'}</span>`;
  return {
    chip,
    title: c.name,
    sub: countryStatus(c),
    body: countryNote(c),
  };
}

function app(): void {
  const root = document.querySelector<HTMLElement>('#app');
  if (root === null) throw new Error('Missing #app');

  root.innerHTML = `
    <div class="shell">
      <section class="map-card">
        <div class="map-stamp">main lines only · not to scale</div>
        <svg id="map" class="map" viewBox="0 0 ${MAP_W} ${MAP_H}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Cartoon map of Europe with railways, power grid and power plants" xmlns:xlink="http://www.w3.org/1999/xlink">
          ${buildMapSvg()}
        </svg>
      </section>
      <aside class="panel">${panelMarkup()}</aside>
    </div>
    <div id="tip" class="tip" role="status" aria-live="polite"></div>
  `;

  const svg = document.querySelector<SVGSVGElement>('#map');
  const info = document.querySelector<HTMLElement>('#info');
  const tip = document.querySelector<HTMLElement>('#tip');
  if (svg === null || info === null || tip === null) throw new Error('Map failed to initialise');

  placeGridIcons(svg);

  let selectedEl: Element | null = null;
  let selectedItem: Item | null = null;
  let hoverEl: Element | null = null;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  let trainEl: SVGGElement | null = null;
  let trainRaf = 0;
  let plantAnimGroup: SVGGElement | null = null;
  let plantAnimUse: SVGUseElement | null = null;
  let plantAnimRaf = 0;

  const stopTrain = () => {
    if (trainRaf !== 0) cancelAnimationFrame(trainRaf);
    trainRaf = 0;
    trainEl?.remove();
    trainEl = null;
  };

  const addTrain = (routeEl: Element, route: Route) => {
    stopTrain();
    const path = routeEl.querySelector<SVGPathElement>('.rail-color');
    if (path === null) return;
    const len = path.getTotalLength();
    if (len < 24) return;
    const train = document.createElementNS(SVG_NS, 'g');
    train.setAttribute('class', 'train');
    train.style.color = route.color;
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#train-icon');
    use.setAttribute('x', '-18');
    use.setAttribute('y', '-9');
    use.setAttribute('width', '36');
    use.setAttribute('height', '18');
    train.appendChild(use);
    routeEl.appendChild(train);
    trainEl = train;
    const speed = 28;
    let dist = 0;
    let face = 1;
    let last = performance.now();
    const step = (now: number) => {
      if (trainEl !== train) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      dist += speed * dt;
      if (dist > len) dist -= len;
      const p = path.getPointAtLength(dist);
      const ahead = path.getPointAtLength(Math.min(len, dist + 1.5));
      const dx = ahead.x - p.x;
      const dy = ahead.y - p.y;
      if (Math.abs(dx) > 0.01) face = dx >= 0 ? 1 : -1;
      const theta = Math.atan2(dy, dx);
      let phi = face === 1 ? theta : theta + Math.PI;
      if (phi > Math.PI) phi -= 2 * Math.PI;
      if (phi < -Math.PI) phi += 2 * Math.PI;
      const deg = (phi * 180) / Math.PI;
      train.setAttribute('transform', `translate(${fmt(p.x)} ${fmt(p.y)}) rotate(${deg.toFixed(1)}) scale(${face} 1)`);
      trainRaf = requestAnimationFrame(step);
    };
    trainRaf = requestAnimationFrame(step);
  };

  const stopPlantAnim = () => {
    if (plantAnimRaf !== 0) cancelAnimationFrame(plantAnimRaf);
    plantAnimRaf = 0;
    plantAnimGroup?.remove();
    plantAnimGroup = null;
    if (plantAnimUse !== null) plantAnimUse.style.display = '';
    plantAnimUse = null;
  };

  const animatePlant = (plantEl: Element, plant: Plant) => {
    stopPlantAnim();
    const use = plantEl.querySelector<SVGUseElement>('use');
    if (use === null) return;
    use.style.display = 'none';
    plantAnimUse = use;
    const group = document.createElementNS(SVG_NS, 'g');
    group.setAttribute('class', 'plant-anim');
    group.setAttribute('transform', 'translate(-10.5 -10.5) scale(0.65625)');
    group.innerHTML = PLANT_FX_ART[plant.type];
    plantEl.appendChild(group);
    plantAnimGroup = group;
    const q = (sel: string) => group.querySelector<SVGElement>(sel);
    const rotor = q('.fx-rotor');
    const atom = q('.fx-atom');
    const steam = q('.fx-steam');
    const rays = q('.fx-rays');
    const sun = q('.fx-sun');
    const panel = q('.fx-panel');
    const wave = q('.fx-wave');
    const ripple = q('.fx-ripple');
    const smoke = q('.fx-smoke');
    const start = performance.now();
    const step = (now: number) => {
      if (plantAnimGroup !== group) return;
      const t = (now - start) / 1000;
      if (plant.type === 'wind') {
        rotor?.setAttribute('transform', `rotate(${((t * 260) % 360).toFixed(1)} 16 13)`);
      } else if (plant.type === 'nuclear') {
        atom?.setAttribute('transform', `rotate(${((t * 140) % 360).toFixed(1)} 16 17)`);
        if (steam !== null) {
          steam.setAttribute('opacity', (0.55 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2.4))).toFixed(2));
          steam.setAttribute('transform', `translate(0 ${(-0.8 * (0.5 + 0.5 * Math.sin(t * 1.7))).toFixed(2)})`);
        }
      } else if (plant.type === 'solar') {
        rays?.setAttribute('transform', `rotate(${((t * 40) % 360).toFixed(1)} 24 8)`);
        sun?.setAttribute('r', (4.4 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2.8))).toFixed(2));
        panel?.setAttribute('opacity', (0.78 + 0.22 * (0.5 + 0.5 * Math.sin(t * 2.1))).toFixed(2));
      } else if (plant.type === 'hydro') {
        wave?.setAttribute('stroke-dashoffset', (-((t * 8) % 9.6)).toFixed(2));
        ripple?.setAttribute('transform', `translate(0 ${(0.8 * Math.sin(t * 2.2)).toFixed(2)})`);
      } else if (plant.type === 'fossil') {
        if (smoke !== null) {
          smoke.setAttribute('opacity', (0.5 + 0.5 * (0.5 + 0.5 * Math.sin(t * 2.2))).toFixed(2));
          smoke.setAttribute('transform', `translate(${(1.2 * Math.sin(t * 1.3)).toFixed(2)} ${(-1.6 * (0.5 + 0.5 * Math.sin(t * 1.6))).toFixed(2)})`);
        }
      }
      plantAnimRaf = requestAnimationFrame(step);
    };
    plantAnimRaf = requestAnimationFrame(step);
  };

  const defaultInfo = () => {
    info.innerHTML = `
      <div class="info-head">
        <span class="info-chip big-star">✦</span>
        <div><h2>Pick a route, a plant or a power link</h2><div class="sub">Hover for a peek; click for animation.</div></div>
      </div>
      <p>Every line here is a real main corridor, simplified for a cartoon. Grey countries are shown for context only.</p>
      <div class="info-actions">
        <button class="mini-btn" id="random-btn" type="button">✦ Surprise me</button>
      </div>`;
  };
  defaultInfo();

  const renderInfo = (item: Item) => {
    const d = infoFor(item);
    info.innerHTML = `
      <div class="info-head">
        ${d.chip}
        <div><h2>${d.title}</h2><div class="sub">${d.sub}</div></div>
      </div>
      <p>${d.body}</p>
      <div class="info-actions">
        <button class="mini-btn" id="random-btn" type="button">✦ Surprise me</button>
        <button class="mini-btn ghost" id="clear-btn" type="button">Clear</button>
      </div>`;
  };

  const clearSelection = () => {
    if (selectedEl !== null) selectedEl.classList.remove('selected');
    selectedEl = null;
    selectedItem = null;
    stopTrain();
    stopPlantAnim();
    defaultInfo();
  };

  const selectItem = (item: Item, el: Element) => {
    if (selectedEl !== null) selectedEl.classList.remove('selected');
    selectedEl = el;
    selectedItem = item;
    el.classList.add('selected');
    stopTrain();
    stopPlantAnim();
    if (item.kind === 'route') addTrain(el, item.route);
    else if (item.kind === 'plant') animatePlant(el, item.plant);
    renderInfo(item);
  };

  const randomPick = () => {
    const pool: { item: Item; el: Element }[] = [];
    for (const g of svg.querySelectorAll<Element>('[data-kind="route"]')) {
      const item = itemFromElement(g);
      if (item) pool.push({ item, el: g });
    }
    for (const g of svg.querySelectorAll<Element>('[data-kind="grid"]')) {
      const item = itemFromElement(g);
      if (item) pool.push({ item, el: g });
    }
    for (const g of svg.querySelectorAll<Element>('[data-kind="plant"]')) {
      const item = itemFromElement(g);
      if (item) pool.push({ item, el: g });
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick !== undefined) {
      selectItem(pick.item, pick.el);
      if (selectedItem !== null) renderInfo(selectedItem);
    }
  };

  // layer toggles
  const layerMap: Record<string, string> = {
    rail: 'hide-rail',
    grid: 'hide-grid',
    plants: 'hide-plants',
    labels: 'hide-labels',
  };
  for (const btn of document.querySelectorAll<HTMLButtonElement>('.layer-btn')) {
    btn.addEventListener('click', () => {
      const layer = btn.dataset.layer;
      if (layer === undefined) return;
      const cls = layerMap[layer];
      if (cls === undefined) return;
      const hidden = svg.classList.toggle(cls);
      btn.setAttribute('aria-pressed', String(!hidden));
      btn.classList.toggle('off', hidden);
    });
  }

  // map hover + tooltip
  const showTip = (item: Item, x: number, y: number) => {
    const t = tipFor(item);
    tip.innerHTML = `<strong>${t.title}</strong><span>${t.sub}</span>`;
    tip.classList.add('show');
    const pad = 14;
    const w = tip.offsetWidth;
    const h = tip.offsetHeight;
    let left = x + pad;
    let top = y - h - pad;
    if (left + w > window.innerWidth - 8) left = x - w - pad;
    if (top < 8) top = y + pad;
    tip.style.left = `${Math.max(8, left)}px`;
    tip.style.top = `${Math.max(8, top)}px`;
  };

  const hideTip = () => tip.classList.remove('show');

  const onPointer = (e: PointerEvent) => {
    const target = e.target instanceof Element ? e.target : null;
    const item = itemFromElement(target);
    if (item === null) {
      hoverEl = null;
      hideTip();
      return;
    }
    const holder = target!.closest('[data-kind]');
    if (holder !== hoverEl) {
      hoverEl = holder;
    }
    showTip(item, e.clientX, e.clientY);
  };

  svg.addEventListener('pointermove', onPointer);
  svg.addEventListener('pointerdown', onPointer);
  svg.addEventListener('pointerleave', () => {
    hoverEl = null;
    hideTip();
  });

  svg.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    const item = itemFromElement(target);
    if (item === null) {
      clearSelection();
      return;
    }
    const holder = target!.closest('[data-kind]');
    if (holder !== null) {
      selectItem(item, holder);
      hideTip();
    }
  });

  // buttons inside the info card (delegated because the card is re-rendered)
  info.addEventListener('click', (e) => {
    const target = e.target instanceof Element ? e.target : null;
    if (target === null) return;
    if (target.closest('#random-btn') !== null) {
      randomPick();
    } else if (target.closest('#clear-btn') !== null) {
      clearSelection();
    }
  });

  // keyboard: Enter/Space on focused map items would need focus; not required.
  // Esc clears selection.
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') clearSelection();
  });

  // Make sure every route/grid/plant place exists (fail loudly during development).
  for (const r of ROUTES) for (const c of r.cities) if (PLACES[c] === undefined) throw new Error(`Missing city ${c} in route ${r.id}`);
  for (const g of GRID_LINKS) {
    if (PLACES[g.from] === undefined) throw new Error(`Missing grid node ${g.from} in ${g.id}`);
    if (PLACES[g.to] === undefined) throw new Error(`Missing grid node ${g.to} in ${g.id}`);
  }
}

app();

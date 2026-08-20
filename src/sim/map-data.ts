import { destPoint, haversineM, initialBearing } from "./geo";
import { UAE_BBOX } from "./types";

/** Simplified UAE + Gulf coastline for the SA display (lon, lat). */
export const UAE_COAST: Array<[number, number]> = [
  [51.58, 24.32],
  [51.48, 24.52],
  [51.7, 24.2],
  [52.33, 24.16],
  [52.64, 24.18],
  [53.25, 24.3],
  [53.85, 24.18],
  [54.32, 24.42],
  [54.4, 24.52],
  [54.38, 24.48],
  [54.55, 24.5],
  [54.78, 24.85],
  [54.9, 25.05],
  [55.05, 25.12],
  [55.27, 25.25],
  [55.37, 25.27],
  [55.42, 25.36],
  [55.52, 25.35],
  [55.55, 25.58],
  [55.7, 25.6],
  [55.94, 25.8],
  [56.05, 26.05],
  [56.08, 26.08],
  [56.2, 26.04],
  [56.28, 25.8],
  [56.35, 25.6],
  [56.36, 25.12],
  [56.38, 24.96],
  [56.2, 24.5],
  [55.9, 24.25],
  [55.55, 23.9],
  [55.2, 22.95],
  [55.0, 22.63],
  [54.2, 22.7],
  [53.2, 22.95],
  [52.6, 23.15],
  [51.85, 23.5],
  [51.62, 23.9],
  [51.58, 24.32],
];

export const GULF_WATER: Array<[number, number]> = [
  [50.8, 26.6],
  [52.2, 26.6],
  [54.0, 26.2],
  [55.2, 26.4],
  [56.4, 26.55],
  [56.7, 26.2],
  [56.5, 25.6],
  [55.6, 25.3],
  [54.5, 24.6],
  [53.0, 24.2],
  [51.6, 24.4],
  [50.9, 25.4],
];

/** Major UAE highways (lon, lat). Simplified, not an AIP/GIS extract. */
export const HIGHWAYS: Array<{ id: string; name: string; weight: number; pts: Array<[number, number]> }> = [
  {
    id: "E11",
    name: "Sheikh Zayed E11",
    weight: 1.6,
    pts: [
      [51.56, 24.17],
      [51.76, 24.06],
      [52.12, 24.08],
      [52.73, 24.09],
      [53.12, 24.11],
      [53.42, 24.12],
      [53.78, 24.2],
      [54.12, 24.32],
      [54.37, 24.45],
      [54.52, 24.43],
      [54.68, 24.5],
      [54.88, 24.62],
      [55.0, 24.82],
      [55.07, 24.98],
      [55.14, 25.08],
      [55.22, 25.18],
      [55.27, 25.23],
      [55.33, 25.28],
      [55.42, 25.35],
      [55.48, 25.41],
      [55.55, 25.55],
      [55.72, 25.7],
      [55.94, 25.79],
      [56.02, 25.86],
    ],
  },
  {
    id: "E311",
    name: "Sheikh Mohammed bin Zayed E311",
    weight: 1.35,
    pts: [
      [54.58, 24.38],
      [54.72, 24.55],
      [54.95, 24.75],
      [55.15, 24.95],
      [55.32, 25.1],
      [55.42, 25.2],
      [55.5, 25.32],
      [55.58, 25.5],
      [55.8, 25.7],
      [55.95, 25.78],
    ],
  },
  {
    id: "E611",
    name: "Emirates Road E611",
    weight: 1.15,
    pts: [
      [54.72, 24.36],
      [54.9, 24.55],
      [55.15, 24.75],
      [55.32, 24.95],
      [55.48, 25.1],
      [55.58, 25.25],
      [55.65, 25.4],
      [55.75, 25.58],
      [55.92, 25.72],
    ],
  },
  {
    id: "E22",
    name: "Abu Dhabi–Al Ain E22",
    weight: 1.1,
    pts: [
      [54.65, 24.42],
      [54.85, 24.45],
      [55.1, 24.42],
      [55.35, 24.35],
      [55.55, 24.28],
      [55.75, 24.21],
    ],
  },
  {
    id: "E66",
    name: "Dubai–Al Ain E66",
    weight: 1.05,
    pts: [
      [55.32, 25.15],
      [55.45, 24.95],
      [55.55, 24.7],
      [55.62, 24.45],
      [55.7, 24.26],
    ],
  },
  {
    id: "E44",
    name: "Dubai–Hatta E44",
    weight: 0.85,
    pts: [
      [55.35, 25.23],
      [55.55, 25.1],
      [55.8, 24.95],
      [56.12, 24.8],
    ],
  },
  {
    id: "E88",
    name: "Sharjah–Kalba E88",
    weight: 0.9,
    pts: [
      [55.45, 25.35],
      [55.7, 25.3],
      [55.88, 25.29],
      [56.16, 25.31],
      [56.28, 25.22],
      [56.35, 25.08],
    ],
  },
  {
    id: "E99",
    name: "East coast E99",
    weight: 0.8,
    pts: [
      [55.94, 25.79],
      [56.1, 25.8],
      [56.27, 25.62],
      [56.36, 25.35],
      [56.34, 25.12],
    ],
  },
  {
    id: "E45",
    name: "Madinat Zayed / Liwa",
    weight: 0.55,
    pts: [
      [54.52, 24.38],
      [54.3, 24.2],
      [54.0, 23.9],
      [53.7, 23.65],
      [53.78, 23.13],
    ],
  },
  {
    id: "E11-JA",
    name: "Jebel Ali–DWC",
    weight: 1.2,
    pts: [
      [55.07, 24.98],
      [55.16, 24.9],
      [55.2, 24.85],
    ],
  },
  {
    id: "KHAIL",
    name: "Al Khail",
    weight: 1.25,
    pts: [
      [55.18, 25.05],
      [55.28, 25.15],
      [55.38, 25.22],
    ],
  },
];

export const CITIES: Array<{ name: string; lon: number; lat: number }> = [
  { name: "Abu Dhabi", lon: 54.37, lat: 24.47 },
  { name: "Dubai", lon: 55.27, lat: 25.2 },
  { name: "Sharjah", lon: 55.41, lat: 25.35 },
  { name: "Ajman", lon: 55.48, lat: 25.41 },
  { name: "Al Ain", lon: 55.76, lat: 24.21 },
  { name: "RAK", lon: 55.94, lat: 25.79 },
  { name: "Fujairah", lon: 56.33, lat: 25.12 },
  { name: "Liwa", lon: 53.78, lat: 23.13 },
  { name: "Ruwais", lon: 52.73, lat: 24.11 },
  { name: "Sila", lon: 51.76, lat: 24.06 },
  { name: "Hatta", lon: 56.12, lat: 24.8 },
  { name: "Khor Fakkan", lon: 56.36, lat: 25.35 },
];

export const URBAN: Array<{ lon: number; lat: number; rKm: number; density: number }> = [
  { lon: 55.27, lat: 25.2, rKm: 22, density: 1 },
  { lon: 55.45, lat: 25.38, rKm: 14, density: 0.92 },
  { lon: 54.45, lat: 24.45, rKm: 16, density: 0.88 },
  { lon: 55.16, lat: 24.95, rKm: 11, density: 0.75 },
  { lon: 55.76, lat: 24.22, rKm: 10, density: 0.7 },
  { lon: 55.94, lat: 25.79, rKm: 8, density: 0.6 },
  { lon: 56.33, lat: 25.12, rKm: 6, density: 0.5 },
  { lon: 52.73, lat: 24.11, rKm: 6, density: 0.45 },
  { lon: 54.55, lat: 24.25, rKm: 7, density: 0.4 },
];

export interface RoadSample {
  lat: number;
  lon: number;
  heading: number;
  weight: number;
}

export const ROAD_SAMPLES: RoadSample[] = [];

function pointInPoly(pts: Array<[number, number]>, lon: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i]![0];
    const yi = pts[i]![1];
    const xj = pts[j]![0];
    const yj = pts[j]![1];
    const intersect = yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-15) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isLand(lat: number, lon: number): boolean {
  return pointInPoly(UAE_COAST, lon, lat);
}

export function urbanDensity(lat: number, lon: number): number {
  let best = 0;
  for (const u of URBAN) {
    const dKm = haversineM(lat, lon, u.lat, u.lon) / 1000;
    if (dKm < u.rKm) {
      const f = (1 - dKm / u.rKm) ** 1.2 * u.density;
      if (f > best) best = f;
    }
  }
  return best;
}

/** 0 coast/oasis, 1 Empty Quarter. */
export function desertFactor(lat: number, lon: number): number {
  if (urbanDensity(lat, lon) > 0.25) return 0;
  // Al Ain oasis corridor
  if (lat > 24.05 && lat < 24.4 && lon > 55.5 && lon < 55.95) return 0.08;
  let d = 0;
  if (lat < 23.45 && lon < 54.9) d = 1;
  else if (lat < 23.8 && lon < 54.4) d = 0.95;
  else if (lat < 24.15 && lon < 53.6) d = 0.88;
  else if (lat < 23.7 && lon > 54.5 && lon < 55.55) d = 0.9;
  else d = Math.max(0, Math.min(1, (24.05 - lat) * 0.45 + (lon < 53.2 ? 0.25 : 0)));
  return d;
}

function buildRoadSamples(): void {
  ROAD_SAMPLES.length = 0;
  const stepM = 700;
  for (const hw of HIGHWAYS) {
    for (let i = 0; i < hw.pts.length - 1; i++) {
      const a = hw.pts[i]!;
      const b = hw.pts[i + 1]!;
      const dist = haversineM(a[1], a[0], b[1], b[0]);
      const n = Math.max(1, Math.ceil(dist / stepM));
      const hdg = initialBearing(a[1], a[0], b[1], b[0]);
      for (let k = 0; k < n; k++) {
        const f = k / n;
        const lat = a[1] + (b[1] - a[1]) * f;
        const lon = a[0] + (b[0] - a[0]) * f;
        const urb = urbanDensity(lat, lon);
        const des = desertFactor(lat, lon);
        const w = hw.weight * (0.45 + urb * 2.4) * (1 - 0.75 * des);
        ROAD_SAMPLES.push({ lat, lon, heading: hdg, weight: Math.max(0.08, w) });
      }
    }
  }
}

buildRoadSamples();

let roadWeightSum = 0;
const roadCum: number[] = [];
for (const s of ROAD_SAMPLES) {
  roadWeightSum += s.weight;
  roadCum.push(roadWeightSum);
}

function pickRoad(u: number): RoadSample {
  const t = u * roadWeightSum;
  let lo = 0;
  let hi = roadCum.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (roadCum[mid]! < t) lo = mid + 1;
    else hi = mid;
  }
  return ROAD_SAMPLES[lo]!;
}

export function sampleRoadPoint(
  rng: () => number,
  jitterM = 90,
): { lat: number; lon: number; heading: number } {
  const s = pickRoad(rng());
  const side = rng() < 0.5 ? 90 : -90;
  const off = Math.abs(
    Math.sqrt(-2 * Math.log(Math.max(rng(), 1e-12))) * Math.cos(2 * Math.PI * rng()),
  ) * jitterM;
  const p = destPoint(s.lat, s.lon, s.heading + side, Math.min(450, off));
  return { lat: p.lat, lon: p.lon, heading: s.heading };
}

export function sampleUrbanPoint(rng: () => number): { lat: number; lon: number } {
  const u = URBAN[Math.floor(rng() * URBAN.length)]!;
  const ang = rng() * Math.PI * 2;
  const r = u.rKm * 1000 * Math.sqrt(rng()) * 0.85;
  const p = destPoint(u.lat, u.lon, (ang * 180) / Math.PI, r);
  return { lat: p.lat, lon: p.lon };
}

/** Relative PSR clutter intensity. Roads and cities high, Empty Quarter near zero. */
export function clutterWeight(lat: number, lon: number): number {
  if (!isLand(lat, lon)) return 0.1;
  const urb = urbanDensity(lat, lon);
  const des = desertFactor(lat, lon);
  let dRoadKm = 40;
  // coarse nearest-road via a few random? too slow. Use precomputed grid.
  dRoadKm = nearestRoadKm(lat, lon);
  let w = 0.1;
  if (dRoadKm < 0.18) w += 14 * (1 - dRoadKm / 0.18);
  else if (dRoadKm < 0.9) w += 3.8 * (1 - dRoadKm / 0.9);
  else if (dRoadKm < 2.4) w += 0.7 * (1 - dRoadKm / 2.4);
  w += urb * 6.5;
  w *= 1 - 0.94 * des;
  return w;
}

const G_LAT = 72;
const G_LON = 96;
const ROAD_GRID = new Float32Array(G_LAT * G_LON);
const WEIGHT_GRID = new Float32Array(G_LAT * G_LON);
export const CLUTTER_WMAX = 16;

function gridIdx(lat: number, lon: number): number {
  const j = Math.max(
    0,
    Math.min(G_LAT - 1, Math.floor(((lat - UAE_BBOX.latMin) / (UAE_BBOX.latMax - UAE_BBOX.latMin)) * G_LAT)),
  );
  const i = Math.max(
    0,
    Math.min(G_LON - 1, Math.floor(((lon - UAE_BBOX.lonMin) / (UAE_BBOX.lonMax - UAE_BBOX.lonMin)) * G_LON)),
  );
  return j * G_LON + i;
}

function buildGrids(): void {
  ROAD_GRID.fill(40);
  for (const s of ROAD_SAMPLES) {
    const j0 = ((s.lat - UAE_BBOX.latMin) / (UAE_BBOX.latMax - UAE_BBOX.latMin)) * G_LAT;
    const i0 = ((s.lon - UAE_BBOX.lonMin) / (UAE_BBOX.lonMax - UAE_BBOX.lonMin)) * G_LON;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        const j = Math.round(j0) + dj;
        const i = Math.round(i0) + di;
        if (j < 0 || j >= G_LAT || i < 0 || i >= G_LON) continue;
        const lat = UAE_BBOX.latMin + ((j + 0.5) / G_LAT) * (UAE_BBOX.latMax - UAE_BBOX.latMin);
        const lon = UAE_BBOX.lonMin + ((i + 0.5) / G_LON) * (UAE_BBOX.lonMax - UAE_BBOX.lonMin);
        const d = haversineM(lat, lon, s.lat, s.lon) / 1000;
        const idx = j * G_LON + i;
        if (d < ROAD_GRID[idx]!) ROAD_GRID[idx] = d;
      }
    }
  }
  for (let j = 0; j < G_LAT; j++) {
    for (let i = 0; i < G_LON; i++) {
      const lat = UAE_BBOX.latMin + ((j + 0.5) / G_LAT) * (UAE_BBOX.latMax - UAE_BBOX.latMin);
      const lon = UAE_BBOX.lonMin + ((i + 0.5) / G_LON) * (UAE_BBOX.lonMax - UAE_BBOX.lonMin);
      const idx = j * G_LON + i;
      const urb = urbanDensity(lat, lon);
      const des = desertFactor(lat, lon);
      const land = isLand(lat, lon);
      const dRoadKm = ROAD_GRID[idx]!;
      let w = land ? 0.1 : 0.1;
      if (dRoadKm < 0.18) w += 14 * (1 - dRoadKm / 0.18);
      else if (dRoadKm < 0.9) w += 3.8 * (1 - dRoadKm / 0.9);
      else if (dRoadKm < 2.4) w += 0.7 * (1 - dRoadKm / 2.4);
      w += urb * 6.5;
      if (land) w *= 1 - 0.94 * des;
      else w = 0.1;
      WEIGHT_GRID[idx] = w;
    }
  }
}

buildGrids();

export function nearestRoadKm(lat: number, lon: number): number {
  return ROAD_GRID[gridIdx(lat, lon)]!;
}

export function clutterWeightFast(lat: number, lon: number): number {
  return WEIGHT_GRID[gridIdx(lat, lon)]!;
}

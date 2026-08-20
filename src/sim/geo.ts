import type { Lla, PolarMeas } from "./types";

export const NM_M = 1852;
export const FT_M = 0.3048;
export const KT_MPS = 0.514444;
export const R_WGS84_A = 6378137;
export const R_WGS84_E2 = 6.69437999014e-3;
/** 4/3 effective earth radius for radio-horizon (m). */
export const R_43 = (R_WGS84_A * 4) / 3;

export function deg2rad(d: number): number {
  return (d * Math.PI) / 180;
}
export function rad2deg(r: number): number {
  return (r * 180) / Math.PI;
}
export function wrap360(d: number): number {
  const x = d % 360;
  return x < 0 ? x + 360 : x;
}
export function wrap180(d: number): number {
  let x = ((d + 180) % 360) - 180;
  if (x < -180) x += 360;
  return x;
}
export function angDiffDeg(a: number, b: number): number {
  return Math.abs(wrap180(a - b));
}

export interface Ecef {
  x: number;
  y: number;
  z: number;
}

export function llaToEcef(lat: number, lon: number, altM: number): Ecef {
  const latr = deg2rad(lat);
  const lonr = deg2rad(lon);
  const sl = Math.sin(latr);
  const cl = Math.cos(latr);
  const N = R_WGS84_A / Math.sqrt(1 - R_WGS84_E2 * sl * sl);
  return {
    x: (N + altM) * cl * Math.cos(lonr),
    y: (N + altM) * cl * Math.sin(lonr),
    z: (N * (1 - R_WGS84_E2) + altM) * sl,
  };
}

export interface Enu {
  e: number;
  n: number;
  u: number;
}

export function ecefToEnu(origin: Lla, tgt: Ecef): Enu {
  const o = llaToEcef(origin.lat, origin.lon, origin.altM);
  const dx = tgt.x - o.x;
  const dy = tgt.y - o.y;
  const dz = tgt.z - o.z;
  const latr = deg2rad(origin.lat);
  const lonr = deg2rad(origin.lon);
  const sl = Math.sin(latr);
  const cl = Math.cos(latr);
  const so = Math.sin(lonr);
  const co = Math.cos(lonr);
  return {
    e: -so * dx + co * dy,
    n: -sl * co * dx - sl * so * dy + cl * dz,
    u: cl * co * dx + cl * so * dy + sl * dz,
  };
}

export function polarFromRadar(
  radarLat: number,
  radarLon: number,
  radarAltM: number,
  tgtLat: number,
  tgtLon: number,
  tgtAltM: number,
): PolarMeas {
  const origin: Lla = { lat: radarLat, lon: radarLon, altM: radarAltM };
  const enu = ecefToEnu(origin, llaToEcef(tgtLat, tgtLon, tgtAltM));
  const horiz = Math.hypot(enu.e, enu.n);
  const slantM = Math.hypot(horiz, enu.u);
  const thetaDeg = wrap360(rad2deg(Math.atan2(enu.e, enu.n)));
  const elevDeg = rad2deg(Math.atan2(enu.u, horiz));
  return { rhoNm: slantM / NM_M, thetaDeg, elevDeg, slantM };
}

/** Inverse of polarFromRadar using local ENU + WGS84 origin (small-range). */
export function polarToLla(
  radarLat: number,
  radarLon: number,
  radarAltM: number,
  rhoNm: number,
  thetaDeg: number,
  elevDeg: number,
): { lat: number; lon: number; altM: number } {
  const slant = rhoNm * NM_M;
  const el = deg2rad(elevDeg);
  const az = deg2rad(thetaDeg);
  const horiz = slant * Math.cos(el);
  const u = slant * Math.sin(el);
  const e = horiz * Math.sin(az);
  const n = horiz * Math.cos(az);
  const latr = deg2rad(radarLat);
  const lonr = deg2rad(radarLon);
  const sl = Math.sin(latr);
  const cl = Math.cos(latr);
  const so = Math.sin(lonr);
  const co = Math.cos(lonr);
  const o = llaToEcef(radarLat, radarLon, radarAltM);
  const dx = -so * e - sl * co * n + cl * co * u;
  const dy = co * e - sl * so * n + cl * so * u;
  const dz = cl * n + sl * u;
  return ecefToLla(o.x + dx, o.y + dy, o.z + dz);
}

export function ecefToLla(x: number, y: number, z: number): {
  lat: number;
  lon: number;
  altM: number;
} {
  const a = R_WGS84_A;
  const e2 = R_WGS84_E2;
  const b = a * Math.sqrt(1 - e2);
  const ep2 = (a * a - b * b) / (b * b);
  const p = Math.hypot(x, y);
  const th = Math.atan2(a * z, b * p);
  const lat = Math.atan2(z + ep2 * b * Math.sin(th) ** 3, p - e2 * a * Math.cos(th) ** 3);
  const lon = Math.atan2(y, x);
  const sl = Math.sin(lat);
  const N = a / Math.sqrt(1 - e2 * sl * sl);
  const altM = p / Math.cos(lat) - N;
  return { lat: rad2deg(lat), lon: rad2deg(lon), altM };
}

export function haversineM(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const r = 6371000;
  const p1 = deg2rad(lat1);
  const p2 = deg2rad(lat2);
  const dp = deg2rad(lat2 - lat1);
  const dl = deg2rad(lon2 - lon1);
  const s =
    Math.sin(dp / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
  return 2 * r * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function initialBearing(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const p1 = deg2rad(lat1);
  const p2 = deg2rad(lat2);
  const dl = deg2rad(lon2 - lon1);
  const y = Math.sin(dl) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
  return wrap360(rad2deg(Math.atan2(y, x)));
}

export function destPoint(
  lat: number,
  lon: number,
  bearingDeg: number,
  distM: number,
): { lat: number; lon: number } {
  const r = 6371000;
  const d = distM / r;
  const br = deg2rad(bearingDeg);
  const p1 = deg2rad(lat);
  const l1 = deg2rad(lon);
  const p2 = Math.asin(
    Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(br),
  );
  const l2 =
    l1 +
    Math.atan2(
      Math.sin(br) * Math.sin(d) * Math.cos(p1),
      Math.cos(d) - Math.sin(p1) * Math.sin(p2),
    );
  return { lat: rad2deg(p2), lon: rad2deg(l2) };
}

/** Radio-horizon range (NM) using 4/3-earth, antenna + target heights in metres. */
export function radioHorizonNm(hRadarM: number, hTgtM: number): number {
  const hr = Math.max(0, hRadarM);
  const ht = Math.max(0, hTgtM);
  const d = Math.sqrt(2 * R_43 * hr) + Math.sqrt(2 * R_43 * ht);
  return d / NM_M;
}

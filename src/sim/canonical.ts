/**
 * Adapter to TomRathbun/ai_tracker_correlator canonical schema v1
 * (data/canonical/schema.md, src/data_schema.py).
 *
 * Stream: one measurement per JSONL line, ENU metres from the UAE origin
 * used by generate_streaming_training_data.py. Combined CAT048 plots are
 * split into PSR + SSR hits so the pairwise / hybrid trainers see the
 * same meas_type vocabulary they were trained on.
 */
import { ecefToEnu, FT_M, KT_MPS, llaToEcef, wrap180, wrap360 } from "./geo";
import { sensorFromTyp, type Cat048Plot, type SimResult, type TruthSample } from "./types";

export const SCHEMA_VERSION = 1;
/** Same origin as ai_tracker_correlator REGIONS["uae"]. */
export const UAE_ENU_ORIGIN = { lat: 24.4539, lon: 54.3773, altM: 0 } as const;

export type CanonicalMeasType = "PSR" | "SSR";

export interface CanonicalHit {
  t: number;
  sensor_id: number;
  radar_id: number;
  meas_type: CanonicalMeasType;
  type: CanonicalMeasType;
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  amplitude?: number;
  mode_3a?: string;
  mode3a?: string;
  mode_s?: string;
  track_id: number;
  is_clutter: boolean;
  gt_x?: number;
  gt_y?: number;
  gt_z?: number;
  gt_vx?: number;
  gt_vy?: number;
  gt_vz?: number;
  source_lat?: number | null;
  source_lon?: number | null;
  region: "uae";
  dataset_id: string;
  schema_version: number;
}

export interface CanonicalGtTrack {
  id: number;
  t: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  mode_3a?: string;
  mode_s?: string;
  callsign?: string;
}

export interface CanonicalBatchFrame {
  timestamp: number;
  t: number;
  measurements: CanonicalHit[];
  gt_tracks: CanonicalGtTrack[];
  schema_version: number;
}

export interface CanonicalRadar {
  sensor_id: number;
  radar_id: string;
  name: string;
  lat: number;
  lon: number;
  class: string;
}

export interface CanonicalQa {
  ok: boolean;
  n_rows: number;
  n_sensors: number;
  n_tracks: number;
  clutter_ratio: number;
  issues: string[];
  warnings: string[];
}

function r2(n: number, d: number): number {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

/** East/north metres + geometric altitude (m), matching the GH generator. */
export function llaToUaeEnu(lat: number, lon: number, altM: number): { x: number; y: number; z: number } {
  const enu = ecefToEnu(UAE_ENU_ORIGIN, llaToEcef(lat, lon, altM));
  return { x: enu.e, y: enu.n, z: Math.max(0, altM) };
}

/** ENU velocity: vx east, vy north, vz up (m/s). Heading is clockwise from north. */
export function velEnu(headingDeg: number, tasKt: number, vsFpm: number): { vx: number; vy: number; vz: number } {
  const gs = tasKt * KT_MPS;
  const h = (headingDeg * Math.PI) / 180;
  return {
    vx: gs * Math.sin(h),
    vy: gs * Math.cos(h),
    vz: vsFpm * 0.00508,
  };
}

/** Stable integer track_id. Clutter → -1. T-0007 → 7, L-0003 → 10003. */
export function trackIdFromTruth(truthId: string | null, isClutter: boolean): number {
  if (isClutter || !truthId) return -1;
  const m = /^(T|L)-(\d+)$/i.exec(truthId);
  if (m) {
    const n = Number.parseInt(m[2]!, 10);
    return m[1]!.toUpperCase() === "L" ? 10_000 + n : n;
  }
  const digits = truthId.match(/\d+/);
  if (digits) return Number.parseInt(digits[0], 10) || -1;
  let h = 0;
  for (let i = 0; i < truthId.length; i++) h = (h * 33 + truthId.charCodeAt(i)) >>> 0;
  return (h % 900_000) + 1;
}

function indexTruth(samples: TruthSample[]): Map<string, TruthSample[]> {
  const m = new Map<string, TruthSample[]>();
  for (const s of samples) {
    const arr = m.get(s.id);
    if (arr) arr.push(s);
    else m.set(s.id, [s]);
  }
  return m;
}

function lerpTruth(arr: TruthSample[], t: number): TruthSample | undefined {
  if (!arr?.length) return undefined;
  if (t <= arr[0]!.tS) return arr[0];
  const last = arr[arr.length - 1]!;
  if (t >= last.tS) return last;
  let i = 1;
  while (i < arr.length && arr[i]!.tS < t) i += 1;
  const a = arr[i - 1]!;
  const b = arr[i]!;
  const f = (t - a.tS) / Math.max(1e-6, b.tS - a.tS);
  return {
    ...a,
    tS: t,
    lat: a.lat + (b.lat - a.lat) * f,
    lon: a.lon + (b.lon - a.lon) * f,
    altFt: a.altFt + (b.altFt - a.altFt) * f,
    headingDeg: wrap360(a.headingDeg + wrap180(b.headingDeg - a.headingDeg) * f),
    tasKt: a.tasKt + (b.tasKt - a.tasKt) * f,
    vsFpm: a.vsFpm + (b.vsFpm - a.vsFpm) * f,
  };
}

function measAltM(plot: Cat048Plot, gtAltM: number | null): number {
  if (plot.fl != null) return plot.fl * 100 * FT_M;
  if (plot.height3dFt != null) return plot.height3dFt * FT_M;
  if (gtAltM != null) return gtAltM;
  return 0;
}

function kindsForPlot(plot: Cat048Plot): CanonicalMeasType[] {
  const s = sensorFromTyp(plot.typ);
  if (s === "CMB") return ["PSR", "SSR"];
  if (s === "SSR") return ["SSR"];
  return ["PSR"];
}

function datasetIdFor(result: SimResult): string {
  return `stream_uae_plotforge_${result.runId}`;
}

function radarSic(result: SimResult, radarId: string): number {
  const r = result.radars.find((x) => x.id === radarId);
  return r?.sic ?? 0;
}

function emitHit(
  plot: Cat048Plot,
  kind: CanonicalMeasType,
  result: SimResult,
  gt: TruthSample | undefined,
  ds: string,
): CanonicalHit {
  const sensor = radarSic(result, plot.radarId);
  const clutter = plot.isClutter || !plot.truthId;
  const trackId = trackIdFromTruth(plot.truthId, clutter);
  const gtAltM = gt ? gt.altFt * FT_M : null;
  const altM = measAltM(plot, gtAltM);
  const meas = llaToUaeEnu(plot.latMeas, plot.lonMeas, altM);

  const hit: CanonicalHit = {
    t: r2(kind === "SSR" && sensorFromTyp(plot.typ) === "CMB" ? plot.tS + 0.01 : plot.tS, 4),
    sensor_id: sensor,
    radar_id: sensor,
    meas_type: kind,
    type: kind,
    x: r2(meas.x, 2),
    y: r2(meas.y, 2),
    z: r2(meas.z, 2),
    track_id: trackId,
    is_clutter: clutter || trackId === -1,
    region: "uae",
    dataset_id: ds,
    schema_version: SCHEMA_VERSION,
  };

  if (clutter) {
    hit.source_lat = null;
    hit.source_lon = null;
  } else if (gt) {
    const gxyz = llaToUaeEnu(gt.lat, gt.lon, gt.altFt * FT_M);
    const gvel = velEnu(gt.headingDeg, gt.tasKt, gt.vsFpm);
    hit.gt_x = r2(gxyz.x, 2);
    hit.gt_y = r2(gxyz.y, 2);
    hit.gt_z = r2(gxyz.z, 2);
    hit.gt_vx = r2(gvel.vx, 3);
    hit.gt_vy = r2(gvel.vy, 3);
    hit.gt_vz = r2(gvel.vz, 3);
    hit.source_lat = r2(gt.lat, 6);
    hit.source_lon = r2(gt.lon, 6);
  }

  if (kind === "PSR") {
    if (gt && !clutter) {
      const gvel = velEnu(gt.headingDeg, gt.tasKt, gt.vsFpm);
      hit.vx = r2(gvel.vx, 3);
      hit.vy = r2(gvel.vy, 3);
      hit.vz = r2(gvel.vz, 3);
    }
    // Trainer expects dBZ-like amplitude (~55 target, ~25 clutter), not PAM dBm.
    if (plot.pamDbm != null) hit.amplitude = r2(Math.max(5, Math.min(90, plot.pamDbm + 110)), 2);
  } else {
    if (plot.mode3a) {
      hit.mode_3a = plot.mode3a;
      hit.mode3a = plot.mode3a;
    }
    if (plot.icao24) hit.mode_s = plot.icao24.toUpperCase();
  }

  return hit;
}

export function toCanonicalStream(result: SimResult): CanonicalHit[] {
  const ds = datasetIdFor(result);
  const idx = indexTruth(result.truth);
  const out: CanonicalHit[] = [];
  for (const plot of result.plots) {
    const gt = plot.truthId ? lerpTruth(idx.get(plot.truthId) ?? [], plot.tS) : undefined;
    for (const kind of kindsForPlot(plot)) {
      out.push(emitHit(plot, kind, result, gt, ds));
    }
  }
  out.sort((a, b) => a.t - b.t || a.sensor_id - b.sensor_id || a.meas_type.localeCompare(b.meas_type));
  return out;
}

export function toCanonicalBatch(result: SimResult, binS = 1, hits?: CanonicalHit[]): CanonicalBatchFrame[] {
  const stream = hits ?? toCanonicalStream(result);
  const idx = indexTruth(result.truth);
  const acById = new Map(result.aircraft.map((a) => [a.id, a]));
  const buckets = new Map<number, CanonicalHit[]>();
  for (const h of stream) {
    const k = Math.floor(h.t / binS) * binS;
    const arr = buckets.get(k);
    if (arr) arr.push(h);
    else buckets.set(k, [h]);
  }
  const frames: CanonicalBatchFrame[] = [];
  for (const t of [...buckets.keys()].sort((a, b) => a - b)) {
    const measurements = buckets.get(t)!;
    const gt_tracks: CanonicalGtTrack[] = [];
    for (const [id, samples] of idx) {
      const s = lerpTruth(samples, t);
      if (!s) continue;
      const xyz = llaToUaeEnu(s.lat, s.lon, s.altFt * FT_M);
      const vel = velEnu(s.headingDeg, s.tasKt, s.vsFpm);
      const ac = acById.get(id);
      const row: CanonicalGtTrack = {
        id: trackIdFromTruth(id, false),
        t: r2(t, 4),
        x: r2(xyz.x, 2),
        y: r2(xyz.y, 2),
        z: r2(xyz.z, 2),
        vx: r2(vel.vx, 3),
        vy: r2(vel.vy, 3),
        vz: r2(vel.vz, 3),
      };
      if (ac?.squawk) row.mode_3a = ac.squawk;
      if (ac?.icao24) row.mode_s = ac.icao24.toUpperCase();
      if (ac?.callsign) row.callsign = ac.callsign;
      gt_tracks.push(row);
    }
    frames.push({
      timestamp: r2(t, 4),
      t: r2(t, 4),
      measurements,
      gt_tracks,
      schema_version: SCHEMA_VERSION,
    });
  }
  return frames;
}

export function canonicalRadarCatalog(result: SimResult): CanonicalRadar[] {
  return result.radars.map((r) => ({
    sensor_id: r.sic,
    radar_id: r.id,
    name: r.name,
    lat: r.lat,
    lon: r.lon,
    class: r.class,
  }));
}

export function canonicalStreamJsonl(hits: CanonicalHit[]): string {
  return hits.map((h) => JSON.stringify(h)).join("\n") + (hits.length ? "\n" : "");
}

export function canonicalBatchJsonl(frames: CanonicalBatchFrame[]): string {
  return frames.map((f) => JSON.stringify(f)).join("\n") + (frames.length ? "\n" : "");
}

/** Same gates as scripts/data/validate_dataset.py on the GH repo. */
export function validateCanonicalStream(hits: CanonicalHit[]): CanonicalQa {
  const issues: string[] = [];
  const warnings: string[] = [];
  const n = hits.length;
  if (n === 0) {
    return { ok: false, n_rows: 0, n_sensors: 0, n_tracks: 0, clutter_ratio: 0, issues: ["empty file"], warnings };
  }
  const required: Array<keyof CanonicalHit> = ["t", "x", "y", "z", "track_id"];
  for (const k of required) {
    const miss = hits.filter((h) => h[k] == null).length;
    if (miss / n > 0.01) issues.push(`missing required field '${k}' on ${miss}/${n} rows`);
  }
  const sensors = new Set(hits.map((h) => h.sensor_id));
  if (sensors.size < 2) issues.push(`sensor cardinality ${sensors.size} < 2 (expected multi-radar)`);
  for (let i = 1; i < hits.length; i++) {
    if (hits[i]!.t < hits[i - 1]!.t) {
      issues.push("timestamps not non-decreasing");
      break;
    }
  }
  const badType = hits.filter((h) => h.meas_type !== "PSR" && h.meas_type !== "SSR").length;
  if (badType) issues.push(`${badType} rows with meas_type not PSR|SSR`);
  const clutter = hits.filter((h) => h.track_id === -1 || h.is_clutter).length;
  const cr = clutter / n;
  if (cr < 0.01 || cr > 0.5) warnings.push(`clutter ratio ${cr.toFixed(3)} outside preferred [0.01, 0.50]`);
  const lats = hits.map((h) => h.source_lat).filter((v): v is number => v != null);
  if (lats.length) {
    const med = [...lats].sort((a, b) => a - b)[Math.floor(lats.length / 2)]!;
    if (med > 50) issues.push(`region=uae but median lat=${med.toFixed(2)}`);
  }
  const both = hits.filter((h) => h.gt_x != null && h.track_id !== -1);
  if (both.length) {
    const equal = both.filter((h) => Math.abs((h.gt_x ?? 0) - h.x) < 1e-6).length;
    if (equal / both.length > 0.95) {
      warnings.push(`gt_x equals x on ${equal}/${both.length} targets — GT may not be independent`);
    }
  } else {
    warnings.push("no gt_x present on targets");
  }
  const schema = hits.filter((h) => h.schema_version === SCHEMA_VERSION).length;
  if (schema < n * 0.5) warnings.push("schema_version missing on majority of rows");
  const tracks = new Set(hits.filter((h) => h.track_id !== -1).map((h) => h.track_id));
  return {
    ok: issues.length === 0,
    n_rows: n,
    n_sensors: sensors.size,
    n_tracks: tracks.size,
    clutter_ratio: r2(cr, 4),
    issues,
    warnings,
  };
}

import { destPoint, polarFromRadar, FT_M } from "./geo";
import { toTrainingRecord } from "./cat048";
import { fuseTracks } from "./cat062";
import { spawnFromStates, spawnTraffic, stepAircraft } from "./propagator";
import { cloneRadars, scanPeriodS } from "./radars";
import { mulberry32 } from "./rng";
import {
  beamTimeS,
  clutterForScan,
  observeTarget,
  resetPlotIds,
  seedWeather,
} from "./radar-model";
import type {
  AircraftTruth,
  Cat048Plot,
  RadarScanStat,
  ScenarioConfig,
  SimResult,
  TrainingRecord,
  TruthSample,
} from "./types";

function projectAircraft(ac: AircraftTruth, dtS: number): AircraftTruth {
  if (dtS === 0) return ac;
  const gsMps = ac.tasKt * 0.514444;
  const moved = destPoint(ac.lat, ac.lon, ac.headingDeg, gsMps * dtS);
  return {
    ...ac,
    lat: moved.lat,
    lon: moved.lon,
    altFt: Math.max(50, ac.altFt + (ac.vsFpm * dtS) / 60),
  };
}


export const DEFAULT_SCENARIO: ScenarioConfig = {
  seed: 48,
  durationS: 480,
  nAirliner: 28,
  nBizjet: 4,
  nFighter: 8,
  nHelo: 4,
  nUav: 4,
  clutterRate: 0.4,
  weatherCells: 3,
  markSimulated: false,
  splitUnmerged: 0.06,
  enabledRadarIds: [],
};

export function defaultScenario(): ScenarioConfig {
  return { ...DEFAULT_SCENARIO, enabledRadarIds: [] };
}

function newRunId(seed: number): string {
  const t = Date.now().toString(36);
  return `run-${seed.toString(16)}-${t}`;
}

export interface LiveStateSeed {
  icao24: string;
  callsign: string;
  lat: number;
  lon: number;
  altFt: number;
  headingDeg: number;
  tasKt: number;
  vsFpm: number;
}

export function runSimulation(
  cfg: ScenarioConfig,
  live?: LiveStateSeed[],
): SimResult {
  const rng = mulberry32(cfg.seed >>> 0);
  const radars = cloneRadars(
    cfg.enabledRadarIds.length ? cfg.enabledRadarIds : undefined,
  ).filter((r) => r.enabled);
  const aircraft: AircraftTruth[] =
    live && live.length ? spawnFromStates(rng, live) : spawnTraffic(rng, cfg);

  resetPlotIds();
  const weather = seedWeather(rng, cfg.weatherCells);
  const plots: Cat048Plot[] = [];
  const truth: TruthSample[] = [];
  const dt = 1;

  const nextScan: number[] = radars.map(() => 0);
  const perRadar = new Map<string, RadarScanStat>();
  for (const r of radars) {
    perRadar.set(r.id, {
      radarId: r.id,
      scans: 0,
      psr: 0,
      ssr: 0,
      cmb: 0,
      clutter: 0,
    });
  }

  const truthEvery = 5;

  for (let t = 0; t <= cfg.durationS; t += dt) {
    if (t % truthEvery === 0) {
      for (const ac of aircraft) {
        truth.push({
          tS: t,
          id: ac.id,
          kind: ac.kind,
          callsign: ac.callsign,
          icao24: ac.icao24,
          lat: ac.lat,
          lon: ac.lon,
          altFt: ac.altFt,
          headingDeg: ac.headingDeg,
          tasKt: ac.tasKt,
          vsFpm: ac.vsFpm,
        });
      }
    }

    for (let ri = 0; ri < radars.length; ri++) {
      const radar = radars[ri]!;
      const T = scanPeriodS(radar);
      if (t + 1e-6 < nextScan[ri]!) continue;
      const tScan = nextScan[ri]!;
      nextScan[ri] = tScan + T;
      const st = perRadar.get(radar.id)!;
      st.scans += 1;

      const clutter = clutterForScan(
        rng,
        radar,
        tScan,
        weather,
        cfg.clutterRate,
        cfg.markSimulated,
      );
      for (const c of clutter) {
        plots.push(c);
        st.clutter += 1;
      }

      for (const ac of aircraft) {
        const polar = polarFromRadar(
          radar.lat,
          radar.lon,
          radar.altFt * FT_M,
          ac.lat,
          ac.lon,
          ac.altFt * FT_M,
        );
        const tBeam = beamTimeS(tScan, polar.thetaDeg, T);
        const hits = observeTarget(rng, radar, projectAircraft(ac, tBeam - t), tBeam, cfg);
        for (const p of hits) {
          plots.push(p);
          if (p.typ === 1) st.psr += 1;
          else if (p.typ === 2 || p.typ === 4 || p.typ === 5) st.ssr += 1;
          else st.cmb += 1;
        }
      }
    }

    for (const ac of aircraft) stepAircraft(ac, dt);
  }

  plots.sort((a, b) => a.tS - b.tS || a.radarId.localeCompare(b.radarId));

  const tracks = fuseTracks(plots);

  let nPsr = 0;
  let nSsr = 0;
  let nCmb = 0;
  let nClutter = 0;
  for (const p of plots) {
    if (p.isClutter) nClutter += 1;
    if (p.typ === 1) nPsr += 1;
    else if (p.typ === 2 || p.typ === 4 || p.typ === 5) nSsr += 1;
    else nCmb += 1;
  }

  return {
    runId: newRunId(cfg.seed),
    seed: cfg.seed,
    durationS: cfg.durationS,
    generatedAt: new Date().toISOString(),
    plots,
    truth,
    aircraft,
    radars,
    tracks,
    stats: {
      nPlots: plots.length,
      nPsr,
      nSsr,
      nCmb,
      nClutter,
      nTruth: truth.length,
      nTracks: new Set(tracks.map((t) => t.tn)).size,
      perRadar: [...perRadar.values()],
    },
  };
}

export function trainingRows(result: SimResult): TrainingRecord[] {
  const byId = new Map(result.aircraft.map((a) => [a.id, a]));
  // Truth at t=0 was recorded, but aircraft have been stepped to the end.
  // Reconstruct nearest truth sample per plot time for lat/lon/alt.
  const truthIdx = indexTruth(result.truth);
  return result.plots.map((p) => {
    const row = toTrainingRecord(result.runId, p, byId);
    if (p.truthId) {
      const s = nearestTruth(truthIdx, p.truthId, p.tS);
      if (s) {
        row.truth_lat = round6(s.lat);
        row.truth_lon = round6(s.lon);
        row.truth_alt_ft = Math.round(s.altFt);
        row.truth_gs_kt = Math.round(s.tasKt * 10) / 10;
        row.truth_heading_deg = Math.round(s.headingDeg * 100) / 100;
        row.truth_vs_fpm = Math.round(s.vsFpm);
        row.truth_kind = s.kind;
      }
    }
    return row;
  });
}

function round6(n: number): number {
  return Math.round(n * 1e6) / 1e6;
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

function nearestTruth(
  idx: Map<string, TruthSample[]>,
  id: string,
  t: number,
): TruthSample | undefined {
  const arr = idx.get(id);
  if (!arr || !arr.length) return undefined;
  let best = arr[0]!;
  let bestD = Math.abs(best.tS - t);
  for (let i = 1; i < arr.length; i++) {
    const d = Math.abs(arr[i]!.tS - t);
    if (d < bestD) {
      best = arr[i]!;
      bestD = d;
    }
  }
  return best;
}

export function recordsToJsonl(rows: TrainingRecord[]): string {
  return rows.map((r) => JSON.stringify(r)).join("\n") + (rows.length ? "\n" : "");
}

export function recordsToCsv(rows: TrainingRecord[]): string {
  if (!rows.length) return "";
  const keys = Object.keys(rows[0]!) as (keyof TrainingRecord)[];
  const header = keys.join(",");
  const body = rows.map((r) => keys.map((k) => csvCell(r[k])).join(",")).join("\n");
  return header + "\n" + body + "\n";
}

function csvCell(v: unknown): string {
  if (v == null) return "";
  const s = String(v);
  if (/[",\n]/.test(s)) return `"${s.replaceAll('"', '""')}"`;
  return s;
}

export function truthToCsv(samples: TruthSample[]): string {
  const keys: (keyof TruthSample)[] = [
    "tS",
    "id",
    "kind",
    "callsign",
    "icao24",
    "lat",
    "lon",
    "altFt",
    "headingDeg",
    "tasKt",
    "vsFpm",
  ];
  const header = keys.join(",");
  const body = samples.map((s) => keys.map((k) => csvCell(s[k])).join(",")).join("\n");
  return header + "\n" + body + "\n";
}

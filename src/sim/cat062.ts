import { haversineM, wrap360 } from "./geo";
import type { Cat048Plot, Cat062Track } from "./types";

const FC_SAC = 22;
const FC_SIC = 0;
const COAST_DROP_S = 18;
const KT_MPS = 0.514444;

interface LiveTrack {
  tn: number;
  lat: number;
  lon: number;
  altFt: number;
  vnMps: number;
  veMps: number;
  lastTS: number;
  mode3a: string | null;
  icao24: string | null;
  callsign: string | null;
  hits: number;
  confirmed: boolean;
  radarIds: Set<string>;
  truthVotes: Map<string, number>;
  lastEmit: number;
}

function predict(tr: LiveTrack, tS: number): { lat: number; lon: number } {
  const dt = tS - tr.lastTS;
  const mPerDegLat = 111320;
  const mPerDegLon = 111320 * Math.cos((tr.lat * Math.PI) / 180);
  return {
    lat: tr.lat + (tr.vnMps * dt) / mPerDegLat,
    lon: tr.lon + (tr.veMps * dt) / Math.max(mPerDegLon, 1),
  };
}

function majorityTruth(tr: LiveTrack): string | null {
  let best: string | null = null;
  let n = 0;
  for (const [id, c] of tr.truthVotes) {
    if (c > n) {
      best = id;
      n = c;
    }
  }
  return best;
}

function snapshot(tr: LiveTrack, tS: number, coast: boolean): Cat062Track {
  const pred = coast ? predict(tr, tS) : { lat: tr.lat, lon: tr.lon };
  const gs = Math.hypot(tr.vnMps, tr.veMps);
  const heading = wrap360((Math.atan2(tr.veMps, tr.vnMps) * 180) / Math.PI);
  return {
    tS,
    tn: tr.tn,
    sac: FC_SAC,
    sic: FC_SIC,
    lat: pred.lat,
    lon: pred.lon,
    altFt: tr.altFt,
    vnMps: tr.vnMps,
    veMps: tr.veMps,
    gsKt: gs / KT_MPS,
    headingDeg: heading,
    mode3a: tr.mode3a,
    icao24: tr.icao24,
    callsign: tr.callsign,
    confirmed: tr.confirmed,
    coast,
    srcRadarIds: [...tr.radarIds],
    truthId: majorityTruth(tr),
    isFalse: majorityTruth(tr) == null,
  };
}

function gateM(tr: LiveTrack, dt: number): number {
  const speed = Math.hypot(tr.vnMps, tr.veMps);
  return 2200 + Math.abs(dt) * speed * 1.8 + 700;
}

/**
 * Plot-driven nearest-neighbour correlator. Association does not peek at
 * truth — truth_id on the output is a majority vote for training labels.
 * Multiple radars may update the same track in one cycle (fusion).
 */
export function fuseTracks(plots: Cat048Plot[]): Cat062Track[] {
  const live: LiveTrack[] = [];
  const out: Cat062Track[] = [];
  let nextTn = 1001;
  let lastCoastEmit = -999;

  const updateFromPlot = (tr: LiveTrack, p: Cat048Plot) => {
    const dt = Math.max(0.2, p.tS - tr.lastTS);
    const mPerDegLat = 111320;
    const mPerDegLon = 111320 * Math.cos((p.latMeas * Math.PI) / 180);
    const vnMeas = ((p.latMeas - tr.lat) * mPerDegLat) / dt;
    const veMeas = ((p.lonMeas - tr.lon) * mPerDegLon) / dt;
    const a = tr.hits < 3 ? 0.55 : 0.22;
    tr.vnMps = tr.vnMps * (1 - a) + vnMeas * a;
    tr.veMps = tr.veMps * (1 - a) + veMeas * a;
    tr.lat = p.latMeas;
    tr.lon = p.lonMeas;
    if (p.fl != null) tr.altFt = p.fl * 100;
    else if (p.height3dFt != null) tr.altFt = p.height3dFt;
    tr.lastTS = p.tS;
    tr.hits += 1;
    if (tr.hits >= 2) tr.confirmed = true;
    if (p.mode3a) tr.mode3a = p.mode3a;
    if (p.icao24) tr.icao24 = p.icao24;
    if (p.callsign) tr.callsign = p.callsign.trim();
    tr.radarIds.add(p.radarId);
    if (p.truthId) tr.truthVotes.set(p.truthId, (tr.truthVotes.get(p.truthId) ?? 0) + 1);
    if (tr.confirmed && p.tS - tr.lastEmit >= 1.8) {
      out.push(snapshot(tr, p.tS, false));
      tr.lastEmit = p.tS;
    }
  };

  for (const p of plots) {
    if (p.isClutter) continue;

    for (let i = live.length - 1; i >= 0; i--) {
      const tr = live[i]!;
      const age = p.tS - tr.lastTS;
      if (age > COAST_DROP_S || (!tr.confirmed && age > 8)) live.splice(i, 1);
    }

    if (p.tS - lastCoastEmit >= 4) {
      lastCoastEmit = p.tS;
      for (const tr of live) {
        if (tr.confirmed && p.tS - tr.lastEmit >= 4) {
          out.push(snapshot(tr, p.tS, p.tS - tr.lastTS > 0.4));
          tr.lastEmit = p.tS;
        }
      }
    }

    let best: LiveTrack | null = null;
    let bestCost = Infinity;
    for (const tr of live) {
      const pred = predict(tr, p.tS);
      const d = haversineM(pred.lat, pred.lon, p.latMeas, p.lonMeas);
      const g = gateM(tr, p.tS - tr.lastTS);
      if (d > g) continue;
      let cost = d;
      if (p.mode3a && tr.mode3a && p.mode3a === tr.mode3a) cost *= 0.4;
      else if (p.mode3a && tr.mode3a && p.mode3a !== tr.mode3a) cost *= 1.4;
      if (p.icao24 && tr.icao24 && p.icao24 === tr.icao24) cost *= 0.2;
      if (cost < bestCost) {
        bestCost = cost;
        best = tr;
      }
    }

    if (best) {
      updateFromPlot(best, p);
      continue;
    }
    if (p.typ === 1) continue;
    if (live.length > 120) continue;

    const tr: LiveTrack = {
      tn: nextTn++,
      lat: p.latMeas,
      lon: p.lonMeas,
      altFt: p.fl != null ? p.fl * 100 : (p.height3dFt ?? 18000),
      vnMps: 0,
      veMps: 0,
      lastTS: p.tS,
      mode3a: p.mode3a,
      icao24: p.icao24,
      callsign: p.callsign?.trim() ?? null,
      hits: 1,
      confirmed: true,
      radarIds: new Set([p.radarId]),
      truthVotes: new Map(p.truthId ? [[p.truthId, 1]] : []),
      lastEmit: p.tS,
    };
    live.push(tr);
    out.push(snapshot(tr, p.tS, false));
  }

  out.sort((a, b) => a.tS - b.tS || a.tn - b.tn);
  return out;
}

export function toCat062Json(tr: Cat062Track) {
  return {
    I062_010: { SAC: tr.sac, SIC: tr.sic },
    I062_040: { TN: tr.tn },
    I062_070: { ToD_s: tr.tS },
    I062_080: { CNF: tr.confirmed ? 0 : 1, CST: tr.coast ? 1 : 0 },
    I062_105: { lat: tr.lat, lon: tr.lon },
    I062_130: { H_ft: tr.altFt },
    I062_185: { Vx_mps: tr.veMps, Vy_mps: tr.vnMps },
    I062_200: { GS_kt: Math.round(tr.gsKt * 10) / 10, HDG_deg: Math.round(tr.headingDeg * 10) / 10 },
    I062_060: tr.mode3a,
    I062_380: { ADR: tr.icao24, ID: tr.callsign },
    truth_id: tr.truthId,
    is_false: tr.isFalse,
    radars: tr.srcRadarIds,
  };
}

export function tracksToJsonl(tracks: Cat062Track[]): string {
  return tracks.map((t) => JSON.stringify(toCat062Json(t))).join("\n") + (tracks.length ? "\n" : "");
}

export function tracksToCsv(tracks: Cat062Track[]): string {
  const keys: (keyof Cat062Track)[] = [
    "tS",
    "tn",
    "lat",
    "lon",
    "altFt",
    "gsKt",
    "headingDeg",
    "mode3a",
    "icao24",
    "callsign",
    "confirmed",
    "coast",
    "truthId",
    "isFalse",
  ];
  const header = keys.join(",");
  const body = tracks
    .map((t) =>
      keys
        .map((k) => {
          const v = t[k];
          if (v == null) return "";
          const s = String(v);
          return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
        })
        .join(","),
    )
    .join("\n");
  return header + "\n" + body + (tracks.length ? "\n" : "");
}

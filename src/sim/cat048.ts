import { sensorFromTyp, type Cat048Plot, type TrainingRecord } from "./types";
import type { AircraftTruth } from "./types";

/** Map a plot + optional truth aircraft to a flat training row. */
export function toTrainingRecord(
  runId: string,
  plot: Cat048Plot,
  truthById: Map<string, AircraftTruth>,
): TrainingRecord {
  const ac = plot.truthId ? truthById.get(plot.truthId) : undefined;
  return {
    run_id: runId,
    t_s: round(plot.tS, 3),
    radar_id: plot.radarId,
    sac: plot.sac,
    sic: plot.sic,
    typ: plot.typ,
    sensor: sensorFromTyp(plot.typ),
    rho_nm: round(plot.rhoNm, 5),
    theta_deg: round(plot.thetaDeg, 5),
    elev_deg: plot.elevDeg == null ? null : round(plot.elevDeg, 4),
    height_3d_ft: plot.height3dFt == null ? null : Math.round(plot.height3dFt),
    lat_meas: round(plot.latMeas, 6),
    lon_meas: round(plot.lonMeas, 6),
    mode3a: plot.mode3a,
    fl: plot.fl,
    icao24: plot.icao24,
    callsign: plot.callsign?.trim() ?? null,
    doppler_mps: plot.dopplerMps == null ? null : round(plot.dopplerMps, 2),
    pam_dbm: plot.pamDbm == null ? null : round(plot.pamDbm, 1),
    sam_dbm: plot.samDbm == null ? null : round(plot.samDbm, 1),
    sigma_rho_nm: round(plot.sigmaRhoNm, 5),
    sigma_theta_deg: round(plot.sigmaThetaDeg, 4),
    is_clutter: plot.isClutter,
    is_false: plot.isFalse,
    truth_id: plot.truthId,
    truth_kind: ac?.kind ?? null,
    truth_lat: ac ? round(ac.lat, 6) : null,
    truth_lon: ac ? round(ac.lon, 6) : null,
    truth_alt_ft: ac ? Math.round(ac.altFt) : null,
    truth_gs_kt: ac ? round(ac.tasKt, 1) : null,
    truth_heading_deg: ac ? round(ac.headingDeg, 2) : null,
    truth_vs_fpm: ac ? Math.round(ac.vsFpm) : null,
  };
}

function round(n: number, d: number): number {
  const f = 10 ** d;
  return Math.round(n * f) / f;
}

function u16(n: number): number {
  return Math.max(0, Math.min(65535, Math.round(n))) & 0xffff;
}

/**
 * Encode a CAT 048 plot using a reduced UAP (plots, not local tracks):
 * 010, 140, 020, 040, [070], [090], [220], [240], [110], [120]
 */
export function encodeCat048(plot: Cat048Plot, midnightOffsetS = 0): Uint8Array {
  const items: Uint8Array[] = [];
  const fspecBits: number[] = new Array(24).fill(0);

  const add = (uapIndex: number, bytes: number[]) => {
    fspecBits[uapIndex] = 1;
    items.push(Uint8Array.from(bytes));
  };

  add(0, [plot.sac & 0xff, plot.sic & 0xff]); // I048/010

  const tod = Math.round(((midnightOffsetS + plot.tS) % 86400) * 128);
  add(1, [(tod >> 16) & 0xff, (tod >> 8) & 0xff, tod & 0xff]); // I048/140

  // I048/020 first octet: TYP(3) SIM RDP SPI RAB FX=0
  const typ = plot.typ & 7;
  const sim = plot.sim ? 1 : 0;
  const b020 = (typ << 5) | (sim << 4);
  add(2, [b020]);

  const rho = u16(plot.rhoNm * 256);
  const theta = u16((plot.thetaDeg / 360) * 65536);
  add(3, [(rho >> 8) & 0xff, rho & 0xff, (theta >> 8) & 0xff, theta & 0xff]); // I048/040

  if (plot.mode3a) {
    const oct = Number.parseInt(plot.mode3a, 8) & 0x0fff;
    add(4, [(oct >> 8) & 0x0f, oct & 0xff]); // I048/070 V=G=L=0
  }
  if (plot.fl != null) {
    const fl = Math.round(plot.fl * 4) & 0x3fff;
    add(5, [(fl >> 8) & 0x3f, fl & 0xff]); // I048/090
  }
  if (plot.icao24) {
    const addr = Number.parseInt(plot.icao24, 16) & 0xffffff;
    add(7, [(addr >> 16) & 0xff, (addr >> 8) & 0xff, addr & 0xff]); // I048/220  UAP #8
  }
  if (plot.callsign) {
    add(8, encodeAi(plot.callsign)); // I048/240
  }
  if (plot.height3dFt != null) {
    const h = Math.max(-8192, Math.min(8191, Math.round(plot.height3dFt / 25)));
    const raw = h & 0x3fff;
    add(18, [(raw >> 8) & 0x3f, raw & 0xff]); // I048/110 is UAP 19 (0-based 18)
  }

  // FSPEC: we only set the first two octets + FX as needed. For items past 7
  // we need extra FSPEC bytes. Build from bit list in UAP order 0..n.
  const fspec = packFspec(fspecBits, itemsPresentMax(fspecBits));
  const body = concat(items);
  const len = 1 + 2 + fspec.length + body.length;
  const out = new Uint8Array(len);
  out[0] = 48;
  out[1] = (len >> 8) & 0xff;
  out[2] = len & 0xff;
  out.set(fspec, 3);
  out.set(body, 3 + fspec.length);
  return out;
}

function itemsPresentMax(bits: number[]): number {
  let max = 0;
  for (let i = 0; i < bits.length; i++) if (bits[i]) max = i;
  return max;
}

function packFspec(bits: number[], maxIndex: number): Uint8Array {
  const nbytes = Math.max(1, Math.ceil((maxIndex + 1) / 7));
  const out = new Uint8Array(nbytes);
  for (let b = 0; b < nbytes; b++) {
    let v = 0;
    for (let i = 0; i < 7; i++) {
      const idx = b * 7 + i;
      if (bits[idx]) v |= 1 << (7 - i);
    }
    if (b < nbytes - 1) v |= 1; // FX
    out[b] = v;
  }
  return out;
}

function encodeAi(cs: string): number[] {
  // ICAO 6-bit encoding, 8 characters → 6 bytes
  const s = (cs + "        ").slice(0, 8).toUpperCase();
  const six: number[] = [];
  for (const ch of s) six.push(aiChar(ch));
  const bytes = new Array(6).fill(0);
  let bit = 0;
  for (const v of six) {
    for (let i = 5; i >= 0; i--) {
      const b = (v >> i) & 1;
      const byte = (bit / 8) | 0;
      const off = 7 - (bit % 8);
      bytes[byte] |= b << off;
      bit += 1;
    }
  }
  return bytes;
}

function aiChar(ch: string): number {
  if (ch === " ") return 32;
  const c = ch.charCodeAt(0);
  if (c >= 65 && c <= 90) return c - 64; // A=1
  if (c >= 48 && c <= 57) return c; // '0'=48 → 48, standard is 48-57
  return 32;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const n = parts.reduce((s, p) => s + p.length, 0);
  const out = new Uint8Array(n);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function encodeCat048Stream(plots: Cat048Plot[]): Uint8Array {
  const chunks = plots.map((p) => encodeCat048(p));
  return concat(chunks);
}

export function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** CAT048-shaped JSON (spec item names) plus truth sidecar. */
export function toCat048Json(plot: Cat048Plot) {
  return {
    I048_010: { SAC: plot.sac, SIC: plot.sic },
    I048_140: { ToD_s: plot.tS },
    I048_020: {
      TYP: plot.typ,
      SIM: plot.sim ? 1 : 0,
      RDP: 0,
      SPI: 0,
      RAB: 0,
    },
    I048_040: { RHO_NM: plot.rhoNm, THETA_deg: plot.thetaDeg },
    I048_070: plot.mode3a ? { MODE3A: plot.mode3a, V: 0, G: 0, L: 0 } : null,
    I048_090: plot.fl != null ? { FL: plot.fl, V: 0, G: 0 } : null,
    I048_110: plot.height3dFt != null ? { H_ft: plot.height3dFt } : null,
    I048_120: plot.dopplerMps != null ? { CAL_mps: plot.dopplerMps } : null,
    I048_220: plot.icao24,
    I048_240: plot.callsign?.trim() ?? null,
    quality: {
      sigma_rho_nm: plot.sigmaRhoNm,
      sigma_theta_deg: plot.sigmaThetaDeg,
      PAM_dBm: plot.pamDbm,
      SAM_dBm: plot.samDbm,
    },
    measured_lla: { lat: plot.latMeas, lon: plot.lonMeas },
    truth_id: plot.truthId,
    is_clutter: plot.isClutter,
    radar_id: plot.radarId,
  };
}

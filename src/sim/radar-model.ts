import {
  FT_M,
  KT_MPS,
  NM_M,
  polarFromRadar,
  polarToLla,
  radioHorizonNm,
  wrap360,
} from "./geo";
import {
  CLUTTER_WMAX,
  clutterWeightFast,
  desertFactor,
  isLand,
  nearestRoadKm,
  sampleRoadPoint,
  sampleUrbanPoint,
} from "./map-data";
import { gauss, poisson, randRange, type Rng } from "./rng";
import { scanPeriodS } from "./radars";
import type {
  AircraftTruth,
  Cat048Plot,
  Cat048Typ,
  RadarSite,
  ScenarioConfig,
} from "./types";

function swerling1Pd(snr: number, pfa: number): number {
  const thresh = -Math.log(Math.max(pfa, 1e-12));
  return Math.exp(-thresh / (1 + Math.max(snr, 0)));
}

/** Convert R50 (Pd=0.5, 1 m²) into linear SNR at that range, Swerling-1. */
function snrFromRange(rNm: number, r50: number, rcsM2: number): number {
  const ratio = (r50 / Math.max(rNm, 0.2)) ** 4 * rcsM2;
  // At R50, 1 m², Pd=0.5 → SNR such that exp(-γ/(1+SNR)) = 0.5
  // Using pfa=1e-6, γ≈13.8, 0.5 = exp(-13.8/(1+SNR)) → SNR ≈ 18.9
  const snr50 = 18.9;
  return snr50 * ratio;
}

export function inCoverage(
  radar: RadarSite,
  ac: AircraftTruth,
): { polar: ReturnType<typeof polarFromRadar>; okPsr: boolean; okSsr: boolean } {
  const polar = polarFromRadar(
    radar.lat,
    radar.lon,
    radar.altFt * FT_M,
    ac.lat,
    ac.lon,
    ac.altFt * FT_M,
  );
  const horizon = radioHorizonNm(radar.altFt * FT_M, ac.altFt * FT_M);
  const elOk = polar.elevDeg >= radar.elevMinDeg && polar.elevDeg <= radar.elevMaxDeg;
  const silence = polar.elevDeg < radar.coneSilenceDeg;
  const groundRangeNm = polar.rhoNm * Math.cos((polar.elevDeg * Math.PI) / 180);

  const okPsr = Boolean(
    radar.psr &&
      elOk &&
      silence &&
      polar.rhoNm >= radar.psr.minRangeNm &&
      polar.rhoNm <= radar.psr.rangeNm &&
      groundRangeNm <= horizon * 1.05,
  );
  const okSsr = Boolean(
    radar.ssr &&
      ac.transponder &&
      elOk &&
      silence &&
      polar.rhoNm >= radar.ssr.minRangeNm &&
      polar.rhoNm <= radar.ssr.rangeNm &&
      groundRangeNm <= horizon * 1.15,
  );
  return { polar, okPsr, okSsr };
}

function detectPsr(rng: Rng, radar: RadarSite, ac: AircraftTruth, rhoNm: number): boolean {
  if (!radar.psr) return false;
  const snr = snrFromRange(rhoNm, radar.psr.r50Nm1m2, ac.rcsM2);
  const pd = swerling1Pd(snr, radar.psr.pfa);
  return rng() < Math.min(0.995, pd);
}

function detectSsr(rng: Rng, radar: RadarSite, rhoNm: number): boolean {
  if (!radar.ssr) return false;
  const edge = Math.max(0.35, 1 - Math.max(0, rhoNm / radar.ssr.rangeNm - 0.85) / 0.2);
  return rng() < radar.ssr.pd * edge;
}

function noisePolar(
  rng: Rng,
  rhoNm: number,
  thetaDeg: number,
  elevDeg: number,
  sigR: number,
  sigAz: number,
): { rhoNm: number; thetaDeg: number; elevDeg: number } {
  return {
    rhoNm: Math.max(0.05, rhoNm + (gauss(rng) * sigR) / NM_M),
    thetaDeg: wrap360(thetaDeg + gauss(rng) * sigAz),
    elevDeg: elevDeg + gauss(rng) * sigAz * 0.6,
  };
}

let plotSeq = 0;

function newId(prefix: string): string {
  plotSeq += 1;
  return `${prefix}-${plotSeq.toString(16)}`;
}

export function resetPlotIds(): void {
  plotSeq = 0;
}

function typFor(psrHit: boolean, ssrHit: boolean, modeS: boolean): Cat048Typ {
  if (psrHit && ssrHit) return modeS ? 7 : 3;
  if (ssrHit) return modeS ? 5 : 2;
  if (psrHit) return 1;
  return 0;
}

export function observeTarget(
  rng: Rng,
  radar: RadarSite,
  ac: AircraftTruth,
  tS: number,
  cfg: ScenarioConfig,
): Cat048Plot[] {
  const { polar, okPsr, okSsr } = inCoverage(radar, ac);
  const psrHit = okPsr && detectPsr(rng, radar, ac, polar.rhoNm);
  const ssrHit = okSsr && detectSsr(rng, radar, polar.rhoNm);
  if (!psrHit && !ssrHit) return [];

  const modeS = Boolean(radar.ssr?.modes.includes("S"));
  const plots: Cat048Plot[] = [];

  const make = (
    kindPsr: boolean,
    kindSsr: boolean,
    sigR: number,
    sigAz: number,
  ): Cat048Plot => {
    const n = noisePolar(rng, polar.rhoNm, polar.thetaDeg, polar.elevDeg, sigR, sigAz);
    const lla = polarToLla(
      radar.lat,
      radar.lon,
      radar.altFt * FT_M,
      n.rhoNm,
      n.thetaDeg,
      n.elevDeg,
    );
    const snr = radar.psr ? snrFromRange(polar.rhoNm, radar.psr.r50Nm1m2, ac.rcsM2) : 12;
    const pam = kindPsr ? -95 + 10 * Math.log10(Math.max(snr, 0.1)) : null;
    const sam = kindSsr ? randRange(rng, -72, -40) : null;
    const closing =
      ac.tasKt *
      KT_MPS *
      Math.cos(((ac.headingDeg - polar.thetaDeg) * Math.PI) / 180);
    const is3d = radar.class === "AD3D";
    return {
      id: newId("p"),
      tS,
      radarId: radar.id,
      sac: radar.sac,
      sic: radar.sic,
      typ: typFor(kindPsr, kindSsr, modeS),
      sim: cfg.markSimulated,
      rhoNm: n.rhoNm,
      thetaDeg: n.thetaDeg,
      elevDeg: is3d || kindPsr ? n.elevDeg : null,
      height3dFt: is3d ? ac.altFt + gauss(rng) * 250 : null,
      latMeas: lla.lat,
      lonMeas: lla.lon,
      mode3a: kindSsr && radar.ssr?.modes.includes("A") ? ac.squawk : null,
      fl:
        kindSsr && radar.ssr?.modes.includes("C")
          ? Math.round((ac.altFt / 100) * 4) / 4 + (rng() < 0.02 ? (rng() < 0.5 ? 1 : -1) : 0)
          : null,
      icao24: kindSsr && modeS ? ac.icao24 : null,
      callsign: kindSsr && modeS ? ac.callsign.slice(0, 8).padEnd(8, " ") : null,
      dopplerMps: kindPsr && radar.psr?.doppler ? closing + gauss(rng) * 2.5 : null,
      pamDbm: pam,
      samDbm: sam,
      sigmaRhoNm: sigR / NM_M,
      sigmaThetaDeg: sigAz,
      isClutter: false,
      isFalse: false,
      truthId: ac.id,
    };
  };

  if (psrHit && ssrHit) {
    const dRho = Math.abs((gauss(rng) * (radar.psr?.sigmaRangeM ?? 60)) / NM_M);
    const dTh = Math.abs(gauss(rng) * (radar.ssr?.sigmaAzDeg ?? 0.12));
    const merge = dRho < 0.45 && dTh < 1.2 && rng() > cfg.splitUnmerged;
    if (merge) {
      plots.push(
        make(true, true, radar.ssr?.sigmaRangeM ?? 40, radar.ssr?.sigmaAzDeg ?? 0.12),
      );
    } else {
      plots.push(
        make(true, false, radar.psr?.sigmaRangeM ?? 60, radar.psr?.sigmaAzDeg ?? 0.18),
      );
      plots.push(
        make(false, true, radar.ssr?.sigmaRangeM ?? 40, radar.ssr?.sigmaAzDeg ?? 0.12),
      );
    }
  } else if (psrHit) {
    plots.push(
      make(true, false, radar.psr?.sigmaRangeM ?? 60, radar.psr?.sigmaAzDeg ?? 0.18),
    );
  } else {
    plots.push(
      make(false, true, radar.ssr?.sigmaRangeM ?? 40, radar.ssr?.sigmaAzDeg ?? 0.12),
    );
  }
  return plots;
}

interface WeatherCell {
  lat: number;
  lon: number;
  radiusNm: number;
  intensity: number;
}

export function seedWeather(rng: Rng, n: number): WeatherCell[] {
  const cells: WeatherCell[] = [];
  for (let i = 0; i < n; i++) {
    cells.push({
      lat: randRange(rng, 23.2, 26.1),
      lon: randRange(rng, 51.8, 56.3),
      radiusNm: randRange(rng, 8, 28),
      intensity: randRange(rng, 0.4, 1),
    });
  }
  return cells;
}

function psrCovers(
  radar: RadarSite,
  lat: number,
  lon: number,
  altM: number,
): { ok: boolean; polar: ReturnType<typeof polarFromRadar> } {
  const polar = polarFromRadar(radar.lat, radar.lon, radar.altFt * FT_M, lat, lon, altM);
  const psr = radar.psr;
  if (!psr) return { ok: false, polar };
  const ok =
    polar.rhoNm >= psr.minRangeNm &&
    polar.rhoNm <= psr.rangeNm &&
    polar.elevDeg >= radar.elevMinDeg - 2 &&
    polar.elevDeg <= radar.elevMaxDeg;
  return { ok, polar };
}

export function clutterForScan(
  rng: Rng,
  radar: RadarSite,
  tS: number,
  weather: WeatherCell[],
  rate: number,
  markSim: boolean,
): Cat048Plot[] {
  if (!radar.psr || rate <= 0) return [];
  const T = scanPeriodS(radar);
  const out: Cat048Plot[] = [];

  const emit = (
    rhoNm: number,
    thetaDeg: number,
    weatherHit: boolean,
    latHint?: number,
    lonHint?: number,
    doppler?: number,
  ) => {
    const elev = randRange(rng, -0.5, 1.4);
    const lla =
      latHint != null && lonHint != null
        ? { lat: latHint, lon: lonHint, altM: 0 }
        : polarToLla(radar.lat, radar.lon, radar.altFt * FT_M, rhoNm, thetaDeg, elev);
    out.push({
      id: newId("c"),
      tS: tS + (thetaDeg / 360) * T,
      radarId: radar.id,
      sac: radar.sac,
      sic: radar.sic,
      typ: 1,
      sim: markSim,
      rhoNm,
      thetaDeg,
      elevDeg: elev,
      height3dFt: radar.class === "AD3D" ? randRange(rng, 50, 2500) : null,
      latMeas: lla.lat,
      lonMeas: lla.lon,
      mode3a: null,
      fl: null,
      icao24: null,
      callsign: null,
      dopplerMps: radar.psr?.doppler
        ? doppler ?? randRange(rng, -6, 6)
        : null,
      pamDbm: weatherHit ? randRange(rng, -70, -48) : randRange(rng, -92, -68),
      samDbm: null,
      sigmaRhoNm: (radar.psr?.sigmaRangeM ?? 80) / NM_M,
      sigmaThetaDeg: (radar.psr?.sigmaAzDeg ?? 0.25) * 1.4,
      isClutter: true,
      isFalse: true,
      truthId: null,
    });
  };

  const tryEmitLla = (lat: number, lon: number, road: boolean): boolean => {
    const { ok, polar } = psrCovers(radar, lat, lon, 40);
    if (!ok) return false;
    const land = isLand(lat, lon);
    if (!land) {
      if (radar.class !== "COASTAL") return false;
      if (rng() > 0.22) return false;
    } else {
      const des = desertFactor(lat, lon);
      const dRoad = nearestRoadKm(lat, lon);
      if (des > 0.55 && dRoad > 0.55 && !road) return false;
      if (!road) {
        const w = clutterWeightFast(lat, lon);
        if (rng() > Math.min(1, w / (CLUTTER_WMAX * 0.35))) return false;
      }
    }
    const spd = road ? randRange(rng, 12, 34) : randRange(rng, -4, 4);
    const closing = road
      ? spd * Math.cos((((polar.thetaDeg + 90) * Math.PI) / 180) % (Math.PI * 2))
      : spd;
    emit(polar.rhoNm, polar.thetaDeg, false, lat, lon, closing);
    return true;
  };

  const rangeNm = radar.psr.rangeNm;
  const scanScale = Math.min(1.1, T / 4.8);
  const nRoad = poisson(rng, rate * 8 * scanScale);
  const nUrban = poisson(rng, rate * 2.2 * scanScale);
  const nResidual = poisson(rng, rate * 0.35 * scanScale);
  const nLand = poisson(rng, rate * 0.45 * scanScale);

  for (let i = 0; i < nRoad; i++) {
    for (let t = 0; t < 5; t++) {
      const p = sampleRoadPoint(rng, 80);
      if (tryEmitLla(p.lat, p.lon, true)) break;
    }
  }

  for (let i = 0; i < nUrban; i++) {
    for (let t = 0; t < 4; t++) {
      const p = sampleUrbanPoint(rng);
      if (tryEmitLla(p.lat, p.lon, false)) break;
    }
  }

  for (let i = 0; i < nResidual; i++) {
    for (let t = 0; t < 6; t++) {
      const rho = Math.sqrt(rng()) * rangeNm;
      const th = rng() * 360;
      const lla = polarToLla(radar.lat, radar.lon, radar.altFt * FT_M, rho, th, 0.2);
      if (!isLand(lla.lat, lla.lon)) continue;
      if (desertFactor(lla.lat, lla.lon) > 0.5) continue;
      const w = clutterWeightFast(lla.lat, lla.lon);
      if (rng() < w / CLUTTER_WMAX) {
        emit(rho, th, false, lla.lat, lla.lon);
        break;
      }
    }
  }

  for (let i = 0; i < nLand; i++) {
    const rho = randRange(rng, 1.2, Math.min(16, rangeNm * 0.22));
    const th = rng() * 360;
    const lla = polarToLla(radar.lat, radar.lon, radar.altFt * FT_M, rho, th, 0.1);
    if (!isLand(lla.lat, lla.lon) && rng() < 0.9) continue;
    if (desertFactor(lla.lat, lla.lon) > 0.5 && nearestRoadKm(lla.lat, lla.lon) > 0.6) continue;
    if (clutterWeightFast(lla.lat, lla.lon) < 0.8 && rng() < 0.7) continue;
    emit(rho, th, false, lla.lat, lla.lon);
  }

  for (const cell of weather) {
    const p = polarFromRadar(
      radar.lat,
      radar.lon,
      radar.altFt * FT_M,
      cell.lat,
      cell.lon,
      2000,
    );
    if (p.rhoNm > rangeNm) continue;
    const nW = poisson(rng, rate * cell.intensity * 3.5);
    for (let i = 0; i < nW; i++) {
      const dRho = gauss(rng) * (cell.radiusNm * 0.35);
      const dTh = gauss(rng) * Math.max(1.2, (cell.radiusNm / Math.max(p.rhoNm, 4)) * 18);
      emit(Math.max(1, p.rhoNm + dRho), wrap360(p.thetaDeg + dTh), true);
    }
  }

  return out;
}

export function beamTimeS(
  tScanStart: number,
  thetaDeg: number,
  periodS: number,
): number {
  return tScanStart + (wrap360(thetaDeg) / 360) * periodS;
}

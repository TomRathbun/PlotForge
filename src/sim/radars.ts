import { SAC_SIM, type RadarClass, type RadarSite } from "./types";

function psr(
  rangeNm: number,
  scanS: number,
  r50Nm1m2: number,
  extras: Partial<RadarSite["psr"]> = {},
): NonNullable<RadarSite["psr"]> {
  return {
    rangeNm,
    minRangeNm: 0.5,
    beamwidthDeg: 1.4,
    scanS,
    freqGhz: 2.9,
    r50Nm1m2,
    sigmaRangeM: 60,
    sigmaAzDeg: 0.18,
    doppler: true,
    pfa: 1e-6,
    ...extras,
  };
}

function ssr(
  rangeNm: number,
  modes: Array<"A" | "C" | "S"> = ["A", "C", "S"],
): NonNullable<RadarSite["ssr"]> {
  return {
    rangeNm,
    minRangeNm: 0.5,
    beamwidthDeg: 2.4,
    modes,
    sigmaRangeM: 40,
    sigmaAzDeg: 0.12,
    pd: 0.96,
  };
}

function site(
  sic: number,
  id: string,
  name: string,
  lat: number,
  lon: number,
  altFt: number,
  klass: RadarClass,
  extras: Partial<RadarSite> & { icao?: string },
): RadarSite {
  return {
    id,
    name,
    lat,
    lon,
    altFt,
    sac: SAC_SIM,
    sic,
    class: klass,
    elevMinDeg: klass === "AD3D" ? 0 : -1,
    elevMaxDeg: klass === "AD3D" ? 40 : 30,
    coneSilenceDeg: klass === "ASR" ? 50 : 55,
    enabled: true,
    ...extras,
    psr: extras.psr ?? undefined,
    ssr: extras.ssr ?? undefined,
  };
}

/**
 * Representative UAE surveillance picture built from *public* aerodrome /
 * geographic coordinates. Types and coverage are generic ASR / ARSR / 3D /
 * coastal classes — not a real order of battle. SAC 22 is a simulation
 * identifier, not a live national SAC.
 */
export const UAE_RADARS: RadarSite[] = [
  site(1, "OMDB-ASR", "Dubai Intl ASR", 25.2528, 55.3644, 62, "ASR", {
    icao: "OMDB",
    psr: psr(60, 4.8, 48),
    ssr: ssr(250),
  }),
  site(2, "OMAA-ASR", "Abu Dhabi Intl ASR", 24.433, 54.6511, 88, "ASR", {
    icao: "OMAA",
    psr: psr(60, 4.8, 48),
    ssr: ssr(250),
  }),
  site(3, "OMDW-ASR", "Al Maktoum ASR", 24.8964, 55.1614, 170, "ASR", {
    icao: "OMDW",
    psr: psr(60, 4.8, 46),
    ssr: ssr(220),
  }),
  site(4, "OMSJ-ASR", "Sharjah ASR", 25.3286, 55.5172, 111, "ASR", {
    icao: "OMSJ",
    psr: psr(55, 4.8, 44),
    ssr: ssr(200),
  }),
  site(5, "OMAL-ASR", "Al Ain ASR", 24.2617, 55.6092, 869, "ASR", {
    icao: "OMAL",
    psr: psr(60, 4.8, 50),
    ssr: ssr(220),
  }),
  site(6, "OMRK-ASR", "Ras Al Khaimah ASR", 25.6133, 55.9389, 94, "ASR", {
    icao: "OMRK",
    psr: psr(55, 4.8, 44),
    ssr: ssr(200),
  }),
  site(7, "OMFJ-ASR", "Fujairah ASR", 25.1122, 56.324, 152, "ASR", {
    icao: "OMFJ",
    psr: psr(55, 4.8, 44),
    ssr: ssr(200),
  }),
  site(8, "OMAD-ASR", "Al Bateen ASR", 24.4283, 54.4581, 16, "ASR", {
    icao: "OMAD",
    psr: psr(50, 4.8, 40),
    ssr: ssr(180),
  }),
  site(9, "OMAM-ARSR", "Al Dhafra ARSR", 24.2482, 54.5477, 52, "ARSR", {
    icao: "OMAM",
    psr: psr(220, 12, 140, { freqGhz: 1.3, beamwidthDeg: 1.2, sigmaRangeM: 80, sigmaAzDeg: 0.22 }),
    ssr: ssr(250),
  }),
  site(10, "OMDM-ARSR", "Al Minhad ARSR", 25.0269, 55.3662, 165, "ARSR", {
    icao: "OMDM",
    psr: psr(200, 12, 130, { freqGhz: 1.3, beamwidthDeg: 1.2, sigmaRangeM: 80 }),
    ssr: ssr(250),
  }),
  site(11, "LIWA-ARSR", "Liwa ARSR", 23.133, 53.783, 420, "ARSR", {
    psr: psr(220, 12, 145, { freqGhz: 1.3, beamwidthDeg: 1.1, sigmaRangeM: 90 }),
    ssr: ssr(250),
  }),
  site(12, "SILA-ARSR", "Sila ARSR", 24.063, 51.761, 80, "ARSR", {
    psr: psr(200, 12, 130, { freqGhz: 1.3, beamwidthDeg: 1.2 }),
    ssr: ssr(250),
  }),
  site(13, "JAIS-ARSR", "Jebel Jais ARSR", 25.947, 56.152, 5800, "ARSR", {
    psr: psr(240, 12, 160, { freqGhz: 1.3, beamwidthDeg: 1.0, sigmaRangeM: 70 }),
    ssr: ssr(256),
  }),
  site(14, "FUJ-LR", "Fujairah Long Range", 25.1122, 56.324, 980, "ARSR", {
    psr: psr(210, 10, 135, { freqGhz: 1.3 }),
    ssr: ssr(250),
  }),
  site(15, "OMAM-3D", "Al Dhafra 3D", 24.268, 54.57, 80, "AD3D", {
    icao: "OMAM",
    psr: psr(135, 6, 110, { freqGhz: 5.5, beamwidthDeg: 1.5, sigmaRangeM: 35, sigmaAzDeg: 0.15 }),
    ssr: ssr(200, ["A", "C", "S"]),
    elevMinDeg: 0,
    elevMaxDeg: 40,
    coneSilenceDeg: 50,
  }),
  site(16, "OMDM-3D", "Al Minhad 3D", 25.04, 55.38, 180, "AD3D", {
    psr: psr(135, 6, 108, { freqGhz: 5.5, beamwidthDeg: 1.5, sigmaRangeM: 35 }),
    ssr: ssr(200),
    elevMaxDeg: 40,
  }),
  site(17, "AIN-3D", "Al Ain 3D", 24.28, 55.62, 920, "AD3D", {
    psr: psr(135, 6, 112, { freqGhz: 5.5, beamwidthDeg: 1.5 }),
    ssr: ssr(200),
    elevMaxDeg: 40,
  }),
  site(18, "SWEI-3D", "Sweihan 3D", 24.49, 54.7, 220, "AD3D", {
    psr: psr(130, 8, 100, { freqGhz: 5.5, beamwidthDeg: 1.6 }),
    ssr: ssr(180),
    elevMaxDeg: 38,
  }),
  site(19, "LIWA-3D", "Liwa 3D", 23.15, 53.8, 450, "AD3D", {
    psr: psr(130, 8, 105, { freqGhz: 5.5 }),
    ssr: ssr(180),
    elevMaxDeg: 38,
  }),
  site(20, "DAS-CST", "Das Island Coastal", 25.1462, 52.8736, 40, "COASTAL", {
    icao: "OMAS",
    psr: psr(80, 2.5, 55, { freqGhz: 9.4, beamwidthDeg: 0.9, sigmaRangeM: 25, sigmaAzDeg: 0.1 }),
    ssr: ssr(120, ["A", "C"]),
  }),
  site(21, "DEL-CST", "Delma Coastal", 24.51, 52.3353, 30, "COASTAL", {
    icao: "OMDL",
    psr: psr(80, 2.5, 52, { freqGhz: 9.4, beamwidthDeg: 0.9, sigmaRangeM: 25 }),
    ssr: ssr(120, ["A", "C"]),
  }),
  site(22, "SBY-CST", "Sir Bani Yas Coastal", 24.2836, 52.5803, 25, "COASTAL", {
    icao: "OMBY",
    psr: psr(70, 2.5, 48, { freqGhz: 9.4, beamwidthDeg: 1.0 }),
    ssr: ssr(100, ["A", "C"]),
  }),
  site(23, "JEA-GAP", "Jebel Ali Gap-fill", 25.01, 55.061, 20, "GAP", {
    psr: psr(40, 3, 32, { freqGhz: 9.0, beamwidthDeg: 1.2, sigmaRangeM: 20 }),
    ssr: ssr(80, ["A", "C", "S"]),
  }),
  site(24, "RUW-GAP", "Ruwais Gap-fill", 24.11, 52.73, 40, "GAP", {
    psr: psr(45, 3, 34, { freqGhz: 9.0, beamwidthDeg: 1.2 }),
    ssr: ssr(90, ["A", "C"]),
  }),
];

export function cloneRadars(enabledIds?: string[]): RadarSite[] {
  const allow = enabledIds ? new Set(enabledIds) : null;
  return UAE_RADARS.map((r) => ({
    ...r,
    psr: r.psr ? { ...r.psr } : undefined,
    ssr: r.ssr ? { ...r.ssr } : undefined,
    enabled: allow ? allow.has(r.id) : r.enabled,
  }));
}

export function scanPeriodS(r: RadarSite): number {
  return r.psr?.scanS ?? 6;
}

export type RadarClass = "ASR" | "ARSR" | "AD3D" | "COASTAL" | "GAP";

export type AircraftKind = "airliner" | "bizjet" | "fighter" | "helo" | "uav";

export type SensorKind = "PSR" | "SSR" | "CMB";

/** I048/020 TYP — type of detection */
export type Cat048Typ = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export interface Lla {
  lat: number;
  lon: number;
  altM: number;
}

export interface PsrParams {
  rangeNm: number;
  minRangeNm: number;
  beamwidthDeg: number;
  scanS: number;
  freqGhz: number;
  /** Range at which Pd ≈ 0.5 for 1 m² Swerling-1, free space + 4/3-earth. */
  r50Nm1m2: number;
  sigmaRangeM: number;
  sigmaAzDeg: number;
  doppler: boolean;
  pfa: number;
}

export interface SsrParams {
  rangeNm: number;
  minRangeNm: number;
  beamwidthDeg: number;
  modes: Array<"A" | "C" | "S">;
  sigmaRangeM: number;
  sigmaAzDeg: number;
  pd: number;
}

export interface RadarSite {
  id: string;
  name: string;
  icao?: string;
  lat: number;
  lon: number;
  altFt: number;
  sac: number;
  sic: number;
  class: RadarClass;
  psr?: PsrParams;
  ssr?: SsrParams;
  /** Elevation coverage for 3D radars (deg). */
  elevMinDeg: number;
  elevMaxDeg: number;
  coneSilenceDeg: number;
  enabled: boolean;
}

export interface Waypoint {
  name: string;
  lat: number;
  lon: number;
  altFt?: number;
}

export interface RouteDef {
  id: string;
  name: string;
  kind: AircraftKind;
  waypoints: Waypoint[];
  cruiseFl: number;
  tasKt: number;
  loop: boolean;
}

export interface AircraftTruth {
  id: string;
  kind: AircraftKind;
  callsign: string;
  icao24: string;
  squawk: string;
  transponder: boolean;
  rcsM2: number;
  lat: number;
  lon: number;
  altFt: number;
  headingDeg: number;
  tasKt: number;
  vsFpm: number;
  routeId: string;
  wpIndex: number;
  /** Target cruise flight level. */
  cruiseFl: number;
}

export interface PolarMeas {
  rhoNm: number;
  thetaDeg: number;
  elevDeg: number;
  slantM: number;
}

export interface Cat048Plot {
  /** Unique within a run. */
  id: string;
  tS: number;
  radarId: string;
  sac: number;
  sic: number;
  typ: Cat048Typ;
  sim: boolean;
  rhoNm: number;
  thetaDeg: number;
  elevDeg: number | null;
  height3dFt: number | null;
  latMeas: number;
  lonMeas: number;
  mode3a: string | null;
  fl: number | null;
  icao24: string | null;
  callsign: string | null;
  dopplerMps: number | null;
  pamDbm: number | null;
  samDbm: number | null;
  sigmaRhoNm: number;
  sigmaThetaDeg: number;
  isClutter: boolean;
  isFalse: boolean;
  truthId: string | null;
}

export interface TrainingRecord {
  run_id: string;
  t_s: number;
  radar_id: string;
  sac: number;
  sic: number;
  typ: number;
  sensor: SensorKind;
  rho_nm: number;
  theta_deg: number;
  elev_deg: number | null;
  height_3d_ft: number | null;
  lat_meas: number;
  lon_meas: number;
  mode3a: string | null;
  fl: number | null;
  icao24: string | null;
  callsign: string | null;
  doppler_mps: number | null;
  pam_dbm: number | null;
  sam_dbm: number | null;
  sigma_rho_nm: number;
  sigma_theta_deg: number;
  is_clutter: boolean;
  is_false: boolean;
  truth_id: string | null;
  truth_kind: AircraftKind | null;
  truth_lat: number | null;
  truth_lon: number | null;
  truth_alt_ft: number | null;
  truth_gs_kt: number | null;
  truth_heading_deg: number | null;
  truth_vs_fpm: number | null;
}

export interface TruthSample {
  tS: number;
  id: string;
  kind: AircraftKind;
  callsign: string;
  icao24: string;
  lat: number;
  lon: number;
  altFt: number;
  headingDeg: number;
  tasKt: number;
  vsFpm: number;
}

export interface Cat062Track {
  tS: number;
  tn: number;
  sac: number;
  sic: number;
  lat: number;
  lon: number;
  altFt: number;
  vnMps: number;
  veMps: number;
  gsKt: number;
  headingDeg: number;
  mode3a: string | null;
  icao24: string | null;
  callsign: string | null;
  confirmed: boolean;
  coast: boolean;
  srcRadarIds: string[];
  truthId: string | null;
  isFalse: boolean;
}

export interface ScenarioConfig {
  seed: number;
  durationS: number;
  nAirliner: number;
  nBizjet: number;
  nFighter: number;
  nHelo: number;
  nUav: number;
  clutterRate: number;
  weatherCells: number;
  markSimulated: boolean;
  splitUnmerged: number;
  enabledRadarIds: string[];
}

export interface RadarScanStat {
  radarId: string;
  scans: number;
  psr: number;
  ssr: number;
  cmb: number;
  clutter: number;
}

export interface SimResult {
  runId: string;
  seed: number;
  durationS: number;
  generatedAt: string;
  plots: Cat048Plot[];
  truth: TruthSample[];
  aircraft: AircraftTruth[];
  radars: RadarSite[];
  tracks: Cat062Track[];
  stats: {
    nPlots: number;
    nPsr: number;
    nSsr: number;
    nCmb: number;
    nClutter: number;
    nTruth: number;
    nTracks: number;
    perRadar: RadarScanStat[];
  };
}

export const UAE_BBOX = {
  latMin: 22.4,
  latMax: 26.55,
  lonMin: 51.35,
  lonMax: 56.7,
} as const;

export const SAC_SIM = 22;

export function sensorFromTyp(typ: Cat048Typ): SensorKind {
  if (typ === 1) return "PSR";
  if (typ === 2 || typ === 4 || typ === 5) return "SSR";
  return "CMB";
}

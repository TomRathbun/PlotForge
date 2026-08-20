import { destPoint, haversineM, initialBearing, wrap180, wrap360 } from "./geo";
import { gauss, pick, randRange, type Rng } from "./rng";
import { CALLSIGNS, RCS, ROUTES, routesForKind } from "./routes";
import type { AircraftKind, AircraftTruth, RouteDef, ScenarioConfig } from "./types";

const KIND_TURN: Record<AircraftKind, number> = {
  airliner: 3,
  bizjet: 4,
  fighter: 9,
  helo: 8,
  uav: 5,
};

function icaoFromSeed(rng: Rng): string {
  const n = Math.floor(rng() * 0xffffff);
  return n.toString(16).padStart(6, "0");
}

function squawk(rng: Rng): string {
  let code = "";
  for (let i = 0; i < 4; i++) code += Math.floor(rng() * 8).toString();
  if (code === "0000" || code === "7500" || code === "7600" || code === "7700") {
    return squawk(rng);
  }
  return code;
}

function callsign(rng: Rng, kind: AircraftKind, idx: number): string {
  const pfx = pick(rng, CALLSIGNS[kind]);
  if (kind === "fighter") return `${pfx}${Math.floor(11 + rng() * 80)}`;
  const num = 100 + ((idx * 17 + Math.floor(rng() * 800)) % 900);
  return `${pfx}${num}`;
}

function spawnOnRoute(rng: Rng, route: RouteDef, id: string, idx: number): AircraftTruth {
  const wps = route.waypoints;
  const wpIndex = Math.floor(rng() * Math.max(1, wps.length - 1));
  const a = wps[wpIndex]!;
  const b = wps[Math.min(wpIndex + 1, wps.length - 1)]!;
  const f = rng();
  const lat = a.lat + (b.lat - a.lat) * f;
  const lon = a.lon + (b.lon - a.lon) * f;
  const [rcs0, rcs1] = RCS[route.kind];
  const flJitter = route.kind === "airliner" ? randRange(rng, -20, 20) : randRange(rng, -8, 8);
  const cruiseFl = Math.max(5, route.cruiseFl + flJitter);
  const altFt =
    a.altFt ??
    (route.kind === "helo" ? randRange(rng, 400, 1800) : cruiseFl * 100 + gauss(rng) * 80);
  const heading = initialBearing(lat, lon, b.lat, b.lon);
  const tas = route.tasKt * randRange(rng, 0.92, 1.08);
  return {
    id,
    kind: route.kind,
    callsign: callsign(rng, route.kind, idx),
    icao24: icaoFromSeed(rng),
    squawk: squawk(rng),
    transponder: route.kind === "uav" ? rng() > 0.25 : rng() > 0.03,
    rcsM2: randRange(rng, rcs0, rcs1),
    lat,
    lon,
    altFt,
    headingDeg: heading,
    tasKt: tas,
    vsFpm: 0,
    routeId: route.id,
    wpIndex,
    cruiseFl,
  };
}

export function spawnTraffic(rng: Rng, cfg: ScenarioConfig): AircraftTruth[] {
  const out: AircraftTruth[] = [];
  const plan: Array<[AircraftKind, number]> = [
    ["airliner", cfg.nAirliner],
    ["bizjet", cfg.nBizjet],
    ["fighter", cfg.nFighter],
    ["helo", cfg.nHelo],
    ["uav", cfg.nUav],
  ];
  let n = 0;
  for (const [kind, count] of plan) {
    const pool = routesForKind(kind);
    const fallback = ROUTES;
    for (let i = 0; i < count; i++) {
      n += 1;
      const route = pool.length ? pick(rng, pool) : pick(rng, fallback);
      out.push(spawnOnRoute(rng, route, `T-${String(n).padStart(4, "0")}`, n));
    }
  }
  return out;
}

export function spawnFromStates(
  rng: Rng,
  states: Array<{
    icao24: string;
    callsign: string;
    lat: number;
    lon: number;
    altFt: number;
    headingDeg: number;
    tasKt: number;
    vsFpm: number;
  }>,
): AircraftTruth[] {
  return states.map((s, i) => {
    const kind: AircraftKind =
      s.tasKt > 350 ? "airliner" : s.altFt < 2000 && s.tasKt < 160 ? "helo" : "airliner";
    const [rcs0, rcs1] = RCS[kind];
    return {
      id: `L-${String(i + 1).padStart(4, "0")}`,
      kind,
      callsign: s.callsign || `UNK${i + 1}`,
      icao24: s.icao24 || icaoFromSeed(rng),
      squawk: squawk(rng),
      transponder: true,
      rcsM2: randRange(rng, rcs0, rcs1),
      lat: s.lat,
      lon: s.lon,
      altFt: s.altFt,
      headingDeg: s.headingDeg,
      tasKt: Math.max(80, s.tasKt),
      vsFpm: s.vsFpm,
      routeId: "LIVE",
      wpIndex: 0,
      cruiseFl: Math.max(10, s.altFt / 100),
    };
  });
}

function routeById(id: string): RouteDef | undefined {
  return ROUTES.find((r) => r.id === id);
}

export function stepAircraft(ac: AircraftTruth, dt: number): void {
  const route = routeById(ac.routeId);
  const turnRate = KIND_TURN[ac.kind];
  if (route && route.waypoints.length >= 2) {
    const wps = route.waypoints;
    let wp = wps[Math.min(ac.wpIndex, wps.length - 1)]!;
    let dist = haversineM(ac.lat, ac.lon, wp.lat, wp.lon);
    const lookAheadM = Math.max(2500, (ac.tasKt * 0.514444 * 20));
    if (dist < lookAheadM) {
      ac.wpIndex += 1;
      if (ac.wpIndex >= wps.length) {
        ac.wpIndex = route.loop ? 0 : wps.length - 1;
      }
      wp = wps[ac.wpIndex]!;
      dist = haversineM(ac.lat, ac.lon, wp.lat, wp.lon);
    }
    const desired = initialBearing(ac.lat, ac.lon, wp.lat, wp.lon);
    const err = wrap180(desired - ac.headingDeg);
    const maxTurn = turnRate * dt;
    const dH = Math.max(-maxTurn, Math.min(maxTurn, err));
    ac.headingDeg = wrap360(ac.headingDeg + dH);
  }

  const tgtAlt = ac.cruiseFl * 100;
  const altErr = tgtAlt - ac.altFt;
  const maxVs =
    ac.kind === "fighter" ? 6000 : ac.kind === "helo" ? 800 : ac.kind === "uav" ? 400 : 1800;
  const vsCmd = Math.max(-maxVs, Math.min(maxVs, altErr * 2));
  ac.vsFpm = ac.vsFpm * 0.85 + vsCmd * 0.15;
  ac.altFt = Math.max(50, ac.altFt + (ac.vsFpm * dt) / 60);

  const gsMps = ac.tasKt * 0.514444;
  const moved = destPoint(ac.lat, ac.lon, ac.headingDeg, gsMps * dt);
  ac.lat = moved.lat;
  ac.lon = moved.lon;
}

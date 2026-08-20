import type { AircraftKind, RouteDef, Waypoint } from "./types";

function wp(name: string, lat: number, lon: number, altFt?: number): Waypoint {
  return { name, lat, lon, altFt };
}

function route(
  id: string,
  name: string,
  kind: AircraftKind,
  cruiseFl: number,
  tasKt: number,
  waypoints: Waypoint[],
  loop = false,
): RouteDef {
  return { id, name, kind, cruiseFl, tasKt, waypoints, loop };
}

/** Published-ish corridor polylines through UAE FIR. Not AIP-authoritative. */
export const ROUTES: RouteDef[] = [
  route("DXB-AUH", "Dubai–Abu Dhabi", "airliner", 90, 280, [
    wp("OMDB", 25.253, 55.365),
    wp("RABAP", 24.9, 55.05),
    wp("OMAA", 24.433, 54.651),
  ]),
  route("AUH-DXB", "Abu Dhabi–Dubai", "airliner", 80, 270, [
    wp("OMAA", 24.433, 54.651),
    wp("KUNAN", 24.85, 55.0),
    wp("OMDB", 25.253, 55.365),
  ]),
  route("DXB-DWC", "Dubai–Al Maktoum", "airliner", 50, 220, [
    wp("OMDB", 25.253, 55.365),
    wp("JEBEL", 25.08, 55.2),
    wp("OMDW", 24.896, 55.161),
  ]),
  route("DXB-SHJ", "Dubai–Sharjah shuttle", "airliner", 40, 180, [
    wp("OMDB", 25.253, 55.365),
    wp("OMSJ", 25.329, 55.517),
  ]),
  route("DXB-AAN", "Dubai–Al Ain", "airliner", 110, 300, [
    wp("OMDB", 25.253, 55.365),
    wp("ITITA", 24.85, 55.45),
    wp("OMAL", 24.262, 55.609),
  ]),
  route("DXB-MCT", "Dubai–Muscat", "airliner", 290, 460, [
    wp("OMDB", 25.253, 55.365),
    wp("NALPO", 25.05, 56.05),
    wp("FUJEX", 25.1, 56.4),
    wp("OOMS", 23.593, 58.284),
  ]),
  route("MCT-DXB", "Muscat–Dubai", "airliner", 280, 450, [
    wp("OOMS", 23.593, 58.284),
    wp("FUJEX", 25.1, 56.4),
    wp("NALPO", 25.05, 56.05),
    wp("OMDB", 25.253, 55.365),
  ]),
  route("DOH-DXB", "Doha–Dubai", "airliner", 330, 480, [
    wp("OTHH", 25.273, 51.608),
    wp("BUNDU", 25.2, 53.2),
    wp("DAS", 25.15, 52.87),
    wp("MARTI", 25.22, 54.6),
    wp("OMDB", 25.253, 55.365),
  ]),
  route("DXB-DOH", "Dubai–Doha", "airliner", 320, 470, [
    wp("OMDB", 25.253, 55.365),
    wp("MARTI", 25.22, 54.6),
    wp("DAS", 25.15, 52.87),
    wp("OTHH", 25.273, 51.608),
  ]),
  route("BAH-MCT", "Bahrain–Muscat overflight", "airliner", 350, 490, [
    wp("OBBI", 26.271, 50.634),
    wp("NALBA", 25.7, 52.8),
    wp("RAPDI", 25.4, 54.9),
    wp("LALDO", 25.2, 56.2),
    wp("OOMS", 23.593, 58.284),
  ]),
  route("JED-MCT", "Jeddah–Muscat via Empty Quarter", "airliner", 370, 500, [
    wp("OEJN", 21.679, 39.157),
    wp("LIWA", 23.13, 53.78),
    wp("ALAIN", 24.26, 55.61),
    wp("FUJEX", 25.1, 56.4),
    wp("OOMS", 23.593, 58.284),
  ]),
  route("AUH-BAH", "Abu Dhabi–Bahrain", "airliner", 260, 430, [
    wp("OMAA", 24.433, 54.651),
    wp("MIRFA", 24.12, 53.4),
    wp("SILA", 24.06, 51.76),
    wp("OBBI", 26.271, 50.634),
  ]),
  route("DXB-RAK", "Dubai–Ras Al Khaimah", "airliner", 70, 240, [
    wp("OMDB", 25.253, 55.365),
    wp("UAQ", 25.53, 55.58),
    wp("OMRK", 25.613, 55.939),
  ]),
  route("FJR-DXB", "Fujairah–Dubai", "airliner", 120, 280, [
    wp("OMFJ", 25.112, 56.324),
    wp("MASAF", 25.2, 55.85),
    wp("OMDB", 25.253, 55.365),
  ]),
  route("BIZ-GULF", "Gulf bizjet circuit", "bizjet", 410, 460, [
    wp("OMAA", 24.433, 54.651),
    wp("DAS", 25.15, 52.87),
    wp("OBBI", 26.271, 50.634),
    wp("NALBA", 25.7, 52.8),
    wp("OMDB", 25.253, 55.365),
    wp("OMAA", 24.433, 54.651),
  ], true),
  route("CAP-DHF", "Al Dhafra CAP", "fighter", 240, 420, [
    wp("CAP-W", 24.55, 54.15),
    wp("CAP-E", 24.55, 54.95),
  ], true),
  route("CAP-MIN", "Al Minhad CAP", "fighter", 220, 400, [
    wp("CAP-S", 24.75, 55.15),
    wp("CAP-N", 25.35, 55.15),
  ], true),
  route("CAP-WEST", "Western AD CAP", "fighter", 280, 440, [
    wp("W1", 23.6, 52.6),
    wp("W2", 23.6, 53.6),
  ], true),
  route("CAP-EAST", "East coast CAP", "fighter", 260, 430, [
    wp("E1", 25.4, 56.15),
    wp("E2", 24.7, 56.15),
  ], true),
  route("TRG-LIWA", "Liwa low-level", "fighter", 80, 360, [
    wp("L1", 23.4, 53.3),
    wp("L2", 22.9, 53.9),
    wp("L3", 23.5, 54.4),
    wp("L1b", 23.4, 53.3),
  ], true),
  route("HELO-CST", "Coastal helo", "helo", 15, 120, [
    wp("AUH", 24.45, 54.4),
    wp("MIR", 24.3, 53.4),
    wp("RUW", 24.12, 52.73),
    wp("SIL", 24.06, 51.9),
  ]),
  route("HELO-GULF", "Island helo", "helo", 12, 110, [
    wp("BATEEN", 24.43, 54.46),
    wp("DAS", 25.15, 52.87),
    wp("DEL", 24.51, 52.34),
    wp("SBY", 24.28, 52.58),
  ]),
  route("UAV-WEST", "Western UAV orbit", "uav", 120, 90, [
    wp("U1", 23.8, 53.2),
    wp("U2", 23.8, 54.0),
    wp("U3", 23.3, 54.0),
    wp("U4", 23.3, 53.2),
  ], true),
  route("UAV-HORM", "Hormuz UAV", "uav", 140, 95, [
    wp("H1", 25.7, 56.2),
    wp("H2", 26.1, 56.3),
    wp("H3", 25.9, 56.55),
  ], true),
];

export function routesForKind(kind: AircraftKind): RouteDef[] {
  return ROUTES.filter((r) => r.kind === kind);
}

export const CALLSIGNS: Record<AircraftKind, string[]> = {
  airliner: [
    "UAE", "ETD", "FDB", "ABY", "QTR", "BAW", "SIA", "THY", "AFR", "DLH", "ANA",
    "CPA", "KAL", "MAS", "OMA", "GFA", "SVA", "IRA", "AIC", "JAL",
  ],
  bizjet: ["VJS", "EJA", "NJU", "TWY", "DPJ"],
  fighter: ["UAEAF", "DHF", "LIMA"],
  helo: ["SAR", "ADAF", "MED"],
  uav: ["UAV", "REM"],
};

export const RCS: Record<AircraftKind, [number, number]> = {
  airliner: [25, 80],
  bizjet: [8, 18],
  fighter: [0.8, 3.5],
  helo: [4, 12],
  uav: [0.08, 0.35],
};

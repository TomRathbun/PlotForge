import { createServerFn } from "@tanstack/react-start";
import { getSql } from "@/lib/db";
import { authMiddleware } from "@/lib/auth/middleware";
import type { LiveStateSeed } from "@/sim/harness";
import type { ScenarioConfig, TrainingRecord } from "@/sim/types";

export const fetchOpenSkyUae = createServerFn({ method: "GET" }).handler(
  async (): Promise<{ ok: boolean; status: number; states: LiveStateSeed[] }> => {
    const url =
      "https://opensky-network.org/api/states/all?lamin=22.4&lamax=26.6&lomin=51.3&lomax=57.0";
    try {
      const res = await fetch(url, {
        headers: { accept: "application/json" },
      });
      if (!res.ok) return { ok: false, status: res.status, states: [] };
      const data = (await res.json()) as { states?: unknown[][] };
      const states: LiveStateSeed[] = [];
      for (const row of data.states ?? []) {
        const lon = Number(row[5]);
        const lat = Number(row[6]);
        const altM = Number(row[7] ?? row[13] ?? 0);
        const vel = Number(row[9] ?? 0);
        const track = Number(row[10] ?? 0);
        const vr = Number(row[11] ?? 0);
        if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue;
        if (Boolean(row[8])) continue;
        states.push({
          icao24: String(row[0] ?? ""),
          callsign: String(row[1] ?? "").trim(),
          lat,
          lon,
          altFt: altM / 0.3048,
          headingDeg: Number.isFinite(track) ? track : 0,
          tasKt: Number.isFinite(vel) ? vel / 0.514444 : 250,
          vsFpm: Number.isFinite(vr) ? vr * 196.85 : 0,
        });
      }
      return { ok: true, status: 200, states };
    } catch {
      return { ok: false, status: 0, states: [] };
    }
  },
);

export type SavedRun = {
  id: string;
  name: string;
  seed: number;
  duration_s: number;
  n_aircraft: number;
  n_radars: number;
  n_plots: number;
  n_clutter: number;
  created_at: string;
};

export const listRuns = createServerFn({ method: "GET" })
  .middleware([authMiddleware])
  .handler(async ({ context }) => {
    const sql = await getSql();
    return sql<SavedRun>`
      select id, name, seed, duration_s, n_aircraft, n_radars, n_plots, n_clutter, created_at
      from sim_runs
      where user_id = ${context.userId}
      order by created_at desc
      limit 40
    `;
  });

export const saveRun = createServerFn({ method: "POST" })
  .middleware([authMiddleware])
  .validator(
    (d: {
      id: string;
      name: string;
      seed: number;
      durationS: number;
      nAircraft: number;
      nRadars: number;
      nPlots: number;
      nClutter: number;
      config: ScenarioConfig;
      sample: TrainingRecord[];
    }) => d,
  )
  .handler(async ({ context, data }) => {
    const sql = await getSql();
    const sample = JSON.stringify(data.sample.slice(0, 400));
    const config = JSON.stringify(data.config);
    await sql`
      insert into sim_runs (
        id, user_id, name, seed, duration_s, n_aircraft, n_radars, n_plots, n_clutter, config, sample
      ) values (
        ${data.id}, ${context.userId}, ${data.name}, ${data.seed}, ${data.durationS},
        ${data.nAircraft}, ${data.nRadars}, ${data.nPlots}, ${data.nClutter},
        ${config}::jsonb, ${sample}::jsonb
      )
    `;
    return { ok: true };
  });

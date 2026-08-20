import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useSim } from "@/lib/store";
import { UAE_RADARS } from "@/sim/radars";

const PRESETS: Record<string, string[]> = {
  All: [],
  Terminal: UAE_RADARS.filter((r) => r.class === "ASR").map((r) => r.id),
  "Long range": UAE_RADARS.filter((r) => r.class === "ARSR" || r.class === "AD3D").map((r) => r.id),
  Coastal: UAE_RADARS.filter((r) => r.class === "COASTAL" || r.class === "GAP").map((r) => r.id),
};

export function RadarPanel() {
  const cfg = useSim((s) => s.cfg);
  const setCfg = useSim((s) => s.setCfg);
  const selected = useSim((s) => s.selectedRadarId);
  const selectRadar = useSim((s) => s.selectRadar);
  const result = useSim((s) => s.result);

  const enabled = new Set(
    cfg.enabledRadarIds.length ? cfg.enabledRadarIds : UAE_RADARS.map((r) => r.id),
  );

  function toggle(id: string) {
    const all = UAE_RADARS.map((r) => r.id);
    const cur = cfg.enabledRadarIds.length ? [...cfg.enabledRadarIds] : all;
    const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
    setCfg({ enabledRadarIds: next.length === all.length ? [] : next });
  }

  return (
    <div className="space-y-4">
      <div>
        <p className="font-display text-lg tracking-tight">Radar net</p>
        <p className="mt-1 text-sm text-muted">
          Click a site on the picture or here. Coverage rings are PSR solid, SSR dashed.
        </p>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {Object.entries(PRESETS).map(([name, ids]) => (
          <button
            key={name}
            type="button"
            className="rounded-full border border-border px-2.5 py-1 text-[11px] text-muted hover:text-fg"
            onClick={() => setCfg({ enabledRadarIds: ids })}
          >
            {name}
          </button>
        ))}
      </div>
      <ul className="space-y-1">
        {UAE_RADARS.map((r) => {
          const st = result?.stats.perRadar.find((p) => p.radarId === r.id);
          const on = enabled.has(r.id);
          return (
            <li
              key={r.id}
              className={`flex items-center gap-2 rounded-[var(--radius-sm)] px-2 py-1.5 ${
                selected === r.id ? "bg-elevated" : ""
              }`}
            >
              <Switch checked={on} onCheckedChange={() => toggle(r.id)} />
              <button
                type="button"
                className="min-w-0 flex-1 text-left"
                onClick={() => selectRadar(selected === r.id ? null : r.id)}
              >
                <div className="truncate text-sm text-fg">{r.name}</div>
                <div className="font-mono text-[11px] text-muted">
                  SIC {r.sic} · {r.class}
                  {r.psr ? ` · PSR ${r.psr.rangeNm} NM / ${r.psr.scanS}s` : ""}
                </div>
              </button>
              {st ? (
                <Badge>
                  {st.psr + st.ssr + st.cmb}
                </Badge>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useSim } from "@/lib/store";
import type { Cat062Track } from "@/sim/types";

export function TrackPanel() {
  const result = useSim((s) => s.result);
  const t = useSim((s) => Math.floor(s.t * 2) / 2);
  const showTracks = useSim((s) => s.showTracks);
  const showAssoc = useSim((s) => s.showAssoc);
  const showLabels = useSim((s) => s.showLabels);
  const showPpi = useSim((s) => s.showPpi);
  const setShow = useSim((s) => s.setShow);

  const live = useMemo(() => {
    if (!result) return [];
    const latest = new Map<number, Cat062Track>();
    for (const tr of result.tracks ?? []) {
      if (tr.tS > t) continue;
      const prev = latest.get(tr.tn);
      if (!prev || tr.tS >= prev.tS) latest.set(tr.tn, tr);
    }
    return [...latest.values()]
      .filter((tr) => t - tr.tS < 20 && tr.confirmed)
      .sort((a, b) => a.tn - b.tn);
  }, [result, t]);

  return (
    <div className="space-y-4">
      <div>
        <p className="font-display text-lg tracking-tight">CAT 062 tracks</p>
        <p className="mt-1 text-sm text-muted">
          Plot-driven GNN fusion at SAC 22 / SIC 0. Labels are majority-vote truth, not used for association.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm">
        <label className="flex items-center justify-between gap-2">
          <span className="text-muted">Tracks</span>
          <Switch checked={showTracks} onCheckedChange={(v) => setShow("showTracks", v)} />
        </label>
        <label className="flex items-center justify-between gap-2">
          <span className="text-muted">Assoc</span>
          <Switch checked={showAssoc} onCheckedChange={(v) => setShow("showAssoc", v)} />
        </label>
        <label className="flex items-center justify-between gap-2">
          <span className="text-muted">Labels</span>
          <Switch checked={showLabels} onCheckedChange={(v) => setShow("showLabels", v)} />
        </label>
        <label className="flex items-center justify-between gap-2">
          <span className="text-muted">PPI</span>
          <Switch checked={showPpi} onCheckedChange={(v) => setShow("showPpi", v)} />
        </label>
      </div>

      {result ? (
        <div className="flex flex-wrap gap-1.5">
          <Badge variant="ok">{result.stats.nTracks ?? 0} live TNs</Badge>
          <Badge>{(result.tracks ?? []).length} reports</Badge>
        </div>
      ) : null}

      <div className="max-h-[42vh] overflow-auto rounded-[var(--radius-md)] border border-border">
        <table className="w-full text-left font-mono text-[11px]">
          <thead className="sticky top-0 bg-surface text-muted">
            <tr>
              <th className="px-2 py-1.5 font-medium">TN</th>
              <th className="px-2 py-1.5 font-medium">id</th>
              <th className="px-2 py-1.5 font-medium">A</th>
              <th className="px-2 py-1.5 font-medium">gs</th>
              <th className="px-2 py-1.5 font-medium">src</th>
            </tr>
          </thead>
          <tbody>
            {live.map((tr) => (
              <tr key={tr.tn} className="border-t border-border">
                <td className="px-2 py-1 tabular-nums text-ok">{tr.tn}</td>
                <td className="px-2 py-1">{tr.callsign ?? tr.truthId ?? "—"}</td>
                <td className="px-2 py-1">{tr.mode3a ?? "—"}</td>
                <td className="px-2 py-1 tabular-nums">{tr.gsKt.toFixed(0)}</td>
                <td className="px-2 py-1 text-muted">{tr.srcRadarIds.length}</td>
              </tr>
            ))}
            {!live.length ? (
              <tr>
                <td colSpan={5} className="px-2 py-6 text-center text-muted">
                  Generate a run to fuse tracks.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

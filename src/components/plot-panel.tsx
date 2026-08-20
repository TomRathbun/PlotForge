import { useMemo } from "react";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { useSim } from "@/lib/store";
import { sensorFromTyp, type Cat048Plot } from "@/sim/types";

function lowerBound(plots: Cat048Plot[], t: number): number {
  let lo = 0;
  let hi = plots.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((plots[mid]?.tS ?? 0) < t) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function PlotPanel() {
  const result = useSim((s) => s.result);
  const t = useSim((s) => Math.floor(s.t * 2) / 2);
  const selectedPlotId = useSim((s) => s.selectedPlotId);
  const selectPlot = useSim((s) => s.selectPlot);
  const selectedRadarId = useSim((s) => s.selectedRadarId);
  const showPsr = useSim((s) => s.showPsr);
  const showSsr = useSim((s) => s.showSsr);
  const showClutter = useSim((s) => s.showClutter);
  const showTruth = useSim((s) => s.showTruth);
  const setShow = useSim((s) => s.setShow);
  const trailS = useSim((s) => s.trailS);

  const rows = useMemo(() => {
    if (!result) return [];
    const t0 = Math.max(0, t - 8);
    const i0 = lowerBound(result.plots, t0);
    const i1 = lowerBound(result.plots, t + 1e-6);
    const out: Cat048Plot[] = [];
    for (let i = i1 - 1; i >= i0 && out.length < 80; i--) {
      const p = result.plots[i];
      if (!p) continue;
      if (selectedRadarId && p.radarId !== selectedRadarId) continue;
      out.push(p);
    }
    return out;
  }, [result, t, selectedRadarId]);

  const selected = useMemo(
    () => result?.plots.find((p) => p.id === selectedPlotId),
    [result, selectedPlotId],
  );

  return (
    <div className="space-y-4">
      <div>
        <p className="font-display text-lg tracking-tight">Plots</p>
        <p className="mt-1 text-sm text-muted">
          Last 8 seconds at playhead. Click a hit on the picture for CAT 048 fields.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm">
        <label className="flex items-center justify-between gap-2">
          <span className="text-muted">PSR</span>
          <Switch checked={showPsr} onCheckedChange={(v) => setShow("showPsr", v)} />
        </label>
        <label className="flex items-center justify-between gap-2">
          <span className="text-muted">SSR</span>
          <Switch checked={showSsr} onCheckedChange={(v) => setShow("showSsr", v)} />
        </label>
        <label className="flex items-center justify-between gap-2">
          <span className="text-muted">Clutter</span>
          <Switch checked={showClutter} onCheckedChange={(v) => setShow("showClutter", v)} />
        </label>
        <label className="flex items-center justify-between gap-2">
          <span className="text-muted">Truth</span>
          <Switch checked={showTruth} onCheckedChange={(v) => setShow("showTruth", v)} />
        </label>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between">
          <Label>Trail (s)</Label>
          <span className="font-mono text-xs">{trailS}</span>
        </div>
        <Slider
          min={4}
          max={60}
          value={[trailS]}
          onValueChange={(v) => useSim.setState({ trailS: v[0] ?? 24 })}
        />
      </div>

      {selected ? (
        <div className="space-y-1 rounded-[var(--radius-md)] border border-border bg-elevated p-3 font-mono text-xs leading-relaxed">
          <div className="flex gap-1.5">
            <Badge
              variant={
                selected.isClutter
                  ? "clutter"
                  : sensorFromTyp(selected.typ) === "PSR"
                    ? "psr"
                    : sensorFromTyp(selected.typ) === "SSR"
                      ? "ssr"
                      : "cmb"
              }
            >
              {selected.isClutter ? "CLUTTER" : sensorFromTyp(selected.typ)}
            </Badge>
            <span className="text-muted">{selected.radarId}</span>
          </div>
          <p>TYP {selected.typ} · ρ {selected.rhoNm.toFixed(3)} NM · θ {selected.thetaDeg.toFixed(2)}°</p>
          <p>
            {selected.mode3a ? `A ${selected.mode3a}` : "A —"} ·{" "}
            {selected.fl != null ? `FL${selected.fl.toFixed(2)}` : "C —"} · {selected.icao24 ?? "no Mode S"}
          </p>
          <p>truth {selected.truthId ?? "none"} · t {selected.tS.toFixed(2)}s</p>
        </div>
      ) : null}

      <div className="max-h-[40vh] overflow-auto rounded-[var(--radius-md)] border border-border">
        <table className="w-full text-left font-mono text-[11px]">
          <thead className="sticky top-0 bg-surface text-muted">
            <tr>
              <th className="px-2 py-1.5 font-medium">t</th>
              <th className="px-2 py-1.5 font-medium">src</th>
              <th className="px-2 py-1.5 font-medium">typ</th>
              <th className="px-2 py-1.5 font-medium">ρ</th>
              <th className="px-2 py-1.5 font-medium">id</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr
                key={p.id}
                className={`cursor-pointer border-t border-border hover:bg-elevated ${
                  p.id === selectedPlotId ? "bg-elevated" : ""
                }`}
                onClick={() => selectPlot(p.id)}
              >
                <td className="px-2 py-1 tabular-nums">{p.tS.toFixed(1)}</td>
                <td className="px-2 py-1">{p.radarId.replace("-", "·")}</td>
                <td className="px-2 py-1">{p.isClutter ? "C" : sensorFromTyp(p.typ)}</td>
                <td className="px-2 py-1 tabular-nums">{p.rhoNm.toFixed(1)}</td>
                <td className="px-2 py-1">{p.truthId ?? p.mode3a ?? "—"}</td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={5} className="px-2 py-6 text-center text-muted">
                  Generate a run to fill this table.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}

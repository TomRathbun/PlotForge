import { useEffect, useMemo, useRef } from "react";
import { CITIES, GULF_WATER, HIGHWAYS, UAE_COAST, URBAN } from "@/sim/map-data";
import { UAE_BBOX } from "@/sim/types";
import { scanPeriodS } from "@/sim/radars";
import type { Cat048Plot, Cat062Track, RadarSite, TruthSample } from "@/sim/types";
import { useSim } from "@/lib/store";
import { PpiView } from "@/components/ppi-view";

function cssColor(el: HTMLElement, name: string, fallback: string): string {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v || fallback;
}

function project(
  lon: number,
  lat: number,
  w: number,
  h: number,
): [number, number] {
  const padX = 28;
  const padY = 22;
  const x =
    padX +
    ((lon - UAE_BBOX.lonMin) / (UAE_BBOX.lonMax - UAE_BBOX.lonMin)) * (w - padX * 2);
  const y =
    padY +
    ((UAE_BBOX.latMax - lat) / (UAE_BBOX.latMax - UAE_BBOX.latMin)) * (h - padY * 2);
  return [x, y];
}

function unproject(x: number, y: number, w: number, h: number): [number, number] {
  const padX = 28;
  const padY = 22;
  const lon =
    UAE_BBOX.lonMin + ((x - padX) / (w - padX * 2)) * (UAE_BBOX.lonMax - UAE_BBOX.lonMin);
  const lat =
    UAE_BBOX.latMax - ((y - padY) / (h - padY * 2)) * (UAE_BBOX.latMax - UAE_BBOX.latMin);
  return [lon, lat];
}

function pathPoly(
  ctx: CanvasRenderingContext2D,
  pts: Array<[number, number]>,
  w: number,
  h: number,
) {
  if (!pts.length) return;
  const [x0, y0] = project(pts[0]![0], pts[0]![1], w, h);
  ctx.moveTo(x0, y0);
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = project(pts[i]![0], pts[i]![1], w, h);
    ctx.lineTo(x, y);
  }
}

function nmToPx(nm: number, w: number): number {
  const lonSpan = UAE_BBOX.lonMax - UAE_BBOX.lonMin;
  const kmPerDeg = 111.32 * Math.cos((((UAE_BBOX.latMin + UAE_BBOX.latMax) / 2) * Math.PI) / 180);
  const nmSpan = (lonSpan * kmPerDeg) / 1.852;
  return (nm / nmSpan) * (w - 56);
}

function kmToPx(km: number, w: number): number {
  return nmToPx(km / 1.852, w);
}

export function SaMap() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const result = useSim((s) => s.result);
  const selectedRadarId = useSim((s) => s.selectedRadarId);
  const selectedPlotId = useSim((s) => s.selectedPlotId);
  const showPsr = useSim((s) => s.showPsr);
  const showSsr = useSim((s) => s.showSsr);
  const showClutter = useSim((s) => s.showClutter);
  const showTruth = useSim((s) => s.showTruth);
  const showTracks = useSim((s) => s.showTracks);
  const showAssoc = useSim((s) => s.showAssoc);
  const showLabels = useSim((s) => s.showLabels);
  const trailS = useSim((s) => s.trailS);
  const selectRadar = useSim((s) => s.selectRadar);
  const selectPlot = useSim((s) => s.selectPlot);

  const plotsBySec = useMemo(() => {
    const m = new Map<number, Cat048Plot[]>();
    if (!result) return m;
    for (const p of result.plots) {
      const b = Math.floor(p.tS);
      const arr = m.get(b);
      if (arr) arr.push(p);
      else m.set(b, [p]);
    }
    return m;
  }, [result]);

  const tracksByTn = useMemo(() => {
    const m = new Map<number, Cat062Track[]>();
    if (!result) return m;
    for (const tr of result.tracks ?? []) {
      const arr = m.get(tr.tn);
      if (arr) arr.push(tr);
      else m.set(tr.tn, [tr]);
    }
    return m;
  }, [result]);

  const drawRef = useRef({
    result,
    selectedRadarId,
    selectedPlotId,
    showPsr,
    showSsr,
    showClutter,
    showTruth,
    showTracks,
    showAssoc,
    showLabels,
    trailS,
    plotsBySec,
    tracksByTn,
  });
  drawRef.current = {
    result,
    selectedRadarId,
    selectedPlotId,
    showPsr,
    showSsr,
    showClutter,
    showTruth,
    showTracks,
    showAssoc,
    showLabels,
    trailS,
    plotsBySec,
    tracksByTn,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;

    let raf = 0;
    const draw = () => {
      const {
        result,
        selectedRadarId,
        selectedPlotId,
        showPsr,
        showSsr,
        showClutter,
        showTruth,
        showTracks,
        showAssoc,
        showLabels,
        trailS,
        plotsBySec,
        tracksByTn,
      } = drawRef.current;
      const t = useSim.getState().t;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = wrap.clientWidth;
      const h = wrap.clientHeight;
      if (w < 8 || h < 8) {
        raf = requestAnimationFrame(draw);
        return;
      }
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        raf = requestAnimationFrame(draw);
        return;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bg = cssColor(wrap, "--color-bg", "#0a0c0e");
      const fg = cssColor(wrap, "--color-fg", "#e8ecef");
      const muted = cssColor(wrap, "--color-muted", "#8b949e");
      const psr = cssColor(wrap, "--color-psr", "#d5dbe0");
      const ssr = cssColor(wrap, "--color-ssr", "#9eb4c8");
      const clutter = cssColor(wrap, "--color-clutter", "#8a5a5a");
      const truthC = cssColor(wrap, "--color-truth", "#6f7d88");
      const surface = cssColor(wrap, "--color-surface", "#12161a");
      const ok = cssColor(wrap, "--color-ok", "#6f9e86");

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = surface;
      ctx.beginPath();
      pathPoly(ctx, GULF_WATER, w, h);
      ctx.fill();

      ctx.fillStyle = "#1c242c";
      ctx.beginPath();
      pathPoly(ctx, UAE_COAST, w, h);
      ctx.fill();
      ctx.strokeStyle = "rgba(232,236,239,0.18)";
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = "rgba(232,236,239,0.035)";
      for (const u of URBAN) {
        const [x, y] = project(u.lon, u.lat, w, h);
        ctx.beginPath();
        ctx.arc(x, y, kmToPx(u.rKm, w), 0, Math.PI * 2);
        ctx.fill();
      }

      for (const hw of HIGHWAYS) {
        ctx.beginPath();
        pathPoly(ctx, hw.pts, w, h);
        ctx.strokeStyle =
          hw.id === "E11" ? "rgba(232,236,239,0.28)" : "rgba(232,236,239,0.16)";
        ctx.lineWidth = hw.id === "E11" ? 1.6 : 1.1;
        ctx.stroke();
      }

      ctx.strokeStyle = "rgba(232,236,239,0.06)";
      ctx.lineWidth = 1;
      ctx.font = "10px IBM Plex Mono, monospace";
      ctx.fillStyle = muted;
      ctx.textAlign = "left";
      for (let lat = 23; lat <= 26; lat++) {
        const [, y] = project(UAE_BBOX.lonMin, lat, w, h);
        ctx.beginPath();
        ctx.moveTo(28, y);
        ctx.lineTo(w - 28, y);
        ctx.stroke();
        ctx.fillText(`${lat}N`, 4, y + 3);
      }
      for (let lon = 52; lon <= 56; lon++) {
        const [x] = project(lon, UAE_BBOX.latMax, w, h);
        ctx.beginPath();
        ctx.moveTo(x, 22);
        ctx.lineTo(x, h - 22);
        ctx.stroke();
        ctx.fillText(`${lon}E`, x - 10, h - 6);
      }

      const radars: RadarSite[] = result?.radars ?? [];
      for (const r of radars) {
        const [x, y] = project(r.lon, r.lat, w, h);
        const active = !selectedRadarId || selectedRadarId === r.id;
        const range = r.psr?.rangeNm ?? r.ssr?.rangeNm ?? 40;
        ctx.beginPath();
        ctx.arc(x, y, nmToPx(range, w), 0, Math.PI * 2);
        ctx.strokeStyle = active ? "rgba(232,236,239,0.16)" : "rgba(232,236,239,0.05)";
        ctx.lineWidth = selectedRadarId === r.id ? 1.4 : 0.7;
        ctx.stroke();
        if (r.ssr && r.psr && r.ssr.rangeNm !== r.psr.rangeNm) {
          ctx.beginPath();
          ctx.arc(x, y, nmToPx(Math.min(r.ssr.rangeNm, 240), w), 0, Math.PI * 2);
          ctx.setLineDash([3, 5]);
          ctx.strokeStyle = active ? "rgba(158,180,200,0.18)" : "rgba(158,180,200,0.06)";
          ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fillStyle = selectedRadarId === r.id ? fg : muted;
        ctx.fill();
        if (showLabels) {
          ctx.fillStyle = muted;
          ctx.font = "10px IBM Plex Mono, monospace";
          ctx.fillText(r.icao ?? r.id.split("-")[0] ?? r.id, x + 6, y - 4);
        }
      }

      if (showLabels) {
        ctx.fillStyle = "rgba(232,236,239,0.45)";
        ctx.font = "11px Barlow Condensed, sans-serif";
        for (const c of CITIES) {
          const [x, y] = project(c.lon, c.lat, w, h);
          ctx.fillText(c.name, x + 5, y + 12);
        }
      }

      if (selectedRadarId) {
        const r = radars.find((x) => x.id === selectedRadarId);
        if (r) {
          const [x, y] = project(r.lon, r.lat, w, h);
          const T = scanPeriodS(r);
          const az = ((t % T) / T) * Math.PI * 2 - Math.PI / 2;
          const reach = nmToPx(r.psr?.rangeNm ?? 60, w);
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + Math.cos(az) * reach, y + Math.sin(az) * reach);
          ctx.strokeStyle = "rgba(232,236,239,0.35)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      const t0 = Math.max(0, t - trailS);

      if (result && showTracks) {
        ctx.lineWidth = 1.4;
        ctx.strokeStyle = ok;
        ctx.fillStyle = ok;
        ctx.font = "10px IBM Plex Mono, monospace";
        for (const arr of tracksByTn.values()) {
          const vis = arr.filter((s) => s.tS >= t0 && s.tS <= t && s.confirmed);
          if (vis.length < 2) continue;
          ctx.globalAlpha = 0.7;
          ctx.beginPath();
          const [x0, y0] = project(vis[0]!.lon, vis[0]!.lat, w, h);
          ctx.moveTo(x0, y0);
          for (let i = 1; i < vis.length; i++) {
            const [x, y] = project(vis[i]!.lon, vis[i]!.lat, w, h);
            ctx.lineTo(x, y);
          }
          ctx.stroke();
          const last = vis[vis.length - 1]!;
          const [lx, ly] = project(last.lon, last.lat, w, h);
          ctx.globalAlpha = 1;
          ctx.fillRect(lx - 2.5, ly - 2.5, 5, 5);
          if (showLabels) ctx.fillText(String(last.tn), lx + 6, ly - 2);
        }
      }

      if (result && showTruth) {
        const byId = new Map<string, TruthSample[]>();
        for (const s of result.truth) {
          if (s.tS < t0 || s.tS > t) continue;
          const arr = byId.get(s.id);
          if (arr) arr.push(s);
          else byId.set(s.id, [s]);
        }
        ctx.lineWidth = 1;
        ctx.strokeStyle = truthC;
        for (const arr of byId.values()) {
          if (arr.length < 2) continue;
          ctx.beginPath();
          const [x0, y0] = project(arr[0]!.lon, arr[0]!.lat, w, h);
          ctx.moveTo(x0, y0);
          for (let i = 1; i < arr.length; i++) {
            const [x, y] = project(arr[i]!.lon, arr[i]!.lat, w, h);
            ctx.lineTo(x, y);
          }
          ctx.stroke();
        }

        const latest = new Map<string, TruthSample>();
        for (const s of result.truth) {
          if (s.tS > t) continue;
          const prev = latest.get(s.id);
          if (!prev || s.tS >= prev.tS) latest.set(s.id, s);
        }
        ctx.fillStyle = fg;
        ctx.font = "10px IBM Plex Mono, monospace";
        for (const s of latest.values()) {
          const [x, y] = project(s.lon, s.lat, w, h);
          const hdg = ((s.headingDeg - 90) * Math.PI) / 180;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(hdg);
          ctx.beginPath();
          ctx.moveTo(7, 0);
          ctx.lineTo(-5, 4);
          ctx.lineTo(-3, 0);
          ctx.lineTo(-5, -4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
          if (showLabels) {
            ctx.fillStyle = muted;
            ctx.fillText(s.callsign, x + 8, y + 3);
            ctx.fillStyle = fg;
          }
        }

        if (showAssoc) {
          ctx.strokeStyle = "rgba(232,236,239,0.22)";
          ctx.lineWidth = 0.8;
          const s0 = Math.floor(t0);
          const s1 = Math.floor(t);
          const byTruth = new Map<string, Cat048Plot[]>();
          for (let s = s0; s <= s1; s++) {
            const bucket = plotsBySec.get(s);
            if (!bucket) continue;
            for (const p of bucket) {
              if (p.tS < t0 || p.tS > t || !p.truthId || p.isClutter) continue;
              if (selectedRadarId && p.radarId !== selectedRadarId) continue;
              const arr = byTruth.get(p.truthId);
              if (arr) arr.push(p);
              else byTruth.set(p.truthId, [p]);
            }
          }
          for (const [id, plots] of byTruth) {
            const ac = latest.get(id);
            if (!ac || plots.length < 1) continue;
            const [tx, ty] = project(ac.lon, ac.lat, w, h);
            for (const p of plots) {
              const [px, py] = project(p.lonMeas, p.latMeas, w, h);
              ctx.beginPath();
              ctx.moveTo(tx, ty);
              ctx.lineTo(px, py);
              ctx.stroke();
            }
          }
        }
      }

      if (result) {
        const s0 = Math.floor(t0);
        const s1 = Math.floor(t);
        for (let s = s0; s <= s1; s++) {
          const bucket = plotsBySec.get(s);
          if (!bucket) continue;
          for (const p of bucket) {
            if (p.tS < t0 || p.tS > t) continue;
            if (selectedRadarId && p.radarId !== selectedRadarId) continue;
            if (p.isClutter && !showClutter) continue;
            if (!p.isClutter && p.typ === 1 && !showPsr) continue;
            if (!p.isClutter && (p.typ === 2 || p.typ === 4 || p.typ === 5) && !showSsr) continue;
            const [x, y] = project(p.lonMeas, p.latMeas, w, h);
            const age = (t - p.tS) / trailS;
            ctx.globalAlpha = 0.25 + 0.75 * (1 - age);
            ctx.fillStyle = p.isClutter ? clutter : p.typ === 1 ? psr : p.typ === 3 || p.typ >= 6 ? fg : ssr;
            ctx.beginPath();
            const rad = p.id === selectedPlotId ? 4.5 : p.isClutter ? 1.6 : 2.3;
            ctx.arc(x, y, rad, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalAlpha = 1;
          }
        }
      }

      ctx.fillStyle = muted;
      ctx.font = "11px IBM Plex Mono, monospace";
      ctx.textAlign = "left";
      const stamp = result
        ? `T+${t.toFixed(1)}s  ${result.stats.nPlots} plots  ${result.aircraft.length} ac  ${result.stats.nTracks ?? 0} tk  ${result.radars.length} radars`
        : "No run — generate a scenario";
      ctx.fillText(stamp, 36, 16);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  function onClick(e: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas || !result) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const t = useSim.getState().t;
    const [lon, lat] = unproject(x, y, rect.width, rect.height);

    let bestRadar: { id: string; d: number } | null = null;
    for (const r of result.radars) {
      const d = Math.hypot(r.lon - lon, r.lat - lat);
      if (!bestRadar || d < bestRadar.d) bestRadar = { id: r.id, d };
    }
    if (bestRadar && bestRadar.d < 0.18) {
      selectRadar(bestRadar.id === selectedRadarId ? null : bestRadar.id);
      return;
    }

    const t0 = Math.max(0, t - trailS);
    let bestPlot: Cat048Plot | null = null;
    let bestD = 0.12;
    const s0 = Math.floor(t0);
    const s1 = Math.floor(t);
    for (let s = s0; s <= s1; s++) {
      const bucket = plotsBySec.get(s);
      if (!bucket) continue;
      for (const p of bucket) {
        if (p.tS < t0 || p.tS > t) continue;
        const d = Math.hypot(p.lonMeas - lon, p.latMeas - lat);
        if (d < bestD) {
          bestD = d;
          bestPlot = p;
        }
      }
    }
    selectPlot(bestPlot?.id ?? null);
  }

  return (
    <div ref={wrapRef} className="relative h-full min-h-[280px] w-full overflow-hidden bg-bg">
      <canvas
        ref={canvasRef}
        className="block h-full w-full"
        onClick={onClick}
        aria-label="UAE surveillance picture"
      />
      <PpiView />
    </div>
  );
}

import { useEffect, useRef } from "react";
import { scanPeriodS } from "@/sim/radars";
import { useSim } from "@/lib/store";

function cssColor(el: HTMLElement, name: string, fallback: string): string {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v || fallback;
}

export function PpiView() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const result = useSim((s) => s.result);
  const selectedRadarId = useSim((s) => s.selectedRadarId);
  const showPpi = useSim((s) => s.showPpi);
  const showPsr = useSim((s) => s.showPsr);
  const showSsr = useSim((s) => s.showSsr);
  const showClutter = useSim((s) => s.showClutter);
  const trailS = useSim((s) => s.trailS);

  const radar = result?.radars.find((r) => r.id === selectedRadarId);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap || !radar || !result) return;

    let raf = 0;
    const draw = () => {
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

      const bg = cssColor(wrap, "--color-elevated", "#181d22");
      const fg = cssColor(wrap, "--color-fg", "#e8ecef");
      const muted = cssColor(wrap, "--color-muted", "#8b949e");
      const psr = cssColor(wrap, "--color-psr", "#d5dbe0");
      const ssr = cssColor(wrap, "--color-ssr", "#9eb4c8");
      const clutter = cssColor(wrap, "--color-clutter", "#8a5a5a");
      const ok = cssColor(wrap, "--color-ok", "#6f9e86");

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const cx = w / 2;
      const cy = h / 2 + 6;
      const maxR = Math.min(w, h) / 2 - 16;
      const rangeNm = radar.psr?.rangeNm ?? radar.ssr?.rangeNm ?? 60;

      ctx.beginPath();
      ctx.arc(cx, cy, maxR, 0, Math.PI * 2);
      ctx.fillStyle = cssColor(wrap, "--color-bg", "#0a0c0e");
      ctx.fill();
      ctx.strokeStyle = "rgba(232,236,239,0.18)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.strokeStyle = "rgba(232,236,239,0.08)";
      ctx.fillStyle = muted;
      ctx.font = "9px IBM Plex Mono, monospace";
      ctx.textAlign = "center";
      const rings = 4;
      for (let i = 1; i <= rings; i++) {
        const r = (i / rings) * maxR;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillText(`${Math.round((i / rings) * rangeNm)}`, cx, cy - r + 10);
      }
      for (let az = 0; az < 360; az += 30) {
        const rad = ((az - 90) * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + Math.cos(rad) * maxR, cy + Math.sin(rad) * maxR);
        ctx.stroke();
      }

      const T = scanPeriodS(radar);
      const az = ((t % T) / T) * Math.PI * 2 - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(az) * maxR, cy + Math.sin(az) * maxR);
      ctx.strokeStyle = "rgba(232,236,239,0.45)";
      ctx.stroke();

      const t0 = Math.max(0, t - trailS);
      for (const p of result.plots) {
        if (p.radarId !== radar.id) continue;
        if (p.tS < t0 || p.tS > t) continue;
        if (p.isClutter && !showClutter) continue;
        if (!p.isClutter && p.typ === 1 && !showPsr) continue;
        if (!p.isClutter && (p.typ === 2 || p.typ === 4 || p.typ === 5) && !showSsr) continue;
        const r = Math.min(maxR, (p.rhoNm / rangeNm) * maxR);
        const a = ((p.thetaDeg - 90) * Math.PI) / 180;
        const age = (t - p.tS) / trailS;
        ctx.globalAlpha = 0.3 + 0.7 * (1 - age);
        ctx.fillStyle = p.isClutter ? clutter : p.typ === 1 ? psr : p.typ === 3 || p.typ >= 6 ? fg : ssr;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, p.isClutter ? 1.4 : 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = ok;
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = fg;
      ctx.font = "11px IBM Plex Mono, monospace";
      ctx.textAlign = "left";
      ctx.fillText(`PPI  ${radar.id}`, 8, 14);
      ctx.fillStyle = muted;
      ctx.fillText(`${rangeNm} NM`, 8, 26);

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [radar, result, showClutter, showPpi, showPsr, showSsr, trailS]);

  if (!showPpi || !radar) return null;

  return (
    <div
      ref={wrapRef}
      className="pointer-events-none absolute right-3 bottom-3 z-10 h-[150px] w-[150px] overflow-hidden rounded-[var(--radius-md)] border border-border-strong bg-elevated shadow-[var(--shadow-panel)] md:h-[220px] md:w-[220px]"
    >
      <canvas ref={canvasRef} className="block h-full w-full" aria-label="Selected radar PPI" />
    </div>
  );
}

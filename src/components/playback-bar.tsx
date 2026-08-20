import { useEffect } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { useSim } from "@/lib/store";

export function PlaybackBar() {
  const result = useSim((s) => s.result);
  const t = useSim((s) => s.t);
  const play = useSim((s) => s.play);
  const speed = useSim((s) => s.speed);
  const setPlay = useSim((s) => s.setPlay);
  const setT = useSim((s) => s.setT);
  const setSpeed = useSim((s) => s.setSpeed);

  useEffect(() => {
    if (!play || !result) return;
    let last = performance.now();
    let raf = 0;
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const cur = useSim.getState();
      const next = cur.t + dt * cur.speed;
      if (next >= result.durationS) {
        useSim.setState({ t: result.durationS, play: false });
        return;
      }
      useSim.setState({ t: next });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [play, result]);

  const dur = result?.durationS ?? 1;

  return (
    <div className="flex flex-wrap items-center gap-3 border-t border-border bg-surface px-3 py-2 md:px-4">
      <Button
        size="icon"
        variant="secondary"
        aria-label={play ? "Pause" : "Play"}
        disabled={!result}
        onClick={() => {
          if (result && t >= result.durationS) setT(0);
          setPlay(!play);
        }}
      >
        {play ? <Pause /> : <Play />}
      </Button>
      <Button
        size="icon"
        variant="ghost"
        aria-label="Reset playhead"
        disabled={!result}
        onClick={() => {
          setT(0);
          setPlay(false);
        }}
      >
        <RotateCcw />
      </Button>
      <div className="min-w-[160px] flex-1">
        <Slider
          min={0}
          max={dur}
          step={0.1}
          value={[Math.min(t, dur)]}
          disabled={!result}
          onValueChange={(v) => {
            setPlay(false);
            setT(v[0] ?? 0);
          }}
        />
      </div>
      <span className="w-28 font-mono text-xs tabular-nums text-muted">
        {formatTime(t)} / {formatTime(dur)}
      </span>
      <label className="flex items-center gap-2 text-xs text-muted">
        {speed}×
        <span className="w-24">
          <Slider min={1} max={40} step={1} value={[speed]} onValueChange={(v) => setSpeed(v[0] ?? 12)} />
        </span>
      </label>
    </div>
  );
}

function formatTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${String(m).padStart(2, "0")}:${sec.toFixed(1).padStart(4, "0")}`;
}

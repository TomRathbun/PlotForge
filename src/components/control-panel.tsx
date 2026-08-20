import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { downloadBytes, downloadText } from "@/lib/download";
import { fetchOpenSkyUae, listRuns, saveRun, type SavedRun } from "@/lib/sim-api";
import { useSim } from "@/lib/store";
import {
  canonicalBatchJsonl,
  canonicalRadarCatalog,
  canonicalStreamJsonl,
  encodeCat048Stream,
  recordsToCsv,
  recordsToJsonl,
  toCanonicalBatch,
  toCanonicalStream,
  toCat048Json,
  tracksToCsv,
  tracksToJsonl,
  trainingRows,
  truthToCsv,
  validateCanonicalStream,
} from "@/sim";
import { UAE_RADARS } from "@/sim/radars";

function Field({
  label,
  value,
  onChange,
  min,
  max,
  step = 1,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min: number;
  max: number;
  step?: number;
}) {
  const shown = step < 1 ? value.toFixed(2) : String(value);
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        <span className="font-mono text-xs tabular-nums text-fg">{shown}</span>
      </div>
      <Slider
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={(v) => onChange(v[0] ?? min)}
      />
    </div>
  );
}

export function ControlPanel() {
  const cfg = useSim((s) => s.cfg);
  const setCfg = useSim((s) => s.setCfg);
  const run = useSim((s) => s.run);
  const running = useSim((s) => s.running);
  const result = useSim((s) => s.result);
  const elapsedMs = useSim((s) => s.elapsedMs);
  const { user } = useCurrentUserState();
  const [saved, setSaved] = useState<SavedRun[]>([]);
  const [liveBusy, setLiveBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!user) return;
    listRuns()
      .then(setSaved)
      .catch(() => setSaved([]));
  }, [user]);

  function exportCorrelator() {
    if (!result) return;
    setExporting(true);
    try {
      const hits = toCanonicalStream(result);
      const qa = validateCanonicalStream(hits);
      const base = `stream_uae_${result.runId}`;
      downloadText(`${base}.jsonl`, canonicalStreamJsonl(hits), "application/jsonl");
      downloadText(
        `sim_batch_${result.runId}.jsonl`,
        canonicalBatchJsonl(toCanonicalBatch(result, 1, hits)),
        "application/jsonl",
      );
      downloadText(
        `${base}-radars.json`,
        JSON.stringify(canonicalRadarCatalog(result), null, 2),
        "application/json",
      );
      if (qa.ok) {
        toast.success(
          `schema v1 PASS · ${qa.n_rows} hits · ${qa.n_sensors} sensors · ${qa.n_tracks} tracks`,
        );
      } else {
        toast.error(`schema v1 FAIL: ${qa.issues.join("; ")}`);
      }
    } finally {
      setExporting(false);
    }
  }

  function exportAll() {
    if (!result) return;
    const rows = trainingRows(result);
    const base = result.runId;
    downloadText(`${base}.jsonl`, recordsToJsonl(rows), "application/jsonl");
    downloadText(`${base}.csv`, recordsToCsv(rows), "text/csv");
    downloadText(`${base}-truth.csv`, truthToCsv(result.truth), "text/csv");
    downloadText(
      `${base}-cat048.json`,
      JSON.stringify(result.plots.map(toCat048Json), null, 2),
      "application/json",
    );
    downloadBytes(`${base}.ast`, encodeCat048Stream(result.plots));
    downloadText(`${base}-cat062.jsonl`, tracksToJsonl(result.tracks ?? []), "application/jsonl");
    downloadText(`${base}-cat062.csv`, tracksToCsv(result.tracks ?? []), "text/csv");
    toast.success("Exported polar JSONL, CSV, CAT048, CAT062, and .ast");
  }

  async function persist() {
    if (!result || !user) {
      toast.message("Sign in to pin a run");
      return;
    }
    try {
      await saveRun({
        data: {
          id: result.runId,
          name: `UAE ${result.aircraft.length} ac / ${result.radars.length} rdr`,
          seed: result.seed,
          durationS: result.durationS,
          nAircraft: result.aircraft.length,
          nRadars: result.radars.length,
          nPlots: result.stats.nPlots,
          nClutter: result.stats.nClutter,
          config: cfg,
          sample: trainingRows(result).slice(0, 400),
        },
      });
      const next = await listRuns();
      setSaved(next);
      toast.success("Run pinned to your library");
    } catch {
      toast.error("Could not save run");
    }
  }

  async function fromOpenSky() {
    setLiveBusy(true);
    try {
      const res = await fetchOpenSkyUae();
      if (!res.ok || !res.states.length) {
        toast.error("OpenSky unavailable — using synthetic routes");
        run();
        return;
      }
      toast.success(`Seeded ${res.states.length} live tracks`);
      run(res.states);
    } catch {
      toast.error("OpenSky fetch failed");
    } finally {
      setLiveBusy(false);
    }
  }

  const clutterPct = result
    ? Math.round((result.stats.nClutter / Math.max(1, result.stats.nPlots)) * 100)
    : 0;

  return (
    <div className="space-y-5">
      <div>
        <p className="font-display text-lg tracking-tight">Scenario</p>
        <p className="mt-1 text-sm text-muted">
          UAE FIR, 24 representative radars, waypoint traffic plus clutter. Export
          matches the ai_tracker_correlator canonical stream (schema v1).
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="seed">Seed</Label>
          <Input
            id="seed"
            type="number"
            value={cfg.seed}
            onChange={(e) => setCfg({ seed: Number(e.target.value) || 0 })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="dur">Duration (s)</Label>
          <Input
            id="dur"
            type="number"
            min={60}
            max={3600}
            value={cfg.durationS}
            onChange={(e) =>
              setCfg({ durationS: Math.max(60, Math.min(3600, Number(e.target.value) || 60)) })
            }
          />
        </div>
      </div>

      <Field label="Airliners" value={cfg.nAirliner} min={0} max={80} onChange={(n) => setCfg({ nAirliner: n })} />
      <Field label="Bizjets" value={cfg.nBizjet} min={0} max={20} onChange={(n) => setCfg({ nBizjet: n })} />
      <Field label="Fighters" value={cfg.nFighter} min={0} max={24} onChange={(n) => setCfg({ nFighter: n })} />
      <Field label="Helos" value={cfg.nHelo} min={0} max={16} onChange={(n) => setCfg({ nHelo: n })} />
      <Field label="UAVs" value={cfg.nUav} min={0} max={16} onChange={(n) => setCfg({ nUav: n })} />
      <Field
        label="Clutter rate"
        value={cfg.clutterRate}
        min={0}
        max={5}
        step={0.05}
        onChange={(n) => setCfg({ clutterRate: n })}
      />
      <Field
        label="Weather cells"
        value={cfg.weatherCells}
        min={0}
        max={8}
        onChange={(n) => setCfg({ weatherCells: n })}
      />

      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="simbit">Mark I048/020 SIM</Label>
        <Switch
          id="simbit"
          checked={cfg.markSimulated}
          onCheckedChange={(v) => setCfg({ markSimulated: v })}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Button disabled={running} onClick={() => run()}>
          {running ? "Generating…" : "Generate run"}
        </Button>
        <Button variant="secondary" disabled={running || liveBusy} onClick={() => void fromOpenSky()}>
          {liveBusy ? "Contacting OpenSky…" : "Seed from OpenSky"}
        </Button>
      </div>

      {result ? (
        <div className="space-y-3 rounded-[var(--radius-md)] border border-border bg-elevated p-3">
          <div className="flex flex-wrap gap-1.5">
            <Badge>{result.stats.nPlots} plots</Badge>
            <Badge variant="psr">{result.stats.nPsr} PSR</Badge>
            <Badge variant="ssr">{result.stats.nSsr} SSR</Badge>
            <Badge variant="cmb">{result.stats.nCmb} CMB</Badge>
            <Badge variant="clutter">{result.stats.nClutter} clutter</Badge>
            <Badge variant="ok">{result.stats.nTracks ?? 0} tracks</Badge>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="ok">schema v1</Badge>
            <Badge>{result.radars.length} sensors</Badge>
            <Badge>{clutterPct}% clutter</Badge>
          </div>
          <p className="font-mono text-xs text-muted">
            {result.runId} · {elapsedMs.toFixed(0)} ms · seed {result.seed}
          </p>
          <div className="flex flex-col gap-2">
            <Button disabled={exporting} onClick={exportCorrelator}>
              {exporting ? "Writing JSONL…" : "Download correlator JSONL"}
            </Button>
            <Button variant="secondary" onClick={exportAll}>
              Download polar / CAT048 / CAT062
            </Button>
            <Button variant="ghost" onClick={() => void persist()}>
              Pin run
            </Button>
          </div>
          <p className="text-[11px] leading-relaxed text-subtle">
            Correlator pack: <span className="font-mono text-fg">stream_uae_*.jsonl</span>{" "}
            (drop-in for <span className="font-mono">run_cli.py --data</span>) plus
            batch frames for pairwise / clutter MLPs and a radar SIC map.
          </p>
        </div>
      ) : null}

      {user && saved.length ? (
        <div>
          <Label>Pinned</Label>
          <ul className="mt-2 space-y-1.5">
            {saved.map((r) => (
              <li key={r.id} className="font-mono text-xs text-muted">
                {r.n_plots} plots · {r.duration_s}s · seed {r.seed}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <p className="text-[11px] leading-relaxed text-subtle">
        {UAE_RADARS.length} sites from public aerodrome coordinates. Coverage and
        Pd models are generic class templates, not a live order of battle.
      </p>
    </div>
  );
}

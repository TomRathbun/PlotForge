import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";

interface RunMetrics {
  mota: number;
  motpM: number;
  precision: number;
  recall: number;
  f1: number;
  idSwitches: number;
  fp: number;
  fn: number;
  matches: number;
  fpPerFrame: number;
  fnPerFrame: number;
}

interface EvalRun {
  id: string;
  label: string;
  assoc: string;
  clutterFilter: boolean;
  elapsedS: number;
  winner: boolean;
  metrics: RunMetrics;
  lever?: string;
  group?: string;
  clusterThreshold?: number;
  assignThreshold?: number;
  dustbin?: boolean;
}

interface TrainModel {
  name: string;
  bestF1: number;
  precision: number;
  recall: number;
  nTrain?: number;
}

interface EvalReport {
  ok: boolean;
  generatedAt: string;
  experiment: string;
  checkpointBase: string;
  train: {
    name: string;
    seed: number;
    durationS: number;
    nHits: number;
    nAircraft: number;
    nRadars: number;
    clutterRatio: number;
    elapsedS: number;
    models: TrainModel[];
  };
  holdout: {
    name: string;
    seed: number;
    durationS: number;
    nHits: number;
    nAircraft: number;
    nRadars: number;
    nTruthTracks: number;
    clutterRatio: number;
  };
  settings: {
    mode: string;
    minHits: number;
    maxAge: number;
    epochs: number;
    lr: number;
    winnerClusterThreshold?: number;
    winnerAssignThreshold?: number;
  };
  runs: EvalRun[];
  delta: {
    mota: number;
    motpM: number;
    precision: number;
    recall: number;
    idSwitches: number;
    fp: number;
  };
  deltaVsMlpDefault?: {
    mota: number;
    fp: number;
  };
  baselineSwedenHoldout: {
    label: string;
    mota: number;
    motpM: number;
    precision: number;
    recall: number;
    idSwitches: number;
  };
  notes: string[];
}

function fmt(n: number, d = 3) {
  return n.toFixed(d);
}

function signed(n: number, d = 3) {
  const v = n.toFixed(d);
  return n > 0 ? `+${v}` : v;
}

function tau(r: EvalRun) {
  if (r.clusterThreshold == null || r.assignThreshold == null) return "—";
  const d = r.dustbin ? " D" : "";
  return `${r.clusterThreshold}/${r.assignThreshold}${d}`;
}

function Metric({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-[var(--radius-md)] border border-border bg-elevated p-2.5">
      <p className="text-[10px] uppercase tracking-[0.14em] text-subtle">{label}</p>
      <p className="mt-1 font-mono text-lg tabular-nums text-fg">{value}</p>
      {sub ? <p className="mt-0.5 text-[11px] text-muted">{sub}</p> : null}
    </div>
  );
}

function groupedRuns(runs: EvalRun[]) {
  const order: string[] = [];
  const map = new Map<string, EvalRun[]>();
  for (const r of runs) {
    const g = r.group ?? "Holdout tracking";
    if (!map.has(g)) {
      map.set(g, []);
      order.push(g);
    }
    map.get(g)!.push(r);
  }
  return order.map((title) => ({ title, rows: map.get(title)! }));
}

export function EvalPanel() {
  const [report, setReport] = useState<EvalReport | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/eval/latest.json", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.json();
      })
      .then(setReport)
      .catch((e: Error) => setErr(e.message));
  }, []);

  if (err) {
    return <p className="text-sm text-clutter">Could not load eval: {err}</p>;
  }
  if (!report) {
    return <p className="text-sm text-muted">Loading correlator eval…</p>;
  }

  const winner = report.runs.find((r) => r.winner) ?? report.runs[0]!;
  const zero = report.runs.find((r) => r.id === "holdout-sweden");
  const mlpDefault = report.runs.find((r) => r.id === "holdout-plotforge");
  const d = report.delta;
  const dMlp = report.deltaVsMlpDefault;
  const groups = groupedRuns(report.runs);

  return (
    <div className="space-y-5 text-sm leading-relaxed text-muted">
      <div>
        <p className="font-display text-lg tracking-tight text-fg">Ablations 1–4</p>
        <p className="mt-1">
          Gated clique, rel_ij-only, dual score heads, and τ calibration on the seed-91 holdout.
          Kalman, gates, and track manager unchanged.
        </p>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Badge variant="ok">
          seed {report.train.seed} → {report.holdout.seed}
        </Badge>
        <Badge>
          τ {report.settings.winnerClusterThreshold ?? 0.2}/{report.settings.winnerAssignThreshold ?? 0.35}
        </Badge>
        <Badge>min-hits {report.settings.minHits}</Badge>
        <Badge>max-age {report.settings.maxAge}</Badge>
        <Badge>{report.holdout.nHits.toLocaleString()} holdout hits</Badge>
        <Badge>{report.holdout.nRadars} radars</Badge>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <Metric
          label="Holdout MOTA"
          value={fmt(winner.metrics.mota, 3)}
          sub={
            mlpDefault
              ? `default MLP ${fmt(mlpDefault.metrics.mota, 3)}  ${signed(dMlp?.mota ?? winner.metrics.mota - mlpDefault.metrics.mota)}`
              : zero
                ? `zero-shot ${fmt(zero.metrics.mota, 3)}  ${signed(d.mota)}`
                : undefined
          }
        />
        <Metric
          label="MOTP"
          value={`${winner.metrics.motpM.toFixed(0)} m`}
          sub={mlpDefault ? `default MLP ${mlpDefault.metrics.motpM.toFixed(0)} m` : undefined}
        />
        <Metric
          label="Precision"
          value={fmt(winner.metrics.precision, 3)}
          sub={zero ? `zero-shot ${fmt(zero.metrics.precision, 3)}` : undefined}
        />
        <Metric
          label="Recall"
          value={fmt(winner.metrics.recall, 3)}
          sub={`${winner.metrics.fn} FN / ${winner.metrics.fp} FP`}
        />
        <Metric label="F1" value={fmt(winner.metrics.f1, 3)} />
        <Metric
          label="ID switches"
          value={String(winner.metrics.idSwitches)}
          sub={mlpDefault ? `default MLP ${mlpDefault.metrics.idSwitches}` : undefined}
        />
      </div>

      {groups.map((g) => (
        <section key={g.title} className="space-y-1.5">
          <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">{g.title}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="text-subtle">
                <tr className="border-b border-border">
                  <th className="py-1.5 pr-2 font-medium">Run</th>
                  <th className="py-1.5 pr-2 font-medium">τ</th>
                  <th className="py-1.5 pr-2 font-medium">MOTA</th>
                  <th className="py-1.5 pr-2 font-medium">P</th>
                  <th className="py-1.5 pr-2 font-medium">IDSW</th>
                  <th className="py-1.5 pr-2 font-medium">FP</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums text-fg">
                {g.rows.map((r) => (
                  <tr key={r.id} className="border-b border-border/60">
                    <td className="py-1.5 pr-2">
                      {r.label}
                      {r.winner ? <span className="ml-1 text-ok">●</span> : null}
                    </td>
                    <td className="py-1.5 pr-2 text-muted">{tau(r)}</td>
                    <td className="py-1.5 pr-2">{fmt(r.metrics.mota, 3)}</td>
                    <td className="py-1.5 pr-2">{fmt(r.metrics.precision, 3)}</td>
                    <td className="py-1.5 pr-2">{r.metrics.idSwitches}</td>
                    <td className="py-1.5 pr-2">{r.metrics.fp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}

      <section className="space-y-1.5">
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">Train val pair-F1</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[11px]">
            <thead className="text-subtle">
              <tr className="border-b border-border">
                <th className="py-1.5 pr-2 font-medium">Head</th>
                <th className="py-1.5 pr-2 font-medium">F1</th>
                <th className="py-1.5 pr-2 font-medium">P</th>
                <th className="py-1.5 pr-2 font-medium">R</th>
              </tr>
            </thead>
            <tbody className="font-mono tabular-nums text-fg">
              {report.train.models.map((m) => (
                <tr key={m.name} className="border-b border-border/60">
                  <td className="py-1.5 pr-2">{m.name}</td>
                  <td className="py-1.5 pr-2">{fmt(m.bestF1, 3)}</td>
                  <td className="py-1.5 pr-2">{fmt(m.precision, 3)}</td>
                  <td className="py-1.5 pr-2">{fmt(m.recall, 3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">Read</h2>
        <ul className="list-disc space-y-1 pl-4">
          {report.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </section>

      <p className="font-mono text-[10px] leading-relaxed text-subtle">
        {report.checkpointBase} · native Sweden hybrid {fmt(report.baselineSwedenHoldout.mota, 3)} · holdout{" "}
        {winner.elapsedS}s
      </p>
    </div>
  );
}

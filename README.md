# PlotForge

UAE multi-radar air-traffic simulator. Emits **ASTERIX CAT 048 plots** plus labeled truth, and a **canonical JSONL stream** that [ai_tracker_correlator](https://github.com/TomRathbun/ai_tracker_correlator) trains on with no converter.

- 24 public aerodrome / geographic radar sites (ASR, ARSR, 3D AD, coastal, gap-fill)
- Independent PSR / SSR range, scan period, beamwidth, and measurement sigmas
- WGS-84 polar detection, 4/3-earth radio horizon, cone of silence, Swerling-1 Pd
- Roadway-biased PSR clutter (E11 / E311 / E611 + urban; Empty Quarter quiet)
- Combined TYP=3 plots optionally split into unmatched PSR + beacon (the correlator case)
- CAT 062 tracks, PPI with association lines, map labels
- Download polar JSONL, binary `.ast`, or correlator canonical JSONL

## Quick start

```bash
npm install
npm run dev          # http://localhost:8080
```

In the UI: pick duration / seed / mix, **Run**, then **Download correlator JSONL**.

Headless stream (same schema the trainer consumes):

```bash
PLOT_SEED=7  PLOT_DUR=180 PLOT_OUT=data/plotforge_train_s7_180s.jsonl node scripts/gen-eval-stream.mjs
PLOT_SEED=91 PLOT_DUR=90  PLOT_OUT=data/plotforge_eval_s91_90s.jsonl  node scripts/gen-eval-stream.mjs
```

Then on the correlator:

```bash
uv run python train_plotforge.py --data data/plotforge_train_s7_180s.jsonl --out checkpoints/plotforge
uv run python eval_plotforge.py --data data/plotforge_eval_s91_90s.jsonl --assoc mlp \
  --clutter-model checkpoints/plotforge/clutter_classifier.pt \
  --psr-model checkpoints/plotforge/pairwise_psr_psr.pt \
  --ssr-model checkpoints/plotforge/pairwise_ssr_any.pt \
  --cluster-threshold 0.2 --assign-threshold 0.35 --dustbin \
  --min-hits 2 --max-age 10 --no-snapshots \
  --out artifacts/plotforge_eval/holdout.json
```

## Canonical stream (v1)

`src/sim/canonical.ts` matches `ai_tracker_correlator` `data/canonical/schema.md`.

| Field | Contract |
|---|---|
| Origin | ENU metres from 24.4539°N, 54.3773°E (`REGIONS["uae"]`) |
| `sensor_id` / `radar_id` | site SIC (int) |
| `meas_type` | `PSR` or `SSR` only; combined CAT048 is split |
| `track_id` | stable int; clutter is `-1` |
| `gt_*` | truth kinematics, independent of noisy `x,y,z` |
| Missing velocity / identity | omitted, not zero-filled |

## Correlator bake-off (seed 7 → seed 91)

Same Kalman / gates / track manager. Full table: [`docs/ablations.md`](docs/ablations.md) and [`public/eval/latest.json`](public/eval/latest.json).

**Ship: Hybrid MLP, cluster 0.2 / assign 0.35.** Holdout MOTA **0.896**. Native Sweden hybrid is 0.976 (domain gap 0.080).

| Run | MOTA | P | IDSW | FP |
|---|---:|---:|---:|---:|
| Hybrid MLP + A4b τ | **0.896** | 0.941 | 185 | 279 |
| A2 rel-only V8 + A4b | 0.878 | 0.930 | 201 | 338 |
| Hybrid MLP default τ | 0.865 | 0.912 | 171 | 431 |
| Sweden MLP zero-shot | 0.774 | 0.846 | 187 | 817 |
| A4b Sweden V8 | 0.706 | 0.823 | 339 | 965 |
| V8 Sweden default τ | 0.206 | 0.604 | 610 | 2907 |

A4 (calibrate cluster/assign τ) is the dominant lever. Pair-F1 on intra-file IDs is a bad ship metric.

## Layout

```
src/sim/           radar, traffic, clutter, CAT048/062, canonical exporter
src/components/    PPI, SA map, plots, tracks, Eval tab
scripts/gen-eval-stream.mjs
public/eval/       last holdout bake-off JSON
docs/ablations.md  A1–A4 write-up
```

## License

MIT. Companion trainer: [TomRathbun/ai_tracker_correlator](https://github.com/TomRathbun/ai_tracker_correlator).

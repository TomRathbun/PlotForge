import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { runSimulation } from "../src/sim/harness.ts";
import {
  canonicalRadarCatalog,
  canonicalStreamJsonl,
  toCanonicalStream,
  validateCanonicalStream,
} from "../src/sim/canonical.ts";

const durationS = Number(process.env.PLOT_DUR || 90);
const seed = Number(process.env.PLOT_SEED || 48);
const out = process.env.PLOT_OUT || "data/plotforge_uae_90s.jsonl";

const result = runSimulation({
  seed,
  durationS,
  nAirliner: 28,
  nBizjet: 4,
  nFighter: 8,
  nHelo: 4,
  nUav: 4,
  clutterRate: 0.4,
  weatherCells: 3,
  markSimulated: false,
  splitUnmerged: 0.06,
  enabledRadarIds: [],
});

const hits = toCanonicalStream(result);
const qa = validateCanonicalStream(hits);
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, canonicalStreamJsonl(hits));
writeFileSync(out.replace(/\.jsonl$/, "-radars.json"), JSON.stringify(canonicalRadarCatalog(result), null, 2));
writeFileSync(
  out.replace(/\.jsonl$/, "-qa.json"),
  JSON.stringify(
    {
      qa,
      nPlots: result.stats.nPlots,
      nHits: hits.length,
      durationS: result.durationS,
      nAircraft: result.aircraft.length,
      nRadars: result.radars.length,
      seed: result.seed,
      runId: result.runId,
    },
    null,
    2,
  ),
);
console.log(JSON.stringify({ out, seed, qa, nPlots: result.stats.nPlots, nHits: hits.length, nAircraft: result.aircraft.length }, null, 2));

import assert from "node:assert/strict";
import { test } from "node:test";

/**
 * Schema contract copied from TomRathbun/ai_tracker_correlator
 * data/canonical/schema.md — keep in sync with src/sim/canonical.ts.
 */
const REQUIRED = ["t", "sensor_id", "radar_id", "meas_type", "type", "x", "y", "z", "track_id", "is_clutter", "region", "dataset_id", "schema_version"];

test("track_id mapping", async () => {
  const { trackIdFromTruth } = await import("../src/sim/canonical.ts");
  assert.equal(trackIdFromTruth("T-0007", false), 7);
  assert.equal(trackIdFromTruth("L-0003", false), 10003);
  assert.equal(trackIdFromTruth("T-0001", true), -1);
  assert.equal(trackIdFromTruth(null, true), -1);
});

test("UAE ENU origin is correlator origin", async () => {
  const { UAE_ENU_ORIGIN, llaToUaeEnu } = await import("../src/sim/canonical.ts");
  assert.equal(UAE_ENU_ORIGIN.lat, 24.4539);
  assert.equal(UAE_ENU_ORIGIN.lon, 54.3773);
  const o = llaToUaeEnu(24.4539, 54.3773, 0);
  assert.ok(Math.abs(o.x) < 2);
  assert.ok(Math.abs(o.y) < 2);
});

test("short UAE run emits schema v1 stream", async () => {
  const { runSimulation } = await import("../src/sim/harness.ts");
  const { toCanonicalStream, toCanonicalBatch, validateCanonicalStream } = await import(
    "../src/sim/canonical.ts"
  );
  const result = runSimulation({
    seed: 7,
    durationS: 30,
    nAirliner: 4,
    nBizjet: 0,
    nFighter: 1,
    nHelo: 0,
    nUav: 0,
    clutterRate: 0.4,
    weatherCells: 1,
    markSimulated: false,
    splitUnmerged: 0.2,
    enabledRadarIds: ["OMDB-ASR", "OMAA-ASR", "OMSJ-ASR", "OMDW-ASR"],
  });
  const hits = toCanonicalStream(result);
  const qa = validateCanonicalStream(hits);
  assert.ok(hits.length > 20, `expected hits, got ${hits.length}`);
  assert.equal(qa.ok, true, qa.issues.join("; "));
  assert.ok(qa.n_sensors >= 2);
  const sample = hits.find((h) => h.track_id !== -1);
  assert.ok(sample);
  for (const k of REQUIRED) assert.ok(k in sample, `missing ${k}`);
  assert.ok(sample.meas_type === "PSR" || sample.meas_type === "SSR");
  assert.equal(sample.sensor_id, sample.radar_id);
  assert.equal(typeof sample.track_id, "number");
  assert.equal(Number.isInteger(sample.track_id), true);
  assert.equal(sample.schema_version, 1);
  assert.equal(sample.region, "uae");
  if (sample.meas_type === "PSR") {
    assert.equal("vx" in sample, true);
    assert.equal("mode_s" in sample, false);
  } else {
    assert.equal("vx" in sample, false);
  }
  const tgt = hits.find((h) => h.gt_x != null);
  assert.ok(tgt);
  assert.notEqual(tgt.gt_x, tgt.x);
  const clutter = hits.find((h) => h.is_clutter);
  assert.ok(clutter);
  assert.equal(clutter.track_id, -1);
  const batch = toCanonicalBatch(result, 1, hits);
  assert.ok(batch.length >= 1);
  assert.ok(Array.isArray(batch[0].measurements));
  assert.ok(Array.isArray(batch[0].gt_tracks));
  const line = JSON.stringify(sample);
  assert.ok(line.includes('"meas_type"'));
  assert.ok(line.includes('"sensor_id"'));
});

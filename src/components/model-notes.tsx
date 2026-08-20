export function ModelNotes() {
  return (
    <div className="space-y-5 text-sm leading-relaxed text-muted">
      <div>
        <p className="font-display text-lg tracking-tight text-fg">Model</p>
        <p className="mt-1">
          Four stacked pieces: traffic, radar, CAT 048, harness. Primary export is
          a labeled stream that matches the ai_tracker_correlator canonical schema
          v1 so you can train without a converter.
        </p>
      </div>

      <section className="space-y-1.5">
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">
          1. Traffic
        </h2>
        <p>
          Waypoint routes through the UAE FIR (DXB/AUH corridors, Doha/Muscat
          overflights, CAP racetracks, coastal helos, UAV orbits). Constant-TAS
          geodesic stepper with bank-limited turns and FL capture. Optional live
          seed from OpenSky state vectors, then the same propagator.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">
          2. Radar
        </h2>
        <p>
          24 sites at public aerodrome / geographic coordinates. Classes: ASR,
          ARSR, 3D AD, coastal, gap-fill. Each has independent PSR / SSR range,
          scan period, beamwidth, and measurement sigmas.
        </p>
        <p>
          Detection uses WGS-84 polar (ρ, θ, ε), 4/3-earth radio horizon, cone of
          silence, Swerling-1 Pd from an R50 / RCS radar-equation proxy, and SSR
          Pd that rolls off at the edge of coverage. Beam-crossing time stamps
          each plot: t = t_scan + (θ/360)·T.
        </p>
        <p>
          PSR+SSR within gate → combined TYP=3 (SSR position, per CAT 048). A
          configurable split probability emits unmatched PSR and beacon reports —
          the case a correlator has to solve.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">
          3. Clutter
        </h2>
        <p>
          PSR-only, geography-weighted: highway corridors (E11 / E311 / E611 and
          feeders) and urban cores are dense; the Empty Quarter and open desert
          are almost quiet. Residual sea clutter, near-range land, and weather
          cells remain. All labeled{" "}
          <span className="font-mono text-fg">is_false / is_clutter</span> with{" "}
          <span className="font-mono text-fg">track_id = -1</span> on the stream
          export.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">
          4. CAT 048
        </h2>
        <p>
          Plots (not local tracks): I048/010, 140, 020, 040, 070, 090, 220, 240,
          110, 120. Polar JSONL keeps measured LLA, σρ/σθ, and a truth sidecar.
          Binary .ast uses a reduced UAP. SIM bit is off by default so a tracker
          sees live-like data.
        </p>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-subtle">
          5. Correlator contract
        </h2>
        <p>
          <span className="font-mono text-fg">Download correlator JSONL</span> writes
          the same stream the GitHub trainer already consumes (
          <span className="font-mono">data/canonical/schema.md</span>,{" "}
          <span className="font-mono">src/data_schema.normalize_measurement</span>
          ). Dual aliases are on every row.
        </p>
        <ul className="list-disc space-y-1 pl-4">
          <li>
            ENU metres from origin 24.4539°N, 54.3773°E (same as{" "}
            <span className="font-mono">REGIONS["uae"]</span>).
          </li>
          <li>
            <span className="font-mono">sensor_id</span> /{" "}
            <span className="font-mono">radar_id</span> = site SIC (int).
          </li>
          <li>
            <span className="font-mono">meas_type</span> is only PSR or SSR.
            Combined CAT048 plots are split into a PSR hit (vx/vy/amplitude) and
            an SSR hit (Mode-3A / Mode-S).
          </li>
          <li>
            <span className="font-mono">track_id</span> is a stable int; clutter is{" "}
            <span className="font-mono">-1</span>. GT kinematics live on{" "}
            <span className="font-mono">gt_*</span> and are independent of the
            noisy <span className="font-mono">x,y,z</span>.
          </li>
          <li>
            Missing velocity / identity is omitted, not zero-filled.
          </li>
        </ul>
        <p>
          Drop <span className="font-mono text-fg">stream_uae_*.jsonl</span> into{" "}
          <span className="font-mono">run_cli.py --mode hybrid --data …</span>. Use
          the batch JSONL with{" "}
          <span className="font-mono">scripts/train_hetero_pairwise.py</span> and{" "}
          <span className="font-mono">scripts/train_clutter_filter.py</span>.
        </p>
      </section>
    </div>
  );
}

import { create } from "zustand";
import {
  defaultScenario,
  runSimulation,
  type LiveStateSeed,
  type ScenarioConfig,
  type SimResult,
} from "@/sim";

export type PanelTab = "scenario" | "radars" | "plots" | "tracks" | "eval" | "model";

interface SimStore {
  cfg: ScenarioConfig;
  setCfg: (p: Partial<ScenarioConfig>) => void;
  result: SimResult | null;
  running: boolean;
  elapsedMs: number;
  play: boolean;
  speed: number;
  t: number;
  selectedRadarId: string | null;
  selectedPlotId: string | null;
  showPsr: boolean;
  showSsr: boolean;
  showClutter: boolean;
  showTruth: boolean;
  showTracks: boolean;
  showAssoc: boolean;
  showLabels: boolean;
  showPpi: boolean;
  trailS: number;
  tab: PanelTab;
  setTab: (t: PanelTab) => void;
  setPlay: (v: boolean) => void;
  setT: (t: number) => void;
  setSpeed: (s: number) => void;
  selectRadar: (id: string | null) => void;
  selectPlot: (id: string | null) => void;
  setShow: (
    k: "showPsr" | "showSsr" | "showClutter" | "showTruth" | "showTracks" | "showAssoc" | "showLabels" | "showPpi",
    v: boolean,
  ) => void;
  run: (live?: LiveStateSeed[]) => void;
}

export const useSim = create<SimStore>((set, get) => ({
  cfg: defaultScenario(),
  setCfg: (p) => set({ cfg: { ...get().cfg, ...p } }),
  result: null,
  running: false,
  elapsedMs: 0,
  play: false,
  speed: 12,
  t: 0,
  selectedRadarId: null,
  selectedPlotId: null,
  showPsr: true,
  showSsr: true,
  showClutter: true,
  showTruth: true,
  showTracks: true,
  showAssoc: true,
  showLabels: true,
  showPpi: true,
  trailS: 24,
  tab: "radars",
  setTab: (tab) => set({ tab }),
  setPlay: (play) => set({ play }),
  setT: (t) => set({ t }),
  setSpeed: (speed) => set({ speed }),
  selectRadar: (selectedRadarId) => set({ selectedRadarId }),
  selectPlot: (selectedPlotId) => set({ selectedPlotId }),
  setShow: (k, v) => set({ [k]: v }),
  run: (live) => {
    set({ running: true, play: false });
    const t0 = performance.now();
    try {
      const result = runSimulation(get().cfg, live);
      set({
        result,
        running: false,
        elapsedMs: performance.now() - t0,
        t: Math.min(48, Math.max(12, result.durationS * 0.12)),
        play: true,
        selectedPlotId: null,
        selectedRadarId:
          get().selectedRadarId ??
          result.radars.find((r) => r.id === "OMDB-ASR")?.id ??
          result.radars[0]?.id ??
          null,
      });
    } catch (err) {
      console.error(err);
      set({ running: false });
    }
  },
}));

import { useEffect } from "react";
import { Radio } from "lucide-react";
import { ControlPanel } from "@/components/control-panel";
import { EvalPanel } from "@/components/eval-panel";
import { ModelNotes } from "@/components/model-notes";
import { PlaybackBar } from "@/components/playback-bar";
import { PlotPanel } from "@/components/plot-panel";
import { RadarPanel } from "@/components/radar-panel";
import { SaMap } from "@/components/sa-map";
import { TrackPanel } from "@/components/track-panel";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SignedIn, SignedOut, UserButton } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useSim, type PanelTab } from "@/lib/store";

export function AppShell() {
  const tab = useSim((s) => s.tab);
  const setTab = useSim((s) => s.setTab);
  const { user, isPending } = useCurrentUserState();

  useEffect(() => {
    const s = useSim.getState();
    if (!s.running && !s.result?.tracks) {
      s.run();
    }
  }, []);

  return (
    <div className="flex min-h-dvh flex-col bg-bg text-fg">
      <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-[var(--radius-sm)] border border-border-strong bg-elevated">
            <Radio className="size-4 text-fg" strokeWidth={1.75} />
          </span>
          <div>
            <p className="font-display text-xl leading-none tracking-tight">PlotForge</p>
            <p className="mt-0.5 text-[11px] tracking-wide text-muted">
              CAT 048 plots with truth
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {isPending ? (
            <div className="size-8 animate-pulse rounded-full bg-elevated" />
          ) : user ? (
            <SignedIn>
              <UserButton />
            </SignedIn>
          ) : (
            <SignedOut>
              <Button asChild size="sm" variant="secondary">
                <a href="/login">Sign in</a>
              </Button>
            </SignedOut>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <aside className="hidden w-[320px] shrink-0 overflow-y-auto border-r border-border p-4 lg:block">
          <ControlPanel />
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="min-h-[42vh] flex-1 lg:min-h-0">
            <SaMap />
          </div>
          <PlaybackBar />
        </section>

        <aside className="hidden w-[340px] shrink-0 overflow-y-auto border-l border-border p-4 lg:block">
          <Tabs value={tab} onValueChange={(v) => setTab(v as PanelTab)}>
            <TabsList className="w-full">
              <TabsTrigger value="radars" className="flex-1">
                Radars
              </TabsTrigger>
              <TabsTrigger value="plots" className="flex-1">
                Plots
              </TabsTrigger>
              <TabsTrigger value="tracks" className="flex-1">
                Tracks
              </TabsTrigger>
              <TabsTrigger value="eval" className="flex-1">
                Eval
              </TabsTrigger>
              <TabsTrigger value="model" className="flex-1">
                Model
              </TabsTrigger>
            </TabsList>
            <TabsContent value="scenario">
              <ControlPanel />
            </TabsContent>
            <TabsContent value="radars">
              <RadarPanel />
            </TabsContent>
            <TabsContent value="plots">
              <PlotPanel />
            </TabsContent>
            <TabsContent value="tracks">
              <TrackPanel />
            </TabsContent>
            <TabsContent value="eval">
              <EvalPanel />
            </TabsContent>
            <TabsContent value="model">
              <ModelNotes />
            </TabsContent>
          </Tabs>
        </aside>
      </div>

      <div className="border-t border-border p-3 lg:hidden">
        <Tabs value={tab} onValueChange={(v) => setTab(v as PanelTab)}>
          <TabsList className="w-full">
            <TabsTrigger value="scenario" className="flex-1 px-1.5">
              Scenario
            </TabsTrigger>
            <TabsTrigger value="radars" className="flex-1 px-1.5">
              Radars
            </TabsTrigger>
            <TabsTrigger value="plots" className="flex-1 px-1.5">
              Plots
            </TabsTrigger>
            <TabsTrigger value="tracks" className="flex-1 px-1.5">
              Tracks
            </TabsTrigger>
            <TabsTrigger value="eval" className="flex-1 px-1.5">
              Eval
            </TabsTrigger>
            <TabsTrigger value="model" className="flex-1 px-1.5">
              Model
            </TabsTrigger>
          </TabsList>
          <TabsContent value="scenario">
            <ControlPanel />
          </TabsContent>
          <TabsContent value="radars">
            <RadarPanel />
          </TabsContent>
          <TabsContent value="plots">
            <PlotPanel />
          </TabsContent>
          <TabsContent value="tracks">
            <TrackPanel />
          </TabsContent>
          <TabsContent value="eval">
            <EvalPanel />
          </TabsContent>
          <TabsContent value="model">
            <ModelNotes />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

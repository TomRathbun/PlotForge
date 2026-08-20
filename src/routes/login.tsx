import { createFileRoute } from "@tanstack/react-router";
import { Radio } from "lucide-react";
import { GROK_PROVIDERS, authEnabled, signIn } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/login")({ component: Login });

function Login() {
  return (
    <main className="grid min-h-dvh place-items-center bg-bg px-6 text-fg">
      <div className="w-full max-w-sm space-y-6">
        <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-[var(--radius-sm)] border border-border-strong bg-elevated">
            <Radio className="size-5" strokeWidth={1.75} />
          </span>
          <div>
            <h1 className="font-display text-2xl tracking-tight">PlotForge</h1>
            <p className="text-sm text-muted">Sign in to pin simulation runs</p>
          </div>
        </div>
        {authEnabled ? (
          <div className="space-y-2">
            {GROK_PROVIDERS.map((p) => (
              <Button
                key={p.providerId}
                type="button"
                variant="secondary"
                className="w-full"
                onClick={() => void signIn(p.providerId, { callbackURL: "/" })}
              >
                Continue with {p.label}
              </Button>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted">Sign-in is disabled.</p>
        )}
        <a href="/" className="block text-center text-sm text-muted underline-offset-4 hover:text-fg hover:underline">
          Back to simulator
        </a>
      </div>
    </main>
  );
}

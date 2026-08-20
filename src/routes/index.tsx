import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/app-shell";
import { Toaster } from "sonner";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return (
    <>
      <AppShell />
      <Toaster theme="dark" position="bottom-right" />
    </>
  );
}

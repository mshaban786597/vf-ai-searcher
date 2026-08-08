"use client";
import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      theme="dark"
      position="bottom-right"
      toastOptions={{
        className: "!bg-card !text-card-foreground !border-border !shadow-2xl",
        style: { background: "hsl(var(--card))", color: "hsl(var(--card-foreground))" }
      }}
    />
  );
}

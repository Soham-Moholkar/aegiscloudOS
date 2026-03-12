"use client";

import { Toaster as SonnerToaster } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      richColors
      closeButton
      theme="dark"
      position="top-right"
      toastOptions={{
        classNames: {
          toast:
            "!border !border-border/80 !bg-[#060b10] !text-foreground !shadow-[0_18px_60px_rgba(0,0,0,0.55)]",
          description: "!text-muted-foreground",
          actionButton: "!bg-primary !text-primary-foreground",
          cancelButton: "!bg-surface !text-foreground",
        },
      }}
    />
  );
}

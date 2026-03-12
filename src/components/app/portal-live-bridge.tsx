"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

function publishLiveStatus(detail: { mode: "idle" | "connecting" | "streaming" | "fallback"; refreshedAt?: string }) {
  window.dispatchEvent(new CustomEvent("aegis:portal-live-status", { detail }));
}

export function PortalLiveBridge({
  enabled,
  query = "",
}: {
  enabled: boolean;
  query?: string;
}) {
  const router = useRouter();

  useEffect(() => {
    if (!enabled) {
      publishLiveStatus({ mode: "idle" });
      return;
    }

    let fallbackTimer: number | undefined;
    publishLiveStatus({ mode: "connecting" });
    const eventSource = new EventSource(`/api/app/live${query}`);

    eventSource.onmessage = () => {
      publishLiveStatus({ mode: "streaming", refreshedAt: new Date().toISOString() });
      router.refresh();
    };
    eventSource.addEventListener("portal_update", () => {
      publishLiveStatus({ mode: "streaming", refreshedAt: new Date().toISOString() });
      router.refresh();
    });
    eventSource.onerror = () => {
      eventSource.close();
      publishLiveStatus({ mode: "fallback", refreshedAt: new Date().toISOString() });
      fallbackTimer = window.setInterval(() => {
        publishLiveStatus({ mode: "fallback", refreshedAt: new Date().toISOString() });
        router.refresh();
      }, 15000);
    };

    return () => {
      eventSource.close();
      if (fallbackTimer) {
        window.clearInterval(fallbackTimer);
      }
    };
  }, [enabled, query, router]);

  return null;
}

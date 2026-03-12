"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";

import { Button } from "@/components/ui/button";
import { csrfFetch } from "@/lib/browser-csrf";

export function LogoutButton() {
  const router = useRouter();

  async function handleLogout() {
    await csrfFetch("/api/app-auth/logout", {
      method: "POST",
    });
    router.replace("/login");
    router.refresh();
  }

  return (
    <Button variant="outline" onClick={() => void handleLogout()}>
      <LogOut className="size-4" />
      Sign out
    </Button>
  );
}

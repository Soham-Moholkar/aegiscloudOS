"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, KeyRound, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { csrfFetch } from "@/lib/browser-csrf";

const demoProfiles = [
  {
    label: "Client demo",
    email: "client@acme.demo",
    password: "demo-client-123",
    detail: "Nadia Rao, client admin for Storefront Pulse.",
  },
  {
    label: "Operator demo",
    email: "ops@aegiscloud.demo",
    password: "demo-ops-123",
    detail: "Marcus Hale, operator lead for Cloud Autopilot.",
  },
  {
    label: "CareFlow website",
    email: "careflow@aegiscloud.demo",
    password: "careflow-demo-123",
    detail: "Website-specific login for CareFlow Clinics traffic.",
  },
  {
    label: "LedgerOps website",
    email: "ledgerops@aegiscloud.demo",
    password: "ledgerops-demo-123",
    detail: "Website-specific login for LedgerOps Exchange traffic.",
  },
  {
    label: "ColorSense website",
    email: "colorsense@aegiscloud.demo",
    password: "colorsense-demo-123",
    detail: "Website-specific login for ColorSense recommendations.",
  },
  {
    label: "Synthetic data",
    email: "synthetic@aegiscloud.demo",
    password: "synthetic-demo-123",
    detail: "Synthetic load and seeded telemetry review account.",
  },
] as const;

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState<string>(demoProfiles[0].email);
  const [password, setPassword] = useState<string>(demoProfiles[0].password);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function performLogin() {
    if (pending) {
      return;
    }
    setPending(true);
    setError(null);

    const response = await csrfFetch("/api/app-auth/login", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({ detail: "Portal login failed." }))) as {
        detail?: string;
      };
      setPending(false);
      setError(payload.detail ?? "Portal login failed.");
      return;
    }

    router.replace("/app");
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await performLogin();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[0.92fr_1.08fr]">
      <Card className="border border-border/70 bg-surface/80 shadow-panel backdrop-blur">
        <CardHeader className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-border/70 bg-background/70 p-3 text-primary">
              <ShieldCheck className="size-5" />
            </div>
            <div>
              <CardTitle className="text-2xl text-foreground">Portal access</CardTitle>
              <CardDescription className="mt-1 text-sm leading-6 text-muted-foreground">
                Session-backed access to the authenticated product surface.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {demoProfiles.map((profile) => (
            <button
              key={profile.label}
              type="button"
              className="w-full rounded-2xl border border-border/70 bg-background/60 px-4 py-4 text-left transition hover:border-primary/60"
              onClick={() => {
                setEmail(profile.email);
                setPassword(profile.password);
              }}
            >
              <p className="text-sm font-medium text-foreground">{profile.label}</p>
              <p className="mt-2 text-xs font-mono text-primary">{profile.email}</p>
              <p className="mt-2 text-xs leading-6 text-muted-foreground">{profile.detail}</p>
            </button>
          ))}
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-[#07131e]/88 shadow-panel backdrop-blur">
        <CardHeader className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl border border-border/70 bg-background/70 p-3 text-primary">
              <KeyRound className="size-5" />
            </div>
            <div>
              <CardTitle className="text-3xl text-foreground">Sign in to AegisCloud Portal</CardTitle>
              <CardDescription className="mt-2 max-w-xl text-sm leading-7 text-muted-foreground">
                The public website remains intact. This sign-in takes you into the real client-facing dashboard under
                `/app/*`.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4" onSubmit={handleSubmit}>
            <div className="grid gap-2">
              <label htmlFor="email" className="text-sm font-medium text-foreground">
                Email
              </label>
              <Input id="email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
            </div>
            <div className="grid gap-2">
              <label htmlFor="password" className="text-sm font-medium text-foreground">
                Password
              </label>
              <Input id="password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} />
            </div>

            {error ? (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                {error}
              </div>
            ) : null}

            <Button
              type="button"
              size="lg"
              className="mt-2 bg-primary text-primary-foreground hover:bg-primary/90"
              disabled={pending}
              onClick={performLogin}
            >
              {pending ? "Signing in..." : "Open authenticated app"}
              <ArrowRight className="size-4" />
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

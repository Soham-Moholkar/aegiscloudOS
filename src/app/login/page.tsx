import { redirect } from "next/navigation";

import { LoginForm } from "@/components/app/login-form";
import { getAppSessionToken } from "@/lib/app-session";
import { fetchPortalContext } from "@/lib/backend-api";

export default async function LoginPage() {
  const sessionToken = await getAppSessionToken();
  if (sessionToken) {
    try {
      await fetchPortalContext(sessionToken);
      redirect("/app/overview");
    } catch {
      // Ignore invalid or expired cookies and render the login page.
    }
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#031019] px-6 py-16 lg:px-10">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(94,180,255,0.18),transparent_34%),radial-gradient(circle_at_80%_10%,rgba(102,255,178,0.1),transparent_24%),linear-gradient(180deg,rgba(3,16,25,0.96),rgba(3,10,18,1))]" />
      <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-10">
        <div className="max-w-3xl space-y-5">
          <p className="text-xs uppercase tracking-[0.28em] text-muted-foreground">Authenticated product surface</p>
          <h1 className="text-5xl font-semibold leading-none text-foreground sm:text-6xl">
            A separate client dashboard now lives under <span className="text-primary">/app/*</span>.
          </h1>
          <p className="max-w-2xl text-base leading-8 text-muted-foreground">
            The public pages remain marketing and explainer surfaces. This sign-in opens the real client-facing portal:
            overview, operations, cloud autopilot, AI intelligence, finance, orchestration, security, audit,
            integrations, and communication.
          </p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}

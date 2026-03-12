"use client";

import { useState } from "react";
import { Download, KeyRound } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import type { PortalApiKeyResult, PortalContextDocument } from "@/lib/portal-types";
import { CopyButton } from "@/components/app/copy-button";
import { PortalInlinePending } from "@/components/app/portal-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const quickStarts = [
  {
    title: "Web SDK",
    command: "pnpm add @aegiscloud/sdk-web",
    snippet: `import { initAegisWeb } from "@aegiscloud/sdk-web";\n\nconst aegis = initAegisWeb({ publishableKey: "pk_live_xxx" });`,
  },
  {
    title: "Node SDK",
    command: "pnpm add @aegiscloud/sdk-node",
    snippet: `import { createAegisNodeClient } from "@aegiscloud/sdk-node";\n\nconst aegis = createAegisNodeClient({ secretKey: "sk_live_xxx" });`,
  },
  {
    title: "Python SDK",
    command: "pip install aegiscloud-sdk",
    snippet: `from aegiscloud_sdk import AegisClient\n\nclient = AegisClient(secret_key="sk_live_xxx")`,
  },
] as const;

export function IntegrationsPanel({ context }: { context: PortalContextDocument }) {
  const router = useRouter();
  const [label, setLabel] = useState("Portal created key");
  const [keyKind, setKeyKind] = useState<"publishable" | "secret">("publishable");
  const [pending, setPending] = useState(false);
  const [createdKey, setCreatedKey] = useState<PortalApiKeyResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const response = await fetch("/api/app/api-keys", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tenant_id: context.current_context.tenant_id,
        workspace_id: context.current_context.workspace_id,
        project_id: context.current_context.project_id,
        environment_id: context.current_context.environment_id,
        key_kind: keyKind,
        label,
      }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({ detail: "Key creation failed." }))) as {
        detail?: string;
      };
      setPending(false);
      setError(payload.detail ?? "Key creation failed.");
      return;
    }

    const payload = (await response.json()) as PortalApiKeyResult;
    setCreatedKey(payload);
    setPending(false);
    router.refresh();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[0.92fr_1.08fr]">
      <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
        <CardHeader className="space-y-3">
          <CardTitle className="text-2xl text-foreground">API key creation</CardTitle>
          <CardDescription className="text-sm leading-7 text-muted-foreground">
            Create publishable or secret keys against the real backend and refresh the key inventory in place.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4" onSubmit={handleCreateKey}>
            <div className="grid gap-2">
              <label htmlFor="key-label" className="text-sm font-medium text-foreground">
                Label
              </label>
              <Input id="key-label" value={label} onChange={(event) => setLabel(event.target.value)} />
            </div>
            <div className="grid gap-2">
              <label htmlFor="key-kind" className="text-sm font-medium text-foreground">
                Key type
              </label>
              <select
                id="key-kind"
                className="rounded-xl border border-border/70 bg-surface px-3 py-2 text-sm text-foreground"
                value={keyKind}
                onChange={(event) => setKeyKind(event.target.value as "publishable" | "secret")}
              >
                <option value="publishable">Publishable</option>
                <option value="secret">Secret</option>
              </select>
            </div>

            {error ? (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                {error}
              </div>
            ) : null}

            <Button type="submit" disabled={pending}>
              <KeyRound className="size-4" />
              {pending ? "Creating key..." : "Create API key"}
            </Button>
          </form>

          {pending ? <div className="mt-4"><PortalInlinePending label="Submitting key creation request to the FastAPI backend." /></div> : null}

          {createdKey ? (
            <div className="mt-6 rounded-3xl border border-border/70 bg-background/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">Raw key</p>
                  <p className="mt-1 text-xs leading-6 text-muted-foreground">
                    This value is only returned on creation.
                  </p>
                </div>
                <CopyButton value={createdKey.raw_key} />
              </div>
              <pre className="mt-4 overflow-x-auto rounded-2xl border border-border/60 bg-[#041019] p-4 text-xs text-slate-200">
                <code>{createdKey.raw_key}</code>
              </pre>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
        <CardHeader className="space-y-3">
          <CardTitle className="text-2xl text-foreground">Quick start and bundle</CardTitle>
          <CardDescription className="text-sm leading-7 text-muted-foreground">
            Install commands and startup snippets for the real SDK packages in this workspace.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {quickStarts.map((entry) => (
            <div key={entry.title} className="rounded-3xl border border-border/70 bg-background/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-medium text-foreground">{entry.title}</p>
                <CopyButton value={entry.command} label="Copy command" />
              </div>
              <p className="mt-3 rounded-2xl border border-border/60 bg-surface px-3 py-3 font-mono text-xs text-muted-foreground">
                {entry.command}
              </p>
              <pre className="mt-4 overflow-x-auto rounded-2xl border border-border/60 bg-[#041019] p-4 text-xs text-slate-200">
                <code>{entry.snippet}</code>
              </pre>
            </div>
          ))}

          <div className="flex flex-wrap gap-3">
            <a
              href="/api/app/sdk-bundle"
              className={cn(buttonVariants({ variant: "outline" }), "inline-flex")}
            >
              <Download className="size-4" />
              Download bundle
            </a>
            <Link href="/sdk" className={buttonVariants({ variant: "outline" })}>
              Open public SDK page
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

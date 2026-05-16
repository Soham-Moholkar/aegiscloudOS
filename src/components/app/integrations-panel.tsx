"use client";

import { useState } from "react";
import { Download, KeyRound, PlugZap, ServerCog } from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";

import type { PortalApiKeyResult, PortalContextDocument } from "@/lib/portal-types";
import type { DashboardPackage } from "@/lib/dashboard-types";
import type { McpServerResult, ProviderCapabilityResult } from "@/lib/backend-api";
import { CopyButton } from "@/components/app/copy-button";
import { PortalInlinePending } from "@/components/app/portal-state";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { sdkCatalog } from "@/content/sdk-catalog";
import { csrfFetch } from "@/lib/browser-csrf";
import { cn } from "@/lib/utils";

const quickStartSnippets: Record<string, string> = {
  "sdk-web": `import { initAegisWeb } from "@aegiscloud/sdk-web";\n\nconst aegis = initAegisWeb({ publishableKey: "pk_live_xxx" });`,
  "sdk-node": `import { createAegisNodeClient } from "@aegiscloud/sdk-node";\n\nconst aegis = createAegisNodeClient({ secretKey: "sk_live_xxx" });`,
  "sdk-python": `from aegiscloud_sdk import AegisClient\n\nclient = AegisClient(secret_key="sk_live_xxx")`,
  "sdk-ai-core": `import { createAegisAICore } from "@aegiscloud/sdk-ai-core";\n\nconst ai = createAegisAICore(aegisNodeClient);`,
  "sdk-recsys": `import { createAegisRecsys } from "@aegiscloud/sdk-recsys";\n\nconst recsys = createAegisRecsys(aegisNodeClient);`,
  "sdk-billing-metering": `import { createAegisBillingMetering } from "@aegiscloud/sdk-billing-metering";\n\nconst billing = createAegisBillingMetering(aegisNodeClient);`,
  "shared-foundations": `pnpm add @aegiscloud/contracts @aegiscloud/shared-types @aegiscloud/shared-utils`,
};

function splitList(value: string) {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function IntegrationsPanel({
  context,
  packages,
}: {
  context: PortalContextDocument;
  packages?: DashboardPackage[];
}) {
  const router = useRouter();
  const [label, setLabel] = useState("Portal created key");
  const [keyKind, setKeyKind] = useState<"publishable" | "secret">("publishable");
  const [pending, setPending] = useState(false);
  const [createdKey, setCreatedKey] = useState<PortalApiKeyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [providerName, setProviderName] = useState(context.current_context.provider || "aws");
  const [domainName, setDomainName] = useState("cloud-ops");
  const [capabilityKey, setCapabilityKey] = useState("compute.autoscale.guardrail");
  const [capabilityType, setCapabilityType] = useState("optimization");
  const [capabilityMaturity, setCapabilityMaturity] = useState("beta");
  const [connectorKey, setConnectorKey] = useState("aws-managed-ops");
  const [capabilityDescription, setCapabilityDescription] = useState(
    "Approval-gated scaling and rollback action support.",
  );
  const [requiresApproval, setRequiresApproval] = useState(true);
  const [supportsDryRun, setSupportsDryRun] = useState(true);
  const [mcpName, setMcpName] = useState("ops-command-plane");
  const [mcpTransport, setMcpTransport] = useState("http");
  const [mcpEndpoint, setMcpEndpoint] = useState("https://mcp.ops.example.com/rpc");
  const [mcpAuthScheme, setMcpAuthScheme] = useState("bearer");
  const [mcpCapabilities, setMcpCapabilities] = useState("runbook.execute, rollback.prepare");
  const [mcpScopes, setMcpScopes] = useState("orchestration:write, audit:write");
  const [pendingIntegration, setPendingIntegration] = useState<"capability" | "mcp" | null>(null);
  const [createdCapability, setCreatedCapability] = useState<ProviderCapabilityResult | null>(null);
  const [createdMcpServer, setCreatedMcpServer] = useState<McpServerResult | null>(null);
  const [integrationError, setIntegrationError] = useState<string | null>(null);

  async function handleCreateKey(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError(null);

    const response = await csrfFetch("/api/app/api-keys", {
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
    toast.success(`${payload.key_kind} key created.`);
    router.refresh();
  }

  async function handleRegisterCapability(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingIntegration("capability");
    setIntegrationError(null);

    const response = await csrfFetch("/api/app/providers/capabilities", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tenant_id: context.current_context.tenant_id,
        workspace_id: context.current_context.workspace_id,
        project_id: context.current_context.project_id,
        environment_id: context.current_context.environment_id,
        provider_name: providerName,
        domain_name: domainName,
        capability_key: capabilityKey,
        capability_type: capabilityType,
        maturity: capabilityMaturity,
        requires_approval: requiresApproval,
        supports_dry_run: supportsDryRun,
        connector_key: connectorKey,
        description: capabilityDescription || null,
        capability_metadata: {
          source: "integrations-panel",
        },
      }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({ detail: "Capability registration failed." }))) as {
        detail?: string;
      };
      setPendingIntegration(null);
      setIntegrationError(payload.detail ?? "Capability registration failed.");
      return;
    }

    const payload = (await response.json()) as ProviderCapabilityResult;
    setCreatedCapability(payload);
    setPendingIntegration(null);
    toast.success("Provider capability registered.");
    router.refresh();
  }

  async function handleRegisterMcpServer(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingIntegration("mcp");
    setIntegrationError(null);

    const response = await csrfFetch("/api/app/mcp/servers", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        tenant_id: context.current_context.tenant_id,
        workspace_id: context.current_context.workspace_id,
        project_id: context.current_context.project_id,
        environment_id: context.current_context.environment_id,
        name: mcpName,
        transport: mcpTransport,
        endpoint_url: mcpEndpoint,
        auth_scheme: mcpAuthScheme,
        connector_ref: connectorKey || null,
        status: "active",
        capabilities: splitList(mcpCapabilities),
        scopes: splitList(mcpScopes),
        registration_metadata: {
          source: "integrations-panel",
        },
      }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({ detail: "MCP registration failed." }))) as {
        detail?: string;
      };
      setPendingIntegration(null);
      setIntegrationError(payload.detail ?? "MCP registration failed.");
      return;
    }

    const payload = (await response.json()) as McpServerResult;
    setCreatedMcpServer(payload);
    setPendingIntegration(null);
    toast.success("MCP server registered.");
    router.refresh();
  }

  const packageCards = packages?.length
    ? packages
    : sdkCatalog.map((entry) => ({
        slug: entry.slug,
        package_name: entry.packageName,
        title: entry.title,
        runtime: entry.runtime,
        install_command: entry.installCommand,
        bundle_href: entry.downloadHref,
        detail_href: entry.detailHref,
        status: entry.keyType,
        capabilities: entry.capabilities,
      }));

  return (
    <div className="grid gap-6">
      <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
        <CardHeader className="space-y-3">
          <CardTitle className="text-2xl text-foreground">SDK package downloads</CardTitle>
          <CardDescription className="text-sm leading-7 text-muted-foreground">
            This is the operational install surface: package metadata, starter-bundle downloads, package guides, and install commands tied to the real app.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {packageCards.map((entry) => (
            <div key={entry.slug} className="rounded-[1.75rem] border border-border/70 bg-background/60 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-foreground">{entry.title}</p>
                <Badge variant="secondary">{entry.status}</Badge>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{entry.package_name}</p>
              <p className="mt-3 rounded-2xl border border-border/70 bg-surface px-3 py-3 font-mono text-xs text-muted-foreground">
                {entry.install_command}
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                <a href={entry.bundle_href} className={buttonVariants({ size: "sm" })}>
                  <Download className="size-4" />
                  Bundle
                </a>
                <Link href={entry.detail_href} className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Package guide
                </Link>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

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
          <CardTitle className="text-2xl text-foreground">Install snippets and package guides</CardTitle>
          <CardDescription className="text-sm leading-7 text-muted-foreground">
            Move package-by-package, or jump back to the public SDK hub for evaluation-first documentation.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Tabs defaultValue="sdk-web" className="w-full">
            <TabsList variant="line" className="bg-transparent p-0">
              {packageCards.slice(0, 6).map((entry) => (
                <TabsTrigger key={entry.slug} value={entry.slug}>
                  {entry.title}
                </TabsTrigger>
              ))}
            </TabsList>
            {packageCards.slice(0, 6).map((entry) => (
              <TabsContent key={entry.slug} value={entry.slug} className="mt-6">
                <div className="rounded-3xl border border-border/70 bg-background/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm font-medium text-foreground">{entry.title}</p>
                    <CopyButton value={entry.install_command} label="Copy command" />
                  </div>
                  <p className="mt-3 rounded-2xl border border-border/60 bg-surface px-3 py-3 font-mono text-xs text-muted-foreground">
                    {entry.install_command}
                  </p>
                  <pre className="mt-4 overflow-x-auto rounded-2xl border border-border/60 bg-[#041019] p-4 text-xs text-slate-200">
                    <code>{quickStartSnippets[entry.slug] ?? entry.install_command}</code>
                  </pre>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <a href={entry.bundle_href} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      <Download className="size-4" />
                      Download bundle
                    </a>
                    <Link href={entry.detail_href} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      Open guide
                    </Link>
                  </div>
                </div>
              </TabsContent>
            ))}
          </Tabs>
          <div className="flex flex-wrap gap-3">
            <Link href="/sdk" className={buttonVariants({ variant: "outline" })}>
              Open SDK hub
            </Link>
            <Link href="/sdk/packages" className={cn(buttonVariants({ variant: "outline" }), "inline-flex")}>
              View package pages
            </Link>
          </div>
        </CardContent>
      </Card>
      </div>

      <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
        <CardHeader className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-2xl text-foreground">Provider and MCP registrations</CardTitle>
            <Badge variant="secondary">Backend-backed</Badge>
          </div>
          <CardDescription className="text-sm leading-7 text-muted-foreground">
            Register provider capabilities and MCP servers against the active project and environment.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 xl:grid-cols-2">
          <form className="grid gap-4 rounded-[1.5rem] border border-border/70 bg-background/55 p-4" onSubmit={handleRegisterCapability}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-foreground">Provider capability</p>
              <PlugZap className="size-4 text-muted-foreground" />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-2 text-sm text-muted-foreground">
                <span>Provider name</span>
                <Input
                  id="provider-capability-provider"
                  value={providerName}
                  onChange={(event) => setProviderName(event.target.value)}
                />
              </label>
              <label className="grid gap-2 text-sm text-muted-foreground">
                <span>Domain</span>
                <Input
                  id="provider-capability-domain"
                  value={domainName}
                  onChange={(event) => setDomainName(event.target.value)}
                />
              </label>
              <label className="grid gap-2 text-sm text-muted-foreground">
                <span>Capability key</span>
                <Input
                  id="provider-capability-key"
                  value={capabilityKey}
                  onChange={(event) => setCapabilityKey(event.target.value)}
                />
              </label>
              <label className="grid gap-2 text-sm text-muted-foreground">
                <span>Capability type</span>
                <Input
                  id="provider-capability-type"
                  value={capabilityType}
                  onChange={(event) => setCapabilityType(event.target.value)}
                />
              </label>
              <label className="grid gap-2 text-sm text-muted-foreground">
                <span>Connector key</span>
                <Input
                  id="provider-capability-connector"
                  value={connectorKey}
                  onChange={(event) => setConnectorKey(event.target.value)}
                />
              </label>
              <label className="grid gap-2 text-sm text-muted-foreground">
                <span>Maturity</span>
                <select
                  id="provider-capability-maturity"
                  aria-label="Capability maturity"
                  className="rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-sm text-foreground"
                  value={capabilityMaturity}
                  onChange={(event) => setCapabilityMaturity(event.target.value)}
                >
                  <option value="experimental">Experimental</option>
                  <option value="beta">Beta</option>
                  <option value="ga">GA</option>
                </select>
              </label>
            </div>
            <label className="grid gap-2 text-sm text-muted-foreground">
              <span>Description</span>
              <Input
                id="provider-capability-description"
                value={capabilityDescription}
                onChange={(event) => setCapabilityDescription(event.target.value)}
              />
            </label>
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={requiresApproval}
                  onChange={(event) => setRequiresApproval(event.target.checked)}
                />
                Requires approval
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={supportsDryRun}
                  onChange={(event) => setSupportsDryRun(event.target.checked)}
                />
                Supports dry run
              </label>
            </div>
            <Button type="submit" disabled={pendingIntegration === "capability"}>
              <PlugZap className="size-4" />
              {pendingIntegration === "capability" ? "Registering..." : "Register provider capability"}
            </Button>
          </form>

          <form className="grid gap-4 rounded-[1.5rem] border border-border/70 bg-background/55 p-4" onSubmit={handleRegisterMcpServer}>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-foreground">MCP server</p>
              <ServerCog className="size-4 text-muted-foreground" />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-2 text-sm text-muted-foreground">
                <span>Server name</span>
                <Input id="mcp-server-name" value={mcpName} onChange={(event) => setMcpName(event.target.value)} />
              </label>
              <label className="grid gap-2 text-sm text-muted-foreground">
                <span>Transport</span>
                <select
                  id="mcp-server-transport"
                  aria-label="MCP transport"
                  className="rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-sm text-foreground"
                  value={mcpTransport}
                  onChange={(event) => setMcpTransport(event.target.value)}
                >
                  <option value="http">HTTP</option>
                  <option value="sse">SSE</option>
                  <option value="stdio">stdio</option>
                </select>
              </label>
              <label className="grid gap-2 text-sm text-muted-foreground md:col-span-2">
                <span>Endpoint URL</span>
                <Input id="mcp-server-endpoint" value={mcpEndpoint} onChange={(event) => setMcpEndpoint(event.target.value)} />
              </label>
              <label className="grid gap-2 text-sm text-muted-foreground">
                <span>Auth scheme</span>
                <Input id="mcp-server-auth" value={mcpAuthScheme} onChange={(event) => setMcpAuthScheme(event.target.value)} />
              </label>
              <label className="grid gap-2 text-sm text-muted-foreground">
                <span>Scopes</span>
                <Input id="mcp-server-scopes" value={mcpScopes} onChange={(event) => setMcpScopes(event.target.value)} />
              </label>
            </div>
            <label className="grid gap-2 text-sm text-muted-foreground">
              <span>Capabilities</span>
              <Input
                id="mcp-server-capabilities"
                value={mcpCapabilities}
                onChange={(event) => setMcpCapabilities(event.target.value)}
              />
            </label>
            <Button type="submit" disabled={pendingIntegration === "mcp"}>
              <ServerCog className="size-4" />
              {pendingIntegration === "mcp" ? "Registering..." : "Register MCP server"}
            </Button>
          </form>

          {integrationError ? (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100 xl:col-span-2">
              {integrationError}
            </div>
          ) : null}
          {pendingIntegration ? (
            <div className="xl:col-span-2">
              <PortalInlinePending label="Submitting integration registration to the FastAPI backend." />
            </div>
          ) : null}
          {createdCapability ? (
            <div className="rounded-2xl border border-border/70 bg-background/60 p-4 text-sm text-muted-foreground">
              Provider capability ID: <span className="font-mono text-foreground">{createdCapability.capability_id}</span>
            </div>
          ) : null}
          {createdMcpServer ? (
            <div className="rounded-2xl border border-border/70 bg-background/60 p-4 text-sm text-muted-foreground">
              MCP server ID: <span className="font-mono text-foreground">{createdMcpServer.mcp_server_id}</span>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Command, RefreshCcw, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import type { PortalContextDocument } from "@/lib/portal-types";
import { appNavigation, primaryAppNavigation } from "@/lib/app-navigation";
import { LogoutButton } from "@/components/app/logout-button";
import { Button } from "@/components/ui/button";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

function ToolbarCluster({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-center gap-1.5 rounded-[0.45rem] border border-white/6 bg-[#111111]/88 px-2.5 py-2 backdrop-blur",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function AppTopbar({ context }: { context: PortalContextDocument }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const params = searchParams ?? new URLSearchParams();
  const liveMode = params.get("live") === "1";
  const [search, setSearch] = useState(params.get("q") ?? "");
  const [commandOpen, setCommandOpen] = useState(false);
  const [liveStatus, setLiveStatus] = useState<"idle" | "connecting" | "streaming" | "fallback">(
    liveMode ? "connecting" : "idle",
  );
  const [lastRefreshAt, setLastRefreshAt] = useState<string | null>(null);

  const seenWorkspaces = new Map<string, (typeof context.contexts)[number]>();
  for (const item of context.contexts) {
    seenWorkspaces.set(item.workspace_id, item);
  }
  const workspaceOptions = [...seenWorkspaces.values()];

  const currentProjectId = params.get("project_id") ?? context.current_context.project_id;
  const currentEnvironmentId = params.get("environment_id") ?? context.current_context.environment_id;
  const currentWorkspaceId =
    context.contexts.find((item) => item.project_id === currentProjectId)?.workspace_id ??
    context.current_context.workspace_id;

  const projectOptions = context.contexts.filter((item) => item.workspace_id === currentWorkspaceId);
  const environmentOptions = context.contexts.filter((item) => item.project_id === currentProjectId);

  useEffect(() => {
    if (!liveMode) {
      return;
    }

    const handleStatus = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          mode: "idle" | "connecting" | "streaming" | "fallback";
          refreshedAt?: string;
        }>
      ).detail;
      setLiveStatus(detail.mode);
      if (detail.refreshedAt) {
        setLastRefreshAt(detail.refreshedAt);
      }
    };

    window.addEventListener("aegis:portal-live-status", handleStatus as EventListener);
    return () => {
      window.removeEventListener("aegis:portal-live-status", handleStatus as EventListener);
    };
  }, [liveMode]);

  const displayedLiveStatus =
    liveMode && liveStatus === "idle" ? "connecting" : liveStatus;

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen(true);
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  function updateParam(key: string, value: string) {
    updateParams({ [key]: value });
  }

  function updateParams(changes: Record<string, string | null | undefined>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(changes)) {
      if (value) {
        next.set(key, value);
      } else {
        next.delete(key);
      }
    }
    router.push(`${pathname}?${next.toString()}`);
  }

  function submitGlobalSearch() {
    const next = new URLSearchParams(params.toString());
    if (search) {
      next.set("q", search);
    } else {
      next.delete("q");
    }
    router.push(`/app/logs?${next.toString()}`);
  }

  return (
    <div className="sticky top-0 z-30 border-b border-white/6 bg-[#090909]/94 px-2 py-2.5 backdrop-blur-xl md:px-3 xl:px-4">
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
          <ToolbarCluster className="xl:flex-1">
            <div className="flex items-center gap-2">
              <label className="text-[9px] uppercase tracking-[0.22em] text-white/45">
                Workspace
              </label>
            <select
              className="rounded-[0.35rem] border border-white/8 bg-black/20 px-2 py-1.5 text-[12px] text-foreground"
              value={currentWorkspaceId}
              onChange={(event) => {
                const selectedWorkspace = workspaceOptions.find((item) => item.workspace_id === event.target.value);
                if (!selectedWorkspace) return;
                updateParams({
                  project_id: selectedWorkspace.project_id,
                  environment_id: selectedWorkspace.environment_id,
                });
              }}
            >
              {workspaceOptions.map((item) => (
                <option key={item.workspace_id} value={item.workspace_id}>
                  {item.workspace_name}
                </option>
              ))}
            </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-[9px] uppercase tracking-[0.22em] text-white/45">
                Project
              </label>
            <select
              className="rounded-[0.35rem] border border-white/8 bg-black/20 px-2 py-1.5 text-[12px] text-foreground"
              value={currentProjectId}
              onChange={(event) => {
                const nextEnvironment = context.contexts.find((item) => item.project_id === event.target.value);
                updateParams({
                  project_id: event.target.value,
                  environment_id: nextEnvironment?.environment_id ?? null,
                });
              }}
            >
              {projectOptions.map((item) => (
                <option key={item.project_id} value={item.project_id}>
                  {item.project_name}
                </option>
              ))}
            </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-[9px] uppercase tracking-[0.22em] text-white/45">
                Environment
              </label>
            <select
              className="rounded-[0.35rem] border border-white/8 bg-black/20 px-2 py-1.5 text-[12px] text-foreground"
              value={currentEnvironmentId}
              onChange={(event) => updateParam("environment_id", event.target.value)}
            >
              {environmentOptions.map((item) => (
                <option key={item.environment_id} value={item.environment_id}>
                  {item.environment_name}
                </option>
              ))}
            </select>
            </div>

            <div className="flex items-center gap-2">
              <label className="text-[9px] uppercase tracking-[0.22em] text-white/45">
                Range
              </label>
            <select
              className="rounded-[0.35rem] border border-white/8 bg-black/20 px-2 py-1.5 text-[12px] text-foreground"
              value={params.get("range") ?? "7d"}
              onChange={(event) => updateParam("range", event.target.value)}
            >
              <option value="24h">24 hours</option>
              <option value="7d">7 days</option>
              <option value="30d">30 days</option>
            </select>
            </div>

            <label className="flex items-center gap-2 rounded-[0.35rem] border border-white/8 bg-black/20 px-2.5 py-1.5 text-[12px] text-foreground">
              <input
                type="checkbox"
                checked={params.get("compare") === "1"}
                onChange={(event) => updateParam("compare", event.target.checked ? "1" : "0")}
              />
              Compare
            </label>

            <label className="flex items-center gap-2 rounded-[0.35rem] border border-white/8 bg-black/20 px-2.5 py-1.5 text-[12px] text-foreground">
              <input
                type="checkbox"
                checked={liveMode}
                onChange={(event) => updateParam("live", event.target.checked ? "1" : "0")}
              />
              Live
            </label>
            {liveMode ? (
              <div className="rounded-[0.35rem] border border-white/8 bg-black/20 px-2.5 py-1.5 text-[11px] text-muted-foreground">
                <span className="font-medium text-foreground">
                  {displayedLiveStatus === "streaming"
                    ? "Streaming"
                    : displayedLiveStatus === "fallback"
                      ? "Polling fallback"
                      : "Connecting"}
                </span>
                {lastRefreshAt ? ` | ${new Date(lastRefreshAt).toLocaleTimeString()}` : ""}
              </div>
            ) : null}
          </ToolbarCluster>

          <div className="hidden rounded-[0.45rem] border border-white/6 bg-[#111111]/88 px-3 py-2 text-left backdrop-blur xl:block">
            <p className="text-[9px] uppercase tracking-[0.22em] text-white/45">
              {context.user.role_label}
            </p>
            <p className="mt-1 text-[12px] font-medium text-foreground">{context.user.name}</p>
          </div>
        </div>

        <div className="flex flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
          <ToolbarCluster className="min-w-0 xl:flex-1">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-[0.35rem] border border-white/8 bg-black/20 px-3 py-1.5">
            <Search className="size-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  submitGlobalSearch();
                }
              }}
              className="w-full bg-transparent text-[12px] text-foreground outline-none placeholder:text-muted-foreground"
              placeholder="Search activity, incidents, or changes"
            />
            </div>

            <Button variant="outline" className="rounded-[0.35rem]" onClick={submitGlobalSearch}>
              Search
            </Button>

            <Button variant="outline" className="rounded-[0.35rem]" onClick={() => setCommandOpen(true)}>
              <Command className="size-4" />
              Command
            </Button>
          </ToolbarCluster>

          <ToolbarCluster className="xl:justify-end">
            <Dialog>
              <DialogTrigger render={<Button variant="outline" className="rounded-[0.35rem]"><Bell className="size-4" />Notifications</Button>} />
              <DialogContent className="max-w-lg border-white/8 bg-[#111111] text-foreground">
                <DialogHeader>
                  <DialogTitle>Notifications center</DialogTitle>
                  <DialogDescription>Unread communication, approval backlog, and system notices.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-3">
                  {context.notifications.map((notification) => (
                    <div key={notification.id} className="rounded-[0.45rem] border border-white/8 bg-black/20 p-4">
                      <p className="text-sm font-medium text-foreground">{notification.title}</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">{notification.detail}</p>
                    </div>
                  ))}
                </div>
              </DialogContent>
            </Dialog>

            <Button variant="outline" className="rounded-[0.35rem]" onClick={() => router.refresh()}>
              <RefreshCcw className="size-4" />
              Refresh
            </Button>

            <LogoutButton />
          </ToolbarCluster>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <p className="mr-1 text-[9px] uppercase tracking-[0.22em] text-white/45">
            Investigate
          </p>
          {primaryAppNavigation
            .filter((item) =>
              ["/app/problems", "/app/services", "/app/topology", "/app/processes", "/app/map"].includes(item.href),
            )
            .map((item) => {
            const active =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-[0.35rem] border border-white/8 bg-black/20 px-2.5 py-1.5 text-[11px] text-muted-foreground transition hover:border-[#87a7cd]/30 hover:text-foreground",
                  active && "border-[#87a7cd]/25 bg-[#87a7cd]/10 text-[#cfe0f5]",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>

      <CommandDialog open={commandOpen} onOpenChange={setCommandOpen}>
        <CommandInput placeholder="Jump to a dashboard surface, SDK page, or portal area..." />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Portal">
            {appNavigation.map((item) => (
              <CommandItem
                key={item.href}
                value={`${item.label} ${item.summary}`}
                onSelect={() => {
                  router.push(item.href);
                  setCommandOpen(false);
                }}
              >
                <item.icon className="size-4 text-primary" />
                <div>
                  <p className="text-sm font-medium text-foreground">{item.label}</p>
                  <p className="text-xs text-muted-foreground">{item.summary}</p>
                </div>
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandSeparator />
          <CommandGroup heading="Public">
            <CommandItem
              value="Public SDK hub starter bundles package guides"
              onSelect={() => {
                router.push("/sdk");
                setCommandOpen(false);
              }}
            >
              <div>
                <p className="text-sm font-medium text-foreground">SDK hub</p>
                <p className="text-xs text-muted-foreground">Open the public SDK hub and downloads.</p>
              </div>
              <CommandShortcut>/sdk</CommandShortcut>
            </CommandItem>
            <CommandItem
              value="SDK package guides"
              onSelect={() => {
                router.push("/sdk/packages");
                setCommandOpen(false);
              }}
            >
              <div>
                <p className="text-sm font-medium text-foreground">SDK package pages</p>
                <p className="text-xs text-muted-foreground">Browse public package-by-package guides.</p>
              </div>
              <CommandShortcut>/sdk/packages</CommandShortcut>
            </CommandItem>
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </div>
  );
}

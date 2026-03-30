"use client";

import { useEffect, useState } from "react";
import { Bell, Command, RefreshCcw, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import type { PortalContextDocument } from "@/lib/portal-types";
import { appNavigation } from "@/lib/app-navigation";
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
        "flex flex-wrap items-center gap-2 rounded-2xl border border-border/60 bg-[#05090d]/78 px-3 py-2.5 backdrop-blur",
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
    const next = new URLSearchParams(params.toString());
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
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
    router.push(`/app/audit?${next.toString()}`);
  }

  return (
    <div className="sticky top-0 z-30 border-b border-border/60 bg-[#02060b]/82 px-3 py-3 backdrop-blur-xl md:px-4 xl:px-5">
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <ToolbarCluster className="xl:flex-1">
            <div className="flex items-center gap-2">
              <label className="text-[10px] uppercase tracking-[0.26em] text-muted-foreground/80">
                Workspace
              </label>
            <select
              className="rounded-lg border border-border/60 bg-background/70 px-2.5 py-2 text-sm text-foreground"
              value={currentWorkspaceId}
              onChange={(event) => {
                const selectedWorkspace = workspaceOptions.find((item) => item.workspace_id === event.target.value);
                if (!selectedWorkspace) return;
                updateParam("project_id", selectedWorkspace.project_id);
                updateParam("environment_id", selectedWorkspace.environment_id);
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
              <label className="text-[10px] uppercase tracking-[0.26em] text-muted-foreground/80">
                Project
              </label>
            <select
              className="rounded-lg border border-border/60 bg-background/70 px-2.5 py-2 text-sm text-foreground"
              value={currentProjectId}
              onChange={(event) => {
                updateParam("project_id", event.target.value);
                const nextEnvironment = context.contexts.find((item) => item.project_id === event.target.value);
                if (nextEnvironment) {
                  updateParam("environment_id", nextEnvironment.environment_id);
                }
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
              <label className="text-[10px] uppercase tracking-[0.26em] text-muted-foreground/80">
                Environment
              </label>
            <select
              className="rounded-lg border border-border/60 bg-background/70 px-2.5 py-2 text-sm text-foreground"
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
              <label className="text-[10px] uppercase tracking-[0.26em] text-muted-foreground/80">
                Range
              </label>
            <select
              className="rounded-lg border border-border/60 bg-background/70 px-2.5 py-2 text-sm text-foreground"
              value={params.get("range") ?? "7d"}
              onChange={(event) => updateParam("range", event.target.value)}
            >
              <option value="24h">24 hours</option>
              <option value="7d">7 days</option>
              <option value="30d">30 days</option>
            </select>
            </div>

            <label className="flex items-center gap-2 rounded-lg border border-border/60 bg-background/70 px-3 py-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={params.get("compare") === "1"}
                onChange={(event) => updateParam("compare", event.target.checked ? "1" : "0")}
              />
              Compare
            </label>

            <label className="flex items-center gap-2 rounded-lg border border-border/60 bg-background/70 px-3 py-2 text-sm text-foreground">
              <input
                type="checkbox"
                checked={liveMode}
                onChange={(event) => updateParam("live", event.target.checked ? "1" : "0")}
              />
              Live
            </label>
            {liveMode ? (
              <div className="rounded-lg border border-border/60 bg-background/70 px-3 py-2 text-xs text-muted-foreground">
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

          <div className="hidden rounded-2xl border border-border/60 bg-[#05090d]/78 px-4 py-2.5 text-left backdrop-blur xl:block">
            <p className="text-[10px] uppercase tracking-[0.26em] text-muted-foreground/80">
              {context.user.role_label}
            </p>
            <p className="mt-1 text-sm font-medium text-foreground">{context.user.name}</p>
          </div>
        </div>

        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <ToolbarCluster className="min-w-0 xl:flex-1">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-border/60 bg-background/70 px-3 py-2">
            <Search className="size-4 text-muted-foreground" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  submitGlobalSearch();
                }
              }}
              className="w-full bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
              placeholder="Search activity, incidents, or changes"
            />
            </div>

            <Button variant="outline" onClick={submitGlobalSearch}>
              Search
            </Button>

            <Button variant="outline" onClick={() => setCommandOpen(true)}>
              <Command className="size-4" />
              Command
            </Button>
          </ToolbarCluster>

          <ToolbarCluster className="xl:justify-end">
            <Dialog>
              <DialogTrigger render={<Button variant="outline"><Bell className="size-4" />Notifications</Button>} />
              <DialogContent className="max-w-lg border-border/70 bg-surface text-foreground">
                <DialogHeader>
                  <DialogTitle>Notifications center</DialogTitle>
                  <DialogDescription>Unread communication, approval backlog, and system notices.</DialogDescription>
                </DialogHeader>
                <div className="grid gap-3">
                  {context.notifications.map((notification) => (
                    <div key={notification.id} className="rounded-2xl border border-border/70 bg-background/60 p-4">
                      <p className="text-sm font-medium text-foreground">{notification.title}</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">{notification.detail}</p>
                    </div>
                  ))}
                </div>
              </DialogContent>
            </Dialog>

            <Button variant="outline" onClick={() => router.refresh()}>
              <RefreshCcw className="size-4" />
              Refresh
            </Button>

            <LogoutButton />
          </ToolbarCluster>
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

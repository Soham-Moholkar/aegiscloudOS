"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Command, RefreshCcw, Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import type { PortalContextDocument } from "@/lib/portal-types";
import { appNavigation } from "@/lib/app-navigation";
import { LogoutButton } from "@/components/app/logout-button";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function AppTopbar({ context }: { context: PortalContextDocument }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [liveMode, setLiveMode] = useState(false);
  const [search, setSearch] = useState(searchParams.get("q") ?? "");

  const seenWorkspaces = new Map<string, (typeof context.contexts)[number]>();
  for (const item of context.contexts) {
    seenWorkspaces.set(item.workspace_id, item);
  }
  const workspaceOptions = [...seenWorkspaces.values()];

  const currentProjectId = searchParams.get("project_id") ?? context.current_context.project_id;
  const currentEnvironmentId = searchParams.get("environment_id") ?? context.current_context.environment_id;
  const currentWorkspaceId =
    context.contexts.find((item) => item.project_id === currentProjectId)?.workspace_id ??
    context.current_context.workspace_id;

  const projectOptions = context.contexts.filter((item) => item.workspace_id === currentWorkspaceId);
  const environmentOptions = context.contexts.filter((item) => item.project_id === currentProjectId);

  useEffect(() => {
    if (!liveMode) {
      return;
    }

    const interval = window.setInterval(() => {
      router.refresh();
    }, 15000);
    return () => window.clearInterval(interval);
  }, [liveMode, router]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        const trigger = document.getElementById("portal-command-trigger");
        trigger?.click();
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(searchParams.toString());
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    router.push(`${pathname}?${next.toString()}`);
  }

  function submitGlobalSearch() {
    const next = new URLSearchParams(searchParams.toString());
    if (search) {
      next.set("q", search);
    } else {
      next.delete("q");
    }
    router.push(`/app/audit?${next.toString()}`);
  }

  return (
    <div className="sticky top-0 z-30 border-b border-border/70 bg-background/86 px-4 py-4 backdrop-blur-xl md:px-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Workspace</label>
            <select
              className="rounded-xl border border-border/70 bg-surface px-3 py-2 text-sm text-foreground"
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
            <label className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Project</label>
            <select
              className="rounded-xl border border-border/70 bg-surface px-3 py-2 text-sm text-foreground"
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
            <label className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Environment</label>
            <select
              className="rounded-xl border border-border/70 bg-surface px-3 py-2 text-sm text-foreground"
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
            <label className="text-xs uppercase tracking-[0.24em] text-muted-foreground">Range</label>
            <select
              className="rounded-xl border border-border/70 bg-surface px-3 py-2 text-sm text-foreground"
              value={searchParams.get("range") ?? "7d"}
              onChange={(event) => updateParam("range", event.target.value)}
            >
              <option value="24h">24 hours</option>
              <option value="7d">7 days</option>
              <option value="30d">30 days</option>
            </select>
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-border/70 bg-surface px-3 py-2 text-sm text-foreground">
            <input
              type="checkbox"
              checked={searchParams.get("compare") === "1"}
              onChange={(event) => updateParam("compare", event.target.checked ? "1" : "0")}
            />
            Compare to previous
          </label>

          <label className="flex items-center gap-2 rounded-xl border border-border/70 bg-surface px-3 py-2 text-sm text-foreground">
            <input type="checkbox" checked={liveMode} onChange={(event) => setLiveMode(event.target.checked)} />
            Live mode
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex min-w-[240px] items-center gap-2 rounded-xl border border-border/70 bg-surface px-3 py-2">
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

          <Dialog>
            <DialogTrigger
              id="portal-command-trigger"
              render={
                <Button variant="outline">
                  <Command className="size-4" />
                  Command palette
                </Button>
              }
            />
            <DialogContent className="max-w-xl border-border/70 bg-surface text-foreground">
              <DialogHeader>
                <DialogTitle>Command palette</DialogTitle>
                <DialogDescription>Jump to a portal area or the public SDK and demo surfaces.</DialogDescription>
              </DialogHeader>
              <div className="grid gap-2">
                {appNavigation.map((item) => (
                  <Link key={item.href} href={item.href} className="rounded-2xl border border-border/70 bg-background/60 px-4 py-3 hover:border-primary/60">
                    <p className="text-sm font-medium text-foreground">{item.label}</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.summary}</p>
                  </Link>
                ))}
                <Link href="/sdk" className="rounded-2xl border border-border/70 bg-background/60 px-4 py-3 hover:border-primary/60">
                  <p className="text-sm font-medium text-foreground">Public SDK page</p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">Open the public integration explainer and package narrative.</p>
                </Link>
              </div>
            </DialogContent>
          </Dialog>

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

          <div className="hidden rounded-2xl border border-border/70 bg-surface px-4 py-2 text-left xl:block">
            <p className="text-xs uppercase tracking-[0.24em] text-muted-foreground">{context.user.role_label}</p>
            <p className="mt-1 text-sm font-medium text-foreground">{context.user.name}</p>
          </div>

          <LogoutButton />
        </div>
      </div>
    </div>
  );
}

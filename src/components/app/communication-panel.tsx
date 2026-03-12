"use client";

import { useMemo, useState } from "react";
import { MessageSquarePlus, Paperclip, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import type { DashboardSurfaceDocument } from "@/lib/dashboard-types";
import type { PortalContextDocument } from "@/lib/portal-types";
import { PortalInlinePending } from "@/components/app/portal-state";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { csrfFetch } from "@/lib/browser-csrf";

function splitTags(value: string) {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function CommunicationPanel({
  context,
  surface,
}: {
  context: PortalContextDocument;
  surface: DashboardSurfaceDocument;
}) {
  const router = useRouter();
  const threads = useMemo(
    () => surface.tables.find((table) => table.key === "communication-threads")?.rows ?? [],
    [surface.tables],
  );
  const messages = useMemo(
    () => surface.tables.find((table) => table.key === "communication-messages")?.rows ?? [],
    [surface.tables],
  );
  const [threadTitle, setThreadTitle] = useState("Approval request follow-up");
  const [threadSummary, setThreadSummary] = useState(
    "Need operator confirmation before the rollout window.",
  );
  const [threadType, setThreadType] = useState("approval");
  const [threadTags, setThreadTags] = useState("approval, rollout");
  const [messageThreadId, setMessageThreadId] = useState(
    surface.active_thread_id ?? threads[0]?.id ?? "",
  );
  const [messageBody, setMessageBody] = useState(
    "Please confirm whether the deploy should stay queued until the traffic burst settles.",
  );
  const [attachments, setAttachments] = useState(
    "https://status.aegiscloud.demo/incidents/checkout-search",
  );
  const [pendingThread, setPendingThread] = useState(false);
  const [pendingMessage, setPendingMessage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateThread(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingThread(true);
    setError(null);

    const response = await csrfFetch("/api/app/communication/threads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tenant_id: context.current_context.tenant_id,
        workspace_id: context.current_context.workspace_id,
        project_id: context.current_context.project_id,
        environment_id: context.current_context.environment_id,
        thread_type: threadType,
        title: threadTitle,
        summary: threadSummary,
        tags: splitTags(threadTags),
        participants: [context.user.name, "AegisCloud Operator"],
      }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({ detail: "Thread creation failed." }))) as {
        detail?: string;
      };
      setPendingThread(false);
      setError(payload.detail ?? "Thread creation failed.");
      return;
    }

    setPendingThread(false);
    toast.success("Communication thread created.");
    router.refresh();
  }

  async function handleCreateMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingMessage(true);
    setError(null);

    const response = await csrfFetch(`/api/app/communication/threads/${messageThreadId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        actor_name: context.user.name,
        actor_role: context.user.role_label.toLowerCase().includes("operator")
          ? "operator"
          : "client",
        body: messageBody,
        attachments: splitTags(attachments).map((url) => ({ name: "attachment", url })),
      }),
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => ({ detail: "Message posting failed." }))) as {
        detail?: string;
      };
      setPendingMessage(false);
      setError(payload.detail ?? "Message posting failed.");
      return;
    }

    setPendingMessage(false);
    setMessageBody("");
    toast.success("Message posted.");
    router.refresh();
  }

  return (
    <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
      <CardHeader className="space-y-3">
        <CardTitle className="text-2xl text-foreground">Communication workspace</CardTitle>
        <CardDescription className="text-sm leading-7 text-muted-foreground">
          Shared conversation center for support, incidents, approvals, change requests, maintenance, and release discussions.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ResizablePanelGroup orientation="horizontal" className="min-h-[540px] gap-4">
          <ResizablePanel defaultSize={42} minSize={30}>
            <div className="grid h-full gap-4 rounded-[1.75rem] border border-border/70 bg-background/55 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-foreground">Threads</p>
                <Badge variant="secondary">{threads.length}</Badge>
              </div>
              <ScrollArea className="grid max-h-[240px] gap-3 pr-2">
                {threads.map((thread) => (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => setMessageThreadId(thread.id)}
                    className={`rounded-2xl border px-4 py-3 text-left transition ${
                      messageThreadId === thread.id
                        ? "border-primary/60 bg-surface-strong/80"
                        : "border-border/70 bg-surface/60 hover:border-primary/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <p className="text-sm font-medium text-foreground">{thread.title}</p>
                      {thread.status ? <Badge variant="outline">{thread.status}</Badge> : null}
                    </div>
                    {thread.detail ? (
                      <p className="mt-2 text-xs leading-6 text-muted-foreground">{thread.detail}</p>
                    ) : null}
                  </button>
                ))}
              </ScrollArea>

              <form className="grid gap-4 rounded-[1.5rem] border border-border/70 bg-surface/70 p-4" onSubmit={handleCreateThread}>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-foreground">Create discussion thread</p>
                  <MessageSquarePlus className="size-4 text-muted-foreground" />
                </div>
                <label className="grid gap-2 text-sm text-muted-foreground">
                  <span>Thread type</span>
                <select
                  id="communication-thread-type"
                  aria-label="Thread type"
                  className="rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-sm text-foreground"
                  value={threadType}
                  onChange={(event) => setThreadType(event.target.value)}
                >
                  <option value="support">Support</option>
                  <option value="incident">Incident</option>
                  <option value="approval">Approval</option>
                  <option value="change_request">Change request</option>
                  <option value="maintenance">Maintenance</option>
                  <option value="release">Release</option>
                </select>
                </label>
                <label className="grid gap-2 text-sm text-muted-foreground">
                  <span>Title</span>
                  <Input
                    id="communication-thread-title"
                    aria-label="Title"
                    value={threadTitle}
                    onChange={(event) => setThreadTitle(event.target.value)}
                  />
                </label>
                <label className="grid gap-2 text-sm text-muted-foreground">
                  <span>Summary</span>
                  <Textarea
                    id="communication-thread-summary"
                    aria-label="Summary"
                    value={threadSummary}
                    onChange={(event) => setThreadSummary(event.target.value)}
                  />
                </label>
                <label className="grid gap-2 text-sm text-muted-foreground">
                  <span>Tags</span>
                  <Input
                    id="communication-thread-tags"
                    aria-label="Tags"
                    value={threadTags}
                    onChange={(event) => setThreadTags(event.target.value)}
                  />
                </label>
                <Button type="submit" disabled={pendingThread}>
                  {pendingThread ? "Creating..." : "Create thread"}
                </Button>
                {pendingThread ? (
                  <PortalInlinePending label="Creating communication thread in the control plane." />
                ) : null}
              </form>
            </div>
          </ResizablePanel>

          <ResizableHandle withHandle />

          <ResizablePanel defaultSize={58} minSize={35}>
            <div className="grid h-full gap-4 rounded-[1.75rem] border border-border/70 bg-background/55 p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-medium text-foreground">Active thread and reply composer</p>
                {messageThreadId ? <Badge variant="outline">Live thread</Badge> : null}
              </div>
              <ScrollArea className="grid max-h-[240px] gap-3 pr-2">
                {messages.length ? (
                  messages.map((message) => (
                    <div key={message.id} className="rounded-2xl border border-border/70 bg-surface/60 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-medium text-foreground">{message.title}</p>
                        {message.subtitle ? <Badge variant="secondary">{message.subtitle}</Badge> : null}
                      </div>
                      {message.detail ? (
                        <p className="mt-3 text-sm leading-7 text-muted-foreground">{message.detail}</p>
                      ) : null}
                      {message.status ? <p className="mt-3 text-xs text-muted-foreground">{message.status}</p> : null}
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-border/70 bg-surface/40 px-4 py-8 text-center text-sm text-muted-foreground">
                    No messages are attached to this thread yet.
                  </div>
                )}
              </ScrollArea>

              <form className="grid gap-4 rounded-[1.5rem] border border-border/70 bg-surface/70 p-4" onSubmit={handleCreateMessage}>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-sm font-medium text-foreground">Post message</p>
                  <Paperclip className="size-4 text-muted-foreground" />
                </div>
                <label className="grid gap-2 text-sm text-muted-foreground">
                  <span>Thread</span>
                <select
                  id="communication-message-thread"
                  aria-label="Thread"
                  className="rounded-xl border border-border/70 bg-background/70 px-3 py-2 text-sm text-foreground"
                  value={messageThreadId}
                  onChange={(event) => setMessageThreadId(event.target.value)}
                >
                  {threads.map((thread) => (
                    <option key={thread.id} value={thread.id}>
                      {thread.title}
                    </option>
                  ))}
                </select>
                </label>
                <label className="grid gap-2 text-sm text-muted-foreground">
                  <span>Message</span>
                  <Textarea
                    id="communication-message-body"
                    aria-label="Message"
                    value={messageBody}
                    onChange={(event) => setMessageBody(event.target.value)}
                  />
                </label>
                <label className="grid gap-2 text-sm text-muted-foreground">
                  <span>Attachments</span>
                  <Input
                    id="communication-message-attachments"
                    aria-label="Attachments"
                    value={attachments}
                    onChange={(event) => setAttachments(event.target.value)}
                  />
                </label>
                {error ? (
                  <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                    {error}
                  </div>
                ) : null}
                <Button type="submit" disabled={pendingMessage || !messageThreadId}>
                  <Send className="size-4" />
                  {pendingMessage ? "Posting..." : "Post message"}
                </Button>
                {pendingMessage ? (
                  <PortalInlinePending label="Posting message to the communication center." />
                ) : null}
              </form>
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </CardContent>
    </Card>
  );
}

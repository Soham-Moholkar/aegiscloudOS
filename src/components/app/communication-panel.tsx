"use client";

import { useMemo, useState } from "react";
import { MessageSquarePlus, Send } from "lucide-react";
import { useRouter } from "next/navigation";

import type { PortalContextDocument, PortalPageDocument } from "@/lib/portal-types";
import { PortalInlinePending } from "@/components/app/portal-state";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

function splitTags(value: string) {
  return value
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
}

export function CommunicationPanel({
  context,
  page,
}: {
  context: PortalContextDocument;
  page: PortalPageDocument;
}) {
  const router = useRouter();
  const threads = useMemo(
    () => page.sections.find((section) => section.key === "threads")?.items ?? [],
    [page.sections],
  );
  const [threadTitle, setThreadTitle] = useState("Approval request follow-up");
  const [threadSummary, setThreadSummary] = useState("Need operator confirmation before the rollout window.");
  const [threadType, setThreadType] = useState("approval");
  const [threadTags, setThreadTags] = useState("approval, rollout");
  const [messageThreadId, setMessageThreadId] = useState(page.active_thread_id ?? threads[0]?.id ?? "");
  const [messageBody, setMessageBody] = useState("Please confirm whether the deploy should stay queued until the traffic burst settles.");
  const [attachments, setAttachments] = useState("https://status.aegiscloud.demo/incidents/checkout-search");
  const [pendingThread, setPendingThread] = useState(false);
  const [pendingMessage, setPendingMessage] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreateThread(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingThread(true);
    setError(null);

    const response = await fetch("/api/app/communication/threads", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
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
    router.refresh();
  }

  async function handleCreateMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingMessage(true);
    setError(null);

    const response = await fetch(`/api/app/communication/threads/${messageThreadId}/messages`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        actor_name: context.user.name,
        actor_role: context.user.role_label.toLowerCase().includes("operator") ? "operator" : "client",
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
    router.refresh();
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[0.92fr_1.08fr]">
      <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
        <CardHeader className="space-y-3">
          <CardTitle className="text-2xl text-foreground">Create discussion thread</CardTitle>
          <CardDescription className="text-sm leading-7 text-muted-foreground">
            Start support, incident, approval, change-request, maintenance, or release discussions against the real backend.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4" onSubmit={handleCreateThread}>
            <div className="grid gap-2">
              <label htmlFor="thread-type" className="text-sm font-medium text-foreground">
                Thread type
              </label>
              <select
                id="thread-type"
                className="rounded-xl border border-border/70 bg-surface px-3 py-2 text-sm text-foreground"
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
            </div>
            <div className="grid gap-2">
              <label htmlFor="thread-title" className="text-sm font-medium text-foreground">
                Title
              </label>
              <Input id="thread-title" value={threadTitle} onChange={(event) => setThreadTitle(event.target.value)} />
            </div>
            <div className="grid gap-2">
              <label htmlFor="thread-summary" className="text-sm font-medium text-foreground">
                Summary
              </label>
              <Textarea id="thread-summary" value={threadSummary} onChange={(event) => setThreadSummary(event.target.value)} />
            </div>
            <div className="grid gap-2">
              <label htmlFor="thread-tags" className="text-sm font-medium text-foreground">
                Tags
              </label>
              <Input id="thread-tags" value={threadTags} onChange={(event) => setThreadTags(event.target.value)} />
            </div>

            <Button type="submit" disabled={pendingThread}>
              <MessageSquarePlus className="size-4" />
              {pendingThread ? "Creating thread..." : "Create thread"}
            </Button>
          </form>
          {pendingThread ? <div className="mt-4"><PortalInlinePending label="Creating communication thread in the control plane." /></div> : null}
        </CardContent>
      </Card>

      <Card className="border border-border/70 bg-surface/78 shadow-panel backdrop-blur">
        <CardHeader className="space-y-3">
          <CardTitle className="text-2xl text-foreground">Post message</CardTitle>
          <CardDescription className="text-sm leading-7 text-muted-foreground">
            Add client or operator messages to the selected thread, with attachment links when useful.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4" onSubmit={handleCreateMessage}>
            <div className="grid gap-2">
              <label htmlFor="message-thread" className="text-sm font-medium text-foreground">
                Thread
              </label>
              <select
                id="message-thread"
                className="rounded-xl border border-border/70 bg-surface px-3 py-2 text-sm text-foreground"
                value={messageThreadId}
                onChange={(event) => setMessageThreadId(event.target.value)}
              >
                {threads.map((thread) => (
                  <option key={thread.id} value={thread.id}>
                    {thread.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-2">
              <label htmlFor="message-body" className="text-sm font-medium text-foreground">
                Message
              </label>
              <Textarea id="message-body" value={messageBody} onChange={(event) => setMessageBody(event.target.value)} />
            </div>
            <div className="grid gap-2">
              <label htmlFor="message-attachments" className="text-sm font-medium text-foreground">
                Attachment URLs
              </label>
              <Input
                id="message-attachments"
                value={attachments}
                onChange={(event) => setAttachments(event.target.value)}
              />
            </div>

            {error ? (
              <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
                {error}
              </div>
            ) : null}

            <Button type="submit" disabled={pendingMessage || !messageThreadId}>
              <Send className="size-4" />
              {pendingMessage ? "Posting..." : "Post message"}
            </Button>
          </form>
          {pendingMessage ? <div className="mt-4"><PortalInlinePending label="Posting message to the communication center." /></div> : null}
        </CardContent>
      </Card>
    </div>
  );
}

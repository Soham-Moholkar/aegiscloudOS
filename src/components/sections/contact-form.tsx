"use client";

import { type ReactNode, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

const contactSchema = z.object({
  name: z.string().min(2, "Enter your name."),
  workEmail: z.string().email("Enter a valid work email."),
  company: z.string().min(2, "Enter your company name."),
  cloudMode: z.string().min(1, "Choose a cloud ownership mode."),
  primaryWorkload: z.string().min(1, "Choose the main workload."),
  currentStage: z.string().min(1, "Choose the current stage."),
  message: z.string().min(20, "Share at least a little more context."),
});

type ContactValues = z.infer<typeof contactSchema>;

const cloudModes = [
  { value: "mode-a", label: "Mode A - Aegis-managed cloud" },
  { value: "mode-b", label: "Mode B - Client-owned cloud" },
  { value: "not-sure", label: "Not sure yet" },
];

const workloads = [
  { value: "saas", label: "SaaS platform" },
  { value: "ai-app", label: "AI application" },
  { value: "recsys", label: "Recommendation or personalization" },
  { value: "internal", label: "Internal tools or APIs" },
];

const stages = [
  { value: "exploring", label: "Exploring fit" },
  { value: "migration", label: "Planning migration or managed operations" },
  { value: "cost", label: "Cost and savings review" },
  { value: "replacement", label: "Replacing a fragmented ops stack" },
];

export function ContactForm() {
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<ContactValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: "",
      workEmail: "",
      company: "",
      cloudMode: "",
      primaryWorkload: "",
      currentStage: "",
      message: "",
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    setIsSubmitting(true);
    setServerError(null);

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(values),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error ?? "Unable to submit the form.");
      }

      setSubmitted(true);
      form.reset();
    } catch (error) {
      setServerError(error instanceof Error ? error.message : "Unable to submit the form.");
    } finally {
      setIsSubmitting(false);
    }
  });

  if (submitted) {
    return (
      <div className="rounded-[1.75rem] border border-border/70 bg-surface/78 p-6 shadow-panel backdrop-blur">
        <p className="text-xs uppercase tracking-[0.24em] text-primary">Request captured</p>
        <h3 className="mt-3 text-2xl font-medium text-foreground">Thanks. The intake is ready for follow-up.</h3>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">
          This build currently stores the submission locally at the API layer and returns a success response. It is ready
          to be wired to a CRM, email workflow, or ticketing integration during the launch-readiness phase.
        </p>
        <Button className="mt-5 bg-primary text-primary-foreground hover:bg-primary/90" onClick={() => setSubmitted(false)}>
          Submit another request
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-[1.75rem] border border-border/70 bg-surface/78 p-6 shadow-panel backdrop-blur">
      <div className="grid gap-5 md:grid-cols-2">
        <Field
          label="Name"
          error={form.formState.errors.name?.message}
          input={<Input {...form.register("name")} placeholder="Jane Patel" className="border-border/70 bg-surface-muted/80 text-foreground" />}
        />
        <Field
          label="Work email"
          error={form.formState.errors.workEmail?.message}
          input={<Input {...form.register("workEmail")} placeholder="jane@company.com" className="border-border/70 bg-surface-muted/80 text-foreground" />}
        />
        <Field
          label="Company"
          error={form.formState.errors.company?.message}
          input={<Input {...form.register("company")} placeholder="Acme Systems" className="border-border/70 bg-surface-muted/80 text-foreground" />}
        />
        <Field
          label="Cloud ownership mode"
          error={form.formState.errors.cloudMode?.message}
          input={
            <select {...form.register("cloudMode")} className="h-10 w-full rounded-lg border border-border/70 bg-surface-muted/80 px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring/50">
              <option value="">Select one</option>
              {cloudModes.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          }
        />
        <Field
          label="Primary workload"
          error={form.formState.errors.primaryWorkload?.message}
          input={
            <select {...form.register("primaryWorkload")} className="h-10 w-full rounded-lg border border-border/70 bg-surface-muted/80 px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring/50">
              <option value="">Select one</option>
              {workloads.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          }
        />
        <Field
          label="Current stage"
          error={form.formState.errors.currentStage?.message}
          input={
            <select {...form.register("currentStage")} className="h-10 w-full rounded-lg border border-border/70 bg-surface-muted/80 px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring/50">
              <option value="">Select one</option>
              {stages.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          }
        />
      </div>
      <div className="mt-5">
        <Field
          label="Context"
          error={form.formState.errors.message?.message}
          input={<Textarea {...form.register("message")} placeholder="What are you operating today, which cloud mode are you leaning toward, and where is the current stack breaking down?" className="min-h-36 border-border/70 bg-surface-muted/80 text-foreground" />}
        />
      </div>
      {serverError ? <p className="mt-4 text-sm text-destructive">{serverError}</p> : null}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm leading-6 text-muted-foreground">
          The form validates against the local API route and is ready to wire into a CRM or ticketing workflow.
        </p>
        <Button type="submit" disabled={isSubmitting} className="bg-primary text-primary-foreground hover:bg-primary/90">
          {isSubmitting ? "Submitting..." : "Send request"}
        </Button>
      </div>
    </form>
  );
}

type FieldProps = {
  label: string;
  error?: string;
  input: ReactNode;
};

function Field({ label, error, input }: FieldProps) {
  return (
    <label className="grid gap-2 text-sm">
      <span className="font-medium text-foreground">{label}</span>
      {input}
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </label>
  );
}

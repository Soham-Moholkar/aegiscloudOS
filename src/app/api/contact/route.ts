import { NextResponse } from "next/server";
import { z } from "zod";

const contactSchema = z.object({
  name: z.string().min(2),
  workEmail: z.string().email(),
  company: z.string().min(2),
  cloudMode: z.string().min(1),
  primaryWorkload: z.string().min(1),
  currentStage: z.string().min(1),
  message: z.string().min(20),
});

type ContactRequest = z.infer<typeof contactSchema>;

const CONTACT_RATE_LIMIT_WINDOW_MS = 60_000;
const CONTACT_RATE_LIMIT_MAX_REQUESTS = 5;
const contactRateLimits = new Map<string, { count: number; resetAt: number }>();

function getClientKey(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwardedFor || request.headers.get("x-real-ip") || "unknown";
}

function isRateLimited(clientKey: string) {
  const now = Date.now();
  const current = contactRateLimits.get(clientKey);

  if (!current || current.resetAt <= now) {
    contactRateLimits.set(clientKey, {
      count: 1,
      resetAt: now + CONTACT_RATE_LIMIT_WINDOW_MS,
    });
    return false;
  }

  current.count += 1;
  return current.count > CONTACT_RATE_LIMIT_MAX_REQUESTS;
}

function buildSafeContactSummary(payload: ContactRequest) {
  return {
    email_domain: payload.workEmail.split("@").at(1)?.toLowerCase() ?? "unknown",
    cloud_mode: payload.cloudMode,
    primary_workload: payload.primaryWorkload,
    current_stage: payload.currentStage,
    message_length: payload.message.length,
  };
}

async function routeContactRequest(payload: ContactRequest) {
  const webhookUrl = process.env.AEGISCLOUD_CONTACT_WEBHOOK_URL;

  if (!webhookUrl) {
    console.info("AegisCloud contact request accepted", buildSafeContactSummary(payload));
    return;
  }

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const webhookToken = process.env.AEGISCLOUD_CONTACT_WEBHOOK_TOKEN;
  if (webhookToken) {
    headers.Authorization = `Bearer ${webhookToken}`;
  }

  const response = await fetch(webhookUrl, {
    method: "POST",
    headers,
    body: JSON.stringify({
      received_at: new Date().toISOString(),
      source: "aegiscloud-contact-form",
      summary: buildSafeContactSummary(payload),
      request: payload,
    }),
  });

  if (!response.ok) {
    throw new Error(`Contact intake webhook failed with status ${response.status}.`);
  }
}

export async function POST(request: Request) {
  if (isRateLimited(getClientKey(request))) {
    return NextResponse.json(
      { error: "Too many contact requests. Please try again shortly." },
      { status: 429 },
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = contactSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid contact request payload." },
      { status: 400 },
    );
  }

  try {
    await routeContactRequest(parsed.data);
  } catch (error) {
    console.error(
      "AegisCloud contact intake routing failed",
      error instanceof Error ? error.message : "Unknown contact intake error",
    );
    return NextResponse.json(
      { error: "Contact request could not be routed." },
      { status: 502 },
    );
  }

  return NextResponse.json({ ok: true });
}

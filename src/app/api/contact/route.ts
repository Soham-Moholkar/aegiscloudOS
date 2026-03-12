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

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const parsed = contactSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid contact request payload." },
      { status: 400 },
    );
  }

  console.log("AegisCloud contact request", parsed.data);

  return NextResponse.json({ ok: true });
}

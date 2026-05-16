import { createActionPlan } from "@/lib/backend-api";
import { proxyAppMutation } from "@/lib/app-mutation-route";

export async function POST(request: Request) {
  return proxyAppMutation(request, createActionPlan, "Action plan creation failed.");
}

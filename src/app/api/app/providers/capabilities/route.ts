import { createProviderCapability } from "@/lib/backend-api";
import { proxyAppMutation } from "@/lib/app-mutation-route";

export async function POST(request: Request) {
  return proxyAppMutation(
    request,
    createProviderCapability,
    "Provider capability registration failed.",
  );
}

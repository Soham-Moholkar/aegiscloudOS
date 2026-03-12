const bundleText = `AegisCloud SDK bundle

Install commands
- pnpm add @aegiscloud/sdk-web
- pnpm add @aegiscloud/sdk-node
- pnpm add @aegiscloud/sdk-ai-core
- pnpm add @aegiscloud/sdk-recsys
- pnpm add @aegiscloud/sdk-billing-metering
- pip install aegiscloud-sdk

Quick start
1. Create a project API key in /app/integrations
2. Use publishable keys in browsers and secret keys on servers
3. Point SDK clients at http://127.0.0.1:8100

Docs
- Public SDK page: /sdk
- Portal integrations surface: /app/integrations
- FastAPI docs: http://127.0.0.1:8100/docs
`;

export async function GET() {
  return new Response(bundleText, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": 'attachment; filename="aegiscloud-sdk-bundle.txt"',
    },
  });
}

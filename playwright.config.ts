import { defineConfig } from "@playwright/test";

const apiPort = 8110;
const webPort = 3210;

export default defineConfig({
  testDir: "./tests",
  testMatch: "**/*.spec.ts",
  timeout: 30_000,
  use: {
    baseURL: `http://127.0.0.1:${webPort}`,
    trace: "on-first-retry",
  },
  webServer: [
    {
      command:
        `cmd /c "del /f /q tmp\\playwright-api.db 2>nul & set AEGISCLOUD_DATABASE_URL=sqlite:///tmp/playwright-api.db& set AEGISCLOUD_AUTO_CREATE_TABLES=true& set AEGISCLOUD_API_SECRET=playwright-secret& set AEGISCLOUD_ENVIRONMENT=test& python -m uvicorn app.main:app --app-dir apps/api --host 127.0.0.1 --port ${apiPort}"`,
      url: `http://127.0.0.1:${apiPort}/health`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command:
        `cmd /c "set AEGISCLOUD_BACKEND_URL=http://127.0.0.1:${apiPort}& set NEXT_DIST_DIR=.next-web& pnpm exec next start --hostname 127.0.0.1 --port ${webPort}"`,
      url: `http://127.0.0.1:${webPort}`,
      reuseExistingServer: false,
      timeout: 120_000,
    },
  ],
});

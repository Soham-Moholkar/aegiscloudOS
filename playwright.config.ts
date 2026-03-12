import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests",
  timeout: 30_000,
  use: {
    baseURL: "http://127.0.0.1:3210",
    trace: "on-first-retry",
  },
  webServer: [
    {
      command:
        'cmd /c "del /f /q tmp\\playwright-api.db 2>nul & set AEGISCLOUD_DATABASE_URL=sqlite:///tmp/playwright-api.db& set AEGISCLOUD_AUTO_CREATE_TABLES=true& set AEGISCLOUD_API_SECRET=playwright-secret& set AEGISCLOUD_ENVIRONMENT=test& python -m uvicorn app.main:app --app-dir apps/api --host 127.0.0.1 --port 8110"',
      url: "http://127.0.0.1:8110/health",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command:
        'cmd /c "set AEGISCLOUD_BACKEND_URL=http://127.0.0.1:8110& set NEXT_DIST_DIR=.next-web& pnpm exec next start --hostname 127.0.0.1 --port 3210"',
      url: "http://127.0.0.1:3210",
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});

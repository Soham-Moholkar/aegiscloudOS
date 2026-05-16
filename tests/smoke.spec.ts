import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function collectConsoleErrors(page: import("@playwright/test").Page) {
  const errors: string[] = [];

  page.on("console", (message) => {
    const text = message.text();
    const isChartSizingWarning =
      message.type() === "warning" &&
      /width\(-?1\)|height\(-?1\)|ResponsiveContainer|greater than 0/i.test(text);

    if (message.type() === "error" || isChartSizingWarning) {
      errors.push(`${message.type()}: ${text}`);
    }
  });
  page.on("pageerror", (error) => {
    errors.push(`pageerror: ${error.message}`);
  });

  return errors;
}

async function loginToApp(page: import("@playwright/test").Page) {
  await page.goto("/login");
  await page.getByLabel("Email").fill("client@acme.demo");
  await page.getByLabel("Password").fill("demo-client-123");
  await page.getByRole("button", { name: /Open authenticated app/i }).click();
  await page.waitForURL("**/app");
}

test("home page loads without console errors and passes serious accessibility checks", async ({ page }) => {
  const errors = await collectConsoleErrors(page);

  await page.goto("/");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /Integrate once. Hand cloud operations, AI observability, and autonomous optimization/i,
    }),
  ).toBeVisible();
  await expect(page.getByRole("contentinfo")).toBeVisible();

  const accessibility = await new AxeBuilder({ page }).analyze();
  const seriousOrCritical = accessibility.violations.filter(
    (violation) => violation.impact === "serious" || violation.impact === "critical",
  );

  expect(seriousOrCritical).toEqual([]);
  expect(errors).toEqual([]);
});

test("core routes render their main headings", async ({ page }) => {
  const routes = [
    ["/product", /managed operating system/i],
    ["/platform", /control architecture built to orchestrate/i],
    ["/sdk", /Choose the right AegisCloud SDK/i],
    ["/observability", /One console for performance/i],
    ["/pricing", /commercial model that shows/i],
    ["/security", /Security is communicated through mechanisms/i],
    ["/solutions", /Different workloads share one operating problem/i],
    ["/about", /AegisCloud exists because modern product operations/i],
    ["/contact", /Start with the workload/i],
    ["/privacy", /Privacy guidance for the public site/i],
    ["/terms", /Terms guidance for the public site/i],
  ] as const;

  for (const [route, heading] of routes) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  }
});

test("sdk hub package pages and starter bundles work", async ({ page, request }) => {
  await page.goto("/sdk/packages");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /Every SDK now has a public package guide/i,
    }),
  ).toBeVisible();

  await page.goto("/sdk/packages/sdk-node");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /Node SDK is the public explanation page/i,
    }),
  ).toBeVisible();

  const bundle = await request.get("/api/sdk-bundles/sdk-node");
  expect(bundle.status()).toBe(200);
  expect(bundle.headers()["content-type"]).toContain("application/zip");
  expect((await bundle.body()).byteLength).toBeGreaterThan(500);
});

test("contact form validates and submits successfully", async ({ page }) => {
  await page.goto("/contact");

  await page.getByLabel("Name").fill("Jane Patel");
  await page.getByLabel("Work email").fill("jane@acme.com");
  await page.getByLabel("Company").fill("Acme Systems");
  await page.getByLabel("Cloud ownership mode").selectOption("mode-b");
  await page.getByLabel("Primary workload").selectOption("ai-app");
  await page.getByLabel("Current stage").selectOption("exploring");
  await page
    .getByLabel("Context")
    .fill("We run an AI-heavy SaaS product and need help deciding between delegated access and a fuller managed model.");

  await page.getByRole("button", { name: /Send request/i }).click();

  await expect(page.getByText(/Request captured/i)).toBeVisible();
});

test("mobile navigation works from a narrow viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/contact");
  await page.getByRole("button", { name: /Open navigation/i }).click();
  await expect(page.getByRole("dialog", { name: /AegisCloud OS/i })).toBeVisible();
});

test("security headers and CSRF protections are enforced", async ({ request }) => {
  const home = await request.get("/");
  expect(home.status()).toBe(200);
  expect(home.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(home.headers()["x-frame-options"]).toBe("DENY");
  expect(home.headers()["x-content-type-options"]).toBe("nosniff");

  const csrf = await request.get("/api/app-auth/csrf");
  expect(csrf.status()).toBe(200);
  const csrfPayload = (await csrf.json()) as { csrf_token: string };
  const csrfCookie = csrf.headers()["set-cookie"]?.split(";")[0] ?? "";
  expect(csrfPayload.csrf_token.length).toBeGreaterThan(10);

  const missingToken = await request.post("/api/app-auth/login", {
    headers: {
      "Content-Type": "application/json",
      Origin: "http://127.0.0.1:3210",
    },
    data: {
      email: "client@acme.demo",
      password: "demo-client-123",
    },
  });
  expect(missingToken.status()).toBe(403);

  const blocked = await request.post("/api/app-auth/login", {
    headers: {
      "Content-Type": "application/json",
      Origin: "https://evil.example",
      "X-Aegis-CSRF": csrfPayload.csrf_token,
    },
    data: {
      email: "client@acme.demo",
      password: "demo-client-123",
    },
  });
  expect(blocked.status()).toBe(403);

  const missingProxyToken = await request.post("/api/app/providers/capabilities", {
    headers: {
      "Content-Type": "application/json",
      Origin: "http://127.0.0.1:3210",
    },
    data: {},
  });
  expect(missingProxyToken.status()).toBe(403);

  const missingProxySession = await request.post("/api/app/providers/capabilities", {
    headers: {
      "Content-Type": "application/json",
      Origin: "http://127.0.0.1:3210",
      Cookie: csrfCookie,
      "X-Aegis-CSRF": csrfPayload.csrf_token,
    },
    data: {},
  });
  expect(missingProxySession.status()).toBe(401);
});

test("authenticated observability console routes and builder flows work", async ({ page }) => {
  const errors = await collectConsoleErrors(page);

  await loginToApp(page);
  await expect(page.getByText("Quick overview", { exact: true })).toBeVisible();
  await expect(page.getByText("Cloud & infrastructure", { exact: true })).toBeVisible();
  await expect(page.getByText("Service inventory", { exact: true })).toBeVisible();

  await page.goto("/app/problems");
  await expect(page.getByRole("heading", { level: 1, name: "Problems" })).toBeVisible();
  await expect(page.getByText(/Active problems/i).first()).toBeVisible();

  await page.goto("/app/services");
  await expect(page.getByRole("heading", { level: 1, name: "Services" })).toBeVisible();
  await expect(page.getByText("Service inventory", { exact: true })).toBeVisible();

  await page.goto("/app/map");
  await expect(page.getByRole("heading", { level: 1, name: "Global map" })).toBeVisible();
  await expect(page.getByText(/Global activity map/i)).toBeVisible();

  const authenticatedRoutes = [
    ["/app/traces", /Trace posture/i],
    ["/app/processes", /Process connections/i],
    ["/app/logs", /Log posture/i],
    ["/app/infra", /Infrastructure health/i],
    ["/app/infra/kubernetes", /Top workloads/i],
    ["/app/infra/cloud", /Cloud accounts/i],
    ["/app/notebooks", /Notebook/i],
  ] as const;

  for (const [route, marker] of authenticatedRoutes) {
    await page.goto(route);
    await expect(page.locator("main")).toBeVisible();
    await expect(page.getByText(marker).first()).toBeVisible();
  }

  await page.goto("/app/dashboards");
  await expect(page.getByRole("heading", { level: 1, name: "Dashboards" })).toBeVisible();

  const dashboardTitle = `Playwright board ${Date.now()}`;
  await page.getByLabel("Title").fill(dashboardTitle);
  const dashboardResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/app/observe/dashboards") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Create dashboard/i }).click();
  expect((await dashboardResponse).status()).toBe(201);
  await expect(page.getByRole("heading", { level: 1, name: dashboardTitle })).toBeVisible();
  await expect(page.getByText(/Dashboard builder/i)).toBeVisible();

  await page.goto("/app/tools/integrations");
  await expect(page.getByRole("heading", { level: 1, name: "Integrations" })).toBeVisible();

  await page.getByLabel("Label").fill("Playwright created key");
  await page.getByRole("button", { name: /Create API key/i }).click();
  await expect(page.getByText(/Raw key/i)).toBeVisible();

  await page.goto("/app/tools/communication");
  await expect(page.getByRole("heading", { level: 1, name: "Communication" })).toBeVisible();

  const threadTitle = `Playwright approval ${Date.now()}`;
  await page.getByLabel("Title").fill(threadTitle);
  const threadResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/api/app/communication/threads") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Create thread/i }).click();
  expect((await threadResponse).status()).toBe(201);

  const messageBody = `Playwright message ${Date.now()}`;
  await page.getByLabel("Message").fill(messageBody);
  const messageResponse = page.waitForResponse(
    (response) =>
      response.url().includes("/messages") && response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Post message/i }).click();
  expect((await messageResponse).status()).toBe(201);
  await expect(page.getByText(messageBody).first()).toBeVisible();

  await page.goto("/app/tools/database");
  await expect(page.getByRole("heading", { level: 1, name: "Database" })).toBeVisible();
  await expect(page.getByText(/Project database explorer/i)).toBeVisible();

  expect(errors).toEqual([]);
});

test("authenticated app workbench controls avoid misleading no-op buttons", async ({ page }) => {
  const errors = await collectConsoleErrors(page);

  await loginToApp(page);

  await page.getByRole("combobox").nth(3).selectOption("24h");
  await expect(page).toHaveURL(/range=24h/);
  await page.getByLabel("Compare").click();
  await expect(page).toHaveURL(/compare=1/);
  await page.getByLabel("Live").click();
  await expect(page).toHaveURL(/live=1/);
  await page.getByLabel("Live").click();
  await expect(page).not.toHaveURL(/live=1/);
  await page.getByPlaceholder("Search activity, incidents, or changes").fill("latency");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/app\/logs/);
  await expect(page).toHaveURL(/q=latency/);
  await page.getByRole("button", { name: /Notifications/i }).click();
  await expect(page.getByRole("heading", { name: "Notifications center" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Command/i }).click();
  await expect(page.getByPlaceholder("Jump to a dashboard surface, SDK page, or portal area...")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/app/problems");
  await expect(page.getByRole("heading", { level: 1, name: "Problems" })).toBeVisible();
  await expect(page.locator('button[aria-label^="Inspect "]')).toHaveCount(0);

  await page.goto("/app/map");
  await expect(page.getByRole("heading", { level: 1, name: "Global map" })).toBeVisible();
  expect(await page.locator('button[aria-label^="Inspect "]').count()).toBeGreaterThan(0);
  const mapRegions = page.getByTestId("observe-map-region");
  const mapRegionCount = await mapRegions.count();
  expect(mapRegionCount).toBeGreaterThan(0);
  for (let index = 0; index < mapRegionCount; index += 1) {
    const region = mapRegions.nth(index);
    const label = await region.getAttribute("data-region-label");
    await region.click();
    const regionDialog = page.getByTestId("observe-map-region-dialog");
    await expect(regionDialog).toBeVisible();
    if (label) {
      await expect(regionDialog).toContainText(label);
    }
    await page.keyboard.press("Escape");
    await expect(regionDialog).toBeHidden();
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/app/map");
  await expect(page.getByRole("heading", { level: 1, name: "Global map" })).toBeVisible();
  const mobileRegion = page.getByTestId("observe-map-region").first();
  const mobileLabel = await mobileRegion.getAttribute("data-region-label");
  await mobileRegion.click();
  await expect(page.getByTestId("observe-map-region-dialog")).toBeVisible();
  if (mobileLabel) {
    await expect(page.getByTestId("observe-map-region-dialog")).toContainText(mobileLabel);
  }
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.goto("/app/processes");
  await expect(page.getByText(/Process connections/i).first()).toBeVisible();
  await expect(page.getByTestId("process-center-node")).toBeVisible();
  expect(await page.getByTestId("process-center-node").evaluate((node) => node.tagName)).toBe("DIV");

  await page.goto("/app/topology");
  const graphTransform = page.getByTestId("observe-graph-transform");
  await expect(graphTransform).toBeVisible();
  await expect(graphTransform).toHaveAttribute("data-zoom-level", "1.0");
  await page.getByRole("button", { name: "Zoom graph in" }).click();
  await expect(graphTransform).toHaveAttribute("data-zoom-level", "1.1");
  await page.getByRole("button", { name: "Focus graph on selected node" }).click();
  await expect(graphTransform).toHaveAttribute("data-focus-mode", "true");
  const topologyNode = page.getByTestId("observe-graph-node").first();
  const topologyNodeName = await topologyNode.textContent();
  await topologyNode.click();
  const topologyDialog = page.getByTestId("observe-graph-node-dialog");
  await expect(topologyDialog).toBeVisible();
  if (topologyNodeName) {
    await expect(topologyDialog).toContainText(topologyNodeName.trim().split(/\s+/)[0]);
  }
  await page.keyboard.press("Escape");

  await page.goto("/app/tools/orchestration");
  const runtimeNode = page.getByTestId("runtime-graph-node").first();
  await expect(runtimeNode).toBeVisible();
  await runtimeNode.click();
  await expect(page.getByTestId("runtime-graph-node-drawer")).toBeVisible();
  await page.keyboard.press("Escape");

  await page.goto("/app/tools/database");
  await expect(page.getByRole("heading", { level: 1, name: "Database" })).toBeVisible();
  const tableLinks = page.getByTestId("database-table-link");
  expect(await tableLinks.count()).toBeGreaterThan(0);
  if ((await tableLinks.count()) > 1) {
    await tableLinks.nth(1).click();
    await expect(page).toHaveURL(/table=/);
  }
  const rowDetail = page.getByTestId("database-row-detail").first();
  await expect(rowDetail).toBeVisible();
  await rowDetail.click();
  await expect(page.getByTestId("database-row-dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: /Refresh/i }).click();
  await expect(page.getByRole("button", { name: /Refresh/i })).toBeVisible();

  expect(errors).toEqual([]);
});

test("authenticated Phase 2 mutation panels submit existing backend actions", async ({ page }) => {
  const errors = await collectConsoleErrors(page);
  const suffix = Date.now();

  await loginToApp(page);

  await page.goto("/app/tools/automation");
  await expect(page.getByText("Automation action workflow", { exact: true })).toBeVisible();
  await page.getByLabel("Action type").fill(`playwright.automation.${suffix}`);
  await page.getByRole("textbox", { name: "Target", exact: true }).fill(`playwright/automation/${suffix}`);

  const planResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/app/orchestration/action-plans") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Create action plan/i }).click();
  const planResponse = await planResponsePromise;
  expect(planResponse.status()).toBe(201);
  const planPayload = (await planResponse.json()) as { action_plan_id: string };
  await page.getByLabel("Action plan ID").fill(planPayload.action_plan_id);

  const executionResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/app/orchestration/action-executions") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Record execution/i }).click();
  const executionResponse = await executionResponsePromise;
  expect(executionResponse.status()).toBe(201);
  const executionPayload = (await executionResponse.json()) as { action_execution_id: string };
  await page.getByLabel("Execution ID").fill(executionPayload.action_execution_id);

  const verificationResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/app/orchestration/action-verifications") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Record verification/i }).click();
  expect((await verificationResponsePromise).status()).toBe(201);

  await page.goto("/app/tools/orchestration");
  await expect(page.getByText("Orchestration action workflow", { exact: true })).toBeVisible();

  await page.goto("/app/tools/integrations");
  await expect(page.getByText("Provider and MCP registrations", { exact: true })).toBeVisible();
  await page.getByLabel("Capability key").fill(`playwright.capability.${suffix}`);
  await page.getByLabel("Server name").fill(`playwright-mcp-${suffix}`);
  await page.getByLabel("Endpoint URL").fill(`https://mcp.example.com/${suffix}`);

  const capabilityResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/app/providers/capabilities") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Register provider capability/i }).click();
  expect((await capabilityResponsePromise).status()).toBe(201);
  await expect(page.getByText(/Provider capability ID:/i)).toBeVisible();

  const mcpResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/app/mcp/servers") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Register MCP server/i }).click();
  expect((await mcpResponsePromise).status()).toBe(201);
  await expect(page.getByText(/MCP server ID:/i)).toBeVisible();

  await page.goto("/app/tools/finance");
  await expect(page.getByText("Finance intake workflow", { exact: true })).toBeVisible();
  await page.getByLabel("Model key").fill(`playwright-baseline-${suffix}`);

  const costResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/app/billing/cost-records") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Create cost record/i }).click();
  expect((await costResponsePromise).status()).toBe(201);

  const baselineResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/app/billing/savings-baselines") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Create baseline/i }).click();
  const baselineResponse = await baselineResponsePromise;
  expect(baselineResponse.status()).toBe(201);
  const baselinePayload = (await baselineResponse.json()) as { baseline_model_id: string };
  await page.getByLabel("Baseline ID").fill(baselinePayload.baseline_model_id);

  const savingsResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/app/billing/savings-records") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Create savings record/i }).click();
  expect((await savingsResponsePromise).status()).toBe(201);

  const invoiceResponsePromise = page.waitForResponse(
    (response) =>
      response.url().includes("/api/app/billing/invoices") &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: /Create invoice draft/i }).click();
  expect((await invoiceResponsePromise).status()).toBe(201);

  expect(errors).toEqual([]);
});

test("authenticated app shell remains usable on mobile", async ({ page }) => {
  const errors = await collectConsoleErrors(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await loginToApp(page);

  await expect(page.getByText("Quick overview", { exact: true })).toBeVisible();

  await page.goto("/app/map");
  await expect(page.getByRole("heading", { level: 1, name: "Global map" })).toBeVisible();
  await expect(page.getByText(/Global activity map/i)).toBeVisible();

  await page.goto("/app/tools/communication");
  await expect(page.getByRole("heading", { level: 1, name: "Communication" })).toBeVisible();

  expect(errors).toEqual([]);
});

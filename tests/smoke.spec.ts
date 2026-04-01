import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function collectConsoleErrors(page: import("@playwright/test").Page) {
  const errors: string[] = [];

  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });

  return errors;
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
});

test("authenticated observability console routes and builder flows work", async ({ page }) => {
  await page.goto("/login");

  await page.getByLabel("Email").fill("client@acme.demo");
  await page.getByLabel("Password").fill("demo-client-123");
  await page.getByRole("button", { name: /Open authenticated app/i }).click();

  await page.waitForURL("**/app");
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
});

import http from "node:http";
import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { URL } from "node:url";
import { fileURLToPath } from "node:url";

import { createAegisAICore } from "../packages/sdk-ai-core/dist/index.js";
import { createAegisBillingMetering } from "../packages/sdk-billing-metering/dist/index.js";
import { createAegisNodeClient } from "../packages/sdk-node/dist/index.js";
import { createAegisRecsys } from "../packages/sdk-recsys/dist/index.js";
import { initAegisWeb } from "../packages/sdk-web/dist/index.js";

const backendUrl = process.env.AEGISCLOUD_BACKEND_URL ?? "http://127.0.0.1:8101";
const listenHost = process.env.AEGISCLOUD_TEST_WEBSITE_HOST ?? "0.0.0.0";
const displayHost = process.env.AEGISCLOUD_TEST_WEBSITE_DISPLAY_HOST ?? getLanAddress();
const cycleMs = Number(process.env.AEGISCLOUD_TEST_WEBSITE_CYCLE_MS ?? 6500);
const heavyMode = process.env.AEGISCLOUD_TEST_WEBSITE_HEAVY === "1";
const burstMultiplier = Math.max(
  1,
  Number(process.env.AEGISCLOUD_TEST_WEBSITE_BURST_MULTIPLIER ?? (heavyMode ? 4 : 1)),
);
const routeReplayCount = heavyMode ? 3 : 1;
const scenarioModes = ["normal", "degraded", "ai-spike", "cost-spike", "security-drill"];
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const colorDbPath = process.env.AEGISCLOUD_COLOR_RECSYS_DB
  ? path.resolve(process.env.AEGISCLOUD_COLOR_RECSYS_DB)
  : path.join(__dirname, "data", "color-recommender-db.json");
const defaultSessionMaxAgeSeconds = 60 * 60 * 8;
const sessionCookieName = "colorsense_session";
const csrfCookieName = "colorsense_csrf";

const siteDefinitions = [
  {
    id: "careflow",
    name: "CareFlow Clinics",
    industry: "Healthcare access platform",
    port: Number(process.env.AEGISCLOUD_CAREFLOW_PORT ?? 9401),
    userEmail: "careflow@aegiscloud.demo",
    userPassword: "careflow-demo-123",
    projectSlug: "storefront-pulse",
    serviceName: "careflow-clinics-web",
    apiServiceName: "careflow-care-api",
    modelName: "care-triage-router-v2",
    providerRegion: "us-east-1",
    countryCode: "US",
    primaryRoute: "/appointments",
    conversionRoute: "/claim-review",
    incidentRoute: "/triage-overflow",
    optimizationRoute: "/capacity-planning",
    palette: ["#0f766e", "#2563eb", "#f59e0b"],
    routes: [
      { path: "/", label: "Command center", latency: 126, status: "healthy" },
      { path: "/appointments", label: "Appointments", latency: 184, status: "healthy" },
      { path: "/triage", label: "AI triage", latency: 312, status: "healthy" },
      { path: "/claim-review", label: "Claim review", latency: 438, status: "warning" },
      { path: "/patient-mobile", label: "Patient mobile", latency: 218, status: "healthy" },
      { path: "/triage-overflow", label: "Overflow lab", latency: 860, status: "degraded" },
    ],
  },
  {
    id: "ledgerops",
    name: "LedgerOps Exchange",
    industry: "Fintech settlement and risk platform",
    port: Number(process.env.AEGISCLOUD_LEDGEROPS_PORT ?? 9402),
    userEmail: "ledgerops@aegiscloud.demo",
    userPassword: "ledgerops-demo-123",
    projectSlug: "cloud-autopilot",
    serviceName: "ledgerops-exchange-web",
    apiServiceName: "ledgerops-risk-api",
    modelName: "settlement-risk-ranker-v4",
    providerRegion: "eu-west-1",
    countryCode: "IE",
    primaryRoute: "/payments",
    conversionRoute: "/settlement",
    incidentRoute: "/risk-spike",
    optimizationRoute: "/cloud-hedge",
    palette: ["#1d4ed8", "#059669", "#dc2626"],
    routes: [
      { path: "/", label: "Market desk", latency: 112, status: "healthy" },
      { path: "/payments", label: "Payments", latency: 244, status: "healthy" },
      { path: "/settlement", label: "Settlement", latency: 384, status: "warning" },
      { path: "/risk", label: "Risk scoring", latency: 296, status: "healthy" },
      { path: "/portfolio-ai", label: "Portfolio AI", latency: 466, status: "healthy" },
      { path: "/risk-spike", label: "Risk spike lab", latency: 920, status: "degraded" },
    ],
  },
  {
    id: "colorsense",
    kind: "color-recommender",
    name: "ColorSense Studio",
    industry: "Color preference recommendation engine",
    port: Number(process.env.AEGISCLOUD_COLORSENSE_PORT ?? 9403),
    userEmail: "colorsense@aegiscloud.demo",
    userPassword: "colorsense-demo-123",
    projectSlug: "model-concierge",
    serviceName: "colorsense-recommender-web",
    apiServiceName: "colorsense-recommender-api",
    modelName: "color-preference-centroid-v1",
    providerRegion: "ap-south-1",
    countryCode: "IN",
    primaryRoute: "/discover",
    conversionRoute: "/palette",
    incidentRoute: "/stress-test",
    optimizationRoute: "/model-tuning",
    palette: ["#24c6dc", "#ff7a59", "#8b5cf6"],
    routes: [
      { path: "/", label: "Studio", latency: 118, status: "healthy" },
      { path: "/discover", label: "Discover", latency: 176, status: "healthy" },
      { path: "/palette", label: "Palette", latency: 214, status: "healthy" },
      { path: "/profile", label: "Profile", latency: 166, status: "healthy" },
      { path: "/experiments", label: "Experiments", latency: 286, status: "warning" },
      { path: "/analytics", label: "Analytics", latency: 232, status: "healthy" },
    ],
  },
];

const state = {
  totalCycles: 0,
  totalEvents: 0,
  startedAt: new Date().toISOString(),
  sites: new Map(),
  clients: new Set(),
  queue: Promise.resolve(),
};

const colorCatalog = [
  { id: "aurora-cyan", name: "Aurora Cyan", hex: "#24c6dc" },
  { id: "electric-blue", name: "Electric Blue", hex: "#2563eb" },
  { id: "deep-indigo", name: "Deep Indigo", hex: "#3730a3" },
  { id: "violet-surge", name: "Violet Surge", hex: "#8b5cf6" },
  { id: "orchid", name: "Orchid", hex: "#c084fc" },
  { id: "magenta-pop", name: "Magenta Pop", hex: "#db2777" },
  { id: "rose-signal", name: "Rose Signal", hex: "#fb7185" },
  { id: "coral", name: "Coral", hex: "#ff7a59" },
  { id: "ember", name: "Ember", hex: "#ef4444" },
  { id: "vermillion", name: "Vermillion", hex: "#dc2626" },
  { id: "copper", name: "Copper", hex: "#c2410c" },
  { id: "amber", name: "Amber", hex: "#f59e0b" },
  { id: "sunlit", name: "Sunlit", hex: "#facc15" },
  { id: "lime-wire", name: "Lime Wire", hex: "#a3e635" },
  { id: "leaf", name: "Leaf", hex: "#22c55e" },
  { id: "emerald", name: "Emerald", hex: "#059669" },
  { id: "teal-depth", name: "Teal Depth", hex: "#0f766e" },
  { id: "mint", name: "Mint", hex: "#6ee7b7" },
  { id: "ice", name: "Ice", hex: "#bfdbfe" },
  { id: "steel", name: "Steel", hex: "#64748b" },
  { id: "slate", name: "Slate", hex: "#334155" },
  { id: "graphite", name: "Graphite", hex: "#111827" },
  { id: "ink", name: "Ink", hex: "#020617" },
  { id: "cloud", name: "Cloud", hex: "#e2e8f0" },
  { id: "pearl", name: "Pearl", hex: "#f8fafc" },
  { id: "sand", name: "Sand", hex: "#d6d3d1" },
  { id: "taupe", name: "Taupe", hex: "#78716c" },
  { id: "espresso", name: "Espresso", hex: "#3f2a1d" },
  { id: "navy", name: "Navy", hex: "#0f172a" },
  { id: "sky", name: "Sky", hex: "#38bdf8" },
  { id: "aqua", name: "Aqua", hex: "#2dd4bf" },
  { id: "forest", name: "Forest", hex: "#166534" },
  { id: "moss", name: "Moss", hex: "#65a30d" },
  { id: "mustard", name: "Mustard", hex: "#ca8a04" },
  { id: "apricot", name: "Apricot", hex: "#fdba74" },
  { id: "blush", name: "Blush", hex: "#fda4af" },
  { id: "plum", name: "Plum", hex: "#7e22ce" },
  { id: "lavender", name: "Lavender", hex: "#ddd6fe" },
  { id: "denim", name: "Denim", hex: "#1e40af" },
  { id: "cerulean", name: "Cerulean", hex: "#0284c7" },
  { id: "charcoal", name: "Charcoal", hex: "#1f2937" },
  { id: "night", name: "Night", hex: "#030712" },
  { id: "ruby", name: "Ruby", hex: "#be123c" },
  { id: "tangerine", name: "Tangerine", hex: "#f97316" },
  { id: "gold", name: "Gold", hex: "#eab308" },
  { id: "jade", name: "Jade", hex: "#10b981" },
  { id: "petrol", name: "Petrol", hex: "#0e7490" },
  { id: "ultraviolet", name: "Ultraviolet", hex: "#6d28d9" },
];

let colorDbCache;
const siteDbCache = new Map();
const rateLimitBuckets = new Map();

function siteDbPath(siteId) {
  return path.join(__dirname, "data", `${siteId}-site-db.json`);
}

function defaultSiteDb(definition) {
  return {
    version: 1,
    siteId: definition.id,
    name: definition.name,
    createdAt: new Date().toISOString(),
    visits: [],
    actions: [],
    securityEvents: [],
  };
}

async function loadSiteDb(definition) {
  const dbPath = siteDbPath(definition.id);
  if (siteDbCache.has(definition.id)) {
    return siteDbCache.get(definition.id);
  }
  let db;
  try {
    db = JSON.parse(await readFile(dbPath, "utf8"));
  } catch {
    db = defaultSiteDb(definition);
    await saveSiteDb(definition.id, db);
  }
  siteDbCache.set(definition.id, db);
  return db;
}

async function saveSiteDb(siteId, db) {
  const dbPath = siteDbPath(siteId);
  await mkdir(path.dirname(dbPath), { recursive: true });
  await writeFile(dbPath, `${JSON.stringify(db, null, 2)}\n`, "utf8");
}

async function appendSiteAction(site, action) {
  const db = await loadSiteDb(site.definition);
  const entry = {
    id: `act_${randomUUID()}`,
    createdAt: new Date().toISOString(),
    ...action,
  };
  db.actions.unshift({
    ...entry,
  });
  db.actions = db.actions.slice(0, 500);
  if (action.type === "visit") {
    db.visits.unshift({
      ...entry,
      id: `visit_${randomUUID()}`,
    });
    db.visits = db.visits.slice(0, 1000);
  }
  await saveSiteDb(site.definition.id, db);
}

async function appendSecurityEvent(site, req, event) {
  const db = await loadSiteDb(site.definition);
  db.securityEvents.unshift({
    id: `sec_${randomUUID()}`,
    createdAt: new Date().toISOString(),
    ip: clientIp(req),
    userAgent: req.headers["user-agent"] ?? "",
    ...event,
  });
  db.securityEvents = db.securityEvents.slice(0, 500);
  await saveSiteDb(site.definition.id, db);
}

function getLanAddress() {
  const candidates = [];
  for (const [name, values] of Object.entries(os.networkInterfaces())) {
    for (const entry of values ?? []) {
      if (entry.family !== "IPv4" || entry.internal || entry.address.startsWith("169.254.")) continue;
      candidates.push({ name, address: entry.address });
    }
  }
  const wireless = candidates.find((entry) =>
    /wi-?fi|wireless/i.test(entry.name) &&
    !/virtual|vbox|vmware|docker|wsl|hyper-v|loopback|tailscale|zerotier/i.test(entry.name),
  );
  const wired = candidates.find((entry) =>
    /ethernet|local area/i.test(entry.name) &&
    !/virtual|vbox|vmware|docker|wsl|hyper-v|loopback|tailscale|zerotier/i.test(entry.name),
  );
  return wireless?.address ?? wired?.address ?? candidates[0]?.address ?? "127.0.0.1";
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function clientIp(req) {
  const remoteAddress = req.socket.remoteAddress ?? "unknown";
  return remoteAddress.replace(/^::ffff:/, "");
}

function parseCookies(req) {
  const cookies = {};
  for (const part of String(req.headers.cookie ?? "").split(";")) {
    const [rawName, ...rawValue] = part.trim().split("=");
    if (!rawName) continue;
    cookies[rawName] = decodeURIComponent(rawValue.join("=") ?? "");
  }
  return cookies;
}

function cookieHeader(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, "Path=/", "SameSite=Lax"];
  if (options.httpOnly) parts.push("HttpOnly");
  if (options.maxAgeSeconds !== undefined) parts.push(`Max-Age=${options.maxAgeSeconds}`);
  if (options.secure) parts.push("Secure");
  return parts.join("; ");
}

function setCookies(res, cookies) {
  res.setHeader("Set-Cookie", cookies);
}

function hashPassword(password, salt = randomBytes(16).toString("hex")) {
  const hash = scryptSync(String(password), salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  const [salt, hash] = String(storedHash ?? "").split(":");
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, "hex");
  const actual = scryptSync(String(password), salt, 32);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function newToken(prefix) {
  return `${prefix}_${randomBytes(24).toString("base64url")}`;
}

function isRequestSecure(req) {
  return req.headers["x-forwarded-proto"] === "https";
}

function applySecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; connect-src 'self'; img-src 'self' data:; style-src 'unsafe-inline' 'self'; script-src 'unsafe-inline' 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  );
}

function isSameOriginRequest(req) {
  const host = req.headers.host;
  const origin = req.headers.origin;
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

function checkRateLimit(req, scope, limit, windowMs) {
  const key = `${scope}:${clientIp(req)}`;
  const now = Date.now();
  const bucket = rateLimitBuckets.get(key) ?? { count: 0, resetAt: now + windowMs };
  if (now > bucket.resetAt) {
    bucket.count = 0;
    bucket.resetAt = now + windowMs;
  }
  bucket.count += 1;
  rateLimitBuckets.set(key, bucket);
  return {
    ok: bucket.count <= limit,
    retryAfterSeconds: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  };
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body is too large."));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        reject(new Error("Request body must be valid JSON."));
      }
    });
    req.on("error", reject);
  });
}

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  return {
    r: Number.parseInt(value.slice(0, 2), 16),
    g: Number.parseInt(value.slice(2, 4), 16),
    b: Number.parseInt(value.slice(4, 6), 16),
  };
}

function rgbToHsv({ r, g, b }) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let hue = 0;
  if (delta !== 0) {
    if (max === rn) hue = ((gn - bn) / delta) % 6;
    else if (max === gn) hue = (bn - rn) / delta + 2;
    else hue = (rn - gn) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }
  return {
    h: hue / 360,
    s: max === 0 ? 0 : delta / max,
    v: max,
  };
}

function colorFeatures(color) {
  const rgb = hexToRgb(color.hex);
  const hsv = rgbToHsv(rgb);
  const angle = hsv.h * Math.PI * 2;
  const luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  const warmth = (rgb.r - rgb.b) / 255;
  return [
    (rgb.r / 255 - 0.5) * 0.65,
    (rgb.g / 255 - 0.5) * 0.65,
    (rgb.b / 255 - 0.5) * 0.65,
    Math.sin(angle) * 1.45,
    Math.cos(angle) * 1.45,
    hsv.s * 1.1,
    (hsv.v - 0.5) * 0.55,
    (luminance - 0.5) * 0.65,
    warmth * 0.85,
  ];
}

const catalogById = new Map(colorCatalog.map((color) => [color.id, color]));
const catalogFeatures = new Map(colorCatalog.map((color) => [color.id, colorFeatures(color)]));

function meanVector(vectors) {
  if (!vectors.length) return undefined;
  const result = Array.from({ length: vectors[0].length }, () => 0);
  for (const vector of vectors) {
    vector.forEach((value, index) => {
      result[index] += value;
    });
  }
  return result.map((value) => value / vectors.length);
}

function distanceSimilarity(a, b) {
  if (!a || !b) return 0;
  let distance = 0;
  for (let index = 0; index < a.length; index += 1) {
    distance += (a[index] - b[index]) ** 2;
  }
  return 1 / (1 + Math.sqrt(distance / a.length));
}

function sigmoid(value) {
  return 1 / (1 + Math.exp(-value));
}

function defaultColorDb() {
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    accounts: {},
    sessions: {},
    feedback: [],
  };
}

async function loadColorDb() {
  if (colorDbCache) return colorDbCache;
  try {
    colorDbCache = JSON.parse(await readFile(colorDbPath, "utf8"));
  } catch {
    colorDbCache = defaultColorDb();
    await saveColorDb(colorDbCache);
  }
  colorDbCache.sessions ??= {};
  return colorDbCache;
}

async function saveColorDb(db) {
  await mkdir(path.dirname(colorDbPath), { recursive: true });
  await writeFile(colorDbPath, `${JSON.stringify(db, null, 2)}\n`, "utf8");
}

function getAccountFeedback(db, accountId) {
  return db.feedback.filter((entry) => entry.accountId === accountId);
}

function buildPreferenceProfile(db, accountId) {
  const feedback = getAccountFeedback(db, accountId);
  const liked = feedback.filter((entry) => entry.action === "like");
  const disliked = feedback.filter((entry) => entry.action === "dislike");
  const likedVectors = liked.map((entry) => catalogFeatures.get(entry.colorId)).filter(Boolean);
  const dislikedVectors = disliked.map((entry) => catalogFeatures.get(entry.colorId)).filter(Boolean);
  const likedIds = new Set(liked.map((entry) => entry.colorId));
  const dislikedIds = new Set(disliked.map((entry) => entry.colorId));
  return {
    feedback,
    liked,
    disliked,
    likedIds,
    dislikedIds,
    likedCentroid: meanVector(likedVectors),
    dislikedCentroid: meanVector(dislikedVectors),
  };
}

function scoreColor(color, profile, index) {
  const vector = catalogFeatures.get(color.id);
  const likedAffinity = profile.likedCentroid ? distanceSimilarity(vector, profile.likedCentroid) : 0.12;
  const dislikedAffinity = profile.dislikedCentroid ? distanceSimilarity(vector, profile.dislikedCentroid) : 0;
  const novelty = profile.likedIds.has(color.id) || profile.dislikedIds.has(color.id) ? -0.6 : 0.18;
  const exploration = profile.feedback.length < 8 ? ((index % 7) - 3) * 0.018 : 0;
  const rawScore = likedAffinity * 1.35 - dislikedAffinity * 1.05 + novelty + exploration;
  return {
    ...color,
    score: Number(sigmoid(rawScore).toFixed(3)),
    affinity: Number(likedAffinity.toFixed(3)),
    status: profile.likedIds.has(color.id) ? "liked" : profile.dislikedIds.has(color.id) ? "disliked" : "new",
  };
}

function getRecommendations(db, accountId) {
  const profile = buildPreferenceProfile(db, accountId);
  return colorCatalog
    .map((color, index) => scoreColor(color, profile, index))
    .sort((left, right) => right.score - left.score);
}

function getProfileSummary(db, accountId) {
  const account = db.accounts[accountId];
  const profile = buildPreferenceProfile(db, accountId);
  const top = getRecommendations(db, accountId).slice(0, 5);
  return {
    account: publicAccount(account),
    feedbackCount: profile.feedback.length,
    likedCount: profile.liked.length,
    dislikedCount: profile.disliked.length,
    readiness: profile.feedback.length >= 8 ? "trained" : profile.feedback.length >= 3 ? "learning" : "cold-start",
    top,
  };
}

function publicAccount(account) {
  if (!account) return null;
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    createdAt: account.createdAt,
    updatedAt: account.updatedAt,
  };
}

function createColorSession(db, accountId) {
  const sessionId = newToken("sess");
  const csrfToken = newToken("csrf");
  db.sessions[sessionId] = {
    id: sessionId,
    accountId,
    csrfToken,
    createdAt: new Date().toISOString(),
    expiresAt: new Date(Date.now() + defaultSessionMaxAgeSeconds * 1000).toISOString(),
  };
  return db.sessions[sessionId];
}

function getColorSession(req, db) {
  const cookies = parseCookies(req);
  const session = db.sessions?.[cookies[sessionCookieName]];
  if (!session || new Date(session.expiresAt).getTime() < Date.now()) {
    return null;
  }
  return session;
}

function requireColorSession(req, db, res) {
  const session = getColorSession(req, db);
  if (!session || !db.accounts[session.accountId]) {
    asJson(res, 401, { ok: false, detail: "Sign in to continue." });
    return null;
  }
  return session;
}

function requireStateChangingSecurity(req, db, res) {
  if (!isSameOriginRequest(req)) {
    asJson(res, 403, { ok: false, detail: "Cross-origin requests are not allowed." });
    return null;
  }
  const session = requireColorSession(req, db, res);
  if (!session) return null;
  if (req.headers["x-colorsense-csrf"] !== session.csrfToken) {
    asJson(res, 403, { ok: false, detail: "Security token is missing or expired." });
    return null;
  }
  return session;
}

async function trackColorModel(site, db, accountId, reason) {
  const summary = getProfileSummary(db, accountId);
  await site.ai.trackModelEvent({
    modelProvider: "local-js",
    modelName: site.definition.modelName,
    latencyMs: 24 + Math.round(Math.random() * 16),
    promptVersionTag: "color-preference-profile-v1",
    costEstimateUsd: 0,
    qualityScore: summary.readiness === "trained" ? 0.91 : summary.readiness === "learning" ? 0.78 : 0.62,
    providerComparisonTag: "local-network-test",
    tokenUsage: { inputTokens: summary.feedbackCount, outputTokens: summary.top.length },
    toolCalls: [
      { toolName: "feature_extractor.rgb_hsv_luminance", latencyMs: 5, status: "success" },
      { toolName: "centroid_ranker.distance_similarity", latencyMs: 8, status: "success" },
    ],
    serviceName: site.definition.apiServiceName,
    route: site.definition.primaryRoute,
    metadata: {
      accountId,
      reason,
      feedbackCount: summary.feedbackCount,
      readiness: summary.readiness,
      database: "local-json",
    },
  });
  for (const item of summary.top) {
    await site.recsys.trackImpression({
      entityId: item.id,
      rankingVersion: site.definition.modelName,
      experimentTag: "color-preference-local-test",
      segment: summary.readiness,
      featureFreshnessSeconds: 0,
      serviceName: site.definition.apiServiceName,
      metadata: {
        accountId,
        colorName: item.name,
        score: item.score,
        route: site.definition.primaryRoute,
      },
    });
  }
  await site.nodeClient.trackEvent("recommender.profile.scored", {
    accountId,
    readiness: summary.readiness,
    feedback_count: summary.feedbackCount,
    top_colors: summary.top.map((item) => item.name).join(", "),
    route: site.definition.primaryRoute,
    serviceName: site.definition.apiServiceName,
  }, { flush: true });
}

async function trackColorFeedback(site, db, accountId, colorId, action) {
  const color = catalogById.get(colorId);
  await site.recsys.trackClick({
    entityId: colorId,
    rankingVersion: site.definition.modelName,
    experimentTag: "color-preference-local-test",
    segment: action,
    metadata: {
      accountId,
      colorName: color?.name ?? colorId,
      action,
      route: "/discover",
    },
  });
  if (action === "like") {
    await site.recsys.trackConversion({
      entityId: colorId,
      rankingVersion: site.definition.modelName,
      experimentTag: "color-preference-local-test",
      value: 1,
      currency: "USD",
      metadata: {
        accountId,
        colorName: color?.name ?? colorId,
        route: "/palette",
      },
    });
  }
  await site.recsys.trackFreshness({
    entityId: `${accountId}-preference-vector`,
    rankingVersion: site.definition.modelName,
    featureFreshnessSeconds: 0,
    embeddingFreshnessSeconds: 0,
    metadata: {
      accountId,
      action,
      colorId,
    },
  });
  await site.nodeClient.trackEvent("recommender.feedback.recorded", {
    accountId,
    color_id: colorId,
    action,
    serviceName: site.definition.apiServiceName,
  }, { flush: true });
  await trackColorModel(site, db, accountId, "feedback");
}

function enqueue(task) {
  const run = state.queue.then(task, task);
  state.queue = run.catch(() => undefined);
  return run;
}

function emitRuntimeEvent(event) {
  const payload = `data: ${JSON.stringify(event)}\n\n`;
  for (const client of state.clients) {
    client.write(payload);
  }
}

function asJson(res, status, payload) {
  applySecurityHeaders(res);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(payload, null, 2));
}

function asHtml(res, html) {
  applySecurityHeaders(res);
  res.writeHead(200, {
    "Content-Type": "text/html; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(html);
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${backendUrl}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
  const text = await response.text();
  let payload = {};
  try {
    payload = text ? JSON.parse(text) : {};
  } catch {
    payload = { detail: text };
  }
  if (!response.ok) {
    throw new Error(`${options.method ?? "GET"} ${path} failed: ${response.status} ${JSON.stringify(payload)}`);
  }
  return payload;
}

async function login(definition) {
  return apiRequest("/api/v1/portal-auth/login", {
    method: "POST",
    body: JSON.stringify({
      email: definition.userEmail,
      password: definition.userPassword,
      project_slug: definition.projectSlug,
    }),
  });
}

async function issueKey(sessionToken, context, keyKind, label, scopes) {
  return apiRequest("/api/v1/auth/api-keys", {
    method: "POST",
    headers: { "X-Session-Token": sessionToken },
    body: JSON.stringify({
      tenant_id: context.tenant_id,
      workspace_id: context.workspace_id,
      project_id: context.project_id,
      environment_id: context.environment_id,
      key_kind: keyKind,
      label,
      scopes,
    }),
  });
}

function scenarioRoute(site, route) {
  const scenario = site.stats.scenario ?? "normal";
  if (scenario === "normal") return route;
  const adjusted = { ...route };
  if (scenario === "degraded") {
    adjusted.latency = Math.round(route.latency * 1.9 + 180);
    adjusted.status = route.status === "healthy" ? "warning" : "degraded";
  } else if (scenario === "ai-spike" && /ai|triage|risk|portfolio/i.test(route.label)) {
    adjusted.latency = Math.round(route.latency * 2.2 + 240);
    adjusted.status = "warning";
  } else if (scenario === "cost-spike") {
    adjusted.latency = Math.round(route.latency * 1.25 + 80);
    adjusted.status = route.status === "degraded" ? "degraded" : "warning";
  } else if (scenario === "security-drill" && /claim|payment|settlement|risk/i.test(route.label)) {
    adjusted.latency = Math.round(route.latency * 1.6 + 120);
    adjusted.status = "warning";
  }
  return adjusted;
}

function routeFor(site, routePath) {
  const route = site.definition.routes.find((item) => item.path === routePath) ?? site.definition.routes[0];
  return scenarioRoute(site, route);
}

function traceIdFromCorrelation(correlationId) {
  return correlationId.replace(/[^a-f0-9]/gi, "").slice(0, 32).padEnd(32, "0");
}

function spanId() {
  return Math.random().toString(16).slice(2, 18).padEnd(16, "0");
}

async function postTrace(site, route, correlationId) {
  const now = BigInt(Date.now()) * 1_000_000n;
  const rootSpan = spanId();
  const dependencySpan = spanId();
  const duration = BigInt(route.latency) * 1_000_000n;
  await apiRequest("/api/v1/telemetry/otlp/traces", {
    method: "POST",
    headers: { "X-Aegis-Key": site.secretKey },
    body: JSON.stringify({
      resource_spans: [
        {
          resource: {
            attributes: [
              { key: "service.name", value: { stringValue: site.definition.apiServiceName } },
              { key: "deployment.environment", value: { stringValue: "local-test" } },
              { key: "cloud.region", value: { stringValue: site.definition.providerRegion } },
            ],
          },
          scopeSpans: [
            {
              scope: { name: "aegiscloud-test-website", version: "1.0.0" },
              spans: [
                {
                  traceId: traceIdFromCorrelation(correlationId),
                  spanId: rootSpan,
                  name: `GET ${route.path}`,
                  kind: 2,
                  startTimeUnixNano: now.toString(),
                  endTimeUnixNano: (now + duration).toString(),
                  attributes: [
                    { key: "http.route", value: { stringValue: route.path } },
                    { key: "service.name", value: { stringValue: site.definition.apiServiceName } },
                    { key: "region", value: { stringValue: site.definition.providerRegion } },
                  ],
                  status: { code: route.status === "degraded" ? 2 : 1 },
                },
                {
                  traceId: traceIdFromCorrelation(correlationId),
                  spanId: dependencySpan,
                  parentSpanId: rootSpan,
                  name: route.status === "degraded" ? "degraded dependency call" : "database query",
                  kind: 3,
                  startTimeUnixNano: (now + 8_000_000n).toString(),
                  endTimeUnixNano: (now + duration - 15_000_000n).toString(),
                  attributes: [
                    { key: "dependency.name", value: { stringValue: `${site.definition.id}-primary-store` } },
                    { key: "process.name", value: { stringValue: `${site.definition.id}-worker` } },
                  ],
                  status: { code: route.status === "degraded" ? 2 : 1 },
                },
              ],
            },
          ],
        },
      ],
    }),
  });
}

async function emitRoute(site, routePath, reason = "route") {
  const route = routeFor(site, routePath);
  const correlationId = site.nodeClient.createRequestCorrelationId(site.definition.id);
  const activeUsers = 80 + Math.round(Math.random() * 120);
  const requests = 160 + Math.round(Math.random() * 280);
  const degraded = route.status === "degraded";

  await site.webClient.trackPageView(route.path, {
    site: site.definition.id,
    industry: site.definition.industry,
    routeLabel: route.label,
    reason,
  });
  await site.webClient.trackRoutePerformance({
    route: route.path,
    latencyMs: route.latency,
    apdexScore: degraded ? 0.51 : route.status === "warning" ? 0.78 : 0.95,
    activeUsers,
    correlationId,
    metadata: {
      site: site.definition.id,
      industry: site.definition.industry,
      routeLabel: route.label,
    },
  });
  await site.nodeClient.trackEvent(
    "api.latency",
    {
      route: route.path,
      latency_ms: route.latency,
      p95_ms: route.latency + 120,
      p99_ms: route.latency + 260,
      status_code: degraded ? 503 : 200,
      requests,
      service_health: degraded ? "degraded" : "healthy",
      dependency_health: route.status,
      region: site.definition.providerRegion,
      provider_region: site.definition.providerRegion,
      device: "local-test-website",
      serviceName: site.definition.apiServiceName,
      processName: `${site.definition.id}-api-process`,
      clusterName: `${site.definition.id}-cluster`,
      hostName: `${site.definition.id}-node-01`,
    },
    { correlationId, flush: true },
  );
  await site.nodeClient.trackServiceHealth({
    serviceName: site.definition.apiServiceName,
    status: degraded ? "degraded" : "healthy",
    latencyMs: route.latency,
    dependencyName: `${site.definition.id}-primary-store`,
    errorRate: degraded ? 0.14 : 0.01,
    region: site.definition.providerRegion,
    processName: `${site.definition.id}-api-process`,
    correlationId,
    metadata: {
      route: route.path,
      topologyTags: ["test-website", site.definition.industry],
      hostName: `${site.definition.id}-node-01`,
      clusterName: `${site.definition.id}-cluster`,
    },
  });
  await postTrace(site, route, correlationId);

  if (route.status !== "healthy") {
    await site.webClient.trackBrowserError({
      message: `${site.definition.name} synthetic ${route.status} route`,
      level: route.status === "degraded" ? "error" : "warning",
      route: route.path,
      correlationId,
      metadata: {
        site: site.definition.id,
        routeLabel: route.label,
      },
    });
  }

  site.stats.events += 6;
  site.stats.lastRoute = route.path;
  site.stats.lastLatencyMs = route.latency;
  site.stats.lastStatus = route.status;
  site.stats.lastEventAt = new Date().toISOString();
  state.totalEvents += 6;
  emitRuntimeEvent({ type: "route", site: site.definition.id, route: route.path, status: route.status, latencyMs: route.latency });
}

async function emitBusinessSignals(site) {
  const conversionId = `${site.definition.id}-${Date.now()}`;
  const scenario = site.stats.scenario ?? "normal";
  const costMultiplier = scenario === "cost-spike" ? 3.2 : scenario === "ai-spike" ? 1.8 : 1;
  const securitySeverity = scenario === "security-drill" ? "high" : "medium";

  await site.ai.trackModelEvent({
    modelProvider: "openai",
    modelName: site.definition.modelName,
    latencyMs: 420 + Math.round(Math.random() * 220),
    promptVersionTag: `${site.definition.id}-operations-v1`,
    costEstimateUsd: Number((0.21 * costMultiplier).toFixed(2)),
    qualityScore: scenario === "ai-spike" ? 0.74 : 0.89,
    providerComparisonTag: "test-website-real-time",
    tokenUsage: { inputTokens: 380, outputTokens: 170 },
    toolCalls: [
      { toolName: `${site.definition.id}.risk_context`, latencyMs: 74, status: "success" },
      { toolName: `${site.definition.id}.dashboard_trace`, latencyMs: 43, status: "success" },
    ],
    serviceName: site.definition.apiServiceName,
    route: site.definition.primaryRoute,
    metadata: {
      site: site.definition.id,
      industry: site.definition.industry,
      cacheHitRate: 0.46,
      fallbackRate: scenario === "ai-spike" ? 0.17 : 0.04,
      scenario,
    },
  });

  await site.recsys.trackImpression({
    entityId: `${site.definition.id}-recommended-action`,
    rankingVersion: "local-real-time-v1",
    experimentTag: "dashboard-capability-test",
    segment: site.definition.id === "careflow" ? "urgent-care" : "high-value-transfer",
    featureFreshnessSeconds: 38,
    serviceName: site.definition.apiServiceName,
    metadata: { route: site.definition.primaryRoute },
  });
  await site.recsys.trackClick({
    entityId: `${site.definition.id}-recommended-action`,
    rankingVersion: "local-real-time-v1",
    experimentTag: "dashboard-capability-test",
    segment: site.definition.id === "careflow" ? "urgent-care" : "high-value-transfer",
    metadata: { route: site.definition.primaryRoute },
  });
  await site.recsys.trackConversion({
    entityId: `${site.definition.id}-recommended-action`,
    rankingVersion: "local-real-time-v1",
    experimentTag: "dashboard-capability-test",
    value: site.definition.id === "careflow" ? 132 : 920,
    currency: "USD",
    metadata: { route: site.definition.conversionRoute, conversionId },
  });
  await site.recsys.trackFreshness({
    entityId: `${site.definition.id}-feature-store`,
    rankingVersion: "local-real-time-v1",
    featureFreshnessSeconds: 42,
    embeddingFreshnessSeconds: 96,
    metadata: { route: site.definition.primaryRoute },
  });
  await site.recsys.trackExperimentOutcome({
    entityId: `${site.definition.id}-experiment`,
    rankingVersion: "local-real-time-v1",
    experimentTag: "dashboard-capability-test",
    upliftPercent: site.definition.id === "careflow" ? 7.8 : 5.4,
    metadata: { route: site.definition.primaryRoute },
  });

  await site.billing.recordUsage({
    meter: `${site.definition.id}-request`,
    quantity: Math.round(180 * costMultiplier),
    unit: "request",
    category: "compute",
    serviceName: site.definition.apiServiceName,
    metadata: { site: site.definition.id, industry: site.definition.industry },
  });
  await site.billing.recordMeter({
    meter: `${site.definition.id}-ai-token`,
    quantity: Math.round(550 * costMultiplier),
    unit: "token",
    pricingKey: "local-ai",
    category: "model_provider",
    forecastWindow: "daily",
    metadata: { site: site.definition.id },
  });
  await site.billing.recordBudgetAlert({
    budgetName: `${site.definition.id}-operating-budget`,
    thresholdPercent: scenario === "cost-spike" ? 94 : 76,
    currentSpend: (site.definition.id === "careflow" ? 1480 : 2840) * costMultiplier,
    plannedSpend: site.definition.id === "careflow" ? 1900 : 3500,
    metadata: { site: site.definition.id },
  });
  await site.billing.recordForecastMarker({
    forecastName: `${site.definition.id}-seven-day-forecast`,
    forecastWindow: "7d",
    estimatedAmount: (site.definition.id === "careflow" ? 2240 : 4860) * costMultiplier,
    currency: "USD",
    metadata: { site: site.definition.id },
  });

  await site.nodeClient.annotateDeployment({
    deploymentId: `${site.definition.id}-${Date.now()}`,
    version: "test-website-1.0.0",
    status: "completed",
    environment: "local",
    metadata: {
      route: "/deployment",
      region: site.definition.providerRegion,
      site: site.definition.id,
    },
  });
  await site.nodeClient.markIncident({
    incidentId: `${site.definition.id}-incident-${Date.now()}`,
    severity: "high",
    title: `${site.definition.name} synthetic degradation`,
    status: "opened",
    metadata: {
      route: site.definition.incidentRoute,
      blast_radius: site.definition.apiServiceName,
      region: site.definition.providerRegion,
      site: site.definition.id,
    },
  });
  await site.nodeClient.trackEvent("cloud.optimization.suggested", {
    risk_score: 0.27,
    expected_savings_usd: site.definition.id === "careflow" ? 780 : 2260,
    ownership_mode: "mode_b",
    rollback_status: "ready",
    route: site.definition.optimizationRoute,
    region: site.definition.providerRegion,
    site: site.definition.id,
  }, { flush: true });
  await site.nodeClient.trackEvent("orchestration.provider.recommendation", {
    workload: site.definition.id === "careflow" ? "latency-sensitive patient workflow" : "regulated settlement workflow",
    recommended_provider: site.definition.id === "careflow" ? "aws" : "azure",
    recommended_service: site.definition.id === "careflow" ? "EKS + Aurora + CloudFront" : "AKS + Cosmos DB + Front Door",
    avoid_provider: site.definition.id === "careflow" ? "single-region batch host" : "unapproved region storage",
    score: site.definition.id === "careflow" ? 0.91 : 0.88,
    reason: "Synthetic workload is scored for latency, compliance posture, cost, and provider maturity.",
    region: site.definition.providerRegion,
    site: site.definition.id,
  }, { flush: true });
  await site.nodeClient.trackEvent("container.workload", {
    runtime: "docker",
    container_family: `${site.definition.id}-synthetic-load`,
    cpu_millicores: heavyMode ? 840 : 280,
    memory_mb: heavyMode ? 768 : 256,
    replicas: heavyMode ? 6 : 2,
    queue_depth: heavyMode ? 1400 : 320,
    autoscale_recommendation: heavyMode ? "scale-out" : "steady",
    site: site.definition.id,
  }, { flush: true });
  await site.nodeClient.trackEvent("security.suspicious_usage", {
    summary: `${site.definition.name} synthetic unusual access pattern.`,
    severity: securitySeverity,
    region: site.definition.countryCode,
    route: "/security",
    site: site.definition.id,
  }, { flush: true });
  await site.nodeClient.trackEvent("communication.alert", {
    title: `${site.definition.name} live test alert`,
    channel: "communication",
    route: site.definition.incidentRoute,
    site: site.definition.id,
  }, { flush: true });
  await site.webClient.trackFunnelStep({
    funnel: `${site.definition.id}-conversion`,
    step: "decision-complete",
    status: "completed",
    value: site.definition.id === "careflow" ? 132 : 920,
    metadata: { site: site.definition.id },
  });
  await site.webClient.trackSessionSummary({
    sessionDurationMs: 210000,
    pageViews: site.definition.routes.length,
    customEvents: 18,
    bounce: false,
    metadata: { site: site.definition.id },
  });
  await site.webClient.flush();
  await site.nodeClient.flush();

  site.stats.events += 24;
  state.totalEvents += 24;
  emitRuntimeEvent({ type: "business", site: site.definition.id, events: 24 });
}

async function runCycle(site, reason = "scheduled") {
  const repeatCount = reason === "burst" ? burstMultiplier : routeReplayCount;
  state.totalCycles += 1;
  for (let index = 0; index < repeatCount; index += 1) {
    const route = site.definition.routes[site.stats.cycle % site.definition.routes.length];
    site.stats.cycle += 1;
    await emitRoute(site, route.path, reason);
  }
  if (heavyMode || site.stats.cycle % 3 === 0 || reason === "burst") {
    await emitBusinessSignals(site);
  }
  if (reason === "burst" && heavyMode) {
    await emitBusinessSignals(site);
  }
}

function renderColorSite(site, activePath) {
  const links = site.definition.routes
    .map((route) => `<a class="${route.path === activePath ? "active" : ""}" href="${route.path}">${route.label}</a>`)
    .join("");
  const colorCards = colorCatalog
    .map((color) => `
      <article class="color-card" data-color-id="${color.id}">
        <button class="swatch" style="--swatch:${color.hex}" data-action="preview" aria-label="Preview ${escapeHtml(color.name)}"></button>
        <div>
          <strong>${escapeHtml(color.name)}</strong>
          <span>${color.hex}</span>
        </div>
        <div class="vote-row">
          <button data-feedback="like">Like</button>
          <button data-feedback="dislike">Dislike</button>
        </div>
      </article>`)
    .join("");
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${site.definition.name}</title>
  <style>
    :root {
      color-scheme: dark;
      font-family: Inter, ui-sans-serif, system-ui, Segoe UI, sans-serif;
      --bg: #000000;
      --panel: #070b10;
      --panel-strong: #0c121a;
      --line: #17202b;
      --text: #edf3f7;
      --muted: #94a3b8;
      --cyan: #24c6dc;
      --coral: #ff7a59;
      --violet: #8b5cf6;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      background:
        radial-gradient(circle at 20% 0%, rgba(36, 198, 220, 0.14), transparent 28%),
        radial-gradient(circle at 86% 8%, rgba(255, 122, 89, 0.12), transparent 24%),
        linear-gradient(180deg, #000000 0%, #03060a 45%, #000000 100%);
      color: var(--text);
    }
    body::before {
      content: "";
      position: fixed;
      inset: 0;
      pointer-events: none;
      background-image:
        linear-gradient(to right, rgba(255,255,255,.045) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(255,255,255,.035) 1px, transparent 1px);
      background-size: 72px 72px;
      opacity: .28;
    }
    main { position: relative; max-width: 1220px; margin: 0 auto; padding: 26px 18px 46px; }
    header {
      display: grid;
      grid-template-columns: minmax(0, 1.2fr) minmax(320px, .8fr);
      gap: 18px;
      align-items: stretch;
      padding-bottom: 18px;
    }
    h1 { margin: 0; max-width: 760px; font-size: clamp(38px, 7vw, 78px); line-height: .92; letter-spacing: 0; }
    h2 { margin: 0; font-size: 20px; letter-spacing: 0; }
    h3 { margin: 0 0 10px; font-size: 15px; letter-spacing: 0; }
    p { color: var(--muted); line-height: 1.58; }
    a, button, input {
      font: inherit;
    }
    button, a.button {
      border: 1px solid #263242;
      border-radius: 8px;
      color: var(--text);
      background: #101823;
      padding: 10px 13px;
      text-decoration: none;
      cursor: pointer;
    }
    button:hover, a.button:hover { border-color: #5b708c; background: #152131; }
    nav { display: flex; flex-wrap: wrap; gap: 8px; margin: 6px 0 20px; }
    nav a {
      border: 1px solid #1c2734;
      border-radius: 8px;
      color: #cbd5e1;
      background: rgba(8, 13, 20, .72);
      padding: 9px 12px;
      text-decoration: none;
    }
    nav a.active { border-color: var(--cyan); color: #ffffff; background: rgba(36, 198, 220, .14); }
    .hero-panel, .account-panel, .panel, .color-card, .recommendation, .stream {
      border: 1px solid var(--line);
      border-radius: 8px;
      background: color-mix(in srgb, var(--panel) 88%, transparent);
      box-shadow: 0 24px 70px rgba(0,0,0,.34);
    }
    .hero-panel { padding: 22px; min-height: 100%; }
    .account-panel { padding: 18px; }
    .account-form { display: grid; gap: 10px; }
    .account-form input {
      width: 100%;
      border: 1px solid #243142;
      border-radius: 8px;
      background: #03070d;
      color: var(--text);
      padding: 11px 12px;
      outline: none;
    }
    .account-form input:focus { border-color: var(--cyan); }
    .account-row { display: grid; grid-template-columns: 1fr 1fr auto; gap: 10px; }
    .summary-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin: 16px 0 22px; }
    .panel { padding: 16px; min-height: 112px; }
    .metric { margin-top: 10px; font-size: 28px; font-weight: 800; }
    .workspace { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(300px, .65fr); gap: 16px; }
    .color-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
    .color-card { padding: 11px; display: grid; grid-template-columns: 48px 1fr; gap: 11px; align-items: center; }
    .color-card strong, .recommendation strong { display: block; font-size: 14px; }
    .color-card span, .recommendation span { color: var(--muted); font-size: 12px; }
    .color-card[data-status="liked"] { border-color: rgba(45, 212, 191, .72); }
    .color-card[data-status="disliked"] { border-color: rgba(255, 122, 89, .72); opacity: .72; }
    .swatch {
      width: 48px;
      height: 48px;
      border: 1px solid rgba(255,255,255,.18);
      border-radius: 8px;
      background: var(--swatch);
      box-shadow: inset 0 0 0 1px rgba(0,0,0,.18), 0 10px 22px color-mix(in srgb, var(--swatch) 24%, transparent);
      padding: 0;
    }
    .vote-row { grid-column: 1 / -1; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
    .vote-row button { padding: 7px 8px; font-size: 13px; }
    .recommendations { display: grid; gap: 10px; margin-top: 12px; }
    .recommendation { display: grid; grid-template-columns: 42px 1fr auto; align-items: center; gap: 10px; padding: 10px; }
    .mini-swatch { width: 42px; height: 42px; border-radius: 8px; background: var(--swatch); }
    .score { color: #ffffff; font-weight: 800; font-size: 13px; }
    .stream { margin-top: 16px; overflow: hidden; }
    .stream h2 { padding: 13px 14px; border-bottom: 1px solid var(--line); }
    pre { margin: 0; min-height: 168px; max-height: 240px; overflow: auto; padding: 14px; color: #b9f6ff; white-space: pre-wrap; }
    .actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 18px; }
    .primary { background: linear-gradient(135deg, var(--cyan), var(--violet)); border-color: rgba(255,255,255,.34); color: #ffffff; }
    .coral { background: linear-gradient(135deg, var(--coral), #f59e0b); border-color: rgba(255,255,255,.34); color: #ffffff; }
    @media (max-width: 920px) {
      header, .workspace { grid-template-columns: 1fr; }
      .summary-grid, .color-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .account-row { grid-template-columns: 1fr; }
    }
    @media (max-width: 560px) {
      main { padding: 16px 12px 34px; }
      .summary-grid, .color-grid { grid-template-columns: 1fr; }
      h1 { font-size: clamp(36px, 14vw, 58px); }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <section class="hero-panel">
        <h1>ColorSense Studio</h1>
        <p>Local-network recommendation testing website for learning what colors a person likes. Create an account, like or dislike swatches, and watch the SDK telemetry show model scoring, recommendation impressions, clicks, conversions, and profile freshness.</p>
        <div class="actions">
          <button class="primary" id="train-seed">Seed training burst</button>
          <button id="export-profile">Export profile JSON</button>
          <a class="button" href="/__status">Status JSON</a>
        </div>
      </section>
      <section class="account-panel">
        <h2>Account database</h2>
        <p id="account-state">Create an account or sign in from any device on this network.</p>
        <form class="account-form" id="account-form">
          <div class="account-row">
            <input name="name" placeholder="Name" autocomplete="name" />
            <input name="email" placeholder="Email" type="email" autocomplete="email" required />
            <input name="password" placeholder="Password" type="password" autocomplete="current-password" required />
          </div>
          <div class="actions">
            <button class="coral" name="intent" value="login" type="submit">Login</button>
            <button class="primary" name="intent" value="signup" type="submit">Create account</button>
            <button id="logout" type="button">Logout</button>
          </div>
        </form>
      </section>
    </header>
    <nav>${links}</nav>
    <section class="summary-grid">
      <article class="panel"><strong>Model state</strong><div class="metric" id="readiness">cold-start</div><p>Updates after every preference.</p></article>
      <article class="panel"><strong>Likes</strong><div class="metric" id="likes">0</div><p>Positive centroid training samples.</p></article>
      <article class="panel"><strong>Dislikes</strong><div class="metric" id="dislikes">0</div><p>Negative centroid training samples.</p></article>
      <article class="panel"><strong>Catalog</strong><div class="metric">${colorCatalog.length}</div><p>Color candidates scored locally.</p></article>
    </section>
    <section class="workspace">
      <div>
        <h2>Color lab</h2>
        <p>Tap Like or Dislike. The ranking model recalculates immediately using RGB, HSV, luminance, warmth, and feedback history.</p>
        <div class="color-grid" id="color-grid">${colorCards}</div>
      </div>
      <aside>
        <h2>Recommended now</h2>
        <div class="recommendations" id="recommendations"></div>
        <section class="stream">
          <h2>SDK event stream</h2>
          <pre id="stream">Waiting for account...</pre>
        </section>
      </aside>
    </section>
  </main>
  <script>
    let accountId = null;
    let csrfToken = "";
    const stream = document.getElementById("stream");
    const lines = [];
    function append(event) {
      lines.unshift(new Date().toLocaleTimeString() + " " + JSON.stringify(event));
      stream.textContent = lines.slice(0, 16).join("\\n");
    }
    function updateSummary(payload) {
      if (!payload || !payload.profile) return;
      document.getElementById("readiness").textContent = payload.profile.readiness;
      document.getElementById("likes").textContent = payload.profile.likedCount;
      document.getElementById("dislikes").textContent = payload.profile.dislikedCount;
      document.querySelectorAll(".color-card").forEach((card) => card.dataset.status = "new");
      for (const item of payload.recommendations) {
        const card = document.querySelector('[data-color-id="' + item.id + '"]');
        if (card) card.dataset.status = item.status;
      }
      document.getElementById("recommendations").innerHTML = payload.recommendations.slice(0, 8).map((item) => (
        '<article class="recommendation"><span class="mini-swatch" style="--swatch:' + item.hex + '"></span><div><strong>' +
        item.name + '</strong><span>' + item.hex + ' / ' + item.status + '</span></div><span class="score">' +
        Math.round(item.score * 100) + '%</span></article>'
      )).join("");
      if (payload.profile.account) {
        document.getElementById("account-state").textContent = "Loaded " + payload.profile.account.name + " (" + payload.profile.account.email + ")";
      }
    }
    async function refresh() {
      const response = await fetch("/__recsys/catalog");
      updateSummary(await response.json());
    }
    async function loadSession() {
      const response = await fetch("/__session");
      const payload = await response.json();
      if (payload.ok && payload.account) {
        accountId = payload.account.id;
        csrfToken = payload.csrfToken;
        updateSummary(payload);
      }
    }
    document.getElementById("account-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = new FormData(event.currentTarget);
      const submitter = event.submitter;
      const intent = submitter && submitter.value === "signup" ? "signup" : "login";
      const response = await fetch(intent === "signup" ? "/__account" : "/__login", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-ColorSense-CSRF": csrfToken },
        body: JSON.stringify({ name: form.get("name"), email: form.get("email"), password: form.get("password") }),
      });
      const payload = await response.json();
      if (!response.ok) {
        append({ type: "error", message: payload.detail || "Login failed" });
        return;
      }
      accountId = payload.account.id;
      csrfToken = payload.csrfToken;
      append({ type: "account", accountId });
      updateSummary(payload);
    });
    document.getElementById("logout").addEventListener("click", async () => {
      await fetch("/__logout", { method: "POST", headers: { "X-ColorSense-CSRF": csrfToken } });
      accountId = null;
      csrfToken = "";
      document.getElementById("account-state").textContent = "Signed out on this device.";
      await refresh();
    });
    document.querySelectorAll("[data-feedback]").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!accountId) {
          append({ type: "error", message: "Create an account first." });
          return;
        }
        const card = button.closest("[data-color-id]");
        const response = await fetch("/__color-feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-ColorSense-CSRF": csrfToken },
          body: JSON.stringify({ colorId: card.dataset.colorId, action: button.dataset.feedback }),
        });
        const payload = await response.json();
        append({ type: "feedback", colorId: card.dataset.colorId, action: button.dataset.feedback });
        updateSummary(payload);
      });
    });
    document.getElementById("train-seed").addEventListener("click", async () => {
      if (!accountId) {
        append({ type: "error", message: "Create an account first." });
        return;
      }
      const sample = ["aurora-cyan", "violet-surge", "coral", "emerald", "graphite", "sand", "espresso", "mustard"];
      for (let index = 0; index < sample.length; index += 1) {
        await fetch("/__color-feedback", {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-ColorSense-CSRF": csrfToken },
          body: JSON.stringify({ colorId: sample[index], action: index < 4 ? "like" : "dislike" }),
        });
      }
      append({ type: "seed", samples: sample.length });
      await refresh();
    });
    document.getElementById("export-profile").addEventListener("click", () => {
      if (accountId) location.href = "/__export";
    });
    const source = new EventSource("/__events");
    source.onmessage = (message) => append(JSON.parse(message.data));
    loadSession().then(refresh);
  </script>
</body>
</html>`;
}

function renderSite(site, activePath) {
  if (site.definition.kind === "color-recommender") {
    return renderColorSite(site, activePath);
  }
  const links = site.definition.routes
    .map((route) => `<a class="${route.path === activePath ? "active" : ""}" href="${route.path}">${route.label}</a>`)
    .join("");
  const [primary, secondary, accent] = site.definition.palette;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${site.definition.name}</title>
  <style>
    :root { color-scheme: dark; font-family: Inter, ui-sans-serif, system-ui, Segoe UI, sans-serif; --primary: ${primary}; --secondary: ${secondary}; --accent: ${accent}; }
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; background: #08111f; color: #f5f8ff; }
    main { max-width: 1180px; margin: 0 auto; padding: 32px 20px 48px; }
    header { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 24px; align-items: start; border-bottom: 1px solid #24324a; padding-bottom: 24px; }
    h1 { margin: 0; font-size: clamp(34px, 5vw, 58px); line-height: 1; letter-spacing: 0; }
    p { color: #b8c6da; line-height: 1.6; }
    .eyebrow { color: #9fd3ff; margin: 0 0 10px; font-weight: 700; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; justify-content: flex-end; }
    button, a { border: 1px solid #344865; border-radius: 8px; color: #f5f8ff; background: #111d31; padding: 10px 13px; text-decoration: none; font: inherit; cursor: pointer; }
    button { background: var(--primary); border-color: color-mix(in srgb, var(--primary) 80%, white); }
    nav { display: flex; flex-wrap: wrap; gap: 8px; margin: 24px 0; }
    nav a.active { background: #20314d; border-color: #6ea8ff; }
    .scenario { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 20px; }
    .scenario button { background: #0d182a; border-color: #253751; text-transform: capitalize; }
    .scenario button.active { background: var(--secondary); border-color: #9fd3ff; }
    .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
    .panel { border: 1px solid #253751; border-radius: 8px; background: #0d182a; padding: 18px; min-height: 128px; }
    .metric { font-size: 30px; font-weight: 800; margin: 8px 0 0; }
    .stream { margin-top: 24px; border: 1px solid #253751; border-radius: 8px; background: #091423; overflow: hidden; }
    .stream h2 { margin: 0; padding: 14px 16px; border-bottom: 1px solid #253751; font-size: 17px; }
    pre { margin: 0; min-height: 180px; max-height: 260px; overflow: auto; padding: 16px; color: #bfe2ff; white-space: pre-wrap; }
    code { color: #9fd3ff; }
    @media (max-width: 760px) { header { grid-template-columns: 1fr; } .actions { justify-content: flex-start; } .grid { grid-template-columns: 1fr 1fr; } }
  </style>
</head>
<body>
  <main>
    <header>
      <div>
        <p class="eyebrow">${site.definition.industry}</p>
        <h1>${site.definition.name}</h1>
        <p>This local website is actively sending SDK telemetry to AegisCloud project <code>${site.context.project_slug}</code> as <code>${site.definition.userEmail}</code>.</p>
      </div>
      <div class="actions">
        <button id="burst">Generate burst</button>
        <a href="/__status">Status JSON</a>
      </div>
    </header>
    <nav>${links}</nav>
    <section class="scenario">
      ${scenarioModes.map((mode) => `<button class="${site.stats.scenario === mode ? "active" : ""}" data-scenario="${mode}">${mode.replace("-", " ")}</button>`).join("")}
    </section>
    <section class="grid">
      <article class="panel"><strong>SDK events</strong><div class="metric" id="events">${site.stats.events}</div><p>Generated by web, node, AI, recsys, and billing SDK modules.</p></article>
      <article class="panel"><strong>Last route</strong><div class="metric" id="route">${site.stats.lastRoute}</div><p>Route performance, traces, and service health are emitted per page.</p></article>
      <article class="panel"><strong>Latency</strong><div class="metric" id="latency">${site.stats.lastLatencyMs} ms</div><p>Displayed in Services, Traces, Logs, Problems, and Topology.</p></article>
      <article class="panel"><strong>Status</strong><div class="metric" id="status">${site.stats.lastStatus}</div><p>Warnings and degradations create incident and security signals.</p></article>
    </section>
    <section class="stream">
      <h2>Real-time local stream</h2>
      <pre id="stream">Connecting...</pre>
    </section>
  </main>
  <script>
    const stream = document.getElementById("stream");
    const lines = [];
    function append(event) {
      lines.unshift(new Date().toLocaleTimeString() + " " + JSON.stringify(event));
      stream.textContent = lines.slice(0, 18).join("\\n");
    }
    document.getElementById("burst").addEventListener("click", async () => {
      const response = await fetch("/__burst", { method: "POST" });
      append(await response.json());
    });
    document.querySelectorAll("[data-scenario]").forEach((button) => {
      button.addEventListener("click", async () => {
        const response = await fetch("/__scenario?mode=" + encodeURIComponent(button.dataset.scenario), { method: "POST" });
        append(await response.json());
        location.reload();
      });
    });
    const source = new EventSource("/__events");
    source.onmessage = (message) => {
      const event = JSON.parse(message.data);
      append(event);
      if (event.site === "${site.definition.id}" || event.type === "snapshot") {
        fetch("/__status").then((response) => response.json()).then((payload) => {
          document.getElementById("events").textContent = payload.stats.events;
          document.getElementById("route").textContent = payload.stats.lastRoute;
          document.getElementById("latency").textContent = payload.stats.lastLatencyMs + " ms";
          document.getElementById("status").textContent = payload.stats.lastStatus;
        });
      }
    };
  </script>
</body>
</html>`;
}

async function handleColorApi(site, req, res, requestUrl) {
  const db = await loadColorDb();
  if (requestUrl.pathname === "/__recsys/catalog") {
    const session = getColorSession(req, db);
    const accountId = session?.accountId && db.accounts[session.accountId]
      ? session.accountId
      : undefined;
    const recommendations = accountId
      ? getRecommendations(db, accountId)
      : colorCatalog.map((color, index) => scoreColor(color, { feedback: [], likedIds: new Set(), dislikedIds: new Set() }, index));
    const profile = accountId
      ? getProfileSummary(db, accountId)
      : { account: null, feedbackCount: 0, likedCount: 0, dislikedCount: 0, readiness: "cold-start", top: recommendations.slice(0, 5) };
    asJson(res, 200, {
      ok: true,
      database: colorDbPath,
      catalogSize: colorCatalog.length,
      accounts: Object.keys(db.accounts).length,
      profile,
      recommendations,
      account: accountId ? publicAccount(db.accounts[accountId]) : null,
      csrfToken: session?.csrfToken ?? "",
    });
    return true;
  }

  if (requestUrl.pathname === "/__session") {
    const session = getColorSession(req, db);
    if (!session || !db.accounts[session.accountId]) {
      asJson(res, 200, {
        ok: true,
        account: null,
        csrfToken: "",
        profile: { account: null, feedbackCount: 0, likedCount: 0, dislikedCount: 0, readiness: "cold-start", top: [] },
        recommendations: colorCatalog.map((color, index) => scoreColor(color, { feedback: [], likedIds: new Set(), dislikedIds: new Set() }, index)),
      });
      return true;
    }
    asJson(res, 200, {
      ok: true,
      account: publicAccount(db.accounts[session.accountId]),
      csrfToken: session.csrfToken,
      profile: getProfileSummary(db, session.accountId),
      recommendations: getRecommendations(db, session.accountId),
    });
    return true;
  }

  if (requestUrl.pathname === "/__login") {
    if (req.method !== "POST") {
      asJson(res, 405, { ok: false, detail: "Use POST." });
      return true;
    }
    if (!isSameOriginRequest(req)) {
      await appendSecurityEvent(site, req, { type: "blocked-cross-origin-login" });
      asJson(res, 403, { ok: false, detail: "Cross-origin requests are not allowed." });
      return true;
    }
    const limit = checkRateLimit(req, "colorsense-login", 12, 60_000);
    if (!limit.ok) {
      await appendSecurityEvent(site, req, { type: "rate-limit-login", retryAfterSeconds: limit.retryAfterSeconds });
      res.setHeader("Retry-After", String(limit.retryAfterSeconds));
      asJson(res, 429, { ok: false, detail: "Too many login attempts. Try again shortly." });
      return true;
    }
    const body = await parseJsonBody(req);
    const email = String(body.email ?? "").trim().toLowerCase().slice(0, 120);
    const password = String(body.password ?? "");
    const account = Object.values(db.accounts).find((item) => item.email === email);
    if (!account?.passwordHash || !verifyPassword(password, account.passwordHash)) {
      await appendSecurityEvent(site, req, { type: "failed-login", email });
      asJson(res, 401, { ok: false, detail: "Email or password is incorrect." });
      return true;
    }
    const session = createColorSession(db, account.id);
    account.updatedAt = new Date().toISOString();
    await saveColorDb(db);
    setCookies(res, [
      cookieHeader(sessionCookieName, session.id, {
        httpOnly: true,
        maxAgeSeconds: defaultSessionMaxAgeSeconds,
        secure: isRequestSecure(req),
      }),
      cookieHeader(csrfCookieName, session.csrfToken, {
        httpOnly: false,
        maxAgeSeconds: defaultSessionMaxAgeSeconds,
        secure: isRequestSecure(req),
      }),
    ]);
    await appendSiteAction(site, { type: "login", accountId: account.id });
    asJson(res, 200, {
      ok: true,
      account: publicAccount(account),
      csrfToken: session.csrfToken,
      profile: getProfileSummary(db, account.id),
      recommendations: getRecommendations(db, account.id),
    });
    return true;
  }

  if (requestUrl.pathname === "/__logout") {
    if (req.method !== "POST") {
      asJson(res, 405, { ok: false, detail: "Use POST." });
      return true;
    }
    const session = getColorSession(req, db);
    if (session && req.headers["x-colorsense-csrf"] === session.csrfToken) {
      delete db.sessions[session.id];
      await saveColorDb(db);
    }
    setCookies(res, [
      cookieHeader(sessionCookieName, "", { httpOnly: true, maxAgeSeconds: 0, secure: isRequestSecure(req) }),
      cookieHeader(csrfCookieName, "", { httpOnly: false, maxAgeSeconds: 0, secure: isRequestSecure(req) }),
    ]);
    asJson(res, 200, { ok: true });
    return true;
  }

  if (requestUrl.pathname === "/__account") {
    if (req.method !== "POST") {
      asJson(res, 405, { ok: false, detail: "Use POST." });
      return true;
    }
    if (!isSameOriginRequest(req)) {
      await appendSecurityEvent(site, req, { type: "blocked-cross-origin-signup" });
      asJson(res, 403, { ok: false, detail: "Cross-origin requests are not allowed." });
      return true;
    }
    const limit = checkRateLimit(req, "colorsense-signup", 8, 60_000);
    if (!limit.ok) {
      await appendSecurityEvent(site, req, { type: "rate-limit-signup", retryAfterSeconds: limit.retryAfterSeconds });
      res.setHeader("Retry-After", String(limit.retryAfterSeconds));
      asJson(res, 429, { ok: false, detail: "Too many account requests. Try again shortly." });
      return true;
    }
    const body = await parseJsonBody(req);
    const name = String(body.name ?? "").trim().slice(0, 80);
    const email = String(body.email ?? "").trim().toLowerCase().slice(0, 120);
    const password = String(body.password ?? "");
    if (!name || !email.includes("@") || password.length < 6) {
      asJson(res, 400, { ok: false, detail: "Name, valid email, and a 6+ character password are required." });
      return true;
    }
    const existing = Object.values(db.accounts).find((account) => account.email === email);
    if (existing?.passwordHash) {
      asJson(res, 409, { ok: false, detail: "That email already has an account. Use Login instead." });
      return true;
    }
    const account = existing ?? {
      id: `acct_${randomUUID()}`,
      name,
      email,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    account.name = name;
    account.email = email;
    account.passwordHash = hashPassword(password);
    account.updatedAt = new Date().toISOString();
    db.accounts[account.id] = account;
    const session = createColorSession(db, account.id);
    await saveColorDb(db);
    setCookies(res, [
      cookieHeader(sessionCookieName, session.id, {
        httpOnly: true,
        maxAgeSeconds: defaultSessionMaxAgeSeconds,
        secure: isRequestSecure(req),
      }),
      cookieHeader(csrfCookieName, session.csrfToken, {
        httpOnly: false,
        maxAgeSeconds: defaultSessionMaxAgeSeconds,
        secure: isRequestSecure(req),
      }),
    ]);
    await appendSiteAction(site, { type: "signup", accountId: account.id });
    void site.webClient.trackFunnelStep({
      funnel: "color-preference-onboarding",
      step: "account-created",
      status: "completed",
      value: 1,
      metadata: { accountId: account.id, database: "local-json" },
    }).catch((error) => emitRuntimeEvent({ type: "error", site: site.definition.id, message: error.message }));
    void trackColorModel(site, db, account.id, "account-created")
      .catch((error) => emitRuntimeEvent({ type: "error", site: site.definition.id, message: error.message }));
    asJson(res, 200, {
      ok: true,
      account: publicAccount(account),
      csrfToken: session.csrfToken,
      profile: getProfileSummary(db, account.id),
      recommendations: getRecommendations(db, account.id),
    });
    return true;
  }

  if (requestUrl.pathname === "/__color-feedback") {
    if (req.method !== "POST") {
      asJson(res, 405, { ok: false, detail: "Use POST." });
      return true;
    }
    const limit = checkRateLimit(req, "colorsense-feedback", 180, 60_000);
    if (!limit.ok) {
      await appendSecurityEvent(site, req, { type: "rate-limit-feedback", retryAfterSeconds: limit.retryAfterSeconds });
      res.setHeader("Retry-After", String(limit.retryAfterSeconds));
      asJson(res, 429, { ok: false, detail: "Too many feedback events. Slow down briefly." });
      return true;
    }
    const session = requireStateChangingSecurity(req, db, res);
    if (!session) return true;
    const body = await parseJsonBody(req);
    const accountId = session.accountId;
    const colorId = String(body.colorId ?? "");
    const action = String(body.action ?? "");
    if (!catalogById.has(colorId) || !["like", "dislike"].includes(action)) {
      asJson(res, 400, { ok: false, detail: "Valid colorId and action are required." });
      return true;
    }
    db.feedback = db.feedback.filter((entry) => !(entry.accountId === accountId && entry.colorId === colorId));
    db.feedback.push({
      id: `fb_${randomUUID()}`,
      accountId,
      colorId,
      action,
      createdAt: new Date().toISOString(),
    });
    db.accounts[accountId].updatedAt = new Date().toISOString();
    await saveColorDb(db);
    await appendSiteAction(site, { type: "feedback", accountId, colorId, action });
    void trackColorFeedback(site, db, accountId, colorId, action)
      .catch((error) => emitRuntimeEvent({ type: "error", site: site.definition.id, message: error.message }));
    asJson(res, 200, {
      ok: true,
      profile: getProfileSummary(db, accountId),
      recommendations: getRecommendations(db, accountId),
    });
    return true;
  }

  if (requestUrl.pathname === "/__export") {
    const session = requireColorSession(req, db, res);
    if (!session) return true;
    const accountId = session.accountId;
    asJson(res, 200, {
      ok: true,
      exportedAt: new Date().toISOString(),
      profile: getProfileSummary(db, accountId),
      feedback: getAccountFeedback(db, accountId),
      algorithm: {
        name: site.definition.modelName,
        features: ["rgb", "hsv-hue", "saturation", "value", "luminance", "warmth"],
        scoring: "sigmoid(distance-similarity(liked centroid) - distance-similarity(disliked centroid) + novelty)",
        trainingData: "Per-account explicit likes and dislikes stored in the local JSON database.",
      },
    });
    return true;
  }

  return false;
}

function siteStatus(site) {
  return {
    ok: true,
    id: site.definition.id,
    name: site.definition.name,
    industry: site.definition.industry,
    url: `http://127.0.0.1:${site.definition.port}`,
    network_url: `http://${displayHost}:${site.definition.port}`,
    user: site.definition.userEmail,
    project_slug: site.context.project_slug,
    backend_url: backendUrl,
    listen_host: listenHost,
    stats: site.stats,
    scenarios: scenarioModes,
    database: siteDbPath(site.definition.id),
    color_database: site.definition.kind === "color-recommender" ? colorDbPath : undefined,
  };
}

async function createSite(definition) {
  const auth = await login(definition);
  const context = auth.current_context;
  const publishableKey = await issueKey(
    auth.session_token,
    context,
    "publishable",
    `${definition.name} test website web SDK`,
    ["ingest:web"],
  );
  const secretKey = await issueKey(
    auth.session_token,
    context,
    "secret",
    `${definition.name} test website server SDK`,
    ["ingest:server", "metrics:write", "billing:write"],
  );

  const nodeClient = createAegisNodeClient({
    baseUrl: backendUrl,
    secretKey: secretKey.raw_key,
    tenantId: context.tenant_id,
    workspaceId: context.workspace_id,
    projectId: context.project_id,
    environmentId: context.environment_id,
    batchSize: 1,
    flushIntervalMs: 750,
    timeoutMs: 12000,
    fetcher: fetch,
    defaultEntityContext: {
      serviceName: definition.apiServiceName,
      entityType: "test-website",
      entityId: definition.id,
      providerRegion: definition.providerRegion,
      countryCode: definition.countryCode,
      clusterName: `${definition.id}-cluster`,
      hostName: `${definition.id}-node-01`,
      topologyTags: ["test-website", definition.industry],
    },
  });
  const webClient = initAegisWeb({
    baseUrl: backendUrl,
    publishableKey: publishableKey.raw_key,
    tenantId: context.tenant_id,
    workspaceId: context.workspace_id,
    projectId: context.project_id,
    environmentId: context.environment_id,
    batchSize: 1,
    flushIntervalMs: 750,
    timeoutMs: 12000,
    respectDoNotTrack: false,
    fetcher: fetch,
    defaultGeoContext: {
      serviceName: definition.serviceName,
      entityId: definition.id,
      countryCode: definition.countryCode,
      providerRegion: definition.providerRegion,
      topologyTags: ["test-website", definition.industry],
    },
  });

  return {
    definition,
    context,
    secretKey: secretKey.raw_key,
    publishableKey: publishableKey.raw_key,
    nodeClient,
    webClient,
    ai: createAegisAICore(nodeClient),
    recsys: createAegisRecsys(nodeClient),
    billing: createAegisBillingMetering(nodeClient),
    stats: {
      cycle: 0,
      events: 0,
      lastRoute: "/",
      lastLatencyMs: 0,
      lastStatus: "starting",
      lastEventAt: null,
      scenario: "normal",
    },
  };
}

async function startHttpServer(site) {
  const server = http.createServer(async (req, res) => {
    const requestUrl = new URL(req.url ?? "/", `http://${displayHost}:${site.definition.port}`);
    try {
      if (requestUrl.pathname === "/favicon.ico") {
        res.writeHead(204);
        res.end();
        return;
      }
      if (requestUrl.pathname === "/__health" || requestUrl.pathname === "/__status") {
        asJson(res, 200, siteStatus(site));
        return;
      }
      if (requestUrl.pathname === "/__site-db") {
        const db = await loadSiteDb(site.definition);
        asJson(res, 200, {
          ok: true,
          database: siteDbPath(site.definition.id),
          siteId: site.definition.id,
          visits: db.visits.length,
          actions: db.actions.length,
          securityEvents: db.securityEvents.length,
          latestVisit: db.visits[0] ?? null,
          latestAction: db.actions[0] ?? null,
        });
        return;
      }
      if (requestUrl.pathname === "/__events") {
        applySecurityHeaders(res);
        res.writeHead(200, {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-store",
          Connection: "keep-alive",
        });
        state.clients.add(res);
        res.write(`data: ${JSON.stringify({ type: "snapshot", state: publicState() })}\n\n`);
        req.on("close", () => state.clients.delete(res));
        return;
      }
      if (site.definition.kind === "color-recommender" && await handleColorApi(site, req, res, requestUrl)) {
        return;
      }
      if (requestUrl.pathname === "/__burst") {
        void enqueue(() => runCycle(site, "burst")).catch((error) => {
          emitRuntimeEvent({ type: "error", site: site.definition.id, message: error.message });
        });
        asJson(res, 202, { ok: true, queued: "burst", site: site.definition.id, request_id: randomUUID() });
        return;
      }
      if (requestUrl.pathname === "/__scenario") {
        const mode = requestUrl.searchParams.get("mode") ?? "normal";
        if (!scenarioModes.includes(mode)) {
          asJson(res, 400, { ok: false, detail: `Unknown scenario: ${mode}`, scenarios: scenarioModes });
          return;
        }
        site.stats.scenario = mode;
        void enqueue(() => runCycle(site, "scenario")).catch((error) => {
          emitRuntimeEvent({ type: "error", site: site.definition.id, message: error.message });
        });
        asJson(res, 202, { ok: true, scenario: mode, site: site.definition.id, request_id: randomUUID() });
        return;
      }
      void enqueue(() => emitRoute(site, requestUrl.pathname, "browser-route")).catch((error) => {
        emitRuntimeEvent({ type: "error", site: site.definition.id, message: error.message });
      });
      void appendSiteAction(site, {
        type: "visit",
        route: requestUrl.pathname,
        ip: clientIp(req),
        userAgent: req.headers["user-agent"] ?? "",
      }).catch((error) => emitRuntimeEvent({ type: "error", site: site.definition.id, message: error.message }));
      asHtml(res, renderSite(site, requestUrl.pathname));
    } catch (error) {
      asJson(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(site.definition.port, listenHost, resolve);
  });
  return server;
}

function publicState() {
  return {
    backendUrl,
    startedAt: state.startedAt,
    totalCycles: state.totalCycles,
    totalEvents: state.totalEvents,
    sites: Array.from(state.sites.values()).map(siteStatus),
  };
}

const sites = [];
for (const definition of siteDefinitions) {
  const site = await createSite(definition);
  sites.push(site);
  state.sites.set(definition.id, site);
}

for (const site of sites) {
  await startHttpServer(site);
  console.log(`${site.definition.name}: http://127.0.0.1:${site.definition.port} (network: http://${displayHost}:${site.definition.port})`);
}

setInterval(() => {
  for (const site of sites) {
    void enqueue(() => runCycle(site, "scheduled")).catch((error) => {
      emitRuntimeEvent({ type: "error", site: site.definition.id, message: error.message });
    });
  }
}, cycleMs);

emitRuntimeEvent({ type: "ready", state: publicState() });

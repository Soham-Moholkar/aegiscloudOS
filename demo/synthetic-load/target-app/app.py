from __future__ import annotations

import random
import time
from typing import Any

from fastapi import FastAPI, Header, Query
from fastapi.responses import HTMLResponse, JSONResponse

app = FastAPI(title="AegisCloud Synthetic Demo Target")


def _sleep_for(mode: str, *, api: bool = False) -> None:
    if mode == "burst":
        time.sleep(random.uniform(0.14, 0.32) if api else random.uniform(0.08, 0.18))
        return
    if mode == "anomaly":
        time.sleep(random.uniform(0.72, 1.35) if api else random.uniform(0.22, 0.48))
        return
    if mode == "ai-heavy":
        time.sleep(random.uniform(0.18, 0.42) if api else random.uniform(0.08, 0.2))
        return
    if mode == "finance-heavy":
        time.sleep(random.uniform(0.12, 0.24) if api else random.uniform(0.07, 0.16))
        return
    time.sleep(random.uniform(0.04, 0.12) if api else random.uniform(0.03, 0.08))


def _render_page(title: str, headline: str, detail: str, mode: str) -> str:
    return f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>{title}</title>
    <style>
      :root {{
        color-scheme: dark;
        --bg: #03060a;
        --panel: #09101a;
        --panel-strong: #101826;
        --border: rgba(255,255,255,0.08);
        --text: #edf2f7;
        --muted: #91a0b2;
        --accent: #8daed1;
      }}
      * {{ box-sizing: border-box; }}
      body {{
        margin: 0;
        min-height: 100vh;
        background:
          radial-gradient(circle at top left, rgba(141,174,209,0.12), transparent 26%),
          linear-gradient(180deg, #03060a 0%, #020408 100%);
        color: var(--text);
        font-family: "IBM Plex Sans", "Segoe UI", sans-serif;
      }}
      main {{
        max-width: 1100px;
        margin: 0 auto;
        padding: 48px 24px 80px;
      }}
      .eyebrow {{
        color: var(--muted);
        font-size: 12px;
        letter-spacing: 0.24em;
        text-transform: uppercase;
      }}
      h1 {{
        margin: 18px 0 0;
        font-size: clamp(2.4rem, 5vw, 4.4rem);
        line-height: 0.98;
      }}
      p {{
        max-width: 62ch;
        color: var(--muted);
        line-height: 1.8;
      }}
      .grid {{
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
        gap: 16px;
        margin-top: 28px;
      }}
      .card {{
        border: 1px solid var(--border);
        background: linear-gradient(180deg, rgba(255,255,255,0.03), rgba(0,0,0,0.16));
        border-radius: 24px;
        padding: 20px;
      }}
      .label {{
        color: var(--muted);
        font-size: 12px;
        text-transform: uppercase;
        letter-spacing: 0.18em;
      }}
      .value {{
        margin-top: 10px;
        font-size: 28px;
      }}
      .mode {{
        display: inline-flex;
        align-items: center;
        gap: 8px;
        margin-top: 18px;
        padding: 8px 12px;
        border-radius: 999px;
        border: 1px solid var(--border);
        background: var(--panel);
        color: var(--accent);
      }}
    </style>
  </head>
  <body>
    <main>
      <div class="eyebrow">Synthetic client workload</div>
      <h1>{headline}</h1>
      <div class="mode">mode: {mode}</div>
      <p>{detail}</p>
      <div class="grid">
        <section class="card">
          <div class="label">Latency posture</div>
          <div class="value">{'Elevated' if mode in ('burst', 'anomaly', 'ai-heavy') else 'Stable'}</div>
        </section>
        <section class="card">
          <div class="label">Traffic mix</div>
          <div class="value">{'Bursty' if mode == 'burst' else 'Targeted' if mode == 'ai-heavy' else 'Mixed'}</div>
        </section>
        <section class="card">
          <div class="label">Risk state</div>
          <div class="value">{'Investigate' if mode == 'anomaly' else 'Watch' if mode == 'burst' else 'Nominal'}</div>
        </section>
      </div>
    </main>
  </body>
</html>"""


def _json_response(mode: str, payload: dict[str, Any], *, anomaly_status: int | None = None) -> JSONResponse:
    if mode == "anomaly" and anomaly_status:
        return JSONResponse(status_code=anomaly_status, content={**payload, "mode": mode})
    return JSONResponse(content={**payload, "mode": mode})


@app.get("/", response_class=HTMLResponse)
def index(x_demo_mode: str = Header(default="baseline")) -> str:
    _sleep_for(x_demo_mode)
    return _render_page(
        "Synthetic storefront",
        "A synthetic workload that behaves like a live customer website.",
        (
            "This target app exists to generate realistic public-page traffic, route-level latency, "
            "recommendation requests, checkout pressure, and operator-visible incidents."
        ),
        x_demo_mode,
    )


@app.get("/product", response_class=HTMLResponse)
def product(x_demo_mode: str = Header(default="baseline")) -> str:
    _sleep_for(x_demo_mode)
    return _render_page(
        "Product detail",
        "Product detail pages simulate catalog exploration and conversion intent.",
        (
            "The generator hits this route to create page-view telemetry that feels closer to a real "
            "commerce or SaaS browsing session."
        ),
        x_demo_mode,
    )


@app.get("/platform", response_class=HTMLResponse)
def platform(x_demo_mode: str = Header(default="baseline")) -> str:
    _sleep_for(x_demo_mode)
    return _render_page(
        "Platform guide",
        "Platform pages simulate deeper evaluation flows and operator research.",
        (
            "Use this route to create slightly slower, higher-engagement browsing traffic that differs "
            "from a lightweight landing-page hit."
        ),
        x_demo_mode,
    )


@app.get("/sdk", response_class=HTMLResponse)
def sdk(x_demo_mode: str = Header(default="baseline")) -> str:
    _sleep_for(x_demo_mode)
    return _render_page(
        "SDK hub",
        "SDK pages simulate technical evaluation and install-intent traffic.",
        (
            "These requests are useful when the dashboard should show a mix of product, docs, and "
            "integration-related route activity."
        ),
        x_demo_mode,
    )


@app.get("/pricing", response_class=HTMLResponse)
def pricing(x_demo_mode: str = Header(default="baseline")) -> str:
    _sleep_for(x_demo_mode)
    return _render_page(
        "Pricing",
        "Pricing traffic simulates commercial evaluation and late-stage buying behavior.",
        (
            "This route helps generate a more varied route mix so the operations and traffic panels do "
            "not flatten into a single endpoint."
        ),
        x_demo_mode,
    )


@app.get("/security", response_class=HTMLResponse)
def security(x_demo_mode: str = Header(default="baseline")) -> str:
    _sleep_for(x_demo_mode)
    return _render_page(
        "Security",
        "Security route activity simulates trust-review traffic from operators and buyers.",
        (
            "The generator can fold this into the route breakdown to make the public-side workload feel "
            "closer to a real site visit pattern."
        ),
        x_demo_mode,
    )


@app.get("/health")
def health(x_demo_mode: str = Header(default="baseline")) -> dict[str, object]:
    _sleep_for(x_demo_mode, api=True)
    return {
        "status": "degraded" if x_demo_mode == "anomaly" else "ok",
        "upstream_health": "degraded" if x_demo_mode == "anomaly" else "healthy",
        "mode": x_demo_mode,
    }


@app.get("/api/search")
def search(
    q: str = Query(default="launch"),
    x_demo_mode: str = Header(default="baseline"),
) -> JSONResponse:
    _sleep_for(x_demo_mode, api=True)
    result_count = (
        random.randint(26, 48)
        if x_demo_mode == "burst"
        else random.randint(6, 16)
        if x_demo_mode == "anomaly"
        else random.randint(10, 24)
    )
    payload = {
        "query": q,
        "result_count": result_count,
        "cache_state": "cold" if x_demo_mode == "anomaly" else "warm",
        "ranking_version": "ranker-v18-watch" if x_demo_mode == "anomaly" else "ranker-v18",
    }
    return _json_response(x_demo_mode, payload)


@app.get("/api/recommendations")
def recommendations(
    segment: str = Query(default="high-intent"),
    x_demo_mode: str = Header(default="baseline"),
) -> JSONResponse:
    _sleep_for(x_demo_mode, api=True)
    payload = {
        "segment": segment,
        "items": 12,
        "experiment_tag": random.choice(["uplift-spring", "creative-v2", "holdout"]),
        "feature_freshness_minutes": random.randint(5, 22),
        "embedding_freshness_minutes": random.randint(10, 42),
    }
    return _json_response(x_demo_mode, payload)


@app.get("/api/personalization")
def personalization(
    segment: str = Query(default="high-intent"),
    x_demo_mode: str = Header(default="baseline"),
) -> JSONResponse:
    _sleep_for(x_demo_mode, api=True)
    payload = {
        "segment": segment,
        "uplift_summary": random.choice(["+3.2% CVR", "+5.8% CTR", "+7.1% basket rate"]),
        "fallback_rate": round(random.uniform(0.02, 0.18), 2),
        "cache_hit_rate": round(random.uniform(0.22, 0.64), 2),
    }
    return _json_response(x_demo_mode, payload)


@app.get("/api/checkout")
def checkout(
    cart_size: int = Query(default=2, ge=1, le=12),
    x_demo_mode: str = Header(default="baseline"),
) -> JSONResponse:
    _sleep_for(x_demo_mode, api=True)
    payload = {
        "cart_size": cart_size,
        "checkout_state": "retrying" if x_demo_mode == "anomaly" else "ready",
        "payment_provider": random.choice(["stripe", "adyen"]),
        "tax_region": random.choice(["IN", "US", "DE"]),
    }
    if x_demo_mode == "anomaly":
        return _json_response(x_demo_mode, payload, anomaly_status=503)
    return _json_response(x_demo_mode, payload)


@app.get("/api/deployments/current")
def deployment_status(x_demo_mode: str = Header(default="baseline")) -> JSONResponse:
    _sleep_for(x_demo_mode, api=True)
    payload = {
        "release": "synthetic-release-2026-03",
        "impact": "error budget pressure increasing" if x_demo_mode == "anomaly" else "within guardrails",
        "status": "degraded" if x_demo_mode == "anomaly" else "healthy",
        "rollback_ready": x_demo_mode != "baseline",
    }
    return _json_response(x_demo_mode, payload)

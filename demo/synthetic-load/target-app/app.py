from __future__ import annotations

import random
import time

from fastapi import FastAPI, Header

app = FastAPI(title="AegisCloud Synthetic Demo Target")


def _sleep_for(mode: str) -> None:
    if mode == "burst":
        time.sleep(random.uniform(0.18, 0.35))
        return
    if mode == "anomaly":
        time.sleep(random.uniform(0.7, 1.4))
        return
    time.sleep(random.uniform(0.05, 0.18))


@app.get("/")
def index(x_demo_mode: str = Header(default="baseline")) -> dict[str, object]:
    _sleep_for(x_demo_mode)
    return {
        "app": "synthetic-storefront",
        "mode": x_demo_mode,
        "status": "ok",
    }


@app.get("/health")
def health(x_demo_mode: str = Header(default="baseline")) -> dict[str, object]:
    _sleep_for(x_demo_mode)
    status = "degraded" if x_demo_mode == "anomaly" else "ok"
    return {
        "status": status,
        "mode": x_demo_mode,
    }


@app.get("/api/search")
def search(q: str = "launch", x_demo_mode: str = Header(default="baseline")) -> dict[str, object]:
    _sleep_for(x_demo_mode)
    response_size = 12 if x_demo_mode == "baseline" else 28 if x_demo_mode == "burst" else 8
    return {
        "query": q,
        "mode": x_demo_mode,
        "result_count": response_size,
        "cache_state": "miss" if x_demo_mode == "anomaly" else "warm",
    }


@app.get("/api/recommendations")
def recommendations(
    segment: str = "high-intent",
    x_demo_mode: str = Header(default="baseline"),
) -> dict[str, object]:
    _sleep_for(x_demo_mode)
    return {
        "segment": segment,
        "mode": x_demo_mode,
        "ranking_version": "ranker-v18" if x_demo_mode != "anomaly" else "ranker-v18-watch",
        "items": 12,
    }

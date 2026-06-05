#!/usr/bin/env python3
"""
Standalone mock FastAPI app demonstrating SQLAlchemy wiring.
This is illustrative; the real repo uses apps/api/app/db/session.py and services/*.models.
Run: python scripts/mock_fastapi_db.py
"""

from fastapi import FastAPI, Depends
from pydantic import BaseModel
from sqlalchemy import create_engine, Column, String, Text
from sqlalchemy.orm import sessionmaker, declarative_base, Session
import os

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./local_dev.db")

engine = create_engine(DATABASE_URL, echo=False, future=True)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False, class_=Session)
Base = declarative_base()

class ActionPlan(Base):
    __tablename__ = "action_plans"
    id = Column(String(36), primary_key=True)
    project_id = Column(String(36), index=True, nullable=False)
    action_type = Column(String(128), nullable=False)
    summary = Column(Text, nullable=True)

Base.metadata.create_all(bind=engine)

app = FastAPI(title="Mock API - DB wiring demo")

class ActionPlanIn(BaseModel):
    id: str
    project_id: str
    action_type: str
    summary: str | None = None


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

@app.post("/plans", status_code=201)
def create_plan(payload: ActionPlanIn, db: Session = Depends(get_db)):
    obj = ActionPlan(**payload.dict())
    db.add(obj)
    db.commit()
    db.refresh(obj)
    return {"ok": True, "id": obj.id}

@app.get("/plans/{project_id}")
def list_plans(project_id: str, db: Session = Depends(get_db)):
    plans = db.query(ActionPlan).filter(ActionPlan.project_id == project_id).all()
    return [{"id": p.id, "action_type": p.action_type, "summary": p.summary} for p in plans]

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8001)

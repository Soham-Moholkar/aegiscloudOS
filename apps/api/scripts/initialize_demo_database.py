"""Initialize the local demo database before starting the API service."""

from __future__ import annotations

from app.db.session import get_session_factory, initialize_database
from services.billing.ml_pipeline import build_finance_ml_pipeline_report
from services.demo.service import ensure_demo_seed_data


def main() -> None:
    initialize_database()
    session_factory = get_session_factory()
    with session_factory() as session:
        contexts = ensure_demo_seed_data(session)
        for context in contexts:
            build_finance_ml_pipeline_report(
                session,
                project_id=context.project_id,
                environment_id=context.environment_id,
                persist=True,
            )
        session.commit()
    print(f"Initialized demo database with {len(contexts)} project context(s).")


if __name__ == "__main__":
    main()

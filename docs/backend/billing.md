# Billing Docs

## Phase 10 foundation

- `cost_records`: raw cost ledger entries scoped to tenant, workspace, project, and environment.
- `savings_baseline_models`: placeholder baseline-model abstraction for counterfactual savings estimates.
- `savings_records`: realized or estimated savings entries tied to a baseline model when available.
- `invoices`: mode-aware invoice headers with subtotal, savings, fee, and due totals.
- `invoice_line_items`: usage, platform fee, ops fee, commission, and savings-credit rows.

## API surface

- `POST /api/v1/billing/cost-records`
- `POST /api/v1/billing/savings-baselines`
- `POST /api/v1/billing/savings-records`
- `POST /api/v1/billing/invoices`
- `GET /api/v1/billing/overview`
- `GET /api/v1/billing/invoices`
- `GET /api/v1/billing/internal-report`

## Notes

- Billing writes are session-authenticated and audited.
- Reporting reads require a secret API key.
- The current fee policy abstraction is intentionally simple and mode-aware so the domain can evolve without rewriting the schema.

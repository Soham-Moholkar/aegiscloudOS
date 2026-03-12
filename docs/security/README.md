# Security Notes

## Current hardening posture

- Public bootstrap and generic session minting are no longer open internet defaults.
- Portal writes and audit export are enforced in the backend through membership-aware permissions.
- Next.js mutating route handlers use same-origin checks plus CSRF tokens.
- The API now applies trusted-host checks, CORS allowlists, request-size limits, and baseline security headers.
- Next.js responses now ship CSP, frame blocking, referrer policy, permission policy, and content-type hardening headers.

## Authentication model

- Demo accounts still exist, but they are isolated to dedicated demo tenant and environment seeds.
- Demo sessions are no longer granted broad write/admin power directly on the session token.
- Role and membership permissions now control portal writes, API key creation, and audit export.
- Generic control-plane sessions remain available only for setup-mode or protected internal flows.

## Production expectations

- Set `AEGISCLOUD_API_SECRET` to a strong secret.
- Keep `AEGISCLOUD_AUTO_CREATE_TABLES=false`.
- Keep `AEGISCLOUD_DOCS_ENABLED=false`.
- Use `AEGISCLOUD_SETUP_MODE=false` unless intentionally performing guarded setup work.
- If setup mode is enabled, require `AEGISCLOUD_SETUP_TOKEN`.
- Configure `AEGISCLOUD_ALLOWED_ORIGINS` and `AEGISCLOUD_TRUSTED_HOSTS` explicitly for the deployed domains.
- Keep demo mode disabled outside dedicated demo environments unless the deployment is intentionally a demo tenant.

## Remaining gaps

- Non-demo signup, password lifecycle, SSO, and admin user management are still pending.
- Worker-driven orchestration execution is still an early boundary and not a full durable queue stack yet.
- Secret rotation, webhook signing, and full connector secret management still need dedicated product phases.

## Verification

- Backend tests cover setup gating, permission enforcement, context rejection, security headers, and demo-account isolation behavior.
- Playwright covers SDK/public headers, CSRF rejection, demo login, key creation, and communication workflows.

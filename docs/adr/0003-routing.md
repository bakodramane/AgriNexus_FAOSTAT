# ADR 0003 — Routing and URL state

- **Status:** Accepted (M0, 10 December 2026)
- **Requirements:** R-ARCH-04, R-UX-02, R-UX-04, R-GATE (integrated workflows, deployment)

## Context

GitHub Pages serves static files with no rewrite rules. History-API routes such as `/AgriNexus_FAOSTAT/trade/BFA` return 404 on refresh unless a `404.html` redirect workaround is added, which the hard rules discourage (no redirects as a substitute for integration) and which breaks for crawlers and some screen-reader flows.

## Decision

- **Hash routing**: `#/<module>/<geo?>?<params>`. Module routes: `overview`, `agriculture`, `food-security`, `trade`, `climate`, `compare`, `profile`, `catalogue`, `build`.
- Global, typed URL state (R-UX-02) is serialised in the hash query with a version parameter `v=1` and the release pin `r=<release_id>`. Unknown or malformed parameters are validated, dropped, and reported in the UI; an unavailable pinned release shows a warning (R-UX-04).
- Vite `base` is configurable: `/` locally and `/AgriNexus_FAOSTAT/` for Pages, via an environment variable read at build time.
- Back and forward navigate between committed states (selection changes), not between transient camera moves.

## Consequences

- Deep links and refresh work on Pages with no server configuration.
- URLs are slightly less tidy. Clean URLs can be revisited by ADR if hosting changes (an owner checkpoint).
- Upstream deep links (for example AgriWorld query strings) are mapped by a documented translation table if the owner later approves redirects from old sites.

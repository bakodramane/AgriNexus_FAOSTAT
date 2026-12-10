# ADR 0001 — Application and pipeline stack

- **Status:** Accepted (M0, 10 December 2026)
- **Requirements:** R-ARCH-01, R-ARCH-02, R-ARCH-03, R-GOAL-04
- **Evidence:** `docs/audit/*.md`, `docs/UPSTREAM_AUDIT.md`

## Context

AgriNexus merges four upstream apps into one static application. Three upstreams (AgriWorld, Zero Hunger Explorer, AgriClimate Explorer) already use React 19, MapLibre GL JS, and ECharts 6 (*verified* in their `package.json` files, see audit notes). Food Trade Navigator is vanilla TypeScript with d3-geo. Tool versions diverge across the four (Vite 6–8, Vitest 3–5, TypeScript 5.8–6.0, Node 22–24, Python 3.12–3.13).

## Decision

**Frontend:** Node 24 LTS, npm, one `package.json` and lockfile; Vite 8, React 19, TypeScript in strict mode; MapLibre GL JS for maps; d3-geo for the SVG fallback and trade-flow arcs; ECharts 6 imported through `echarts/core` for tree shaking; Zustand for state; i18next with typed EN/FR dictionaries. Tests: Vitest with Testing Library, Playwright with axe-core. ESLint enforces module boundaries (`src/core` has no React or DOM imports; features never import each other).

**Pipeline:** Python 3.12 managed by `uv` (`pipeline/pyproject.toml`, `uv.lock`); polars, DuckDB, pyarrow, jsonschema, httpx, pytest, and ruff.

**Repository shape:** a single npm package. Workspaces only by a later ADR, when a package needs independent publishing.

## Consequences

- Upstream React components port with modest changes; Food Trade Navigator's pure TypeScript logic ports with its tests, and its UI is rebuilt in React.
- Upstream tests move to one Vitest and pytest version; expect small API adjustments (Vitest 3→current, pandas→polars in the Zero Hunger pipeline).
- One chart library: a second heavy library needs an ADR with measured size (R-ARCH-03).
- The M0 build sandbox runs Node 22.23 and Python 3.13; `uv` can provide 3.12. CI pins Node 24 via `actions/setup-node`. Recorded under owner actions in `docs/PROJECT_STATUS.md`.

## Alternatives considered

- npm workspaces per theme: rejected for now; adds release and tooling overhead without an independent-publishing need.
- Keeping pandas: rejected; polars and DuckDB already power AgriWorld and handle the combined fact volume faster with lower memory.

# Review notes: AgriNexus master prompt v1 → v2

## Verdict

The original prompt is strong on statistical guardrails, provenance, privacy, and honesty about evidence. Those are kept almost intact. Its main weaknesses for an autonomous coding agent were size (one 48 KB block loaded every session), open-ended decisions that invite long deliberation, an unbounded P0 scope with no reachable "done", and missing operational detail for a Claude Code environment.

## What the package contains

| File | Purpose | Where it goes in the repo |
|---|---|---|
| `CLAUDE.md` | Lean rules Claude Code loads automatically every session: protocol, priority order, hard rules, owner checkpoints, stack, layout, commands | Repository root |
| `docs/agent/BUILD_BRIEF.md` | The full specification, restructured with stable requirement IDs and milestones | `docs/agent/` |
| `docs/agent/SESSION_PROMPTS.md` | Paste-ready prompts: kick-off, milestone session, close-out, independent review | `docs/agent/` |

## Main improvements

1. **Split into always-loaded rules and on-demand spec.** Claude Code reads `CLAUDE.md` automatically; the brief is read by section. This keeps context free for code across many sessions.
2. **Grounded in the real repositories.** Inspection of the four upstreams on 10 December 2026 showed three already share React 19, MapLibre 6, and ECharts 6, while Food Trade Navigator is vanilla TypeScript with d3-geo. Tool versions diverge (Vite 6–8, Vitest 3–5, Node 22–24, Python 3.12–3.13), and data release strategies differ. The brief now records these facts and their consequences.
3. **Decisive defaults.** Stack, routing (hash), repository shape (single package with enforced boundaries instead of workspaces), and pipeline tooling (`uv`, polars, DuckDB) are fixed, with ADRs required to deviate.
4. **Release storage decided.** Release data is kept out of Git and stored as GitHub Release assets, which also preserves past source vintages for rollback and reproducibility.
5. **Milestones with exit criteria.** Phases became M0–M7, each with concrete exit evidence and a thin real vertical slice (QCL cereal production) in M1.
6. **Requirement IDs** (`R-DATA-08`, `R-STAT-02`, and so on) so plans, commits, tests, and the parity matrix can be traced.
7. **Explicit priority order** for conflicting rules, and a single list of owner checkpoints where the agent must stop that line of work.
8. **Session protocol and status file** so a new session can resume from `docs/PROJECT_STATUS.md` without re-deriving context.
9. **Parallel subagents for the audit** (one per upstream), writing findings to disk.
10. **Build environment section**: network allowlist (including the source hosts the upstream pipelines actually call), setup script, and repository access.
11. **Updated facts**: the repository already exists with an Apache-2.0 licence and README; AgriCensus Explorer is private; GitHub Pages cannot set CSP headers, so a meta policy is specified with its limits.
12. **Calmer, prioritised tone.** Repeated "never" statements were consolidated into hard rules plus the requirement text; recent Claude models follow plain instructions closely and over-apply emphatic ones.
13. **Small additions**: French typography and number formatting tests, `pip-audit`/`npm audit`, a `docs/PERFORMANCE.md` record, and an independent-review prompt.

## Owner decisions worth confirming

- The developer credit line (the brief uses "Dramane (GitHub `bakodramane`)" as a placeholder).
- Hash routing and the single-package layout, if you had a preference for clean URLs or workspaces.
- Node 24 and Python 3.12 as pinned versions.
- Whether to allow scheduled data refreshes or keep them manual only.

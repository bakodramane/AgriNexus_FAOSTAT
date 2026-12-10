# Session prompts for Claude Code (Opus 5.5)

Paste one of these to start a session. Each assumes `CLAUDE.md` and `docs/agent/BUILD_BRIEF.md` are in the repository. Use high effort for M0 and architecture work; default effort is fine for routine porting once patterns exist.

---

## Kick-off (first session only)

```
You are building AgriNexus in this repository (bakodramane/AgriNexus_FAOSTAT).
Read CLAUDE.md, then sections 0–4 and 11–12 of docs/agent/BUILD_BRIEF.md.

Start milestone M0 (audit and decisions):
1. Clone the four upstream repositories read-only (AgriWorld, Zero-Hunger-Explorer,
   Food-Trade-Navigator, AgriClimate-Explorer) and record their default-branch SHAs.
2. Launch four read-only subagents in parallel, one per upstream. Each writes
   docs/audit/<repo>.md covering: features (with file paths), series and domains,
   pipeline steps, tests and whether they pass, dependencies, data rights, and
   reusable logic. Each claim is marked verified or assumed.
3. From those notes, write the M0 exit documents listed in BUILD_BRIEF section 11,
   plus ADRs for stack, release storage, and routing.
4. Create docs/PROJECT_STATUS.md with the M1 task list and any owner actions.
5. Open one PR for M0. Do not start M1 code in this PR.

Before step 3, show me a one-page summary of surprises: anything in the upstream code
that contradicts the brief, any data-rights blocker, and any feature you propose to
exclude. Then continue without waiting unless something is an owner checkpoint.
```

---

## Milestone session (M1 onwards)

```
Continue AgriNexus. Read CLAUDE.md and docs/PROJECT_STATUS.md.
Take the next open task in milestone <Mx>. Read only the BUILD_BRIEF sections its
requirement IDs point to.

Plan first: list files to touch, tests to add, and the acceptance criteria with
requirement IDs. Then implement, run the relevant checks, update
docs/PROJECT_STATUS.md and docs/FEATURE_PARITY.md, and open a focused PR.

If the task turns out larger than one PR, split it in the status file and finish the
first part properly. Do not leave stubs that pretend to work.
```

---

## Milestone close-out

```
Close milestone <Mx>. Check every exit criterion in BUILD_BRIEF section 11 and the
relevant gates in section 12 against real evidence (commands, outputs, screenshots
from this build). Write the section 13 report into docs/PROJECT_STATUS.md and the PR
description. List anything unverified or blocked plainly, and propose the first
three tasks of the next milestone.
```

---

## Independent review (run in a fresh session)

```
Review the open PR for AgriNexus as a sceptical statistician and accessibility
reviewer. Do not edit code. Check: provenance labels, flags and censored values,
period alignment, double counting, trade direction, unit handling, EN/FR parity,
keyboard access, and whether tests actually exercise the claims in the PR
description. Report findings with file and line references, ordered by severity.
```

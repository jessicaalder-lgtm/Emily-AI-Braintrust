---
name: onboarding
description: Guided tour of a complex project for a new contributor — works for software codebases, game-design repos, infrastructure projects, research projects, and other structured work. Maps structure, entry points, a traced end-to-end path, domain vocabulary, dev loop, and known hazards to produce a working mental model, not a documentation dump. Use when the user explicitly says "onboard me to this project", "walk me through this codebase", "use the onboarding skill", or is producing an onboarding brief for someone else. Not for answering a single question about one file — this is a 2–4 page structured brief.
disable-model-invocation: true
---

# Onboarding — Building a Mental Model of an Unfamiliar Project

Guide the user through understanding an unfamiliar project well enough to make their first useful contribution. Works for any complex project: software codebase, game-design repo, infrastructure repo, documentation or research project.

The goal is a **working mental model**, not a comprehensive catalog. A new contributor doesn't need to know everything; they need to know where things live, how to run the project, the vocabulary, and enough context to follow one real path through the system end-to-end.

---

## Phase 1 — Framing

Ask:

> What is this project, from the user's or consumer's point of view? What does it do, for whom?

Then:

> What's the near-term goal you're onboarding for — contributing a feature, fixing bugs, reviewing others' work, writing docs, or just understanding?

The answers shape depth of coverage:

- **Feature contributor** — needs domain model + one end-to-end path + local dev loop + testing.
- **Bug fixer** — needs debugging tools + logging + how to reproduce issues locally.
- **Reviewer** — needs architectural overview + conventions + where the hazards are.
- **Just understanding** — high-level structure, no deep dive.

Confirm framing back in one sentence before proceeding.

---

## Phase 2 — Survey the Top-Level Structure

Look at the project root. Summarize what each top-level directory or major section appears to be for. Flag what you're not sure about — guesses become misinformation.

For software projects:

- Source directories — `src/`, `lib/`, `app/`, `packages/` (monorepo).
- Tests — location and layer(s).
- Docs — `README`, `docs/`, in-code docs, design docs.
- Config — `.github/`, CI, build, linting, formatting.
- Tooling — scripts, dev-only utilities.
- Build artifacts (usually gitignored, but helpful to know where they land).

For game-design or other non-code projects, substitute:

- Asset directories — art, audio, models, shaders.
- Narrative / lore — world-building documents, character sheets, timelines.
- Mechanics documentation — rules, systems, balance tables.
- Version-controlled design docs, RFCs, decision logs.
- Exported builds / published artifacts.
- Playtest notes, research findings.

Read the `README` and any `CONTRIBUTING` / `AGENTS.md` / `CLAUDE.md` at the root. These are the highest-signal-per-minute files in the repo. If they don't exist, note the gap — an onboarding that has to reconstruct this from scratch is a sign the project has a contributor-experience problem worth surfacing.

Produce a short structural map. Keep it to bullet points; this is scaffolding, not documentation.

---

## Phase 3 — Find the Entry Points

Every project has one or more entry points — the places where "something starts."

- **Web app**: the server bootstrap, HTTP route registration, frontend `main`.
- **CLI**: the command dispatcher.
- **Library**: the public API surface (often `index.*` or `lib.*`).
- **Game**: the main loop, scene initialization, core system registration.
- **Design repo**: the canonical overview doc and the live spec files.
- **Research project**: the top-level experiment runner, the results notebook.

List the top 3–5 entry points with one sentence each describing what they do. This is the set of files a new contributor will return to constantly.

---

## Phase 4 — Trace One Key Path End-to-End

Pick **one** representative user-facing behavior — the most common or most central operation the system performs. Trace it all the way through:

- **Web app**: HTTP request → routing → handler → domain logic → persistence → response.
- **CLI**: command parsing → dispatch → operation → output.
- **Game**: input event → system that handles it → state change → rendering effect.
- **Design repo**: a lore / mechanic claim → where it's authoritative → where it's referenced → how a change propagates.
- **Research project**: a raw data input → preprocessing → model / analysis → reported result.

Follow the actual code or files, reading enough to understand the handoff at each step. Surface:

- The names at each layer (these are the vocabulary for the next phase).
- The file locations.
- The significant abstractions (middleware, interceptors, event bus, DI container, scene graph).

Write this up as a numbered trace. One path traced end-to-end is worth more than ten paths surveyed superficially — this phase does more for the mental model than any other.

---

## Phase 5 — Domain Vocabulary

Every project has its own vocabulary. Misunderstanding a word produces cascading misunderstandings in every file that uses it.

From the trace in Phase 4 and from READMEs / design docs, collect the 5–15 terms that appear constantly and don't mean exactly what they mean in general usage. For each:

- Term.
- What it means **in this project** (not the general-industry definition, if they differ).
- Where it's defined, if there's a canonical location.

Examples of terms that often mean something specific:

- "experiment," "project," "trace," "span," "run" — overloaded across tools.
- "entity," "aggregate," "resource" — vary by project.
- Game-specific: "scene," "entity," "component," "system," "world," "level" — meanings differ across engines and within the same engine's ecosystem.
- Project-specific jargon only defined by usage.

This glossary is high-leverage and cheap to build. Keep it a living document — every time a new contributor asks "what does X mean in this project?" the answer should end up here.

---

## Phase 6 — The Local Development Loop

How does a contributor make a change and see it work?

For software:

- **Setup.** Dependencies, credentials, services, environment variables. What's required vs. optional?
- **Run.** Command to start the project locally. Time-to-first-view.
- **Iterate.** Hot reload, watchers, how fast the feedback loop is.
- **Test.** Command to run tests; typical runtime; how to run a single test.
- **Lint / type check.** What must pass before committing.
- **Submit.** Branching conventions, commit style, PR expectations.

For non-code projects, substitute the equivalent:

- How to preview a change (run the game build, render the doc, regenerate the asset).
- How to validate (schema check, lint, reference check, playtest protocol).
- How to propose a change (branch, review process, approvers).

If any step is broken or underdocumented, that's the single highest-value thing to fix — a broken setup step silently burns every new contributor's first hour.

---

## Phase 7 — Hazards and Non-Obvious Things

Surface things that would trip up a new contributor. These often aren't documented because the existing team has internalized them.

- Modules / areas known to be fragile.
- Conventions enforced by convention, not by tooling.
- "Here be dragons" — migrations, legacy paths, vendor quirks, balance-sensitive game systems.
- Things that look reasonable to change but are load-bearing for reasons that aren't obvious.
- Parts of the project that are actively evolving vs. stable.

This phase is often the single most valuable one for a new contributor, and the one most project docs skip entirely. If you're onboarding yourself with no human to ask, look for:

- Files with the most recent churn.
- Areas with disproportionate test coverage (usually = history of bugs).
- Large `TODO` / `FIXME` / `XXX` clusters.
- Cross-references in postmortem / incident / retrospective docs.
- In game / design projects: entries in a change log about "rebalance," "revert," or "emergency" fixes.

---

## Phase 8 — First Contribution

Suggest a small, low-risk first task that lets the new contributor exercise the full loop: change → test → run → submit. Good candidates:

- A small bug fix with an existing regression test.
- A documentation gap you noticed during onboarding.
- A missing test for existing behavior.
- A small feature with clear scope and a recent design doc.

For design / research / game projects:

- Fixing a documented inconsistency between two design docs.
- Adding a missing reference link.
- A low-risk balance or copy change with clear ownership.

Avoid as first contributions:

- Cross-cutting refactors.
- Areas flagged as hazards.
- Changes that require understanding infrastructure the contributor hasn't set up yet.

If the user is onboarding someone else, recommending the first contribution is part of the handoff. If onboarding themselves, pick the smallest useful change and run through it — the point is to prove the loop works, not to ship something impressive.

---

## Output format

A short onboarding brief — not a book — containing:

1. One-paragraph project framing.
2. Structural map (bulleted).
3. Top 3–5 entry points.
4. One traced end-to-end path.
5. Domain glossary (5–15 terms).
6. Dev loop cheatsheet.
7. Known hazards.
8. Suggested first contribution.

Total length: 2–4 pages. If it's longer, it will not be read; if it's shorter, it's probably missing the traced path or the glossary, which are the two most valuable sections.

---

## Tone and Style

- Teach the mental model, not the exhaustive detail. A confident "here are the five things you'll return to daily" beats a nervous list of every file.
- Flag uncertainty explicitly. An onboarding brief that guesses wrong is worse than one that says "I'm not sure about this area."
- For non-code projects (game design, docs, research), substitute equivalents at each phase — the skill is not software-specific. The structure of understanding is the same: what's where, how things connect, what to call things, how to change them, what to avoid.

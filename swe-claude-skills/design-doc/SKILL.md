---
name: design-doc
description: Interactive walkthrough that produces a technical design document for a non-trivial feature or change. Forces articulation of problem, constraints, at least two options, chosen approach, risks, and rollback before any code is written. Use when the user explicitly says "let's design X before building", "I need an RFC / design doc for Y", "walk me through the approach for Z", or is about to start work on something big enough to warrant review-before-code. Pairs with the spec-decompose skill (design-doc decides what to build; spec-decompose decides how to ship it).
disable-model-invocation: true
---

# Design Doc — Thinking Before Building

Guide the user through producing a short technical design document for a non-trivial change. The purpose is not a document for its own sake — it is the **30 minutes of thinking that saves 30 hours of rewriting**, plus an artifact reviewers can disagree with before code is written.

See [methodology.md](methodology.md) for the deeper reasoning behind each section, heuristics, anti-patterns, and the handoff to the `spec-decompose` skill.

**Relationship to `spec-decompose`**: design-doc decides *what to build and why*; spec-decompose decides *how to ship it in reviewable increments*. The output of an approved design-doc is the input to spec-decompose. Do not slice work that is not yet settled.

---

## When to use this skill

Use for:

- New features beyond a single PR's scope.
- Architectural changes touching multiple modules.
- Anything load-bearing, user-facing, hard to reverse, or likely to be debated.

Do **not** use for:

- One-PR bug fixes.
- Local refactors (use the `refactor` skill).
- Prototypes where the goal is to learn, not ship.

---

## Phase 1 — Problem & Context

Ask:

> What problem are we solving, for whom, and what makes the status quo unacceptable?

Capture:

- **Problem** — one or two sentences, phrased as a user or system problem, not a solution.
- **Why now** — what forces this to be done in this cycle.
- **Success criteria** — what observable outcome means this worked. Not "we shipped X" — "users can do Y under Z conditions."

Anti-pattern to catch: a "problem" that is actually a solution in disguise ("we need to add a Redis cache"). Push back — what's the user-facing or system-level problem that makes a cache necessary?

---

## Phase 2 — Constraints

List the constraints the design must respect:

- **Hard constraints** — things that cannot change (existing contracts, regulatory requirements, platforms supported).
- **Soft constraints** — preferences with cost (backward compatibility, performance targets, team size).
- **Non-goals** — what is explicitly out of scope. As important as the goals; it bounds discussion.

---

## Phase 3 — Options Considered (at Least Two)

The most common design-doc failure is presenting a single approach as if no alternative was ever considered. Force at least two, even if one is clearly worse — the contrast illuminates the chosen approach.

For each option, capture:

- One-paragraph description.
- Pros (strong ones, not padding).
- Cons (honest ones).
- Rough cost / effort.
- Reversibility — how hard to unwind if this turns out wrong.

A useful third option: **"do nothing / extend the existing mechanism"**. If the codebase already solves 80% of this problem, the answer may be "extend what's there," not "build something new." See the `integration` skill for when to integrate vs. extend.

---

## Phase 4 — Chosen Approach

Which option, and why. Be specific about the trade-off — what you're giving up, not just what you're gaining.

Describe the design at the level needed for reviewers to disagree:

- Key interfaces / contracts.
- Data model changes (schema, migrations).
- Sequence of operations for the main path.
- Where it lives in the codebase.

Include a diagram if the structure is non-obvious — ASCII sequence diagrams, a Mermaid flowchart, or a sketch of the module layout. Diagrams catch reviewer disagreement faster than prose.

---

## Phase 5 — Risks & Rollback

For each of the top risks (aim for 3–5, not an exhaustive list):

- What could go wrong.
- Detection — how we'd know.
- Mitigation or response plan.

Rollback plan specifically:

- Can this be disabled without a revert? (Feature flag, config.)
- Is there any step that is irreversible (data migration, public API change)? Call it out.

If the design is entirely reversible, say so — that's useful context.

---

## Phase 6 — Test & Validation Plan

How will you know the implementation is correct in dev, staging, and production?

**Use TDD as a design stress-test.** For each success criterion from Phase 1, name the test — or the shape of the test — that would verify it. Not full test code; test names plus the observable assertion. *If you can't name the test for a success criterion, the criterion is too abstract and the design will be hard to validate.* This is the same discipline as implementation-level TDD, one abstraction up. Use the `tdd` skill in **design mode** (its Phase 3 and Phase 4) to work through the test list; the red-green-refactor implementation phases don't apply here.

Capture in the doc:

- **Named tests / behaviors** that prove each success criterion (behavior level, not function level).
- Test layers expected (unit / integration / e2e).
- Manual verification steps for user-visible behavior.
- Production signals — metrics, logs, alerts to watch during and after rollout.

---

## Phase 7 — Open Questions

Anything the design does not resolve. Label each with:

- Who owns answering it.
- Whether it blocks approval, or can be resolved during implementation.

Open questions are a feature, not a bug. A design doc without any means the author hasn't thought hard enough.

---

## Phase 8 — Review & Handoff

Share the doc with reviewers. Capture feedback inline or as a changelog at the bottom. Revise until the design is approved or explicitly rejected.

**Handoff**: once the design is approved, the natural next step is to decompose it into shippable increments. Switch to the `spec-decompose` skill, which takes the approved design and produces a sequence of PR-sized slices.

Stay in `design-doc` (don't switch) if during decomposition:

- The slicing exposes an unresolved architectural question.
- Reviewers are disagreeing about the approach, not the delivery.
- A proposed slice would lock in a design choice that hasn't been justified.

See [methodology.md](methodology.md) for the full decision table on when to switch.

---

## Output format

Produce the doc in whatever format the team uses (Markdown in the repo, shared doc, issue description). If unsure, write it as a single Markdown file under `docs/designs/` or wherever the team keeps them.

Default structure:

```markdown
# <Title>

## Problem & Context
## Constraints
## Non-goals
## Options considered
## Chosen approach
## Risks & rollback
## Test & validation plan
## Open questions
```

Keep it short — aim for 1–3 pages. A design doc long enough to be tedious will not be read.

---

## Tone and Style

- Work through one phase at a time. The thinking matters more than the writing.
- Push back on solutions-disguised-as-problems and single-option analyses.
- Encourage the user to cut sections that don't add information — this is a thinking tool, not a template-filling exercise.

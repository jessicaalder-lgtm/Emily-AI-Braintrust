---
name: spec-decompose
description: Interactive walkthrough that slices an approved design into a sequence of PR-sized, independently-shippable increments. Use when the user explicitly says "break this feature into PRs", "plan the rollout of X", "how should we slice Y", "walk me through the delivery plan for Z", or has an approved design and needs to plan delivery. Pairs with the design-doc skill (use design-doc first if architecture is still in debate). Not for 3-obvious-stages plans — reserve for non-trivial slicing with 4+ stages, cross-team dependencies, or risky migrations.
disable-model-invocation: true
---

# Spec Decompose — From Approved Design to Shippable PRs

Guide the user through breaking an approved design into a sequence of pull-request-sized slices. The goal: each slice is small enough to review carefully, shippable on its own without breaking anything, and ordered so value lands as early as possible.

See [methodology.md](methodology.md) for the deeper heuristics on slicing patterns, sequencing, anti-patterns, and the handoff with `design-doc`.

**Relationship to `design-doc`**: design-doc settles *what to build*; spec-decompose settles *how to ship it*. If the architectural approach is still in debate, stop and use the `design-doc` skill first — decomposing an unsettled design produces slices that dissolve under review.

---

## Phase 0 — Check the Input

Ask:

> Is there an approved design doc, approved ticket, or equivalent written artifact describing the feature? If not, what's the source of truth for scope?

If the design isn't settled, stop. Point the user at the `design-doc` skill and return once the approach is approved. Decomposing a shifting target wastes effort.

Briefly restate the target feature in your own words and confirm before slicing.

---

## Phase 1 — Identify the Critical Path

The critical path is the shortest sequence of changes that produces user-observable value. Everything else — polish, edge cases, second-order features — comes after.

Ask:

> What's the thinnest version of this feature that is actually useful to someone? If we shipped only that and nothing else, would it be worth deploying?

If the answer is "no, it needs all of X, Y, Z to be useful," drill into whether that's really true or whether the team has merged "shippable" with "complete." Useful slices are almost always thinner than the author's first instinct.

---

## Phase 2 — Propose a Slice Sequence

Decompose the feature into a sequence of slices. A good slice:

- Is **independently shippable** — merging it does not break anything, even if no subsequent slice lands.
- Is **independently reviewable** — a reviewer can evaluate it without loading the entire plan into their head.
- Is **small** — aim for < ~300 lines of diff excluding generated code and large fixtures. Smaller is better.
- Has a **clear purpose** — a one-line commit message describes it.
- Does **not require a future slice** to be "correct" — it stands on its own.

See [methodology.md](methodology.md) for detailed slicing patterns (flag, strangler, shadow-write, expand-contract). The one-line summary of the most common pattern:

1. **Foundation** — types, interfaces, config keys, feature flag (off). No behavior change.
2. **Internal implementation** — the logic behind the flag. Unit-testable. Still not user-visible.
3. **Wire-up** — connect the implementation to the entry point (API, UI, job). Flag still off in prod.
4. **Enablement** — flip the flag in dev / staging / prod.
5. **Migration** — move existing data / callers to the new path.
6. **Cleanup** — remove the old path and the flag.

Order matters: a slice depends only on prior slices, never on future ones. If slice B requires slice A, B cannot ship standalone until A has merged.

---

## Phase 3 — Validate Each Slice

For each slice, verify:

- **Ships alone** — if the rest of the plan is cancelled after this slice merges, the codebase is in a consistent state. No dangling types. No dead code waiting for a caller.
- **Has a named failing test** — name the test (or test behaviors) that would fail before the slice ships and pass after. This is TDD applied at the slice level: the failing test is the contract for "slice is done." *If you can't name the test, the slice boundary is wrong* — the slice either doesn't produce an observable change, or it's entangled with a future slice. Foundation slices may only have compile-time or type-level tests; that's fine, but say so explicitly. Use the `tdd` skill in **decomposition mode** for layer selection; see the [methodology](methodology.md) for the test-story shape per slicing pattern.
- **Is under the size threshold** — if a slice is 800 lines, split it further; reviewers stop being careful past ~300 lines.
- **Has a clear title and one-line description** — write these now; they become the PR titles.

If you can't articulate the failing test for a slice or why it ships alone, the slice is wrong. Merge it with a neighbor or split it differently.

---

## Phase 4 — Sequence and Surface Risks

Order the slices. Rules of thumb:

- **Riskiest first, when feasible.** The long-tail uncertainty of a feature lives in 1–2 hard parts; tackle those before investing in everything that sits on top.
- **User-visible value early.** Once the foundation is in, prefer slices that turn on real behavior over slices that perfect the abstraction.
- **Migrations late.** Move callers after the new path is proven; remove the old path last.

For each slice, surface:

- Dependencies on other slices.
- External dependencies (another team's work, infra changes, vendor decisions).
- Rollback story if this specific slice causes a problem.

---

## Phase 5 — Check for Architectural Gaps

This is the moment to flow back to `design-doc` if slicing exposed a gap.

If any of these are true, stop decomposing and return to the design doc:

- A slice would lock in a design choice that wasn't justified in the design doc.
- The slicing only works if you introduce a new component that isn't in the design.
- The right ordering depends on a technical decision the design doc deferred.

Do not bridge a design gap with an "intermediate" slice. The slice will carry the unresolved decision, and reviewers will litigate it under the wrong heading. Add the missing piece to the design, get it re-reviewed, then resume decomposition.

---

## Phase 6 — Write Up the Plan

Produce a short plan listing each slice with:

- Number and short title.
- One-line description.
- Key files / modules touched.
- Test approach.
- Dependencies on prior slices.

Example:

```markdown
## Slice 1 — Add `AuditEvent` type and schema migration
- Introduces the new type and `audit_events` table. No callers.
- Tests: schema migration test; type-level compile check.
- Depends on: nothing.
- Ships alone: yes — dead table until slice 3 writes to it, harmless.

## Slice 2 — Emit events from write paths, behind `audit_enabled` flag (default off)
- Writes to `audit_events` from the three entry points identified in the design.
- Tests: integration test with flag on; confirm no writes with flag off.
- Depends on: Slice 1.
- Ships alone: yes — flag off in prod, zero behavior change.

...
```

Keep the plan short. It is a delivery schedule, not a second design doc. If it's getting long, the feature is probably too large for one decomposition — split at a natural seam and decompose each half.

---

## Phase 7 — Handoff

Once the plan is agreed:

- Create tickets / subtasks for each slice if the team uses an issue tracker.
- Start with slice 1. Use the `tdd` skill for implementation if behavior is new, or the `refactor` skill if the slice is purely structural.
- Use `pr-prep` before requesting review on each slice.

If during implementation a slice turns out to be wrong (the boundary was in the wrong place, a dependency was missed), return to this skill and re-decompose the remainder. Do not force-fit a wrong decomposition; that's how 300-line slices grow into 1500-line slices.

---

## Tone and Style

- Push back on slices that can't ship alone. "Sequential PRs that only work together" are a single PR in disguise.
- Push back on premature polish — slice 1 should not be "perfect the abstraction," it should be "enable the first useful thing."
- Size discipline matters. If you can't make a slice < ~300 lines, name that as a risk and look for a seam.
- If slicing keeps pulling you back toward design questions, stop and use the `design-doc` skill — decomposition is the wrong tool for unresolved architecture.

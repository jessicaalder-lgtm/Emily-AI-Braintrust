# Spec-Decompose Methodology

Deeper reference for the `spec-decompose` skill. The `SKILL.md` file is the conversational walkthrough; this file explains the underlying heuristics, common failure modes, and the handoff with `design-doc`.

---

## Why decomposition matters

Three concrete costs of poorly-decomposed work:

1. **Reviewers stop being careful past ~300 lines of diff.** A 1500-line PR gets a different quality of review than five 300-line PRs — not better, different: shallower, more pattern-matching, fewer correctness concerns caught.
2. **Large PRs block for longer.** Each additional reviewer comment on a large PR can require days to address; the PR ages, rebases, diverges.
3. **Bisectable history is bisectable debugging.** When something breaks three months later, `git bisect` on 20 small commits points to the exact change in minutes. `git bisect` on 5 mega-merges points to a haystack.

The goal of decomposition is not neatness; it is reducing the cost of being wrong.

---

## What makes a good slice

A good slice satisfies all three:

1. **Shippable alone.** Merging this slice and then abandoning the project leaves the system in a consistent state. No dangling types, no dead tables with constraints, no features half-wired.
2. **Reviewable alone.** A reviewer does not need to read future slices to evaluate this one. The motivation is visible from the diff + PR description.
3. **Testable alone.** The slice has a defensible test story, even if that story is "pure types, covered by compile-time checks."

If any one of these fails, the slice is wrong. Fix the decomposition, not the slice.

---

## Slicing patterns

### The flag pattern (most features)

1. Foundation (types, schema, config keys, feature flag off).
2. Implementation behind the flag.
3. Wire-up — entry points call into the implementation when flag is on.
4. Staging / canary enablement.
5. Full enablement.
6. Old-path removal + flag cleanup.

This pattern turns "big feature" into 4–6 safe, incremental deploys. Each step's blast radius is small. The cost is the flag itself plus the cleanup step; worth it almost always.

### The strangler pattern (replacing an existing system)

1. Introduce the new system next to the old.
2. Route a small fraction of traffic / callers to the new system.
3. Expand the fraction as confidence grows.
4. Cut over fully.
5. Remove the old system.

Useful when the change is "same capability, different implementation" — e.g., replacing a legacy service, moving to a new library.

### The shadow-write pattern (data migrations)

1. Write to both old and new stores.
2. Backfill the new store.
3. Verify parity (sampled comparison in prod, or a dedicated check).
4. Flip reads to the new store.
5. Stop writing to the old store.
6. Drop the old store.

Each step is reversible up to step 5. Non-trivially, step 3 — parity verification — is often skipped and is where data migrations silently corrupt things.

### The expand-contract pattern (breaking interface changes)

1. Expand the interface: add the new shape alongside the old.
2. Migrate callers one by one.
3. Contract: remove the old shape once no callers use it.

The alternative — one big breaking change — is almost always a mistake in a codebase with more than a handful of callers.

---

## Test story per slicing pattern

TDD applied at the slice level: each slice should have a named failing test that proves it's done. (See the `tdd` skill, decomposition mode.) The test shape usually follows the pattern. Use these as starting templates; the specifics depend on the feature.

**Flag pattern**

| # | Slice | Test story |
|---|---|---|
| 1 | Foundation (types, schema, flag off) | Compile/type checks; schema migration test. |
| 2 | Implementation behind flag | Unit tests for the logic (flag forced on in the harness). |
| 3 | Wire-up | Integration test with flag on; assertion that nothing changes with flag off. |
| 4 | Canary / staging enablement | Smoke test in the target environment. |
| 5 | Full enablement | No new test code — the staging smoke test now runs in prod. |
| 6 | Cleanup (remove old path, remove flag) | Old-path tests deleted; new-path tests remain and cover the full surface. |

**Strangler pattern**

| # | Slice | Test story |
|---|---|---|
| 1 | New system alongside old | Unit tests for the new system; old tests untouched. |
| 2 | Route a small fraction | Traffic-fraction test: given N requests, ~P% hit the new path. |
| 3 | Expand the fraction | Same test; the fraction grows. |
| 4 | Cut over | Sampled parity test between old and new outputs. |
| 5 | Remove old | Old tests deleted; new tests now cover the full surface. |

**Shadow-write pattern**

| # | Slice | Test story |
|---|---|---|
| 1 | Dual-write | Write-path tests confirming both stores receive the write. |
| 2 | Backfill | Completeness test: every old-store row has a corresponding new-store row. |
| 3 | Parity verification | Equality / diff test between the two stores, sampled. |
| 4 | Flip reads | Read-path tests now target the new store. |
| 5 | Stop dual-write | Negative test: confirm no writes hit the old store. |
| 6 | Drop old store | Schema migration test. |

**Expand-contract pattern**

| # | Slice | Test story |
|---|---|---|
| 1 | Expand the interface | Tests for both the old shape and the new shape. |
| 2 | Migrate callers | Per-caller tests updated, one at a time. |
| 3 | Contract | Old-shape tests removed; confirm no callers of the old shape remain. |

If a slice doesn't fit any of these shapes, the slice isn't automatically wrong — but you need to name the test story explicitly. "Foundation" or "cleanup" slices with no meaningful test beyond compilation are fine if declared as such. A slice that *should* produce observable behavior but can't name a test is the red flag: the boundary is wrong.

---

## Sequencing heuristics

- **Hard parts first.** The 80/20 of uncertainty is usually concentrated in 1–2 slices. Do them early; bail cheap if they don't work. Slice ordering that saves the hard part for last hides risk.
- **Value early.** Once foundations are in, prefer slices that turn on real behavior over slices that perfect internal abstractions. An abstraction that never sees real load will be wrong in ways you can't predict.
- **Cleanup last.** Removing the old path and the flag is the last slice, not the first. Prematurely removing the escape hatch is how recoverable situations become unrecoverable.
- **Independent slices in parallel.** If two slices have no dependency between them, they can progress in parallel with different authors. Call this out.

---

## Anti-patterns

- **Sequential PRs that only work together.** If slice B breaks trunk unless slice A has already landed, it's not independently shippable. That's one PR wearing a hat.
- **The "refactor then add the feature" split.** A refactor PR followed by a feature PR sounds clean but often means the refactor's motivation *is* the feature — review it as a feature, or the refactor will be over-fit to a future that hasn't arrived.
- **Slicing by file.** "PR 1: changes to `foo.ts`, PR 2: changes to `bar.ts`" is almost always wrong. Slice by behavior, not by file.
- **Slice 0 is "a bunch of utility functions that other slices will use".** Usually either (a) the utilities should land with the first slice that uses them, or (b) they're being over-designed.
- **Huge "cleanup" final slice.** If cleanup is 2000 lines, the plan didn't actually clean up as it went. Integrate cleanup into each slice.
- **Decomposing an unsettled design.** If you find yourself arguing about whether a slice is "the right boundary," you may be arguing about the design, not the decomposition. Go back to `design-doc`.

---

## Relationship to `design-doc`

**spec-decompose** assumes an approved design. It does not litigate architectural decisions — that's `design-doc`'s job. Trying to do both at once produces both bad designs and bad delivery plans.

### Decision table: which skill am I in?

| Signal | Skill |
|---|---|
| Approach is debated | `design-doc` |
| Approach is settled; arguing about order | `spec-decompose` |
| Choosing between options | `design-doc` |
| Sequencing known work | `spec-decompose` |
| Problem statement unclear | `design-doc` |
| Problem clear; delivery is the question | `spec-decompose` |
| Slicing exposes architectural gap | Return to `design-doc` |
| Reviewers disagree about *what* | `design-doc` |
| Reviewers disagree about *order* | `spec-decompose` |

### When decomposition reveals a design gap

Typical symptoms:

- "This only works if we assume X" — where X wasn't decided.
- "Slice 3 needs a component we haven't discussed."
- "The right slicing depends on whether we pick approach A or B" — but the design doc said the approach was settled.

When this happens:

1. Stop decomposing.
2. Name the gap explicitly.
3. Return to the design doc, add the missing piece, get it re-reviewed.
4. Resume decomposition.

Do not bridge a design gap by inventing an intermediate slice. The slice will carry the unresolved decision, reviewers will litigate it under the wrong heading, and the eventual fix will be much more expensive.

### When not to use this skill

- **3-slice obvious plans.** Add a short "rollout plan" section to the design doc instead. Reserve this skill for non-trivial slicing (4+ slices, cross-team dependencies, user-visible staging, risky migrations).
- **Single-PR changes.** If it fits in one PR, use `tdd` or `refactor` directly and skip decomposition entirely.
- **Exploratory / prototype work.** If the goal is to learn, structured decomposition fights against the speed you need. Decompose once you know what you're actually building.

---

## Output conventions

A decomposition artifact lives as:

- A checklist in the parent issue or ticket, OR
- A section at the end of the design doc, OR
- A standalone planning doc when the slicing is itself non-trivial.

Prefer the lowest-weight form that conveys the plan. A 15-slice feature warrants its own doc; a 3-slice feature is a bullet list in the ticket.

Each slice entry should include:

- Title.
- One-line description.
- Key files / modules.
- Test approach.
- Dependencies (prior slices, external).
- Rollback note if non-trivial.

---
name: refactor
description: Behavior-preserving code reshaping. Enforces test coverage before changes, small green-to-green steps, and tight scope so refactors do not turn into rewrites or hidden behavior changes. Use when the user asks to "refactor this", "clean up X", "extract this into a function/module", "split this class", "rename Y across the codebase", "make Z more testable", or wants to improve code structure without changing what it does. Not for behavior changes or bug fixes — those belong in the debug skill or a normal change flow.
---

# Refactor — Behavior-Preserving Code Reshaping

Guide the user through a refactor. A refactor changes the **shape** of code — its names, structure, module boundaries — without changing its **observable behavior**. If behavior is changing, that is not a refactor; it is a rewrite or a feature, and should be treated differently.

Core rule: **green → green**. The test suite is green before the refactor starts and green after every meaningful step. A refactor is never "half done."

---

## Phase 1 — State the Motivation

Ask:

> Why do you want to refactor this code? What specifically is painful about it today, and what outcome do you expect after?

Examples of good motivations:

- "This module has three different ways of reading config; I want one."
- "The `OrderService` class is 2000 lines and I want to extract the pricing logic so I can test it in isolation."
- "I keep making bugs in this area because the control flow is hard to follow."

Examples that are **not** refactor motivations:

- "I don't like how it looks." (too vague — prone to scope creep)
- "I want to rewrite it in a better way." (this is a rewrite, not a refactor)
- "While I was in here fixing a bug I noticed…" (separate concern — defer to a follow-up)

Restate the motivation in one sentence and confirm. That sentence becomes the scope contract: a change that doesn't serve it does not belong in the refactor.

---

## Phase 2 — Confirm the Test Safety Net

Refactoring without tests is changing code and hoping. Before touching anything:

- Identify the tests that exercise the code under refactor. Run them; confirm green.
- If coverage is thin, **add characterization tests first** — tests that pin down the current behavior (including its quirks), not the desired behavior. These prove "nothing changed" at the end. Use the `tdd` skill if you want a guided walkthrough of writing them.
- If the code depends on side effects (I/O, global state, time), the tests must exercise those, or the refactor can silently drop them.

If the motivation is explicitly "make this testable," characterization tests may not be possible before the refactor. In that case, plan the smallest structural change that introduces a seam, add a test through the seam, then continue.

---

## Phase 3 — Choose the Smallest Safe Step

The temptation is to do the whole refactor in one commit. Resist. Break it into the smallest sequence of green-to-green steps you can. Typical atomic refactor steps (roughly smallest to largest):

- **Rename** a local variable, parameter, function, or file.
- **Extract** a block of code into a named function.
- **Inline** a function that's only called once and adds no clarity.
- **Move** a function or type to a different module.
- **Replace parameter list with object** / **introduce parameter object**.
- **Split** a class/module along a responsibility seam.
- **Replace conditional with polymorphism** (or vice versa — often the right move).

Each step should be small enough that if the test suite goes red, you immediately know which step caused it.

---

## Phase 4 — Execute the Step

For each step:

1. Make the change.
2. Run the tests (narrow scope first, then full suite).
3. If green, commit — even if the sequence isn't done. Small commits make bisection cheap.
4. If red, revert the step and try a smaller one.

Use the project's automated tools. Renames via IDE/LSP are safer than manual find-and-replace. Linters and type checkers catch a large fraction of refactor errors for free — run them.

Avoid editing tests except to update call sites or names that changed. A refactor that requires new assertions is changing behavior, not just shape.

---

## Phase 5 — Repeat Until the Motivation Is Addressed

Return to Phase 3 until the original motivation from Phase 1 is satisfied. No further.

If during the refactor you discover a **bug**, write it down and either:

- Fix it as a separate commit with its own test (preferred), or
- File a follow-up and leave the bug in place.

Do not fix the bug silently inside the refactor — that turns "no behavior change" into a lie, and hides the bug fix from reviewers.

If you discover that the right refactor is much larger than you thought, stop and reconsider. An unbounded refactor usually wants to be a design-doc exercise instead (see the `design-doc` skill).

---

## Phase 6 — Final Review

Before handing off:

- Full test suite green.
- Type check, lint, format all pass.
- Diff reads as "same thing, different shape" — no new features, no removed behavior, no new config.
- Commit sequence is readable as a story: each commit's message describes one safe step.
- The motivation from Phase 1 is actually addressed.

If you cannot honestly say "no behavior changed," go back and split the behavior-changing parts into separate commits (or a separate PR) before merging.

Use the `pr-prep` skill before requesting review.

---

## Tone and Style

- Default to the smallest step that makes progress. Momentum comes from many small green commits, not one large one.
- Refuse scope creep explicitly: "that's a valid concern but outside the motivation — want me to file a follow-up?"
- A refactor that makes the diff bigger without making the code simpler is worth stopping and questioning.

---
name: pr-prep
description: Self-review a branch before requesting review. Catches the issues a reviewer would flag on first pass — scope drift, debug leftovers, missing tests, thin descriptions, AI fingerprints, secrets — so review cycles are spent on substance rather than hygiene. Use when the user says "I'm ready to open a PR", "prep this for review", "check my branch before I push", "review my own changes", "write a PR description for this", or has finished code changes and is about to request review.
---

# PR Prep — Self-Review Before Requesting Review

Guide the user through preparing a branch for review. The goal is to burn the first round of review comments before a reviewer sees the PR: scope, cleanup, tests, and description all handled by the author.

The cost of this skill is 10–20 minutes. The payoff is a significantly faster review cycle and reviewers who trust your PRs.

---

## Phase 1 — Reread the Diff as a Stranger

Open the full diff (`git diff <base>...HEAD` or the equivalent "Files changed" view). Read it top to bottom, as if you had never seen it before.

Ask:

- Does the PR title describe what actually changed?
- If a reviewer only read the description and skimmed the diff, would they understand the intent?
- Are there changes here that are **surprising** given the PR's stated purpose? Surprising changes are the #1 source of reviewer confusion.
- Is there any file you don't remember editing? (Accidental changes happen.)

Write down anything that looks off. Fix it in Phase 3.

---

## Phase 2 — Scope Check

Compare the diff to the stated motivation (from a ticket, design doc, or the PR title).

- Anything in the diff that doesn't serve the motivation — cut it. Move to a follow-up PR, or stash for later.
- The most common offenders: "while I was in here" refactors, formatting changes mixed with logic, unrelated typo fixes. Each is fine in isolation; mixed with a real change, they bloat the diff and obscure the review.
- Exception: trivial, context-local cleanup (renaming a variable in the same function you're editing) is usually fine. A reviewer won't flag it.

If the diff is too big to review in one sitting (> ~500 lines, or > ~20 files), consider splitting. Use the `spec-decompose` skill to plan the split.

---

## Phase 3 — Cleanup Pass

Scan the diff for:

- **Debug leftovers** — `console.log`, `print(...)`, `dbg!`, `debugger`, commented-out code.
- **TODOs without owners** — a `TODO` with no context becomes invisible tech debt. Either resolve it, add a ticket reference, or remove it.
- **AI fingerprints** — over-long comments explaining obvious code, emoji in code/commits (unless the project uses them), hedging language, "helpful" docstrings on one-line functions.
- **Dead code** — unused imports, unused variables, functions that are defined but never called.
- **Formatting noise** — unrelated reformatting, trailing whitespace changes, line-ending churn. These belong in their own PR if they belong anywhere.
- **Secrets / tokens / real URLs** — especially in tests, fixtures, and config. This is the last chance to catch them before they hit history.
- **Type escape hatches** — if the project forbids `any` / casts / unchecked assertions, remove. If used, make sure there's a comment explaining why.

---

## Phase 4 — Test Coverage on the Diff

For each non-trivial code path added or changed, verify a test exercises it:

- New function → unit test.
- New API endpoint / UI path → integration or e2e test.
- Bug fix → regression test that fails without the fix.
- Pure refactor → existing tests still pass; no new tests expected.

Run the narrowest scope first (the tests closest to the change), then the full suite. If the suite doesn't pass locally, fix it before the PR goes up — CI noise wastes everyone's time.

If coverage is thin, use the `tdd` skill to close the gap before requesting review.

---

## Phase 5 — Write the Description

A PR description should answer three questions in order:

1. **What changed.** One or two sentences. Not a recap of the diff.
2. **Why.** The motivation — link to the ticket / issue / design doc. If there isn't one, summarize.
3. **How to verify.** A short test plan a reviewer or tester can follow. Checkbox list is ideal.

Include when relevant:

- Screenshots for user-visible UI changes (before / after).
- Logs or outputs for backend changes that produce observable artifacts.
- Migration / rollback notes for schema / config / API changes.
- Callouts — "this is behind flag X, default off," "this touches the hot path in Y, see the benchmark."

Avoid:

- Restating every file changed. The diff view already does this.
- Hedging language ("I think this works, let me know").
- Empty templates with `## Summary` and nothing under it.

---

## Phase 6 — Local CI

Run whatever CI does locally, at minimum:

- Full test suite.
- Type check.
- Linter.
- Formatter (run it; commit the result if any changes).

Push after everything is green. Pushing a red branch and expecting CI to find the problems is a form of outsourcing your self-review to the CI queue.

---

## Phase 7 — Final Check Before Requesting Review

Before you click "Request review":

- [ ] Title is short (< ~70 chars) and describes what changed.
- [ ] Description has what / why / how to verify.
- [ ] Diff reads clearly top to bottom — no surprising files.
- [ ] Tests exist for new behavior and pass locally.
- [ ] No debug leftovers, no dead code, no unrelated changes.
- [ ] Linked to the ticket / issue / design doc.
- [ ] For user-visible changes, screenshots attached.

Pick reviewers deliberately — someone who knows this area of the codebase, plus anyone whose approval is required by ownership rules. Don't mass-tag.

---

## Tone and Style

- Be stricter than the reviewer will be. The whole point of self-review is catching the easy stuff before a reviewer has to.
- Don't skip cleanup because "it's fine, they'll see what I meant." Reviewer attention is finite; every distraction in the diff is attention spent not on the substance.

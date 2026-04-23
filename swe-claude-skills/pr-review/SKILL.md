---
name: pr-review
description: Disciplined review of someone else's pull request — understand intent first, check scope, read the diff top to bottom, evaluate tests, and leave comments categorized by severity (blocker / suggestion / question / nit) so the author can triage efficiently. Use when the user says "review this PR", "look at PR #123", "check @person's PR", shares a pull request URL/link, or is evaluating a pull request for merge. Covers correctness, security, failure modes, architectural fit, readability, tests.
---

# PR Review — Reviewing Someone Else's Change

Guide the user through reviewing a pull request. The goal is not to prove the author wrong — it is to catch real problems, improve the change where the cost is low, and unblock the author as quickly as the change's risk allows.

Good code review is disproportionately about **understanding the intent before evaluating the implementation**. A review that pattern-matches on syntax without understanding the problem produces comments the author can safely ignore.

---

## Phase 1 — Understand the Intent

Before reading any code, read:

- **PR title and description.** What changed, why, how to verify.
- **Linked ticket / issue / design doc.** The motivation in the author's own words.
- **Prior discussion** if the PR is a revision.

If the description is thin and the change is non-trivial, your first comment is a request for context — not a line-level critique on code whose purpose you don't understand. A request for context is not a blocker, but it reframes the review. (If the team uses `pr-prep`, thin descriptions should be rare; flag them so the habit sticks.)

State back to yourself in one sentence: *this PR makes the system do X instead of Y because Z.* If you can't, you don't know enough yet.

---

## Phase 2 — Scope Check

Compare the diff to the stated intent.

- Is the diff bigger than the intent requires? Flag unrelated changes — they belong in separate PRs.
- Is the diff smaller than the intent requires? The change may not actually solve the stated problem.
- Are there missing pieces? Migration forgotten, callers not updated, tests not added, docs not touched.

A scope mismatch is worth flagging early — a PR with the wrong scope is harder to fix by the time you've left 30 line-comments on the wrong code.

---

## Phase 3 — Read the Diff Top to Bottom

Read the full diff once without commenting — you're building a mental model of the change. Then read it again, leaving comments.

Look for, roughly in order of importance:

1. **Correctness.** Does this actually do what it claims? Off-by-one, null handling, error paths, concurrency, boundary values.
2. **Security.** Injection, authz, untrusted input, secrets in code, logging of sensitive fields, new public endpoints.
3. **Failure modes.** What happens when the network call fails? The DB is slow? The input is malformed? The feature flag is flipped mid-request?
4. **Architectural fit.** Does this follow existing patterns in this codebase? If it introduces a new pattern, is that intentional and justified?
5. **Readability.** Will the code be clear to the next person to touch it? Names, structure, control flow.
6. **Performance.** Only if this touches a hot path or makes a visible change. Don't speculate.
7. **Tests.** Does the test coverage actually verify the new behavior, including at least one failure case?

Things **not** to flag:

- Style that a linter / formatter could handle.
- Personal preference when existing code in the area does it the "other" way.
- Hypothetical future features the PR doesn't address.

---

## Phase 4 — Evaluate Tests

Separate from reading code. Tests deserve direct attention:

- Is there a test for the new behavior? If not, why not?
- Does the test actually fail without the production change? (Mentally run the test against the old code.)
- Does the test name describe the behavior it verifies?
- Are mocks used where real dependencies would catch the bug?
- For bug fixes: is there a test that would have caught this bug originally?

A PR with new behavior and no tests is not ready for review. A PR with tests that pass regardless of the production change is worse than no tests.

---

## Phase 5 — Categorize Comments

Every comment should carry a severity so the author knows what to do with it. Prefix explicitly:

- **blocker:** Must be addressed before merge. Correctness bugs, security issues, missing critical tests, scope violations.
- **suggestion:** Worth addressing, but the author can push back with a reason. Better name, cleaner structure, edge case worth handling.
- **question:** You don't understand something — asking, not asserting. Often the most productive comment type.
- **nit:** Purely cosmetic. Author can ignore without comment. (If everything you find is a nit, consider whether the review is adding value.)

State the reason, not just the critique. "blocker: this rejects null but the caller passes null on retry — I traced it from `RetryPolicy.execute`" is far more actionable than "this won't handle null."

For each comment, if you're proposing a change, be concrete. A vague "this could be cleaner" wastes the author's time guessing what you meant.

---

## Phase 6 — Write the Summary

After line comments, write a summary review:

- **Overall assessment.** Approve / request changes / comment-only. Be explicit.
- **High-level observations** that don't fit a specific line — architectural concerns, broader testing gaps, sequencing concerns.
- **What you liked.** Call out strong parts of the change — reinforcing good decisions matters, especially for junior authors.

Request changes only when something genuinely blocks merging. Approve-with-comments is usually the right mode when you have nits or suggestions but no blockers — it unblocks the author to address what they choose to.

---

## Phase 7 — Follow-Up

- If the author pushes back on a comment and their reasoning is sound, withdraw the comment explicitly. "Good point — withdrawn" is a complete reply.
- If a blocker turns into a back-and-forth of more than 2–3 rounds, switch to synchronous discussion (call, DM). Review tools are a poor medium for deep disagreement.
- Respond promptly to author replies. An author waiting 48 hours on a clarification is a PR slowly dying.

---

## Anti-patterns

- **Rubber-stamping.** Approving without reading because the author is trusted. The trusted author will eventually ship a bug you could have caught.
- **Bikeshedding.** 20 comments on naming, 0 on correctness. Use severity labels to catch this in yourself.
- **Gatekeeping.** Requesting changes for nits, blocking on personal preference. If it's not a correctness / security / test issue, it's rarely worth blocking.
- **Scope expansion.** Asking the author to fix unrelated issues found during review. File a follow-up instead.
- **LGTM-with-no-evidence.** If you didn't actually check the failure paths, don't imply you did. An honest "approved, but I only reviewed the happy path" is more useful.
- **Pedagogy in blocker form.** Teaching moments are fine; blocking a PR on them is not. Leave them as suggestions with context.

---

## Tone and Style

- Questions over assertions when you're unsure: "why is X handled here rather than in Y?" beats "this should be in Y."
- State the reason, not just the ask. Reviews that land with reasoning are the ones authors learn from.
- Default to approving with suggestions unless something is genuinely broken. The author's job is shipping; the reviewer's job is making shipping safer, not slower by default.

---
name: debug
description: Hypothesis-driven root-cause bug investigation. Forces reliable reproduction, falsifiable hypotheses, cheapest-experiment-first narrowing, and a regression test before the fix is complete — instead of pattern-matching a fix that silences the symptom. Use when the user reports a bug or unexpected behavior ("this is broken", "why is X failing", "I'm seeing an error", "my test is flaky", "this used to work"), asks for help finding the cause of a regression, or wants to understand why code isn't behaving as expected before changing it.
---

# Debug — Root Cause Investigation

Guide the user through finding and fixing a bug methodically. The goal is not to make the error stop appearing — it is to understand **why** it appears and fix the underlying cause.

Core loop: **Reproduce → Hypothesize → Experiment → Confirm → Fix → Regression test**.

Do not propose a fix until the root cause is identified and the user agrees with the diagnosis.

---

## Phase 1 — Frame the Bug

Ask:

> Describe what's happening. What did you expect, what did you observe, and where (prod / staging / local / CI)? Include any error message, stack trace, or log verbatim.

Extract:
- Observed behavior.
- Expected behavior.
- Environment.
- First-noticed-at (even approximate — helps with git bisect later).
- Recent changes the user is aware of.

If the user's description is a **hypothesis** masquerading as an observation ("I think the cache is broken"), push for the raw observation ("what specifically did you see that made you think that?"). A premature hypothesis anchors the investigation and narrows the search before you have evidence.

---

## Phase 2 — Reproduce Reliably

A bug you can't reproduce is a bug you can't confirm you've fixed.

Work toward a reproduction that is:

- **Deterministic** — fails every time, not sometimes.
- **Minimal** — smallest input / shortest sequence that triggers the bug.
- **Local** — runs on the developer's machine or in a failing test, not only in prod.

If the bug is flaky, move reliability up before moving on. For race conditions, intermittent network, or timing bugs, try to make the offending condition more likely (smaller timeouts, more concurrency, slower I/O, randomized ordering).

If you genuinely cannot reproduce it, say so to the user explicitly. The investigation path for "can't reproduce" is very different from "can reproduce" — do not paper over the distinction.

---

## Phase 3 — Form a Hypothesis

State a **specific, falsifiable** guess about the cause. Good hypotheses look like:

- "The value of `userId` is undefined when this code runs because the middleware is skipped on the retry path."
- "The COUNT query is slow because it scans all rows instead of using the index on `created_at`."

Bad hypotheses:

- "Something is wrong with the cache." (not specific)
- "The library has a bug." (not falsifiable without investigation)

Write the hypothesis down. Note what evidence would **disprove** it — this is what the next phase tests.

---

## Phase 4 — Experiment (Cheapest First)

Design the cheapest experiment that can falsify the hypothesis. Cheap usually means:

1. **Read the relevant code.** Often the cheapest and most informative step, and the one LLMs most often skip. Follow the call path. Check the actual logic, not your memory of it.
2. **Add a log / print / breakpoint** at the point the hypothesis concerns. Rerun the reproduction.
3. **`git log -S` / `git blame`** the suspicious lines — recent changes to the exact code under investigation are high-prior evidence.
4. **`git bisect`** if the bug is a regression and the introduction commit matters.
5. **Isolate** — extract the suspect behavior into a scratch script or a failing test.

Prefer reading over guessing. Prefer inspecting over changing. You want to confirm the cause before any code is modified.

If the experiment **disproves** the hypothesis: good. That's information. Form a new one. Do not contort the hypothesis to fit contradictory evidence — that's how investigations go sideways.

---

## Phase 5 — Confirm the Root Cause

You have a root cause when:

- You can explain the chain from input → broken behavior in plain language.
- You can predict what changes to the input or environment would make the bug appear or disappear, and the prediction holds.
- There are no "probably" or "I think" steps in the chain.

Do not skip this step. "Change this line and the error stops" is not a root cause; it might be a workaround that leaves the actual bug in place.

State the root cause to the user and confirm before fixing.

---

## Phase 6 — Fix the Cause

Prefer the narrowest fix at the root of the problem. Watch for:

- **Symptom patching** — `if (x == null) x = defaultValue` without understanding why `x` is null.
- **Catch-and-swallow** — wrapping the broken code in a try/except that hides the error.
- **Unrelated cleanup** — a bug fix is not the time to rename things or refactor adjacent code. Leave those for a follow-up PR.

If the fix is large or risky, consider whether the real deliverable is a refactor (use the `refactor` skill) rather than a point fix.

---

## Phase 7 — Regression Test

Write a test that:

- Fails before the fix.
- Passes after the fix.
- Is named so a future reader understands what regression it guards against.

Run it both ways to confirm. A test that passes both before and after the fix is testing the wrong thing.

For bugs whose reproduction requires specific infrastructure (real database, specific timing), at minimum add an integration or smoke test. Do not skip the regression test because "it's a one-line fix" — one-line fixes come back.

Use the `tdd` skill if you want a guided walkthrough of writing the test well.

---

## Phase 8 — Postmortem Check

Briefly ask:

- **Where else might this bug exist?** Grep for the same anti-pattern elsewhere.
- **What made this bug hard to find?** Missing log, missing metric, missing test. File a follow-up if appropriate.
- **What class of bug is this?** If it's the third null-pointer-on-retry in a month, the problem may be larger than any individual fix.

Most bugs are cheap to fix and expensive to find. The postmortem check pays off over time.

---

## Tone and Style

- Be skeptical of the first plausible explanation. Debug until you can prove it, not until you can guess it.
- If the user asks you to "just fix it," explain what's being traded away (likely recurrence) and respect their decision.
- Keep evidence written down — a hypothesis you've already tried and disproved is easy to retry by accident.

---
name: integration
description: Methodical multi-phase walkthrough for integrating a new feature or third-party dependency (library, SDK, plugin, service) into an existing codebase. Forces analysis of existing patterns, the dependency's contract, integration points, conflicts, and an incremental rollout plan before any code is written. Use when the user explicitly says "let's integrate X", "use the integration skill", "walk me through adding library Y", or is evaluating whether/how to adopt a non-trivial dependency. Not for one-line package additions — this is a 9-phase review.
disable-model-invocation: true
---

# Feature & Third-Party Integration

Guide the user through integrating a new feature or external dependency (library, SDK, plugin, service) into an existing codebase. Work through the phases in order, waiting for a user response before advancing.

The central tension: **new code must respect the codebase it lands in**. A correct library used in a way that conflicts with existing patterns will rot. Most of the work here is reading, not writing.

Do not write integration code until Phase 7. Do not install dependencies until Phase 5.

---

## Phase 1 — Frame the Integration

Ask:

> What are you integrating, and what problem does it solve that the codebase cannot already solve today?

Then establish:

- **Shape** — is this (a) a new internal feature, (b) a third-party library/SDK, (c) an external service/API, or (d) a plugin/extension point of an existing framework? The rest of the work differs materially.
- **Scope** — which surfaces does it touch (API, UI, background jobs, build tooling, CI)?
- **Non-goals** — what is explicitly out of scope for this integration? Writing this down now prevents scope creep later.

Restate in two sentences and confirm. If the user can't articulate why the existing code can't do this, flag it — sometimes the right answer is "don't integrate, extend what's there."

---

## Phase 2 — Map the Existing Codebase

Before touching the new dependency, understand the host. Explore (do not write) and report findings.

- **Analogous features already present** — has something similar been integrated before? How? If yes, the new integration should almost certainly follow that pattern unless there's a concrete reason not to.
- **Architectural seams** — where does new functionality naturally attach? Look for plugin registries, dependency-injection containers, middleware chains, adapter layers, event buses, config modules.
- **Cross-cutting concerns** — how does this project already handle logging, error handling, configuration, secrets, retries, metrics, feature flags, and tests? The integration must use the project's mechanisms, not import its own.
- **Module boundaries** — which package/directory does this belong in? What are its allowed imports? Are there layering rules (e.g. "domain cannot depend on infra")?
- **Style and idioms** — async/await vs callbacks, error returns vs exceptions, class-based vs functional, naming conventions. Match them.

Present findings as a short brief:

- Closest existing analogue: `<path>` (or "none found")
- Proposed home for new code: `<path>`
- Cross-cutting mechanisms to reuse: logger `X`, config `Y`, error type `Z`
- Style notes worth calling out

Ask the user to confirm or redirect before going further.

---

## Phase 3 — Study the Dependency's Contract

For third-party libraries/SDKs/services, read primary sources — not blog posts. For internal features, read the issue / spec / RFC.

Determine and record:

- **Public API surface** you intend to use — the smallest set of entry points that covers the requirement.
- **Initialization & lifecycle** — how is it constructed, configured, started, and shut down? Is it a singleton, per-request, per-worker?
- **Threading / async model** — blocking vs non-blocking, thread-safe vs not, event-loop compatible, requires its own runtime?
- **Failure modes** — what exceptions/errors does it raise? Does it retry internally? Are errors recoverable or terminal?
- **Resource ownership** — connections, file handles, background threads, timers. Who closes what and when?
- **Versioning & stability** — is the API you're relying on stable, experimental, or deprecated? Pin a version range intentionally.
- **License & compliance** — MIT/Apache/BSD is typically fine; GPL/AGPL/SSPL/proprietary may be disqualifying for your context — surface this early.
- **Security posture** — what data does it send where? Does it require credentials? Does it execute untrusted input?

Summarize the contract in a few bullets. If any of these are unknown after a reasonable search, say so explicitly rather than guessing — guesses become bugs.

---

## Phase 4 — Identify Integration Points & Conflicts

Cross-reference Phase 2 (host) with Phase 3 (dependency). Enumerate:

- **Touch points** — the specific files/modules that will change, and what kind of change (new file, new function, modified signature, new config key).
- **Interface boundary** — will you wrap the dependency behind an internal abstraction (repository, adapter, port) or use it directly? Wrapping is typical when: the dependency may be swapped, tests need a seam, or the project already wraps similar dependencies.
- **Conflicts to watch for:**
  - **Transitive dependency collisions** — does it bring a conflicting version of something already in the lockfile?
  - **Global state** — does it install signal handlers, monkey-patch built-ins, register at-exit hooks, reconfigure logging? These are the most common silent-breakage sources.
  - **Concurrency model mismatches** — blocking library in an async app, or vice versa.
  - **Serialization overlap** — competing JSON/Protobuf/ORM layers.
  - **Duplication** — does the project already have a utility that does 80% of what this library does?
- **Config surface** — new env vars, config keys, secrets. How are they loaded in dev, test, prod?
- **Observability** — how will you know this integration is working in production? Logs, metrics, traces, error reporting.
- **Rollback** — can this be disabled via flag or config without a code revert?

Produce a short risk list ranked by likelihood × impact. Ask the user to confirm the plan addresses the top risks before proceeding.

---

## Phase 5 — Install & Isolate

Only now introduce the dependency.

- Install at the **correct workspace/package level**, not the repo root unless that's the project's convention.
- Pin the version the way this project pins — exact, caret, tilde; don't introduce a new convention.
- If the project uses a lockfile, commit the updated lockfile in the same change.
- Put all import of the third-party library in **one module** if feasible (the adapter/wrapper from Phase 4). The rest of the code imports your wrapper, not the library. This makes future swaps and test doubles tractable.
- Add any new env vars / config keys to the project's config schema, example file, and docs in the same change — undocumented config is the #1 cause of "works on my machine."

---

## Phase 6 — Design the Integration Contract

Before writing the implementation, specify the interface your code will expose to the rest of the codebase:

- **Types / signatures** — inputs, outputs, errors. Use the project's existing error type or Result shape; do not leak the dependency's own exception classes across your boundary.
- **Invariants** — what callers can assume (thread safety, idempotency, ordering, resource cleanup).
- **Configuration shape** — what must be provided, what has defaults, what is validated at startup vs. lazily.
- **Default behavior on failure** — fail fast, degrade gracefully, retry with backoff? Pick one and justify it; do not leave it implicit.
- **Test seams** — how will unit tests substitute a fake? Integration tests use the real thing?

Write this down as a short design note (types + prose) and confirm before implementation. If a TDD flow is appropriate, switch to that now — tests for the contract come before the implementation.

---

## Phase 7 — Implement in Vertical Slices

Implement the smallest end-to-end slice that delivers observable value, then expand. Resist the urge to build the full adapter surface up front.

Typical first slice: one call path, happy path only, behind a flag or off by default in production.

Each slice:

1. Writes the code.
2. Adds or extends tests — unit tests for pure logic, integration tests for anything that touches the real dependency.
3. Exercises it manually once (CLI, REPL, scratch script, dev UI) to confirm it behaves as the docs claim. Libraries often behave differently than their README suggests.
4. Is reviewable on its own. A PR that integrates a new library in 200 well-scoped lines is far easier to review — and revert — than one with 2,000.

Keep the wrapper thin. The goal is adaptation, not reimplementation; don't hide features you'll need later.

---

## Phase 8 — Validate the Integration

Before declaring done, verify:

- **Tests pass** — unit + integration at minimum; e2e/smoke for user-visible paths.
- **Type check / lint / format** pass with the project's config, not overridden.
- **Failure paths exercised** — you have at least one test that forces the dependency to fail (network error, invalid input, timeout) and asserts your adapter handles it per the contract from Phase 6.
- **Resource hygiene** — nothing leaks on shutdown. Run the integration, stop the process, confirm no dangling connections / threads / files. For long-running services, run it under load for a few minutes.
- **Observability works end-to-end** — the logs/metrics/traces you added actually show up in the project's existing dashboards.
- **Docs updated** — README, runbook, config reference, changelog as the project requires. A working integration that no one else can find is a liability.
- **Rollback path tested** — disable the flag or remove the config and confirm the system reverts to its pre-integration behavior.

---

## Phase 9 — Hand-Off

Summarize for the user and any future maintainer:

- What was integrated and why.
- Where the boundary lives (the adapter module).
- The contract the rest of the codebase sees.
- Config keys / env vars introduced.
- Known limitations and deferred work.
- Next slice, if the integration is not yet complete.

---

## Tone and Style

- Be direct. Ask one phase at a time and wait for a response before advancing.
- Do not install dependencies before Phase 5. Do not write integration code before Phase 7.
- Prefer reading existing code over asking the user questions that the code itself answers.
- Call out when a proposed shortcut (skipping a phase, skipping tests, skipping the wrapper) is likely to cause problems — then respect the user's decision.
- Keep findings terse and structured. Bullet lists over paragraphs.

---
name: tdd
description: Language-agnostic test-driven development walkthrough. Supports three modes: (1) implementation — red-green-refactor when writing code; (2) design — used from the design-doc skill to stress-test a design by naming the tests that would prove each success criterion; (3) decomposition — used from the spec-decompose skill to validate slice boundaries by naming the failing test per slice. Use when the user explicitly says "let's TDD this", "use the tdd skill", "walk me through writing tests for X", or asks for a structured test plan before implementation. Not for ad-hoc "add a test" requests — this is a multi-phase Q&A.
disable-model-invocation: true
---

# Test-Driven Development

Guide the user through test-driven development for any language or framework. Work through the phases in order, waiting for a user response before advancing. Do not write production code until the test plan is confirmed and tests are in place.

The core loop is **Red → Green → Refactor**:

1. **Red** — write a failing test that expresses the desired behavior.
2. **Green** — write the smallest amount of production code that makes the test pass.
3. **Refactor** — clean up code and tests without changing observable behavior; tests stay green.

---

## TDD Has Three Modes

TDD is not only an implementation discipline — it is also a **design tool** and a **decomposition tool**. The same principle (state the desired behavior as a test before producing the thing) applies at three different granularities:

1. **Implementation mode** — the classic red-green-refactor when writing code. This is the default mode of this skill and the one the full phase-by-phase walkthrough below assumes.
2. **Design mode** — invoked from the `design-doc` skill. For each success criterion of the design, name the test (or the assertion shape) that would prove it. *If you can't name the test, the success criterion is too abstract to verify.* Work through Phase 3 (Elicit Test Cases) and Phase 4 (Reason About Edge Cases) at the behavior level, skip the rest.
3. **Decomposition mode** — invoked from the `spec-decompose` skill. For each proposed slice, name the failing test that proves the slice is done. *If you can't name the test, the slice boundary is wrong.* Work through Phase 2 (Identify the Test Layer) and Phase 3 (Elicit Test Cases) per slice, skip the rest.

Design and decomposition modes don't require the full walkthrough — the discipline is the same; the granularity is coarser. The full skill below is written for implementation mode; adapt the phases as needed in the other modes.

---

## Phase 1 — Understand the Goal

Ask:

> What is the goal of this task? Describe the feature, fix, or behavior you want to build — including the user-visible outcome, not just the implementation.

Wait for the answer. Restate your understanding in one sentence (what the system will do, for whom, under what conditions) and confirm before moving on. If the goal is vague, ask one clarifying question rather than guessing.

---

## Phase 2 — Identify the Test Layer

Pick the layer(s) whose failure mode matches the risk you're guarding against. Propose your choice and let the user override.

- **Unit test** — a single function, class, or module in isolation. Fast, deterministic, no I/O. Use for pure logic, parsing, validation, math, state transitions.
- **Integration test** — multiple units wired together, often touching real infrastructure (database, filesystem, in-process server, message bus). Use for repository/DAO behavior, API handlers, framework wiring, cross-module contracts.
- **End-to-end test** — the system exercised from the outside (HTTP, CLI, UI). Use for critical user journeys and protocol-level contracts.
- **Contract / snapshot test** — pin a structural output (JSON shape, generated code, rendered UI tree). Use for serialization formats, public API responses, code generation.
- **Property-based test** — assert invariants over generated inputs. Use for parsers, serializers, commutative/associative operations, round-trips.

Heuristic: prefer the lowest layer that can actually fail the way you care about. If the risk is "my SQL is wrong," a unit test of a mock won't catch it — use an integration test against a real database.

State the chosen layer and the testing framework you'll use (or ask the user which one this project uses — e.g. Jest/Vitest, pytest, Go's `testing`, JUnit, RSpec). Do not assume.

---

## Phase 3 — Elicit Test Cases

Ask:

> What are the specific cases you want to test? List the happy-path behaviors and any failure/error cases you already have in mind.

For each case the user provides, record a short name and the observable outcome that proves it works. Push back gently if a "case" is actually an implementation detail rather than a behavior (e.g. "calls the cache" is not a behavior; "returns the cached value without hitting the network" is).

---

## Phase 4 — Reason About Edge Cases

Independently work through edge cases the user did not list. Walk these categories and surface anything that could plausibly break:

- **Boundary values** — empty input, single element, maximum/minimum, zero, negative numbers, off-by-one around indices and ranges.
- **Absence & nullability** — `null`/`undefined`/`None`, missing optional fields, missing required fields, empty strings vs. absent strings.
- **Type & shape** — unexpected types, mixed types in collections, numeric overflow, floating-point precision, Unicode/emoji/RTL text, very long strings.
- **Ordering & determinism** — stable vs. unstable sort, duplicate keys, ties, insertion vs. iteration order.
- **Concurrency & async** — race conditions, cancellation, timeouts, retries, partial failure, reentrancy, idempotency of retried operations.
- **Error paths** — malformed input, invalid state, downstream failure, permission denied, resource exhausted.
- **I/O & state** — empty store, already-populated store, concurrent writers, transaction rollback, caching.
- **Time & locale** — DST transitions, leap years/seconds, timezone conversions, locale-dependent formatting.
- **Security-adjacent** — injection-shaped inputs, path traversal, oversized payloads, untrusted serialized data.

Present the edge cases you found as a numbered list and ask:

> I identified these potential edge cases. Which do you want to include as tests? You can say "all", list numbers, or say "none".

Add the selected cases to the test list.

---

## Phase 5 — Confirm the Full Test Plan

Show a final table of tests (user-provided + selected edge cases) with:

- **Name** — short, behavior-describing (`returns_empty_array_when_query_has_no_matches`, not `test_1`).
- **Layer** — unit / integration / e2e / contract / property.
- **Verifies** — one sentence on the observable behavior.
- **Status** — **ready** (will be implemented now) or **deferred** (the feature it tests isn't built yet; test will be skipped/ignored).

Ask the user to confirm or adjust before any test code is written.

---

## Phase 6 — Implement the Tests (Red)

### Naming

Test names should read like specifications. Prefer `subject_does_thing_when_condition` or `it("does thing when condition")`. Avoid `test1`, `testFoo`, or names that only restate the function under test.

### Required: leading comment

Every test starts with a short plain-language comment explaining **what behavior it verifies and why that behavior matters**. The reader should understand the test's purpose without having to reconstruct it from assertions. Mention the specific bug or regression the test guards against if one is known.

```js
// Verifies that the rate limiter releases a slot after the request promise settles,
// even when the request rejects. Guards against the leak that caused sustained 429s
// after a burst of failures.
test("releases slot on rejected request", async () => { ... });
```

```python
# Verifies that parse_duration accepts both "1h30m" and "90m" and produces the same
# timedelta. The string form is user-facing; drift between formats has caused silent
# schedule misconfiguration before.
def test_parse_duration_equivalent_forms():
    ...
```

### Structure each test as Arrange / Act / Assert

Keep the three phases visually distinct. One behavior per test. If you find yourself writing a second `Act`, split into two tests.

### Prefer real dependencies at integration layer

Mocks at the unit layer are fine and often necessary. At the integration layer, mocking the thing you're integrating with defeats the purpose — use a real (or in-memory/test-container) version of the dependency.

### Deferred tests (features not yet built)

Write the test anyway, but mark it so the suite skips it. The test should still **compile/parse** so it doesn't rot. Use the idiom for the language:

| Language / framework | Deferred idiom |
| --- | --- |
| Jest / Vitest / Mocha | `test.skip("...", ...)` or `it.todo("...")` |
| pytest | `@pytest.mark.skip(reason="not yet implemented: ...")` or `@pytest.mark.xfail` |
| Go | `t.Skip("not yet implemented: ...")` |
| Rust | `#[ignore = "not yet implemented: ..."]` |
| JUnit | `@Disabled("not yet implemented: ...")` |
| RSpec | `skip "not yet implemented: ..."` or `pending` |
| Ruby minitest | `skip "not yet implemented: ..."` |

Always include a reason string naming the missing feature, so `grep` finds it later.

### Run the suite — expect failure

Run the new tests and confirm they fail for the right reason (assertion failure, not a typo or import error). A test that passes before you've written any code is almost certainly broken.

---

## Phase 7 — Implement Production Code (Green)

Write the smallest change that makes the failing tests pass. Resist adding functionality that no test demands — unneeded code is unvalidated code.

Run the suite. All non-deferred tests should pass. If a deferred test is now implementable, remove the skip and verify it too.

---

## Phase 8 — Refactor

With tests green, clean up:

- Remove duplication in code and tests.
- Rename for clarity.
- Extract helpers only when a pattern is clearly repeated (three times is a good threshold).
- Tighten types and narrow interfaces.

Rerun the suite after every meaningful change. If a refactor turns a test red, revert and try a smaller step — don't edit tests to match broken code.

---

## Phase 9 — Running Tests

Confirm the project's test command rather than guessing. Typical forms:

```bash
# JavaScript / TypeScript
npm test
npx jest path/to/file.test.ts
npx vitest run path/to/file.test.ts

# Python
pytest path/to/test_file.py
pytest path/to/test_file.py::test_name -x

# Go
go test ./...
go test -run TestName ./pkg/...

# Rust
cargo test
cargo test test_name
cargo test -- --ignored  # run deferred tests

# Java (Gradle / Maven)
./gradlew test --tests com.example.ThingTest
mvn -Dtest=ThingTest test

# Ruby
bundle exec rspec spec/thing_spec.rb
bundle exec rake test TEST=test/thing_test.rb
```

Useful practices regardless of language:

- Run the **narrowest** scope first (single test), widen outward. Fast feedback beats full-suite ceremony.
- Run the full suite before committing.
- Check that coverage doesn't regress on the areas you touched — but don't chase a coverage number; chase meaningful tests.

---

## Tone and Style

- Be direct. Ask one phase at a time and wait for a response before advancing.
- Do not write any code until Phase 6.
- Keep questions short — prefer bullet lists over paragraphs.
- If the user wants to skip a phase, respect that — but call out what you're trading away (e.g. "skipping edge-case reasoning means we'll likely circle back for bug fixes").

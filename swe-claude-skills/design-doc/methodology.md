# Design-Doc Methodology

Deeper reference for the `design-doc` skill. The `SKILL.md` file is the conversational walkthrough; this file explains the reasoning behind each section, common failure modes, and the handoff with `spec-decompose`.

---

## Why design docs exist

A design doc is a **thinking artifact**, not a documentation artifact. Its job is to:

1. Force the author to articulate assumptions they haven't questioned.
2. Surface disagreement early, when it's cheap (prose) rather than late (code).
3. Leave a record of why the approach was chosen, so future maintainers can evaluate whether the reasoning still holds.

A design doc that was never disagreed with in review is usually a sign the reviewers weren't engaged, not that the design was perfect.

---

## Section-by-section guidance

### Problem & Context

The most common failure: writing the problem as "we need to build X." X is a solution. The problem is what happens if X doesn't exist.

Test: can you state the problem without naming the proposed solution? If not, keep extracting.

**Good**: "Users cannot see their own audit log, so compliance investigations require support tickets that take 3 days to resolve."

**Bad**: "We need an audit log UI."

Success criteria deserve the same test: a success criterion phrased as "we shipped the audit log UI" is a delivery milestone, not a success criterion. "A compliance officer can answer a typical audit question in under 5 minutes without filing a ticket" is a success criterion — it's observable, falsifiable, and doesn't assume the solution.

### Constraints

The distinction between hard and soft constraints is load-bearing. Hard constraints eliminate options; soft constraints shape them. If everything is listed as hard, the design becomes a constraint-satisfaction puzzle with no room for judgment.

Non-goals deserve their own emphasis because reviewers tend to expand scope. An explicit "we are not solving the pricing display in this design" saves a page of sidebar discussion.

### Options considered

Two is the minimum; three is usually right. Patterns for the third option:

- **Do nothing / extend the existing mechanism.** Often the correct answer and rarely considered.
- **Buy vs. build.** Is there a library / managed service that solves this?
- **Staged / phased approach.** Do the minimum now, revisit the harder version later.

A single-option design doc is almost always a post-hoc justification for a decision already made. Reviewers can smell this; the document loses credibility.

For each option, the **reversibility** column is the most underweighted and the most valuable. Reversibility is not a vibe — it's a specific claim: "we can undo this in a day" vs. "this requires a schema migration and coordinated client releases."

### Chosen approach

Level of detail: enough that a competent engineer could start implementation without asking a clarifying question about the overall shape. Not so much that you're writing pseudo-code.

Signs you're over-specifying:

- The doc is now longer than the eventual code.
- You're documenting decisions that will be made during implementation based on what the code looks like.
- You're listing PRs or commit boundaries — that's `spec-decompose`'s job.

Diagrams earn their space when:

- There's an ordering of operations that matters (sequence diagram).
- There's a data flow across multiple components (flowchart).
- There's a state machine.

Text is fine for everything else.

### Risks & rollback

The common failure is listing generic risks ("performance might regress") instead of specific ones ("the new join in `getUserOrders` will touch the `orders` hot path and could regress p99").

Specific risks have specific mitigations. Generic risks have generic hand-waving.

**Reversibility is the most underweighted dimension in design reviews.** A feature that can be flag-disabled and unshipped in a minute has a radically different risk profile than a schema migration that is hard to undo. State this bluntly.

### Test & validation plan

Pairs with the `tdd` skill at two levels:

- **Design level** (the job of this section in the design doc) — name the test (or the assertion shape) that proves each success criterion. This is TDD as a design stress-test: if you can't name the test, the success criterion is too abstract to verify, and the design is under-specified. Write behavior-level test names (one per user-visible outcome), not implementation-level test names (one per function — those are for the implementer).
- **Implementation level** — which test layers (unit/integration/e2e), what infrastructure is needed, manual verification steps. This is the handoff to the implementer. Include enough to make the test strategy legible; don't pre-specify individual test cases.

Failure modes in this section:

- "We'll write tests for it." — no design-level thinking happened. Push back.
- A list of 30 specific test functions — you've written the implementation in prose. Stop and cut.
- Success criteria from Phase 1 that don't appear here — either the criteria are unverifiable, or the test plan is incomplete. Either is a problem.

TDD as a design tool is underused. Engineers tend to think of it as "write tests first during implementation," but the same discipline applied at the design level catches whole classes of fuzzy thinking — vague success criteria, untestable behaviors, interfaces that resist being exercised from the outside — before any code is written.

### Open questions

A design doc with zero open questions is suspicious — it means the author flattened real uncertainty into false confidence, or didn't engage with the tricky parts.

Label each open question:

- **Blocking** — needs resolution before implementation starts.
- **Non-blocking** — can be answered during implementation.
- **Owner** — who has the info / authority to answer.

---

## Common failure modes

- **Template-completionism** — filling every section even when nothing meaningful is there. Cut empty sections; a 1-page doc with content beats a 5-page doc with ceremony.
- **Solution-as-problem** — addressed above.
- **Single-option analysis** — the "alternatives considered" section is one sentence dismissing straw men.
- **No rollback discussion** — especially dangerous for schema / API / auth changes.
- **Optimistic estimates** — the "effort" numbers for the chosen option are always smaller than for alternatives. Be honest.
- **Premature spec-decomp** — the doc starts listing PRs. Stop. Design first, decompose second. See below.
- **Retroactive rationalization** — the decision is already made and the doc exists to justify it. Reviewers feel this. Be willing to change the chosen approach in response to review; if not, the doc is theater.

---

## Relationship to `spec-decompose`

**design-doc** and **spec-decompose** are the two halves of pre-implementation planning:

| Design-doc | Spec-decompose |
|---|---|
| Decides *what* and *why* | Decides *how to ship* |
| Output: approved approach | Output: ordered list of PR-sized slices |
| Evaluated by: "is this the right thing to build?" | Evaluated by: "can each slice ship on its own?" |
| One per feature | One per approved design |

The natural flow is **design-doc → review → approval → spec-decompose → implementation**. Merging the two is tempting but usually harmful: a doc that tries to do both produces a weak design argument buried under implementation mechanics, and reviewers can't tell whether they're reviewing the approach or the delivery plan.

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

### When to flow back

It's normal to start a `spec-decompose` session and find that the slicing doesn't work because of an architectural gap. When this happens:

1. Stop decomposing.
2. Name the gap explicitly — "the slicing only works if we add a coordinator service we didn't discuss."
3. Go back to the design doc, add the missing piece, get it re-reviewed.
4. Resume decomposition.

Do not paper over a design gap by inventing an intermediate slice to "bridge" it. The slice will carry the unresolved decision, and reviewers will litigate it under the wrong heading.

### When to skip `spec-decompose`

If the work is genuinely three obvious stages with no disagreement about ordering, don't produce a separate decomposition artifact. Add a short "rollout plan" section at the end of the design doc. Reserve `spec-decompose` for features where the slicing is itself non-trivial — usually 4+ slices, cross-team dependencies, or user-visible staging.

---

## Output conventions

Unless the team has its own convention:

- Markdown, in the repo at `docs/designs/<YYYY-MM-DD>-<slug>.md` or the equivalent.
- Filename includes the date so ordering is obvious and multiple designs for the same feature over time are distinguishable.
- Linked from the relevant issue / PR.
- Never more than 3 pages; if you're past that, either the design is too big (decompose) or too unresolved (keep thinking).

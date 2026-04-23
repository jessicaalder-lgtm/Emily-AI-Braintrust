---
name: skill-builder
description: Interactive walkthrough for creating a well-formed Claude skill folder that follows Anthropic's conventions. Elicits concrete use cases and trigger phrases, chooses the right structure (SKILL.md, optional scripts/references/assets), writes the YAML frontmatter with correct syntax, drafts the body, and validates via triggering tests and functional tests before the skill is considered done. Use when the user says "create a skill for X", "let's build a skill", "help me turn this workflow into a skill", "write a SKILL.md", or wants to capture a repeatable workflow as a reusable skill. Produces a skill directory ready to upload to Claude.ai or drop into Claude Code.
---

# Skill Builder — Create a Well-Formed Claude Skill

Guide the user through producing a Claude skill that is correctly structured, clearly scoped, reliably triggered, and actually tested. The goal is a skill another engineer could drop into their project with confidence — not a folder of plausible Markdown.

See [methodology.md](methodology.md) for the deeper reference: the full file-structure rules, YAML frontmatter field-by-field, description patterns (good and bad), progressive-disclosure decisions, common skill patterns, and a troubleshooting guide.

This skill condenses Anthropic's *Complete Guide to Building Skills for Claude*. Consult the PDF directly (`swe-claude-skills/The-Complete-Guide-to-Building-Skill-for-Claude.pdf`) for the authoritative source.

---

## Phase 1 — Identify 2–3 Concrete Use Cases

Ask:

> What is this skill for? Give me 2–3 specific user-facing moments where Claude should engage this skill. For each, describe what the user says, what Claude should do, and what the result looks like.

Good use case format:

```
Use case: Sprint planning
Trigger: User says "help me plan this sprint" or "create sprint tasks"
Steps: fetch current project status → analyze velocity → suggest priority → create tasks
Result: Fully planned sprint with tasks created
```

Red flags to push back on:

- **Too vague** — "helps with projects" is not a use case.
- **Single use case** — a skill with only one trigger usually belongs in a conversation, not a skill.
- **More than ~5 use cases** — the skill is trying to be two skills. Split it.

State the use cases back as a bulleted summary and confirm before moving on. These become the **trigger phrases** in the description and the **test cases** in Phase 7.

---

## Phase 2 — Classify the Skill

From Anthropic's guide, three common categories. Place the skill in one; the classification drives structure.

- **Document & asset creation** — consistent high-quality output (docs, designs, code, reports). Template-heavy. Typically needs `assets/`.
- **Workflow automation** — multi-step processes with a defined methodology. Phased SKILL.md with optional validation scripts. Typically needs `scripts/` if any step is deterministic.
- **MCP enhancement** — workflow guidance on top of an existing MCP server. Embeds best practices for using the tools the MCP already exposes.

If the user can't place it cleanly, that's usually a sign the skill is underscoped. Go back to Phase 1.

---

## Phase 3 — Decide on Auto-Invocation vs. Manual-Only

Every skill needs an explicit decision: should Claude auto-invoke it based on the description, or should it only fire when the user types `/<skill-name>`?

Guidance:

| Auto-invoke (omit `disable-model-invocation`) | Manual-only (`disable-model-invocation: true`) |
|---|---|
| Triggers are unambiguous ("review this PR", "this is broken") | Triggers overlap with normal conversation |
| Skill adds discipline to a task the user is doing anyway | Skill is a heavy phased Q&A that would interrupt flow |
| Running the skill is the right behavior almost every time the triggers match | User benefits only sometimes; user should opt in |

Default to manual-only if in doubt. An over-triggering skill gets disabled; a manually-invoked skill stays useful. You can always flip it after testing.

---

## Phase 4 — Plan the Folder Structure

Minimum structure:

```
<skill-name>/
└── SKILL.md
```

Add only what's needed:

- `scripts/` — deterministic executable code (Python, Bash) the skill can call. Use when language instructions aren't reliable enough (e.g. validation, formatted output).
- `references/` — longer documentation loaded only when Claude needs it. Use when SKILL.md would otherwise exceed ~5,000 words or contain reference material not needed on every invocation.
- `assets/` — templates, fonts, icons, prompts used in the skill's output.

**Forbidden**:

- `README.md` inside the skill folder. (A repo-level README *outside* the skill folder is fine and encouraged for distribution.)
- Any file named other than `SKILL.md` for the main entry (case-sensitive).

Decide now what the skill needs. Err toward minimal — a single SKILL.md is often enough.

---

## Phase 5 — Write the YAML Frontmatter

Frontmatter goes at the very top of `SKILL.md`, between `---` delimiters. This is the **only** part of the skill that's always loaded into Claude's context, so it matters more than any other 200 characters in the file.

Required fields:

- `name`: kebab-case, no spaces, no capitals, no underscores. Matches the folder name. Never contains `claude` or `anthropic` (reserved).
- `description`: under 1024 characters, no XML angle brackets (`<` `>`), and **must include both what the skill does and when to use it**. Include the specific trigger phrases a user would actually say.

Optional fields:

- `disable-model-invocation: true` — manual-only (see Phase 3).
- `license`, `compatibility`, `metadata` — as needed.
- `allowed-tools` — restrict which tools the skill can call.

Description template (what + when + triggers):

```
[What it does in one sentence]. [Key capabilities]. Use when [user trigger phrases and task conditions]. [Optional: what not to use for].
```

See `methodology.md` for worked good/bad examples. Review the description against these checks before moving on:

- [ ] Includes what the skill does.
- [ ] Includes when to use it (triggers).
- [ ] Names specific phrases a user would say.
- [ ] Mentions file types, tools, or domains if relevant.
- [ ] Under 1024 characters.
- [ ] No `<` or `>` characters.

If the user is new to writing descriptions, draft one, then ask Claude: *"When would you use the `<skill-name>` skill?"* — Claude will quote the description back and you can see what it actually implies to the model.

---

## Phase 6 — Draft the SKILL.md Body

Keep it under ~5,000 words. If it wants to be longer, move detail to `references/`.

A structure that adapts well to most skills:

```markdown
---
name: <name>
description: <...>
---

# <Skill Name> — <one-line tagline>

<1–3 sentence framing: what the skill does, what the core idea is.>

<Optional: link to methodology.md / references/ for deep material.>

---

## Phase 1 — <First major step>

Ask the user (if interactive) or describe what Claude does. Give concrete examples. Call out anti-patterns.

## Phase 2 — <Next step>

...

---

## Tone and Style

- How the skill should behave (terse vs. verbose, ask-one-phase-at-a-time vs. run-to-completion).
- Things to refuse or push back on.
- Things to always do.
```

Rules of thumb for the body:

- **Be specific and actionable.** `Run python scripts/validate.py --input <file>` beats `Validate the data first`.
- **Put critical instructions at the top** of the relevant section, not buried.
- **Use bullet points and numbered lists** over long paragraphs. Claude and humans both scan these better.
- **Include error handling.** For every failure mode the skill is likely to encounter, describe what it looks like and what to do.
- **Reference bundled files clearly.** When pointing at `methodology.md`, `references/*.md`, or `scripts/*.py`, say what's in them and when to consult them.
- **Embed examples.** One worked example is worth three paragraphs of rules.

If a deterministic check matters (schema validation, format check, compliance rule), consider a script in `scripts/` rather than relying on language instructions. Code is deterministic; language interpretation isn't.

---

## Phase 7 — Test the Skill (Triggering)

A skill that doesn't trigger is useless. A skill that triggers on everything gets disabled. Test both sides before declaring done.

Draft two lists:

**Should trigger** (3–5 phrases):
- Paraphrased versions of the triggers in the description.
- Natural ways a user might actually say them, not the exact phrases.

**Should NOT trigger** (3–5 phrases):
- Adjacent topics that sound similar but aren't in scope.
- The "also covers this" edge cases the user should route to a different skill.

Run each phrase in a test conversation. For each case record whether Claude loaded the skill. Expected: ~90% trigger rate on the should-trigger list, ~0% on the should-not list.

**Fixes**:

- **Under-triggering** → description is too generic or missing key trigger phrases. Add them. Name the tools/file types/workflows.
- **Over-triggering** → description is too broad. Add negative triggers ("Use for X. Do NOT use for Y — see the `<other-skill>` skill").

---

## Phase 8 — Test the Skill (Functional)

Once triggering is reliable, test that the skill actually produces the right output.

For each use case from Phase 1:

1. Run the triggering phrase in a fresh conversation.
2. Follow the skill through to completion.
3. Check the output against expectations: structure, correctness, tone, any specific formatting.
4. Note any place Claude went off-script, asked for something the skill didn't cover, or produced low-quality output.

Feed the findings back into the skill. Typical fixes:

- Ambiguous step → rewrite with a concrete example.
- Instruction ignored → move it earlier or mark with `## Important` / `## Critical`.
- Inconsistent results → the instruction is interpretation-dependent; pull the check into a script.

Iterate. Skills are living documents; the first draft is almost never the final.

---

## Phase 9 — Final Validation and Delivery

Run through the checklist:

- [ ] Folder name is kebab-case.
- [ ] `SKILL.md` exists with exact case.
- [ ] YAML frontmatter has `---` delimiters, valid `name`, valid `description`.
- [ ] No `<` or `>` in frontmatter.
- [ ] No `README.md` inside the skill folder.
- [ ] SKILL.md is under ~5,000 words; longer material is in `references/`.
- [ ] Triggering tested (positive + negative).
- [ ] Functional tests pass on all stated use cases.
- [ ] If the skill uses scripts, they're executable and their commands appear in the SKILL.md body.
- [ ] If the skill uses assets or references, they're linked from SKILL.md.

Tell the user how to install it: drop the folder into `.claude/skills/` in their project, or upload the zipped folder via Claude.ai Settings → Capabilities → Skills.

---

## Tone and Style

- Push back on vague descriptions. A skill's description is the most important 200–1000 characters in it — worth iterating until it's right.
- Favor minimal structure. A single well-written `SKILL.md` beats an over-architected folder with unused `scripts/` and `assets/`.
- Test before declaring done. An untested skill is a hope, not a capability.
- When the user is building their first skill, walk slowly. When they've built several, skip straight to the frontmatter once use cases are clear.

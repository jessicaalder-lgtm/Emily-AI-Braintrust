# Skill Builder Methodology

Deeper reference for the `skill-builder` skill. The `SKILL.md` file is the conversational walkthrough; this file is the rulebook, template library, and troubleshooting guide for building well-formed Claude skills.

**Authoritative source**: Anthropic's *Complete Guide to Building Skills for Claude*. A local copy lives at `swe-claude-skills/The-Complete-Guide-to-Building-Skill-for-Claude.pdf`. When this document and the PDF disagree, the PDF wins — update this methodology to match.

---

## Core design principles (from the guide)

1. **Progressive disclosure.** Three levels, always loaded in order:
   - **Level 1** — YAML frontmatter: always in Claude's system prompt.
   - **Level 2** — SKILL.md body: loaded when Claude decides the skill is relevant.
   - **Level 3** — Linked files (scripts, references, assets): loaded on demand.

   Design for this. Put trigger information in the description, core workflow in SKILL.md, deep reference in linked files. Claude pays a context cost for every token of each level that loads.

2. **Composability.** Multiple skills can be loaded at once. Your skill should not assume it's the only one. Avoid grand claims ("for all code review") that overlap other skills; name your scope and defer where appropriate.

3. **Portability.** A skill works identically across Claude.ai, Claude Code, and the API. Don't hard-code assumptions that are specific to one surface unless you state them in `compatibility`.

---

## File structure — allowed and forbidden

### The canonical layout

```
<skill-name>/
├── SKILL.md                 # Required. Exact case.
├── scripts/                 # Optional. Executable code.
│   ├── validate.py
│   └── format.sh
├── references/              # Optional. Docs loaded on demand.
│   ├── api-patterns.md
│   └── examples/
└── assets/                  # Optional. Templates, fonts, icons used in output.
    └── report-template.md
```

### Critical rules

- **`SKILL.md` is case-sensitive.** Not `skill.md`, not `SKILL.MD`, not `Skill.md`. Exactly `SKILL.md`.
- **Folder name is kebab-case.** `project-setup` ✅ — `Project Setup`, `project_setup`, `ProjectSetup` all ❌.
- **No `README.md` inside the skill folder.** Documentation goes in `SKILL.md` or `references/`. A repo-level README *outside* the skill folder is fine for distribution.
- **No `claude` or `anthropic` in the skill name.** These prefixes are reserved.

### When to use each subfolder

- `scripts/` — when the skill needs a deterministic step. Validation, format conversion, data extraction, API calls with specific parameters. Language instructions are interpretation-dependent; code is not. Use scripts when getting it wrong is expensive.
- `references/` — when the skill needs documentation that's valuable but too long to load every time. API references, long examples, deep methodology. Link to them from SKILL.md so Claude fetches only when needed.
- `assets/` — when the skill produces output based on templates. Document templates, style guides, image assets, prompt templates.

### When NOT to add subfolders

- Don't create `scripts/` for code that's documented inline in SKILL.md but never actually run.
- Don't create `references/` with a single short file — inline it.
- Don't create `assets/` for content the skill doesn't produce.

Minimalism signals care. An over-structured skill looks cargo-culted.

---

## YAML frontmatter, field by field

### Structure

```yaml
---
name: skill-name
description: What it does and when to use it.
---
```

Delimiters are exactly `---` on their own lines. Missing or mismatched delimiters are the most common parse failure.

### `name` (required)

- kebab-case only.
- No spaces. No capitals. No underscores.
- Matches the folder name.
- Never contains `claude` or `anthropic`.

Examples:
- `sprint-planner` ✅
- `code-review-helper` ✅
- `sprint_planner` ❌ (underscore)
- `Sprint Planner` ❌ (space and capitals)
- `claude-helper` ❌ (reserved prefix)

### `description` (required)

The most important field in the file. This is how Claude decides whether to load your skill.

**Rules**:
- Under 1024 characters.
- Must include both **what it does** and **when to use it**.
- No XML angle brackets (`<` or `>`) — security restriction.
- Include specific trigger phrases a user would actually say.
- Mention file types, tools, or domains if relevant.

**Template**:

```
[What it does in one sentence]. [Key capabilities]. Use when [user trigger phrases and task conditions]. [Optional: what not to use for].
```

**Good examples** (from Anthropic's guide):

> Analyzes Figma design files and generates developer handoff documentation. Use when user uploads .fig files, asks for "design specs", "component documentation", or "design-to-code handoff".

> Manages Linear project workflows including sprint planning, task creation, and status tracking. Use when user mentions "sprint", "Linear tasks", "project planning", or asks to "create tickets".

**Bad examples** and why:

| Description | Problem |
|---|---|
| `Helps with projects.` | Too vague. No triggers. |
| `Creates sophisticated multi-page documentation systems.` | Missing when / triggers. |
| `Implements the Project entity model with hierarchical relationships.` | Too technical. No user-facing triggers. |

### Optional fields

- `disable-model-invocation: true` — prevent auto-invocation. User must type `/<skill-name>` to engage.
- `license` — for open-source distribution (e.g., `MIT`, `Apache-2.0`).
- `compatibility` — 1–500 characters describing environment requirements (intended product, required packages, network needs).
- `metadata` — any custom key-value pairs. Suggested keys: `author`, `version`, `mcp-server`, `category`, `tags`.
- `allowed-tools` — restrict which tools the skill may call. Example: `"Bash(python:*) Bash(npm:*) WebFetch"`.

Full-featured example:

```yaml
---
name: sprint-planner
description: Plans sprints using Linear data. Use when user says "plan the sprint" or "create sprint tasks in Linear".
license: MIT
metadata:
  author: Acme Corp
  version: 1.2.0
  mcp-server: linear
  tags: [planning, linear]
---
```

### Security notes

- No XML angle brackets anywhere in the frontmatter — YAML parsing is safe, but these could inject tokens into Claude's system prompt.
- YAML is parsed in safe mode; code execution via `!!python/object` etc. is disallowed by the platform.

---

## Writing the SKILL.md body

### Target length

Under ~5,000 words. If longer, move detail to `references/`. The body loads when Claude decides the skill is relevant — a 10,000-word body spends budget on every invocation.

### Structure that works

```markdown
---
name: <name>
description: <...>
---

# <Skill Name> — <one-line tagline>

<1–3 sentences: what the skill does, what the core idea is.>

<Link to methodology.md / references/ if they exist.>

---

## Phase 1 — <First step>
## Phase 2 — <Next step>
...

---

## Tone and Style
```

Alternative structures (both common):

- **Step-based** (above) — for skills that walk the user through a process.
- **Reference-based** — for skills that answer "how do I X in this context?" with sections by topic.

### Writing principles

- **Be specific and actionable.** `Run python scripts/validate.py --input <file>.csv` beats `Validate the data first`.
- **Put critical instructions up front.** If something must be done, don't bury it three sections deep.
- **Bullet points and numbered lists** over paragraphs. Both Claude and human readers scan faster.
- **One worked example** is worth three paragraphs of rules.
- **Name error conditions** with what they look like and what to do.
- **Reference bundled files with purpose.** Not `see scripts/validate.py` — write `Before proceeding, run scripts/validate.py to confirm schema. Exits non-zero if the input is malformed.`

### Language to avoid

- **Vague verbs.** "Handle," "process," "deal with" — replace with specific operations.
- **Hedging.** "You might want to consider possibly validating" — just say "validate."
- **Performative thoroughness.** Paragraphs that look complete but don't tell Claude what to do.

---

## Common skill patterns (from the guide)

These emerged from Anthropic's internal and partner-built skills. Map your skill to one (or a combination) to inherit a proven structure.

### Pattern 1 — Sequential workflow orchestration

Steps in a specific order, each with inputs and expected outputs. Explicit step dependencies, validation at each stage, rollback instructions on failure.

Use when: the user's problem decomposes into a known sequence.

### Pattern 2 — Multi-MCP coordination

Workflows that cross services. Clear phase separation, data passing between MCPs, validation before advancing, centralized error handling.

Use when: the skill's value is coordinating across services the user already has connected.

### Pattern 3 — Iterative refinement

Produce an initial output, check quality, refine, repeat. Explicit quality criteria, validation scripts, a stop condition.

Use when: first-draft output is never good enough and the skill's value is the iteration loop.

### Pattern 4 — Context-aware tool selection

Same desired outcome, different tools based on context. Decision tree based on inputs, fallback options, transparency about the choice.

Use when: the same user ask maps to different MCP servers or tools depending on what the user has available.

### Pattern 5 — Domain-specific intelligence

Embed expertise beyond tool access. Domain checks before action, comprehensive audit trail, clear governance.

Use when: the skill's value is knowing the rules of a domain (compliance, safety, editorial standards) rather than orchestrating tools.

---

## Testing (what "done" actually means)

The guide's three-layer test model:

### 1. Triggering tests

Goal: Claude loads the skill at the right times.

- **Should trigger** (5 phrases): obvious and paraphrased forms of the intended triggers.
- **Should not trigger** (5 phrases): adjacent topics that are out of scope.

Pass rate target: ~90% on should-trigger, ~0% on should-not-trigger. Miss either and adjust the description.

Debugging shortcut: in a fresh conversation, ask Claude *"When would you use the `<skill-name>` skill?"* It will quote the description back. If the result doesn't match your intent, the description is the problem.

### 2. Functional tests

Goal: the skill produces correct outputs.

For each use case from Phase 1 of the walkthrough:

- Valid outputs generated.
- API/tool calls succeed.
- Error handling works.
- Edge cases covered.

### 3. Performance comparison

Goal: prove the skill improves on baseline.

Compare the same task with and without the skill:
- Number of clarifying questions.
- Tool calls required.
- Tokens consumed.
- Success rate.

Optional for internal skills; strongly recommended for any skill shared beyond the original author.

---

## Iterating based on production signal

### Under-triggering

**Symptoms**: skill never loads automatically; users have to invoke it manually; support questions about when to use it.

**Fix**: the description is too generic or missing key phrases. Add concrete terminology. Name file types. Name the tools/workflows it applies to.

### Over-triggering

**Symptoms**: skill loads for unrelated queries; users disable it; confusion about purpose.

**Fix**: add negative triggers (`Use for X. Do NOT use for Y — see the <other-skill> skill.`). Narrow the description to the actual scope.

### Instructions not followed

**Symptoms**: skill loads but Claude deviates from the instructions.

Causes and fixes:

| Cause | Fix |
|---|---|
| Instructions too verbose | Trim. Move reference detail to `references/`. |
| Critical instructions buried | Move to the top. Use `## Important` or `## Critical` headers. |
| Ambiguous language ("handle properly") | Replace with specific checks and values. |
| Interpretation-dependent logic | Move to a `scripts/` validator. Code is deterministic. |

### Large-context issues

**Symptoms**: skill feels slow; responses degrade.

Causes and fixes:

- SKILL.md too large → move to `references/`, target < 5,000 words.
- Too many skills enabled at once → recommend selective enablement to users (20–50 is a practical ceiling).

---

## Auto-invocation vs. manual-only decisions

The guide doesn't prescribe a hard rule; this is a judgment call. A framework:

| Auto-invoke | Manual-only (`disable-model-invocation: true`) |
|---|---|
| Unambiguous triggers | Triggers overlap normal conversation |
| Adds discipline to a task already underway | Large phased Q&A that would interrupt flow |
| Nearly always the right behavior when triggers match | Valuable only in specific contexts |
| Low cost if over-invoked (advisory skill) | High cost if over-invoked (blocks with questions) |

When in doubt, start manual-only and flip to auto after triggering tests pass cleanly. Over-triggering is a trust-destroying failure mode; under-triggering is an inconvenience.

---

## Troubleshooting (common upload/load failures)

| Symptom | Likely cause | Fix |
|---|---|---|
| "Could not find SKILL.md" | Wrong filename case | Rename to exactly `SKILL.md` |
| "Invalid frontmatter" | Missing `---` delimiters, unclosed quotes | Check YAML syntax with a linter |
| "Invalid skill name" | Spaces, capitals, or underscores in `name` | Convert to kebab-case; match folder name |
| Skill won't trigger | Description too generic | Add specific triggers; name tools/file types |
| Skill over-triggers | Description too broad | Add negative triggers; narrow scope |
| MCP calls fail inside skill | MCP server not connected, auth expired, wrong tool name | Verify MCP independently first, then check tool name case |

---

## Checklist (the definition of done)

### Before you start

- [ ] 2–3 concrete use cases identified.
- [ ] Category chosen (doc/asset, workflow, MCP enhancement).
- [ ] Auto-invoke vs. manual-only decided.
- [ ] Folder structure planned.

### During development

- [ ] Folder named in kebab-case.
- [ ] `SKILL.md` exists with exact case.
- [ ] YAML frontmatter has `---` delimiters.
- [ ] `name` field: kebab-case, no spaces/capitals, matches folder.
- [ ] `description` includes what + when + triggers, under 1024 chars.
- [ ] No `<` or `>` anywhere in frontmatter.
- [ ] Instructions are clear and actionable.
- [ ] Error handling included.
- [ ] Examples provided.
- [ ] References and scripts clearly linked.
- [ ] No `README.md` inside the skill folder.

### Before use

- [ ] Triggering tests pass (positive + negative).
- [ ] Functional tests pass on all stated use cases.
- [ ] Tool integration works (if applicable).
- [ ] Folder is zipped if uploading to Claude.ai.

### After deployment

- [ ] Test in real conversations.
- [ ] Monitor for under- or over-triggering.
- [ ] Collect feedback and iterate on description/instructions.
- [ ] Bump the version in `metadata` when changes ship.

---

## Distribution

Current options:

- **Claude Code / project-local**: drop the folder into `.claude/skills/` in the project. No zipping required. Auto-loaded on next session.
- **Claude.ai**: Settings → Capabilities → Skills → Upload (zipped folder).
- **Organization-level**: admins can deploy skills workspace-wide with automatic updates.
- **GitHub hosting**: public repo with a repo-level README (outside the skill folder), example usage, and installation instructions.
- **API**: `container.skills` parameter on Messages API requests; `/v1/skills` endpoint for management. Requires the Code Execution Tool beta.

When hosting on GitHub: the repo-level README is for humans and lives *outside* the skill folder. The skill folder itself must not contain a `README.md`.

---

## Sources and further reading

- Anthropic's *Complete Guide to Building Skills for Claude* (PDF at `swe-claude-skills/The-Complete-Guide-to-Building-Skill-for-Claude.pdf`) — the authoritative source.
- Anthropic skills repo: `anthropics/skills` — production examples worth reading before building anything non-trivial.
- Skill-creator skill (available on Claude.ai and for Claude Code) — Anthropic's own interactive skill builder; useful as a reference implementation.

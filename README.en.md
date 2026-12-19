# EduHarness Foundation
### AI Coding Agent Harness Template for Educators

[한국어 →](README.md)

---

## What is Harness Engineering?

Instead of explaining context to AI every time, it's the practice of **designing the environment itself** where AI can work with consistent quality.

| | Prompt Engineering | Harness Engineering |
|---|---|---|
| Method | Re-explain context every session | Delegate upfront via rules and structure |
| Result | Consistency is hard to maintain | Structurally consistent quality |

---

## The 4 Core Components

| Component | Role | Files |
|---|---|---|
| 📜 Constitution | Rules and principles AI must follow | `CLAUDE.md`, `AGENTS.md` |
| 🏗 Work Structure | Blueprint defining what to build and how | `architecture.md`, `progress.md` |
| ✅ Verification | Quality criteria for evaluating outputs | `.husky/pre-commit`, `docs/verification-rubric.md` |
| 🔄 Execution Loop | Automated modify→verify→repeat workflow | `.claude/skills/execution-loop/` |

---

## Quick Start (5 minutes)

### Step 1: Get the template

Click **"Use this template"** on GitHub → Create new repository

### Step 2: Start in one shot

```
/quickstart
```

Automatically handles environment check → CLAUDE.md initialization → first verification. No need to run other skills first.

> For more granular initialization, you can run `/edu-harness-init` directly.

### Step 3: Build your first feature

```
/edu-harness Build a student quiz feature. Design it as formative assessment.
```

> Natural language also works without the slash command.
> "Build a quiz feature", "Add a grade management screen" → automatically triggers the `/edu-harness` workflow.

### Step 4 (optional): Turn on pre-commit checks

`.husky/pre-commit` only runs once husky is wired up. After you create `package.json` (for example with `npx create-next-app`, which `/quickstart` suggests), run in the project root:

```bash
npm install --save-dev husky
npm pkg set scripts.prepare=husky   # re-wires automatically on every npm install
npx husky                           # points git hooks at .husky (leaves pre-commit untouched)
```

> `npx husky init` overwrites `.husky/pre-commit` with a single `npm test` line. If you use init, follow the order in section 4 of the [Detailed Harness Guide](docs/harness-guide.en.md).

---

## The /edu-harness 7-Stage Cycle

That one line automatically runs all 7 stages below.

```
Plan → Agree on Done → Edu Design → Build → Pedagogy Review → Verify → Harness Evolution
```

| Stage | Key Action | Why |
|-------|-----------|-----|
| 1. Plan | Identify affected files and risks | Blueprint before writing code |
| 2. Agree on Done | Sprint contract — define "complete" explicitly | Align AI and human expectations upfront |
| 3. Edu Design | Decide formative/summative, design feedback messages | Ensure code serves educational purpose |
| 4. Build | Write code with unit tests + accessibility tests | Actual implementation |
| 5. Pedagogy Review | Cross-check API↔frontend shape | Verify no answer leakage, retry policies |
| 6. Verify | `verify.sh` 6-dimension automated scoring | Score-based APPROVED/REJECTED |
| 7. Harness Evolution | Auto-accumulate rules in `CLAUDE.md` | AI quality improves each loop |

With each loop, rules accumulate in `HARNESS_CHANGELOG.md`, and rubric gaps are surfaced for review.
**Code changes are delegated to AI; rubric changes require human approval** — this prevents the Goodhart's Law trap.

---

## Try It Now

```
# Quiz (formative assessment)
/edu-harness Build a multiple-choice quiz feature for students. Design as formative assessment.

# Quiz (summative assessment)
/edu-harness Build a final exam quiz feature. Design as summative assessment.

# Teacher grade management
/edu-harness Build a screen for teachers to view and edit student grades.

# Student login/signup
/edu-harness Build student login and signup. Include parental consent flow for under-14.

# Lesson list page
/edu-harness Build a lesson list page showing available courses. Include progress indicators.

# Learning progress dashboard
/edu-harness Build a student learning progress dashboard. Use growth-focused language.
```

---

## For Non-Education Projects

The base structure of EduHarness (constitution, verification, execution loop) works for any project.

When `/edu-harness-init` asks Q2 and you answer N, it automatically removes the education domain section from `CLAUDE.md`.
The `[EDU-DOMAIN]` checks in `verify.sh` auto-pass when no quiz/feedback components are found — no extra configuration needed.

```
/edu-harness-init
# Q2: Is this an education app? → N
# → Removes edu domain section from CLAUDE.md, keeps all coding rules and verification structure
```

---

## File Structure

```
edu-harness/
├── CLAUDE.md              # 📜 Constitution — core AI rules (project purpose + coding rules + edu domain)
├── AGENTS.md              # 📜 Constitution — 7 agent roles + tool permission matrix
├── architecture.md        # 🏗 Work Structure — tech stack, directories, data model
├── progress.md            # 🏗 Work Structure — current state, next steps, context anchor
├── HARNESS_CHANGELOG.md   # Harness evolution history (auto-updated on commit)
├── LICENSE                # MIT License
│
├── docs/
│   ├── example-walkthrough.md       # ⭐ Hands-on walkthrough (start here, Korean)
│   ├── customization-guide.ko.md    # Harness build guide (Korean)
│   ├── customization-guide.en.md    # Harness build guide (English)
│   ├── harness-guide.ko.md          # Detailed harness guide (Korean)
│   ├── harness-guide.en.md          # Detailed harness guide (English)
│   ├── education-principles.md      # Educational pedagogy reference
│   ├── verification-rubric.md       # 6-dimension verification rubric (Dim1–Dim6)
│   ├── wcag-checklist.md            # WCAG accessibility checklist
│   ├── decision-log.md              # Architecture Decision Records (ADR)
│   ├── harness-audit.md             # Quarterly harness audit checklist
│   ├── harness-audit-results.md     # Audit result history
│   └── PRD.md                       # Product requirements document
│
├── .husky/
│   └── pre-commit         # ✅ Pre-commit checks (blocks answer leaks and secrets + verify)
│
└── .claude/
    ├── settings.json      # Hook registration — verify after Bash, status summary on each prompt
    ├── agents/            # 🤖 7 role subagents (1:1 with AGENTS.md roles)
    │   ├── planner.md · coder.md · evaluator.md · reviewer.md
    │   └── tester.md · pedagogy-reviewer.md · harness-auditor.md
    ├── hooks/
    │   ├── harness-hook.sh       # 🔗 Script run by the settings.json hooks
    │   ├── harness-health.sh     # 🩺 Full status dashboard
    │   ├── system-check.sh       # 🔧 Environment check (19 items)
    │   ├── harness-checkpoint.sh # 💾 Level 2 self-repair (git stash)
    │   └── harness-evolve.sh     # 📝 Auto-log rule changes
    └── skills/
        ├── README.md             # Skill catalog
        ├── quickstart/           # 🚀 One-shot start (env check + init + verify)
        ├── edu-harness/          # 🎓 Feature entry point (7-stage cycle)
        ├── edu-harness-init/     # 🔧 Granular harness initialization (2 questions)
        ├── execution-loop/       # 🔄 Repeat until passing
        ├── objective-loop/       # 🎯 Repeat until score target + harness evolution
        └── verify/               # ✅ 6-dimension verification
```

---

## Skill Catalog

| Skill | Purpose | When to use |
|-------|---------|-------------|
| `/quickstart` | **One-shot start** — env check, init, first verify | **First thing after clone** |
| `/edu-harness-init` | Granular harness initialization | When re-init needed |
| `/edu-harness` | 7-stage feature implementation workflow | Every feature |
| `/execution-loop` | Auto-repeat until passing criteria met | When REJECTED |
| `/objective-loop` | Auto-repeat until score target + harness evolution | Score improvement |
| `/verify` | Measure 6-dimension quality score | Standalone check |

### Key Commands

```bash
bash .claude/hooks/harness-health.sh          # 🩺 Full status at a glance
bash .claude/skills/verify/verify.sh          # 📊 Code quality score (fast)
bash .claude/skills/verify/verify.sh --full   # 📊 Full check (lint+tsc+test)
bash .claude/hooks/system-check.sh            # 🔧 Environment diagnosis
```

---

## Harness Intensity

| Level | Situation | AI Autonomy |
|---|---|---|
| Strict | Payment/auth, student data, summative assessment | Low — approve each step |
| Balanced | General educational feature development | **Recommended** |
| Loose | Idea sketching, early prototype | High |

---

## Learn More

- [Hands-on Walkthrough: EduQuiz Mini (Korean)](docs/example-walkthrough.md) ⭐ Start here if new
- [Harness Setup Guide](docs/customization-guide.en.md)
- [Detailed Harness Guide (English)](docs/harness-guide.en.md)
- [Skill Catalog](.claude/skills/README.md)
- [한국어 가이드](docs/harness-guide.ko.md)

---

## Contributing

1. ⭐ Give it a **Star**
2. Suggest improvements via **Issues**
3. Share your classroom experience via **Discussions**

[MIT License](LICENSE)

# Harness Guide (English)

> EduHarness Foundation Detailed Usage Guide

---

## 1. What is Harness Engineering?

### Analogy: The Horse and the Saddle

An AI model is like a horse — powerful but without direction.
The harness is the saddle and the reins.

- The **same horse (model)** produces entirely different results with different harnesses
- A harness engineer is neither the rider nor the horse, but the saddle maker
- The nature of development has changed: from "writing code" to "designing the track for AI to run on"

### The 4 Pillars

| Pillar | Question | EduHarness Answer |
|--------|----------|------------------|
| **Context** | What should AI know? | `CLAUDE.md`, `architecture.md` |
| **Constraint** | What should AI NOT do? | `AGENTS.md`, `CLAUDE.md` forbidden list |
| **Verification** | How do we know AI did well? | `.husky/pre-commit`, tests |
| **Feedback** | How does AI record results? | `progress.md`, skills |

---

## 2. File Reference

### CLAUDE.md — Core AI Rulebook

Automatically loaded when an AI agent starts a session.
**This is the first file to customize.**

**What to include**:
- Project purpose (so AI knows "what this code is for")
- Coding rules (TypeScript, immutability, file size limits)
- Forbidden actions (file deletion, schema changes)
- Completion criteria (no claiming done without tests)
- Key commands (dev server, test, build)

**Warning**: If it's too long, AI won't read all of it. Keep it **concise with only essentials**.

### AGENTS.md — Agent Role Separation

Divides AI tasks into 4 roles to reduce cognitive load.

```
Planner → Coder → Reviewer → Coder (revisions) → Tester
```

**When is role separation effective?**
- Complex feature implementation (3+ files affected)
- When code review is needed
- When test coverage needs improvement

Simple edits (1-2 lines) don't need role specification.

### architecture.md — System Structure Guide

The "blueprint" that AI reads before writing code.

**Key purpose**: Tells AI "where this file should go" and "what modules this function should use."

**When to update**:
- Adding a new major component
- Changing data models
- Restructuring directories

### progress.md — Progress Tracker

A "current position indicator" for both AI and humans.

**Benefits for AI agents**:
- Understands context from previous session in a new session
- Prevents duplicate work
- Clear priority of next steps

**Update rule**: Read before starting work, always update after completion

---

## 3. Using Skills

Skills give AI agents "specialized roles."

### /start skill (Build a Classroom App)

Builds a classroom app from a ready-made template. No coding needed.

```
/start
```

It asks for the activity, grade, subject, and today's topic. It then creates the app, fills in the lesson content, and shows it to you. After you confirm the content and the checks pass, it starts the app and gives you the teacher code and an address that opens on your computer.

| Template | What students do | What the teacher sees |
|---|---|---|
| Formative quiz (`quiz`) | Answer multiple-choice questions; a wrong answer shows a hint and they try again | How many students got each question right on the first try |
| Exit ticket (`ticket`) | Write one line about the lesson and pick an understanding level | Lines grouped by level, "still hard for me" first |
| Opinion poll (`poll`) | Pick a position and optionally write a reason | A count per option with the reasons |

- The lesson content lives in one file, `src/lesson/content.ts`.
- The quiz questions are shuffled for each student. Set `shuffleQuestions` to `false` in that file to keep the written order.
- One folder holds one app. When you switch activities, the old content is kept in `.lesson-backup/`.
- Graded tests (summative assessment) are not covered by the templates. Build those with `/edu-harness`.
- To set up a development project rather than a classroom app, use `/quickstart`.

The templates and the conversation are in Korean. The step-by-step guide is in the [Korean README](../README.md#세-단계로-시작하기).

### /handout skill (Share with Students)

Opens the finished app on student devices. Saying "학생에게 나눠 줘" does the same thing.

```
/handout
```

It runs `verify.sh --full` first and does not share the app while there are problems left to fix. It then offers two ways:

| | Classroom Wi-Fi | Internet |
|---|---|---|
| Sign-up | None | A Vercel account and a response store (Upstash) |
| Where it opens | On the same Wi-Fi as the teacher's computer | Anywhere |
| Where responses are stored | The `.data/` folder on the teacher's computer | The store the teacher connected |

- The Wi-Fi option serves a built app with `npm run class`. Do not open `npm run dev` to other devices: it also serves addresses that expose the lesson content file, including the answers.
- The Wi-Fi option needs Claude running on the teacher's own computer. A cloud session opened from the web or a phone cannot serve the classroom.
- An app that Claude keeps running stops by itself after two hours at most. If class is later than that, say "학생에게 다시 나눠 줘" just before class.
- The Wi-Fi option does not work if the school network blocks connections between devices. Try it with one phone before class.
- There is no login, so anyone with the address can send responses. Treat the results as a reference, and clear them after class with "응답 모두 지우기" on the teacher screen.
- The internet option and access from a second device, such as a student's phone, have not been tested yet.

More detail is in the [Korean README](../README.md#학생에게-나눠-주기).

### /edu-harness skill (Main Workflow)

Runs the full pipeline for educational app development in one command:

```
/edu-harness Create a student grade display card.
Show name, score, and rank. Must meet WCAG 2.1 AA accessibility.
```

Internally orchestrates: Planner → Coder → Evaluator → Reviewer → verify.sh → HARNESS UPDATE.

### Non-education projects (General Workflow)

There is no separate skill — use `/edu-harness` as is. First answer N to Q2 ("Is this an education app?") in `/quickstart` (or `/edu-harness-init`); this removes the education domain section from `CLAUDE.md`. Then request features through the same entry point:

```
/edu-harness Create a user login feature.
```

### /verify skill (Standalone Verification)

Verify current code state:

```bash
bash .claude/skills/verify/verify.sh        # Quick check
bash .claude/skills/verify/verify.sh --full # Full check (lint + tsc + test)
bash .claude/skills/verify/verify.sh --self-critique  # With constitutional self-critique
```

### /execution-loop skill (Auto-fix Loop)

Automatically iterates fixes until APPROVED:

```
/execution-loop Fix all verify failures.
Keep repeating until APPROVED.
```

---

## 4. Pre-commit Hook Setup

The `.husky/pre-commit` file runs automatically before each commit.

### Turning it on

If you created the app with `/quickstart`, it is already on. If you added the harness to an existing project, run in the project root:

```bash
npm install --save-dev husky
npm pkg set scripts.prepare=husky
npx husky
```

`npx husky init` overwrites `.husky/pre-commit` with a single `npm test` line. If you ran it, restore the file with `git checkout -- .husky/pre-commit`.

The hook runs `verify.sh --full --strict` and blocks the commit when the verdict is REJECTED. When only part of your changes is staged, it also runs the static checks against the staged content itself. The checks themselves live in `.claude/skills/verify/verify.mjs`.

---

## 5. Adjusting Harness Intensity

### Too Strict?

Symptoms: AI requests approval for every task or is very slow

Fix:
- Reduce the "forbidden actions" list in CLAUDE.md
- Change "3+ files require approval" → "5+ files require approval"
- Prepare quick prompts for simple tasks

### Too Loose?

Symptoms: AI ignores rules or skips progress.md updates

Fix:
- Mark rules as "MANDATORY" at the top of CLAUDE.md
- Include rule compliance in session start prompts
- Strengthen pre-commit hooks

---

## 6. Project Type Examples

### Quiz/Assessment System

Add to CLAUDE.md:
```markdown
## Quiz System Rules
- Student score data: always encrypt at rest
- Correct answers: never expose directly to frontend
- All quiz attempts: must be logged
```

### Learning Progress Tracking

Add to architecture.md:
```markdown
## Progress Tracking Data Flow
Student activity → Progress table update → Dashboard real-time refresh
(No batch processing — real-time updates required)
```

### Course Material Management

Add to AGENTS.md:
```markdown
## Content Manager Role (Additional)
Role: File upload and classification logic
Access: storage/, content/ folders
Required: File size validation, upload only after virus scan
```

---

## 7. FAQ

**Q: What if CLAUDE.md gets too long?**
A: Split into docs/ folder. Keep CLAUDE.md as "table of contents + core rules" only. Move detailed content to docs/ and add reference links.

**Q: Do I need to re-explain the harness for each new session?**
A: No. CLAUDE.md is automatically loaded by Claude Code. Just ask "read progress.md" at the start of each session.

**Q: Can multiple developers use this together?**
A: Yes. Use progress.md as a shared state document, and run `git pull` before working to get the latest state.

**Q: What if AI ignores harness rules?**
A: 1) Start a new session 2) Request "re-read CLAUDE.md" 3) If it still ignores rules, bold the core rules at the top of CLAUDE.md

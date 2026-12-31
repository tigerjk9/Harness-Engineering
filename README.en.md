# EduHarness Foundation
### AI Coding Agent Harness Template for Educators

[한국어 →](README.md)

---

## New to coding? Start here

Teachers who have never written code can build a classroom app by typing `/start` and answering questions about the lesson. Three ready-made templates are included:

| Template | What students do | What the teacher sees |
|---|---|---|
| Formative quiz | Answer multiple-choice questions one at a time, shuffled for each student; a wrong answer shows a hint and a retry button | How many students got each question right on the first try |
| Exit ticket | Write one line about today's lesson and pick one of three understanding levels | Lines grouped by level, "still hard for me" first |
| Opinion poll | Pick a position and optionally write a reason | A bar per option with the reasons underneath |

<img src="docs/images/quiz-hint.jpg" width="220" alt="Quiz student screen showing a hint after a wrong answer">&nbsp;
<img src="docs/images/ticket-student.jpg" width="220" alt="Exit ticket student screen">&nbsp;
<img src="docs/images/poll-student.jpg" width="220" alt="Opinion poll student screen">

The templates and Claude's conversation are in Korean. Students enter a number or nickname only; there is no login. Say "학생에게 나눠 줘" (`/handout`) to open the app on student devices, either over classroom Wi-Fi with no sign-up or by deploying it.

You need a paid Claude plan (the Free plan does not include Claude Code), Node.js 20+ and Git. The [Korean README](README.md) has the step-by-step guide and lists what was and was not tested. The deployment path and access from a second device on school Wi-Fi have not been tested.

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

On a machine with Node.js 20+ and git, open Claude Code and type:

```
/quickstart
```

It checks the environment, creates the Next.js app, fills in `CLAUDE.md`, turns on pre-commit checks, and runs the first verification. You only answer the project name and whether it is an education app.

> `npx create-next-app .` fails here because the folder already has files. `/quickstart` uses `bash .claude/hooks/scaffold-next.sh`, which creates the app without overwriting harness files.

### Step 3: Build your first feature

```
/edu-harness Build a student quiz feature. Design it as formative assessment.
```

Plain requests such as "build a quiz feature" follow the same process.

---

## What Happens Automatically

Hooks in `.claude/settings.json` watch Claude's work. They stay silent when nothing is wrong.

| When | What happens |
|------|--------------|
| Session start | Claude is told the current verify result, any unfinished loop, and the last checkpoint |
| Right after a file edit | CRITICAL/HIGH problems in that file are reported as `file:line` with a fix. Claude fixes them on the spot |
| When Claude tries to finish | If changed files still have CRITICAL/HIGH problems, it is sent back once |
| On commit | `verify.sh --full` (static checks + lint + tsc + test) blocks the commit when REJECTED |
| Push / PR | GitHub Actions runs the same check again |

---

## What /edu-harness Does

```
Plan & agree on done → Edu design → Build → Independent review → Verify → Wrap up
```

| Stage | What |
|-------|------|
| 1. Plan and done criteria | Affected files, risks, and the definition of "done", approved in one round |
| 2. Edu design | Formative vs summative, retries, when answers are shown, feedback wording |
| 3. Build | Create a checkpoint, then implement with tests |
| 4. Independent review | Separate agents that did not write the code (evaluator, pedagogy-reviewer) check the criteria and pedagogy |
| 5. Verify | `verify.sh --full` |
| 6. Wrap up | Update `progress.md`; add one rule to `CLAUDE.md` if a mistake is likely to repeat |

Code changes are delegated to AI; verification criteria need human approval. Claude Code asks before editing the criteria files.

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

Answer "not an education app" in `/quickstart` and the education section is removed from `CLAUDE.md`. The answer-exposure and feedback-wording checks only fire on matching code, so nothing needs to be turned off.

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
│   ├── verification-rubric.md       # Verification criteria (17 automated checks + items for humans)
│   ├── wcag-checklist.md            # WCAG accessibility checklist
│   ├── decision-log.md              # Architecture Decision Records (ADR)
│   ├── harness-audit.md             # Quarterly harness audit checklist
│   ├── harness-audit-results.md     # Audit result history
│   └── PRD.md                       # Product requirements document
│
├── .husky/pre-commit      # ✅ verify --full before each commit
├── .github/workflows/harness.yml   # ✅ Same check on push/PR + harness self-tests
│
└── .claude/
    ├── settings.json      # Hooks (session start, after edit, before stop) + permissions
    ├── agents/            # 🤖 7 role subagents (1:1 with AGENTS.md roles)
    ├── hooks/
    │   ├── harness-hook.mjs      # 🔗 Hook implementation
    │   ├── harness-checkpoint.sh # 💾 Save / restore (never touches working files on save)
    │   ├── scaffold-next.sh      # 🚀 Create the Next.js app without overwriting the harness
    │   ├── system-check.sh       # 🔧 Environment check
    │   ├── harness-health.sh     # 🩺 Full status
    │   └── harness-evolve.sh     # 📝 Log rule changes
    ├── skills/
    │   ├── quickstart/           # 🚀 Run once at the start
    │   ├── edu-harness/          # 🎓 Feature implementation
    │   ├── verify/               # ✅ Verification engine (verify.mjs) + wrapper (verify.sh)
    │   ├── execution-loop/       # 🔄 Fix until passing
    │   ├── objective-loop/       # 🎯 Improve until a numeric target
    │   └── edu-harness-init/     # 🔧 Re-sync docs with the code
    └── tests/             # 🧪 Regression tests for the engine and hooks
```

---

## Skill Catalog

| Skill | When to use |
|-------|-------------|
| `/start` | Building a classroom app from a ready-made template (no coding needed) |
| `/handout` | Opening the app on student devices |
| `/quickstart` | Once, when setting up a development project |
| `/edu-harness` | Building a new feature |
| `/verify` | Checking the current state |
| `/execution-loop` | Fixing REJECTED or failing tests until they pass |
| `/objective-loop` | Raising a score or metric to a numeric target |
| `/edu-harness-init` | Re-syncing docs with the current code |

### Key Commands

```bash
bash .claude/skills/verify/verify.sh          # Static checks: file:line and a fix for each problem
bash .claude/skills/verify/verify.sh --full   # + lint · tsc · test
bash .claude/hooks/harness-checkpoint.sh checkpoint "label"   # Save current state
bash .claude/hooks/harness-checkpoint.sh restore [number]     # Roll back (can be undone)
bash .claude/hooks/harness-health.sh          # Full status
```

Static checks only catch problems that show up as patterns. Whether the retry button actually works or the wording fits the students' age is checked in the independent review stage and by you. If intended code is flagged, add `// harness-ignore rule-id: reason` on that line.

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
3. Share your classroom experience in an **Issue**

[MIT License](LICENSE)

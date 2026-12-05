# Prompts

Paste one block. Do not paste product rules again; they live in `PROJECT_CONTEXT.md` and `.cursor/rules/project.mdc`.

## Continue

```text
Read PROJECT_CONTEXT.md, PROJECT_PROGRESS.md, and DESIGN.md.
Do only the first open task in PROJECT_PROGRESS.md.
Follow .cursor/rules/project.mdc.
When that task is done, mark it [x] and leave the following task open.
Do not start later tasks.
```

## Setup only

```text
Read PROJECT_CONTEXT.md, PROJECT_PROGRESS.md, and DESIGN.md.
Scaffold Next.js (App Router, TypeScript, Tailwind), shadcn/ui, Lucide React, and Recharts.
Apply DESIGN.md tokens only. No auth, schema, or features.
Mark Next.js setup [x] in PROJECT_PROGRESS.md.
```

## One feature

```text
Read PROJECT_CONTEXT.md, PROJECT_PROGRESS.md, and DESIGN.md.
Implement only: <feature name>.
Match existing patterns. Server-side authorization. Deactivate instead of hard-delete. Keep history.
Mark that task [x] in PROJECT_PROGRESS.md. Do not start the next task.
```

## Review

```text
Read PROJECT_CONTEXT.md and DESIGN.md.
Review the current diff against role rules, deactivation, history, attendance confirm-before-success, and face-data minimization.
Report gaps only. Do not change files.
```

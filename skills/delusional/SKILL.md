---
name: delusional
description: Rewrite the user's task into a far more ambitious ("delusional") version - end goal instead of next step, a number that sounds wrong, every instead of some, a definition of done. Use for explicit `/delusional`, `$delusional`, or `/skill:delusional` invocations, or when the user asks to upgrade a prompt's ambition without saying "go delusional". Previews the rewrite, scores its readiness, and offers a native choice to run, regenerate, or cancel.
---

# Delusional rewrite

If current-turn hook context already supplies a candidate and the preview flow,
use those instructions and skip the initial rewrite.

## Step 0: key check (optional)

If `<skill dir>/../../scripts/preflight.py` exists (it does not when only the skill folder was
installed), run `python3 "<skill dir>/../../scripts/preflight.py" --check`. The skill itself needs
no key: on exit 1, show the one-line notice it prints and continue. The key only matters for the automatic
"go delusional" hook.

## Rewrite

Use the task supplied with the invocation. If no task follows the trigger, use
the last user request. Read [rewrite.md](rewrite.md) and apply it. Then follow
[preview.md](preview.md). If this skill is mentioned as the subject of an
evaluation or a maintenance task, handle that request directly.

## Example

[Deployment case study](deployment-case-study.md) shows how a rewrite separated
a local benchmark from an end-to-end release target.

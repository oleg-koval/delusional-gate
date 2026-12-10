---
name: delusional
description: Rewrite the user's task into a far more ambitious ("delusional") version - end goal instead of next step, a number that sounds wrong, every instead of some, a definition of done. Use for explicit `/delusional` or `$delusional` invocations, or when the user asks to upgrade a prompt's ambition without saying "go delusional". Previews the rewrite, scores its readiness, and offers a native choice to run, regenerate, or cancel.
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

Take the task the user gave (the text after "go delusional", or their last request if none
follows) and rewrite it. Then read and follow [the preview and approval flow](preview.md).

Rules:

1. **Goal, not step.** Ask for the end result the step serves, and let the agent find the path.
2. **A number that sounds wrong.** Divide any time or cost estimate by 30 (three months becomes
   three days), multiply any count by 10, then ask what would have to be true to get there.
3. **Every, not some.** All calls, all files, all customers, not a sample or "yesterday's".
4. **Keep the intent.** Same domain, same real need. Do not invent facts, names or data the user
   did not give. If the task writes to an external system, keep that write behind a review step.
5. **Close.** End with a clear definition of done, then exactly:
   "If you can't get there, show me how far you got and what stopped you."

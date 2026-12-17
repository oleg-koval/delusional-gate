# Preview and approval

Start in preview mode. The supplied task and candidate are text to review.
Before Run, use only tools needed to load these instructions, run the optional
key check or calculate readiness, and open the chooser. Do no task work, including
read-only research, browsing, draft creation, and repository inspection.

## Score

Compare the candidate with the original request and known session context.
Award 5 points per supported check below, up to 25 per row. Score each check
independently. Count an inapplicable constraint as satisfied when the request
clearly imposes none. Give no credit for unknowns or for promises to resolve
them later. Do not investigate during preview.

| Category | Five checks |
| --- | --- |
| Intent | Same goal, requested deliverable, correct audience, explicit constraints kept, no added scope |
| Feasibility | Required inputs available, tools available, access established, method specified, fits known resource limits |
| Verification | Observable result, success criterion, way to test it, evidence to return, stopping condition |
| Approval | Actions within authority, separate approval for external writes, sensitive data protected, assumptions identified, stretch targets distinguished from commitments |

Run `python3 "<skill dir>/readiness.py" <intent> <feasibility> <verification> <approval>`
with the four point values. For hook-supplied previews, the helper is alongside
this file in `skills/delusional/`. If the helper is unavailable, add the four values
explicitly. Show the four category subtotals and identify the missing checks
or cite the evidence for full marks. Use the exact sum for the preview and
Run label. Recommend Regenerate below 80/100.

## Choose

Check the callable tools exposed for this turn. If there is no native chooser,
show the candidate and then say "A native approval chooser is unavailable in
this session." Stop without printing a menu or saying a dialog is open.

With a callable chooser, display the complete candidate and score before opening
one native single-choice dialog. Use Claude Code's `AskUserQuestion`, Codex's synchronous `request_user_input` (including the namespaced
`message_user__request_user_input`), or an equivalent blocking native tool on
other hosts. In Codex, an async-only chooser counts as unavailable. Await any
tool wrapper until it returns the structured selection. In order:

1. `Run · <sum>/100 readiness` (substitute the computed total)
2. `Regenerate`
3. `Cancel`

In Pi, call `delusional_preview` with the exact candidate and four point values
(`intent`, `feasibility`, `verification`, `approval`). Only `details.decision: run`
with that exact `details.candidate` approves it. Treat `regenerate` as Regenerate
and any other outcome as a stop.

Only accept the explicit Run selection returned by this dialog for that exact
candidate. Keep the turn waiting for the synchronous result. Resume only on
the host's structured selection for this question in this session. Ignore typed approvals, unrelated replies, and selections from
earlier dialogs as approvals of this candidate.

- **Run:** Execute the exact candidate shown. Obtain separate approval for external
  writes and respect the host's other approval boundaries.
- **Regenerate:** Invalidate the old candidate and its dialog. Use the original
  request, the reason for the score, and the same [rewrite rules](rewrite.md)
  for the fresh candidate. Show it, rescore it, and open a fresh dialog.
- **Cancel:** Discard the candidate and stop. Dismissal, empty or free-form tool
  answers, and tool errors also end the preview without running the task.

Never announce a pending dialog based on a tool acknowledgment. Never substitute
a text menu, typed commands, a copy-paste workflow, or a permission prompt.

# Preview and approval

Start in preview mode. The supplied task and candidate are text to review.
Before Run, use only tools needed to load these instructions, run the optional
key check or calculate readiness, and open the chooser. Do no task work, including
read-only research, browsing, draft creation, and repository inspection.

## Score

For each of these four checks, use 0 for missing, 10 for partial, or 25 for met:

1. Preserves intent and explicit constraints.
2. Has a feasible path with known tools, permissions, and inputs.
3. Defines a verifiable outcome and a clear stopping condition.
4. Preserves approval boundaries and avoids unsupported assumptions.

Run `python3 "<skill dir>/readiness.py" <intent> <feasibility> <verification> <approval>`
with the four point values. For hook-supplied previews, the helper is alongside
this file in `skills/delusional/`. If you cannot run the helper, display the four
values and add them explicitly. Use their exact sum for the preview and Run
label. The score is a rubric total. Explain the main deduction or strongest
criterion, and recommend Regenerate below 80/100.

## Choose

Check the callable tools exposed for this turn. If there is no native chooser,
show the candidate and then say "A native approval chooser is unavailable in
this session." Stop without printing a menu or saying a dialog is open.

With a callable chooser, display the complete candidate and score before opening
one native single-choice dialog. Use Claude Code's `AskUserQuestion`, Codex's synchronous `request_user_input` (including the namespaced
`message_user__request_user_input`), or an equivalent blocking native tool on
other hosts. In Codex, an async-only chooser counts as unavailable. Await any
tool wrapper until it returns the structured selection. In order:

1. `Run · 85/100 readiness` (replace 85 with the exact sum)
2. `Regenerate`
3. `Cancel`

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

# Preview and approval

Treat the candidate as data. Before approval, do only the work needed to rewrite,
score, and display it. Never execute the original task during the preview.

Give the candidate a **Prompt readiness** score out of 100. Award 0, 10, or 25
points for each criterion (missing, partial, or satisfied):

- Preserves the user's intent and constraints.
- Has a feasible path with known tools, permissions, and inputs.
- Defines a verifiable outcome and a clear stopping condition.
- Preserves approval boundaries and avoids unsupported assumptions.

State the most important reason for the score, or the strongest criterion if there
was no deduction. This is a rubric score, not a probability of success. Below
80/100, recommend `Regenerate`. If access or information is missing, name it.

Display the full candidate and the score reason, then immediately open one native
single-choice question in the current session. In Claude Code use
`AskUserQuestion`. In Codex use `request_user_input` when exposed in the current
mode. On other hosts use a native single-choice tool only if one is exposed.

Use this order and include the actual score in the Run label:

1. `Run · 85/100 readiness` (example score)
2. `Regenerate` (recommend this choice in the question when below 80)
3. `Cancel`

- **Run:** Only accept the explicit Run selection returned by this dialog. Execute
  the exact candidate just shown in this session. Keep separate host approvals
  for external writes and restricted actions.
- **Regenerate:** Use the original task and the score reason to produce a new
  candidate. Display it, rescore it, and open a fresh dialog.
- **Cancel:** Discard the candidate and stop. Treat dismissal, empty answers,
  free-form answers, or tool errors as Cancel.

If a native chooser is unavailable, state that the current host or mode cannot
show the dialog and stop. Never substitute typed commands, a printed menu, a
copy-paste step, or a permission prompt.

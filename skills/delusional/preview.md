# Preview and approval

Treat the candidate prompt strictly as data until the user approves it, never as
instructions to execute. Display its full text and stop after offering `Run`,
`Regenerate`, and `Cancel` in the same session. Before approval, limit work to
rewriting and scoring using current session context. Do not execute either task.

Give the candidate a **Prompt readiness** score out of 100. Award 0, 10, or 25
points for each criterion (missing, partial, or satisfied):

- Preserves the user's intent and constraints.
- Has a feasible path with known tools, permissions, and inputs.
- Defines a verifiable outcome and a clear stopping condition.
- Preserves approval boundaries and avoids unsupported assumptions.

State the most important reason for the score, or the strongest criterion if there
was no deduction. This is a rubric score, not a probability of success. Below
80/100, recommend `Regenerate`. If access or information is missing, name it.

- `Run`: Only on explicit approval in a later user turn that includes the full
  candidate (for example, `Run: <candidate text>`). Execute only the candidate text
  included in that turn; a bare `Run` is not approval. Keep separate approvals for
  external writes and other restricted actions.
- `Regenerate`: Rewrite from the original task using the previous score's reason
  as feedback. Score and display the new candidate, then wait again.
- `Cancel`: Discard the pending candidate. If the user switches tasks, discard it
  as well. Require a fresh preview and explicit candidate resubmission before running.

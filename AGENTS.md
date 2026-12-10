# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor, Copilot).

## What this is

delusional-gate rewrites a prompt into a far more ambitious one when the user says "go delusional".
It ships as a Claude Code plugin, a skill (`delusional`) and a Codex `UserPromptSubmit` hook.

When the user says "go delusional", use the `delusional` skill and show the rewrite before acting.
Keep external writes (posting, sending, deploying, deleting) behind user confirmation.

## Commands

- Structure checks: `bash tests/check.sh`
- Unit tests: `python3 -m pytest -q tests` (or `uvx pytest -q tests`)

Run both before opening a PR. CI runs the same two commands.

## Layout

- `skills/delusional/SKILL.md`: the skill. Frontmatter `name` matches the folder.
- `scripts/delusional_gate.py`: the `UserPromptSubmit` hook (Claude Code and Codex). Standard library only.
- `scripts/preflight.py`: first-run key check (`--check`, `--setup`) and the `SessionStart` notice.
- `scripts/score_fixtures.py`: live Jev scores for `tests/fixtures.json`, for tuning the threshold.
- `hooks/hooks.json`: Claude Code plugin hooks. Paths use `${CLAUDE_PLUGIN_ROOT}`.
- `examples/codex-hooks.json`: Codex hook to copy and point at a local checkout.
- `.claude-plugin/`: `plugin.json` and `marketplace.json` for `/plugin install`.

## Rules

- Hooks fail open: on any error they exit 0 and never block a prompt.
- Only a masked copy of the task, cut to 500 characters, may go to Jev. Never add a path that sends
  the raw prompt to Jev.
- Never print or log a secret. The preflight asks the user to run `--setup` in their own terminal;
  never ask them to paste a key into the chat.
- No em dashes. No client names, internal URLs or personal paths in any file.
- One concern per PR, under about 200 changed lines.

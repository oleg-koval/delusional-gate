# AGENTS.md

Instructions for AI coding agents (Claude Code, Codex, Cursor, Copilot).

## Commands

- Structure checks: `bash tests/check.sh`
- Unit tests: `python3 -m unittest discover -s tests`

Run both before opening a PR. CI runs the same two commands.

## Layout

- `skills/<name>/SKILL.md`: the skill. Frontmatter `name` matches the folder.
- `skills/<name>/scripts/`: helper scripts the skill calls. Standard library only.
- `hooks/hooks.json`: Claude Code plugin hooks. Paths use `${CLAUDE_PLUGIN_ROOT}`.
- `.claude-plugin/`: `plugin.json` and `marketplace.json` for `/plugin install`.

## Rules

- Keep this repo a generic template. A real skill goes in its own repo made from this one.
- Never print or log a secret. A credential preflight asks the user to run `--setup` in their own
  terminal; never ask them to paste a key into the chat.
- Hooks fail open: on any error they exit 0 and never block a session.
- No em dashes. No client names, internal URLs or personal paths.

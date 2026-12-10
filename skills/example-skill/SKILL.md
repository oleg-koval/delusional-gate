---
name: example-skill
description: Replace this line with one sentence on what the skill does, then when to use it. Use when the user asks for the example task or says "run the example".
---

# Example skill

## Step 0: credentials (delete this step if the skill needs none)

Run `python3 scripts/preflight.py --check` from this skill's folder.

- Exit 0: continue.
- Exit 1: show the user its message, tell them to run the `--setup` command it prints in their own
  terminal, and stop. Never ask them to paste a secret into the chat.

## Steps

1. Read what the user asked for.
2. Do the one thing this skill exists for.
3. Report the result in two lines: what changed, and how it was checked.

## Rules

- Say what you did not do. An unfinished step is reported, never implied.
- Keep the output short. Details go below the answer, not above it.

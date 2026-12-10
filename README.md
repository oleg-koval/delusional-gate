# delusional-gate

Say "go delusional" in a prompt and the task is rewritten into a far more ambitious version
before the agent starts: the end goal instead of the next step, a number that sounds wrong,
"every" instead of "some", and a definition of done. Works in Claude Code and Codex CLI.

Prompts without the trigger phrase are never scored, rewritten or sent anywhere. For triggered prompts, the hook blocks the original task and shows the candidate; submit the candidate again as a new prompt to approve it.

Inspired by Ruben Hassid's "Delusional prompts" newsletter.

## How it works

1. The `UserPromptSubmit` hook runs `scripts/delusional_gate.py`. Without "go delusional" it exits
   at once with no output and no network call. It also skips empty prompts and prompts that start with "/".
2. With the trigger, it sends a **masked** copy of the task to TypeSafe Jev (URLs, emails, shop
   domains, paths, ticket ids, client names from `DELUSIONAL_CLIENT_DIR` and words from
   `DELUSIONAL_MASK_WORDS` replaced, cut to 500 characters). Jev returns two scores:
   `ambition_gate` and `needs_frontier`.
3. If `ambition_gate` >= `DELUSIONAL_THRESHOLD`, the original task is used as the candidate.
4. Otherwise the raw task is rewritten by the host's own model:
   - Claude Code: `claude -p` with Sonnet, or Opus (`SOL_MODEL`) when `needs_frontier` >= 0.5. The
     child runs without your user settings, hooks, MCP servers or CLAUDE.md. Managed org plugin
     hooks still run, and the rewrite prompt tells the model to ignore them.
   - Codex: a read-only, ephemeral `codex exec` run with low or high reasoning effort.
5. The hook blocks the original prompt (`decision: "block"`) and displays the candidate. It does
   not produce a readiness score. To approve, submit `Run: ` followed by the full candidate; to
   get another candidate, submit the original request with the trigger again, or discard it.
6. Any failure (no key, Jev down, CLI missing, timeout) exits 0 with no output: your prompt goes
   through untouched. Every decision is appended to `~/.local/state/delusional-gate/events.jsonl`.
7. `DELUSIONAL_ACTIVE=1` is set for the rewrite child, so the hook never re-enters itself.

On demand, without the hook: `/delusional <task>` in Claude Code, `$delusional <task>` in Codex.
For other agents, load the skill and use `Run: <candidate text>`, `Regenerate`, and
`Cancel` replies. A bare `Run` does not approve a previous candidate.

When using the skill directly, the preview includes a readiness score out of 100,
based on the candidate and current session. In the automatic hook flow, the host
blocks the original task and displays the candidate; to approve, submit the
candidate again as a new prompt. This avoids treating the blocked candidate as
pending session state. Jev's separate ambition score controls whether the hook
generates a rewrite.

## Install

**Claude Code plugin** (skill and hooks, active in every project):

```
/plugin marketplace add oleg-koval/delusional-gate
/plugin install delusional-gate@delusional-gate
```

**Releases:** when a version bump with a matching `CHANGELOG.md` entry is merged to `main`, GitHub Actions creates a `v<version>` tag and GitHub Release automatically.

**Skill only** (no hook; use `/delusional` or `$delusional`):

```sh
npx skills add oleg-koval/delusional-gate
```

**Codex hook:**

1. Hooks are on by default (`[features] hooks = true`; `codex_hooks` is the deprecated alias).
   Only add `[features]` and `hooks = true` to `~/.codex/config.toml` if you turned them off.
2. Clone this repo, copy `examples/codex-hooks.json` to `.codex/hooks.json` in your project and
   replace `/ABSOLUTE/PATH/TO/delusional-gate` with the clone path.
3. Trust the project, then run `/hooks` once in Codex and trust the `UserPromptSubmit` hook. New or
   changed hooks are skipped until trusted.

## First run: the Jev key

The hook needs a TypeSafe Jev key to score a prompt. The skill does not.

If no key is found, the `SessionStart` hook prints a notice (at most 3 times). Get a key at
https://console.typesafe.ai/settings/keys, then either:

- run `python3 <plugin>/scripts/preflight.py --setup` in your own terminal (hidden prompt, saved
  with mode 600), or
- set `TYPESAFE_API_KEY`, or run `jev setup-key` if you use the jev CLI.

The key is read from, in order: `TYPESAFE_API_KEY`, `~/.config/typesafe/key`, then
`$XDG_CONFIG_HOME/jev/credentials` (default `~/.config/jev/credentials`, a line
`TYPESAFE_API_KEY=<value>`). It is never typed into the chat. `SKILL_PREFLIGHT=0` silences the notice.

## Environment

| Variable | Default | Meaning |
|---|---|---|
| `TYPESAFE_API_KEY` | falls back to the key files above | Jev key. Missing key means the hook does nothing. |
| `DELUSIONAL_THRESHOLD` | `0.6` | `ambition_gate` at or above this previews the original task. |
| `SOL_MODEL` | `opus` | Claude model for hard tasks (`needs_frontier` >= 0.5). Easy tasks use `sonnet`. |
| `DELUSIONAL_CLIENT_DIR` | unset | Optional. A directory whose subfolder names (and each name's prefix before the first `-`) are masked to `<client>` before the Jev call. |
| `DELUSIONAL_MASK_WORDS` | unset | Optional. Comma-separated words masked to `<client>` before the Jev call. |
| `DELUSIONAL_TRIGGER` | `go delusional` | Phrase that turns the hook on (case-insensitive). |
| `CODEX_FRONTIER_MODEL`, `CODEX_LIGHT_MODEL` | Codex default | Optional `-m` for the Codex rewrite. |
| `DELUSIONAL_LOG` | `~/.local/state/delusional-gate/events.jsonl` | Decision log. |
| `SKILL_PREFLIGHT` | unset | Set to `0` to silence the missing-key notice. |

Example masking setup:

```sh
export DELUSIONAL_MASK_WORDS=acme,globex
export DELUSIONAL_CLIENT_DIR=$HOME/projects
```

## Tuning the threshold

```sh
python3 scripts/score_fixtures.py             # live Jev scores for tests/fixtures.json, no rewrites
DELUSIONAL_THRESHOLD=0.5 python3 scripts/score_fixtures.py
jq -r 'select(.ambition) | [.event, .ambition] | @tsv' ~/.local/state/delusional-gate/events.jsonl
```

Pick a value between the highest weak score and the lowest delusional score. Re-check it against
the log once you have real triggers, not only the fixtures.

## Tests

```sh
bash tests/check.sh
python3 -m pytest -q tests      # or: uvx pytest -q tests
```

Jev and the rewrite subprocess are mocked; no network, no model calls.

## License

MIT

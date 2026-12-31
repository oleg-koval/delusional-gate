# delusional-gate

[Skill example and installation](https://delusional.olegkoval.com/)

<img src="./assets/logo.png" width="96" height="96" alt="Pink elephant with a daisy and raised trunk">

Say "go delusional" to turn a task into a brief with a bigger goal and a clear
definition of done. The rewrite can propose a stretch target and keeps your
approved scope. Works in Claude Code and Codex CLI, and on demand in Pi.

Prompts without the trigger phrase are never scored, rewritten or sent anywhere. For triggered prompts, the hook supplies the candidate and preview instructions to the session agent.

Inspired by Ruben Hassid's "Delusional prompts" newsletter.

## Before and after

Same model, same synthetic incident data. Only the prompt changed.

**Original prompt**

> What should we do about these export failures?

**Output (excerpts)**

> Pause further rollout once approved. Peak PDF failures rose from 5% to 19% (50 to 190 per 1,000 attempts). Failure rates in the other three segments held steady.
>
> […]
>
> Resume rollout only after matched trials and a limited peak rollout show the failure rate is back near the prior 5% baseline.

**Delusional Gate rewrite (excerpt)**

> Explain which failed exports can be retried safely, where a retry could create duplicates or incomplete output, and how to check recovered exports for completeness.

**Output with the rewrite (excerpt)**

> 2. **Recover.** Obtain separate retry approval. Retry only after export history and storage confirm no committed artifact or delivery. Reconcile partial, published, or ambiguous outputs before retrying to avoid duplicates or incomplete delivery.
> 3. **Fix and verify.** Have renderer owners run size-matched trials and validate a cache fix. Check recovered PDFs against expected records and pages, confirm one complete artifact per export, and require peak PDF failures at or below 5% over seven days.

Both answers located the spike. The rewrite also led to rules for safe retries,
a check that each export produced one complete file, and a seven-day recovery target.
[Full prompts, outputs, and shared evidence](examples/export-incident.md)

## Deployment case study

[Why an 88.6% faster local generator left the deployment goal open](skills/delusional/deployment-case-study.md)

Follow a real session from **Regenerate** to **Run**, including the acceptance
test and the comparison of 16,031 output files.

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
     child uses project-only settings and disables tools and session persistence.
   - Codex: a read-only, ephemeral `codex exec` run with low or high reasoning effort.
5. The session agent displays and scores the candidate and opens the native choice dialog.
6. Any failure (no key, Jev down, CLI missing, timeout) exits 0 with no output: your prompt goes
   through untouched. The hook logs preview and fallback events to
   `~/.local/state/delusional-gate/events.jsonl`.
7. `DELUSIONAL_ACTIVE=1` is set for the rewrite child, so the hook never re-enters itself.

On demand, without the hook: `/delusional <task>` in Claude Code, `$delusional <task>` in Codex,
and `/skill:delusional <task>` in Pi.
The menu shows **Run · readiness/100**, **Regenerate**, and **Cancel**. Use
the host's selection controls. The skill instructs the agent to execute only the
displayed candidate after a native Run choice. Regenerate opens a fresh preview
and is recommended below 80/100. This is an instruction-level safeguard.
Readiness measures how well the rewrite meets [20 checks](skills/delusional/preview.md#score)
worth 5 points each. The preview shows the breakdown for intent, feasibility,
verification and approval. The total is separate from Jev's input ambition
score and does not predict the probability of success.
Rewrites preserve hard constraints and label unproven stretch targets as such.

Claude Code uses `AskUserQuestion`. Codex uses synchronous `request_user_input`
(or `message_user__request_user_input`). Pi uses the package's
`delusional_preview` tool in its interactive TUI. Other hosts need a blocking
native choice tool.
When a picker is unavailable, the skill asks the agent to stop. The preview
relies on the agent following the instructions and the host returning a
structured selection.

In Codex CLI 0.176.0, enable the experimental picker for Default mode:

```sh
codex features enable default_mode_request_user_input
```

Restart Codex, invoke the skill, and wait for **1 question** in the footer.
Press **Shift+Left** to focus the dialog, then choose **1**, **2**, or **3**
(or use the arrow keys) and press **Enter**.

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

**Pi (interactive skill and native picker, no trigger hook or Jev key):**

```sh
pi install git:github.com/oleg-koval/delusional-gate
```

Restart Pi or use `/reload`, then run `/skill:delusional <task>`. If the skill
is already installed separately, remove the duplicate so Pi loads the packaged
copy. If your tool allowlist hides the picker, add `delusional_preview`.
Print and RPC modes cannot approve the candidate.

**Codex hook:**

1. Hooks are on by default (`[features] hooks = true`; `codex_hooks` is the deprecated alias).
   Only add `[features]` and `hooks = true` to `~/.codex/config.toml` if you turned them off.
2. Clone this repo, copy `examples/codex-hooks.json` to `.codex/hooks.json` in your project and
   replace `/ABSOLUTE/PATH/TO/delusional-gate` with the clone path.
3. Trust the project, then run `/hooks` once in Codex and trust the `UserPromptSubmit` hook. New or
   changed hooks are skipped until trusted.

## Install telemetry

`npx skills add` runs the [skills CLI](https://github.com/vercel-labs/skills), which sends
anonymous install telemetry to [skills.sh](https://skills.sh) to rank skills on its leaderboard. An install event contains the
repository name, skill names and file paths, target agents, the agent running the CLI if detected,
global or project scope, CLI version, whether it ran in CI, and any JSON you pass with `--metadata`.

To opt out, set `DISABLE_TELEMETRY=1` when you install:

```sh
DISABLE_TELEMETRY=1 npx skills add oleg-koval/delusional-gate
```

`DO_NOT_TRACK=1` works too. To opt out of every install, set either variable in each environment
that runs installs. A shell profile covers your interactive shells, but not CI jobs. Either variable
also skips the CLI's security audit lookup, unless you pass `--audit`.

The other install methods do not use this CLI. [How it works](#how-it-works) covers what the hook
sends to Jev; these variables do not change that.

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
npm test                       # Pi picker tests, Node 22.13+
```

Jev and the rewrite subprocess are mocked; no network, no model calls.

## License

MIT

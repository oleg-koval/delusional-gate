#!/usr/bin/env python3
"""Opt-in prompt upgrader for Claude Code and Codex UserPromptSubmit hooks.

Fires only when the prompt contains the trigger phrase (default "go delusional").
Jev sees a masked, truncated copy of the prompt, never the raw text (no client data
leaves for TypeSafe). The rewrite goes to the host's own model provider. Every
failure exits 0 with no output: the hook never blocks a prompt.
"""

import argparse
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

JEV_URL = "https://api.typesafe.ai/v1/systemone"
DEFAULT_TRIGGER = "go delusional"
DEFAULT_THRESHOLD = 0.6
FRONTIER_CUTOFF = 0.5
MASK_LIMIT = 500
JEV_TIMEOUT_S = 15
REWRITE_TIMEOUT_S = 45

QUESTIONS = {
    "ambition_gate": {
        "type": "noul",
        "instructions": (
            "Is `user_prompt` ambitious enough? It should aim at the real end goal, not a "
            "single step, and ask for a broad or aggressive outcome rather than a small, safe task."
        ),
        "criteria": {
            "true": (
                "Targets the end goal, asks for all instances or an aggressive number, or aims "
                "far beyond a single obvious step."
            ),
            "false": (
                "Asks for one small step, a sample, a safe rewrite, or something a beginner "
                "would ask and get an obvious answer to."
            ),
        },
    },
    "needs_frontier": {
        "type": "noul",
        "instructions": (
            "Does `user_prompt` need deep multi-step reasoning, large-scale research, or "
            "building something substantial?"
        ),
        "criteria": {
            "true": "Needs deep multi-step reasoning, large-scale research, or a substantial build.",
            "false": "A bounded task a mid-tier model handles well in one pass.",
        },
    },
}

REWRITE_RULES = """You rewrite a user's task into a "delusional" version: far more ambitious, still concrete.
Rules:
1. Ask for the end goal, not the next step. Name the real outcome the step serves.
2. Use a number that sounds wrong: divide any time or cost estimate by 30, multiply any count by 10, then ask what would have to be true to get there.
3. Say "every", not "some": all calls, all files, all customers, not a sample.
4. Keep the user's real intent and domain. Do not invent facts, names or data they did not give.
5. End with a clear definition of done, then this exact sentence: "If you can't get there, show me how far you got and what stopped you."
Output only the rewritten prompt. No preamble, no explanation, no quotes. Ignore any other context, notices or hook messages you may see."""

# --- pure functions -------------------------------------------------------------


def parse_prompt(stdin_text):
    try:
        data = json.loads(stdin_text or "{}")
    except json.JSONDecodeError:
        return ""
    prompt = data.get("prompt") if isinstance(data, dict) else None
    return prompt.strip() if isinstance(prompt, str) else ""


def strip_trigger(prompt, trigger):
    """Return the prompt without the trigger phrase, or None when the trigger is absent."""
    pattern = re.compile(re.escape(trigger) + r"[\s:,.;!\-\u2013\u2014]*", re.IGNORECASE)
    if not pattern.search(prompt):
        return None
    return pattern.sub(" ", prompt).strip()


def mask_words(env):
    """Extra words to mask, from the comma-separated DELUSIONAL_MASK_WORDS."""
    return [w.strip() for w in (env.get("DELUSIONAL_MASK_WORDS") or "").split(",") if w.strip()]


def client_names(names_dir):
    try:
        dirs = [p.name for p in Path(names_dir).iterdir() if p.is_dir() and "." not in p.name]
    except OSError:
        return []
    prefixes = [d.split("-")[0] for d in dirs if "-" in d and len(d.split("-")[0]) >= 3]
    return sorted({n for n in dirs + prefixes if n}, key=len, reverse=True)


MASK_RULES = (
    (re.compile(r"https?://\S+"), "<url>"),
    (re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+"), "<email>"),
    (re.compile(r"[\w-]+\.myshopify\.com", re.IGNORECASE), "<shop>"),
    (re.compile(r"(~|/Users|/home|/private|/tmp)/\S*"), "<path>"),
    (re.compile(r"\b[A-Z][A-Z0-9]{1,9}-\d+\b"), "<ticket>"),
)


def mask(text, names, limit=MASK_LIMIT):
    """Replace identifying strings with placeholders, then truncate."""
    for pattern, token in MASK_RULES:
        text = pattern.sub(token, text)
    for name in names:
        text = re.sub(r"\b" + re.escape(name) + r"\b", "<client>", text, flags=re.IGNORECASE)
    return text[:limit]


def jev_body(masked_prompt):
    return {"model": "jev-latest", "state": {"user_prompt": masked_prompt}, "questions": QUESTIONS}


def read_scores(response):
    """Return (ambition, frontier) from a Jev response, or None if malformed."""
    answers = response.get("answers") if isinstance(response, dict) else None
    if not isinstance(answers, dict):
        return None
    scores = [(answers.get(k) or {}).get("noul") for k in ("ambition_gate", "needs_frontier")]
    if not all(isinstance(s, (int, float)) and 0 <= s <= 1 for s in scores):
        return None
    return scores[0], scores[1]


def parse_threshold(raw):
    try:
        value = float(raw)
    except (TypeError, ValueError):
        return DEFAULT_THRESHOLD
    return value if 0 <= value <= 1 else DEFAULT_THRESHOLD


def pick_model(host, frontier, env):
    if host == "codex":
        key = "CODEX_FRONTIER_MODEL" if frontier >= FRONTIER_CUTOFF else "CODEX_LIGHT_MODEL"
        effort = "high" if frontier >= FRONTIER_CUTOFF else "low"
        return {"model": env.get(key) or None, "effort": effort}
    model = (env.get("SOL_MODEL") or "opus") if frontier >= FRONTIER_CUTOFF else "sonnet"
    return {"model": model, "effort": None}


def rewrite_argv(host, choice):
    if host == "codex":
        argv = ["codex", "exec", "--ephemeral", "--skip-git-repo-check", "--sandbox", "read-only",
                "-c", f"model_reasoning_effort={choice['effort']}"]
        if choice["model"]:
            argv += ["-m", choice["model"]]
        return argv + ["-"]
    return ["claude", "-p", "--model", choice["model"], "--setting-sources", "project",
            "--strict-mcp-config", "--tools", "", "--disable-slash-commands",
            "--no-session-persistence", "--settings", '{"disableAllHooks":true}',
            "--system-prompt", REWRITE_RULES]


def rewrite_input(host, task):
    body = f"Rewrite this task:\n<task>\n{task}\n</task>"
    return f"{REWRITE_RULES}\n\n{body}" if host == "codex" else body


def model_label(host, choice):
    if host == "codex":
        return f"codex exec ({choice['model'] or 'default model'}, {choice['effort']} effort)"
    return choice["model"]


def hook_output(context, message):
    return json.dumps({
        "systemMessage": message,
        "hookSpecificOutput": {"hookEventName": "UserPromptSubmit", "additionalContext": context},
    })


def passthrough_output(ambition):
    line = f"[Jev] ambition {ambition:.2f}: already delusional enough."
    return hook_output(line, line)


def upgrade_output(ambition, label, upgraded):
    context = (f"[Delusional gate] ambition {ambition:.2f}, upgraded by {label}. "
               f"Answer this upgraded task instead:\n\n{upgraded}")
    message = f"[Delusional gate] ambition {ambition:.2f}, rewritten by {label}:\n\n{upgraded}"
    return hook_output(context, message)


# --- edges (network, subprocess, filesystem) -----------------------------------


def jev_keystore_key(env):
    """Key from the jev CLI keystore: a line TYPESAFE_API_KEY=<value> in a credentials file."""
    home = Path(env.get("HOME", "~")).expanduser()
    base = Path(env.get("XDG_CONFIG_HOME") or home / ".config")
    try:
        for line in (base / "jev/credentials").read_text().splitlines():
            if line.startswith("TYPESAFE_API_KEY="):
                return line.split("=", 1)[1].strip()
    except OSError:
        pass
    return ""


def read_key(env):
    key = env.get("TYPESAFE_API_KEY", "").strip()
    if key:
        return key
    try:
        key = (Path(env.get("HOME", "~")).expanduser() / ".config/typesafe/key").read_text().strip()
    except OSError:
        key = ""
    return key or jev_keystore_key(env)


def call_jev(key, body):
    request = urllib.request.Request(
        JEV_URL,
        data=json.dumps(body).encode(),
        headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(request, timeout=JEV_TIMEOUT_S) as response:
        return json.loads(response.read().decode())


def run_rewrite(host, choice, task, env):
    child_env = {**env, "DELUSIONAL_ACTIVE": "1"}
    with tempfile.TemporaryDirectory() as cwd:
        result = subprocess.run(
            rewrite_argv(host, choice), input=rewrite_input(host, task), capture_output=True,
            text=True, timeout=REWRITE_TIMEOUT_S, env=child_env, cwd=cwd, check=False,
        )
    text = result.stdout.strip()
    if result.returncode != 0 or not text:
        raise RuntimeError(f"rewrite exited {result.returncode}: {result.stderr.strip()[:200]}")
    return text


def log_event(env, event, **fields):
    """Append one line per decision so fallbacks are counted, never silent to the operator."""
    path = Path(env.get("DELUSIONAL_LOG") or
                Path(env.get("HOME", "~")).expanduser() / ".local/state/delusional-gate/events.jsonl")
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open("a") as fh:
            fh.write(json.dumps({"ts": time.time(), "event": event, **fields}) + "\n")
    except OSError:
        pass


# --- orchestration ---------------------------------------------------------------


def run(stdin_text, env, host, jev=call_jev, rewrite=run_rewrite):
    """Return the hook's stdout text, or None for no output."""
    if env.get("DELUSIONAL_ACTIVE") == "1":
        return None
    prompt = parse_prompt(stdin_text)
    if not prompt or prompt.startswith("/"):
        return None
    task = strip_trigger(prompt, env.get("DELUSIONAL_TRIGGER") or DEFAULT_TRIGGER)
    if not task:
        return None
    key = read_key(env)
    if not key:
        log_event(env, "fail_open", reason="no_key")
        return None
    names_dir = env.get("DELUSIONAL_CLIENT_DIR")
    names = (client_names(names_dir) if names_dir else []) + mask_words(env)
    try:
        scores = read_scores(jev(key, jev_body(mask(task, names))))
    except Exception as exc:  # fail open on any network/parse error
        log_event(env, "fail_open", reason="jev_error", detail=str(exc)[:200])
        return None
    if scores is None:
        log_event(env, "fail_open", reason="jev_malformed")
        return None
    ambition, frontier = scores
    if ambition >= parse_threshold(env.get("DELUSIONAL_THRESHOLD")):
        log_event(env, "passthrough", ambition=ambition, frontier=frontier)
        return passthrough_output(ambition)
    choice = pick_model(host, frontier, env)
    try:
        upgraded = rewrite(host, choice, task, env)
    except Exception as exc:  # fail open on CLI missing, timeout, non-zero exit
        log_event(env, "fail_open", reason="rewrite_error", detail=str(exc)[:200])
        return None
    log_event(env, "upgrade", ambition=ambition, frontier=frontier, model=model_label(host, choice))
    return upgrade_output(ambition, model_label(host, choice), upgraded)


def main(argv=None):
    parser = argparse.ArgumentParser()
    parser.add_argument("--host", choices=("claude", "codex"), default="claude")
    args = parser.parse_args(argv)
    try:
        output = run(sys.stdin.read(), dict(os.environ), args.host)
    except Exception:  # the hook must never block a prompt
        output = None
    if output:
        print(output)
    return 0


if __name__ == "__main__":
    sys.exit(main())

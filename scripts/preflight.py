#!/usr/bin/env python3
"""Credential preflight for a skill that needs a secret (API key, token).

Modes:
  (no args)  SessionStart hook. If the credential is missing, print one hook-JSON notice asking
             the user to run --setup, at most MAX_REMINDERS times. Always exits 0 (fails open).
  --check    Skill step 0. Exit 0 when the credential is present; otherwise print the notice as
             plain text and exit 1.
  --setup    Ask for the secret on a hidden terminal line and store it with mode 0600. Run it in
             your own terminal. Never paste the secret into a chat.

The secret is never printed, logged, or passed as an argument. Set SKILL_PREFLIGHT=0 to silence
the hook. Standard library only.
"""
from __future__ import annotations

import getpass
import json
import os
import sys
from collections.abc import Callable, Mapping
from pathlib import Path

CREDENTIAL = {
    "skill": "delusional-gate",
    "label": "TypeSafe Jev API key",
    "env": "TYPESAFE_API_KEY",
    "file": ".config/typesafe/key",  # relative to HOME; must match read_key() in delusional_gate.py (which also reads the jev keystore)
    "get_url": "https://console.typesafe.ai/settings/keys",
    "note": "Without it the 'go delusional' hook stays off; /delusional still works.",
}
MAX_REMINDERS = 3


def home_of(env: Mapping[str, str]) -> Path:
    return Path(env.get("HOME") or Path.home())


def credential_path(cred: Mapping[str, str], env: Mapping[str, str]) -> Path:
    return home_of(env) / cred["file"]


def jev_keystore_has_key(cred: Mapping[str, str], env: Mapping[str, str]) -> bool:
    """True when the jev CLI keystore ($XDG_CONFIG_HOME/jev/credentials) holds the key."""
    base = Path(env.get("XDG_CONFIG_HOME") or home_of(env) / ".config")
    try:
        for line in (base / "jev/credentials").read_text().splitlines():
            if line.startswith(cred["env"] + "="):
                return bool(line.split("=", 1)[1].strip())
    except OSError:
        pass
    return False


def is_present(cred: Mapping[str, str], env: Mapping[str, str]) -> bool:
    if env.get(cred["env"], "").strip():
        return True
    try:
        if credential_path(cred, env).read_text().strip():
            return True
    except OSError:
        pass
    return jev_keystore_has_key(cred, env)


def reminder_file(cred: Mapping[str, str], env: Mapping[str, str]) -> Path:
    base = env.get("XDG_STATE_HOME") or str(home_of(env) / ".local/state")
    return Path(base) / cred["skill"] / "preflight-reminders"


def reminders_shown(cred: Mapping[str, str], env: Mapping[str, str]) -> int:
    try:
        return int(reminder_file(cred, env).read_text().strip())
    except (OSError, ValueError):
        return 0


def record_reminder(cred: Mapping[str, str], env: Mapping[str, str]) -> None:
    path = reminder_file(cred, env)
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(str(reminders_shown(cred, env) + 1))
    except OSError:
        pass


def notice_text(cred: Mapping[str, str], script: Path) -> str:
    return (
        f"{cred['skill']} needs this credential: {cred['label']}. {cred.get('note', '')} Get one at "
        f"{cred['get_url']}, then run this in your own terminal (the key is typed on a hidden line "
        f"and saved with mode 600):\n"
        f'  python3 "{script}" --setup\n'
        f"or set {cred['env']}, or run `jev setup-key` if you use the jev CLI."
    )


def agent_text(cred: Mapping[str, str]) -> str:
    return (
        f"No {cred['label']} is configured for {cred['skill']}. Tell the user once, in one "
        f"sentence, and point at the setup command in the notice. Never ask them to paste the key "
        f"into the chat."
    )


def hook_output(cred: Mapping[str, str], script: Path) -> str:
    return json.dumps(
        {
            "systemMessage": notice_text(cred, script),
            "hookSpecificOutput": {
                "hookEventName": "SessionStart",
                "additionalContext": agent_text(cred),
            },
        }
    )


def setup(
    cred: Mapping[str, str],
    env: Mapping[str, str],
    prompt: Callable[[str], str] = getpass.getpass,
    out: Callable[[str], None] = print,
) -> int:
    key = prompt(f"Paste your {cred['label']} (input hidden): ").strip()
    if not key:
        out("Nothing entered; nothing saved.")
        return 1
    path = credential_path(cred, env)
    created = not path.parent.exists()
    path.parent.mkdir(parents=True, exist_ok=True)
    if created:
        os.chmod(path.parent, 0o700)
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as handle:
        handle.write(key + "\n")
    os.chmod(path, 0o600)
    out(f"Saved to {path} (mode 600). Start a new session and the reminder stops.")
    return 0


def run_hook(cred: Mapping[str, str], env: Mapping[str, str], script: Path, out: Callable[[str], None]) -> int:
    quiet = env.get("SKILL_PREFLIGHT") == "0" or is_present(cred, env)
    if quiet or reminders_shown(cred, env) >= MAX_REMINDERS:
        return 0
    out(hook_output(cred, script))
    record_reminder(cred, env)
    return 0


def main(
    argv: list[str],
    env: Mapping[str, str],
    prompt: Callable[[str], str] = getpass.getpass,
    out: Callable[[str], None] = print,
) -> int:
    cred, script = CREDENTIAL, Path(__file__).resolve()
    interactive = "--setup" in argv or "--check" in argv
    try:
        if "--setup" in argv:
            return setup(cred, env, prompt, out)
        if "--check" in argv:
            if is_present(cred, env):
                return 0
            out(notice_text(cred, script))
            return 1
        return run_hook(cred, env, script, out)
    except Exception as error:  # the hook must never block a session
        if interactive:
            out(f"preflight failed: {type(error).__name__}: {error}")
            return 1
        return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:], dict(os.environ)))

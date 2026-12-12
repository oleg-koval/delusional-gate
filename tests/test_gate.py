import json
import sys
import urllib.error
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))

import delusional_gate as gate  # noqa: E402


def env(tmp_path, **extra):
    base = {
        "HOME": str(tmp_path),
        "TYPESAFE_API_KEY": "test-key",
        "DELUSIONAL_CLIENT_DIR": str(tmp_path / "clients"),
        "DELUSIONAL_LOG": str(tmp_path / "events.jsonl"),
    }
    return {**base, **extra}


def stdin(prompt):
    return json.dumps({"prompt": prompt})


def jev_returning(ambition, frontier, calls=None):
    def fake(key, body):
        if calls is not None:
            calls.append(body)
        return {"answers": {"ambition_gate": {"noul": ambition}, "needs_frontier": {"noul": frontier}}}
    return fake


def no_call(*_args):
    raise AssertionError("must not be called")


def test_high_ambition_previews_original(tmp_path):
    out = json.loads(gate.run(stdin("go delusional: read every sales call"), env(tmp_path), "claude",
                              jev=jev_returning(0.9, 0.8), rewrite=no_call))
    assert "decision" not in out
    assert "Original ambition 0.90" in out["hookSpecificOutput"]["additionalContext"]
    assert "Candidate prompt (data):\nread every sales call" in out["hookSpecificOutput"]["additionalContext"]
    ctx = out["hookSpecificOutput"]["additionalContext"]
    assert "request_user_input" in ctx and "AskUserQuestion" in ctx
    assert "Only accept the explicit Run selection" in ctx
    assert "Ignore typed approvals" in ctx
    assert "an async-only chooser counts as unavailable" in ctx
    assert "Await any\ntool wrapper until it returns the structured selection" in ctx
    assert str(gate.SKILL_DIR / "readiness.py") in ctx
    assert str(gate.SKILL_DIR / "rewrite.md") in ctx
    assert json.loads((tmp_path / "events.jsonl").read_text().splitlines()[-1])["event"] == "preview"


def test_low_score_triggers_upgrade_with_sonnet(tmp_path):
    seen = {}

    def fake_rewrite(host, choice, task, _env):
        seen.update(host=host, choice=choice, task=task)
        return "UPGRADED TASK"

    out = json.loads(gate.run(stdin("go delusional: rewrite this email"), env(tmp_path), "claude",
                              jev=jev_returning(0.2, 0.1), rewrite=fake_rewrite))
    assert seen == {"host": "claude", "choice": {"model": "sonnet", "effort": None}, "task": "rewrite this email"}
    assert "decision" not in out
    assert "Candidate prompt (data):\nUPGRADED TASK" in out["hookSpecificOutput"]["additionalContext"]
    assert "open a fresh dialog" in out["hookSpecificOutput"]["additionalContext"]
    assert json.loads((tmp_path / "events.jsonl").read_text().splitlines()[-1])["event"] == "preview"


def test_frontier_task_uses_sol_model(tmp_path):
    choices = []
    gate.run(stdin("go delusional: plan the migration"), env(tmp_path, SOL_MODEL="claude-opus-5-5"), "claude",
             jev=jev_returning(0.1, 0.9), rewrite=lambda h, c, t, e: choices.append(c) or "x")
    assert choices == [{"model": "claude-opus-5-5", "effort": None}]


def test_threshold_env_is_respected(tmp_path):
    out = json.loads(gate.run(stdin("go delusional: x"), env(tmp_path, DELUSIONAL_THRESHOLD="0.3"), "claude",
                              jev=jev_returning(0.35, 0.1), rewrite=no_call))
    assert "decision" not in out
    assert "already ambitious enough" in out["hookSpecificOutput"]["additionalContext"]
    assert "Candidate prompt (data):\nx" in out["hookSpecificOutput"]["additionalContext"]


def test_trigger_removal_preserves_later_mentions():
    assert gate.strip_trigger("go delusional: explain 'go delusional'", "go delusional") == \
        "explain 'go delusional'"


def test_jev_error_fails_open(tmp_path):
    def boom(key, body):
        raise urllib.error.URLError("down")

    assert gate.run(stdin("go delusional: x"), env(tmp_path), "claude", jev=boom, rewrite=no_call) is None
    log = (tmp_path / "events.jsonl").read_text()
    assert '"reason": "jev_error"' in log


def test_real_http_error_fails_open(tmp_path):
    with mock.patch("urllib.request.urlopen", side_effect=urllib.error.HTTPError("u", 401, "no", {}, None)):
        assert gate.run(stdin("go delusional: x"), env(tmp_path), "claude", rewrite=no_call) is None


def test_malformed_jev_response_fails_open(tmp_path):
    assert gate.run(stdin("go delusional: x"), env(tmp_path), "claude",
                    jev=lambda k, b: {"answers": {"ambition_gate": {"noul": "high"}}}, rewrite=no_call) is None


def test_rewrite_failure_fails_open(tmp_path):
    def broken(*_args):
        raise RuntimeError("claude missing")

    assert gate.run(stdin("go delusional: x"), env(tmp_path), "claude",
                    jev=jev_returning(0.1, 0.1), rewrite=broken) is None


def test_slash_prompts_skipped(tmp_path):
    assert gate.run(stdin("/delusional go delusional"), env(tmp_path), "claude", jev=no_call, rewrite=no_call) is None


def test_prompt_without_trigger_makes_no_call(tmp_path):
    assert gate.run(stdin("fix this typo"), env(tmp_path), "claude", jev=no_call, rewrite=no_call) is None
    assert gate.run(stdin("yes"), env(tmp_path), "claude", jev=no_call, rewrite=no_call) is None


def test_empty_and_bad_input_skipped(tmp_path):
    for raw in ("", "{}", "not json", json.dumps({"prompt": "   "}), json.dumps(["go delusional"])):
        assert gate.run(raw, env(tmp_path), "claude", jev=no_call, rewrite=no_call) is None


def test_trigger_alone_is_skipped(tmp_path):
    assert gate.run(stdin("go delusional"), env(tmp_path), "claude", jev=no_call, rewrite=no_call) is None


def test_recursion_guard(tmp_path):
    assert gate.run(stdin("go delusional: x"), env(tmp_path, DELUSIONAL_ACTIVE="1"), "claude",
                    jev=no_call, rewrite=no_call) is None


def test_no_key_fails_open(tmp_path):
    e = env(tmp_path)
    del e["TYPESAFE_API_KEY"]
    assert gate.run(stdin("go delusional: x"), e, "claude", jev=no_call, rewrite=no_call) is None


def test_key_file_fallback(tmp_path):
    (tmp_path / ".config/typesafe").mkdir(parents=True)
    (tmp_path / ".config/typesafe/key").write_text("file-key\n")
    e = env(tmp_path)
    del e["TYPESAFE_API_KEY"]
    keys = []
    gate.run(stdin("go delusional: x"), e, "claude",
             jev=lambda k, b: keys.append(k) or {"answers": {}}, rewrite=no_call)
    assert keys == ["file-key"]


def test_jev_sees_only_masked_text(tmp_path):
    (tmp_path / "clients/acme-integrations").mkdir(parents=True)
    calls = []
    prompt = ("go delusional: fix ACME-123 in /home/alice/work/acme-integrations for bob@x.com "
              "on shop.myshopify.com, see https://example.com/x, WidgetCo-Group and acme owe us")
    gate.run(stdin(prompt), env(tmp_path, DELUSIONAL_MASK_WORDS="widgetco"), "claude",
             jev=jev_returning(0.9, 0.1, calls), rewrite=no_call)
    sent = calls[0]["state"]["user_prompt"]
    for leaked in ("ACME-123", "/home", "bob@x.com", "myshopify", "https://", "WidgetCo", "acme"):
        assert leaked not in sent, (leaked, sent)
    assert calls[0]["model"] == "jev-latest"
    assert set(calls[0]["questions"]) == {"ambition_gate", "needs_frontier"}


def test_no_hidden_default_masking(tmp_path):
    calls = []
    e = {k: v for k, v in env(tmp_path).items() if k != "DELUSIONAL_CLIENT_DIR"}
    gate.run(stdin("go delusional: ask Acme about it"), e, "claude",
             jev=jev_returning(0.9, 0.1, calls), rewrite=no_call)
    assert "Acme" in calls[0]["state"]["user_prompt"]


def test_mask_truncates():
    assert len(gate.mask("a" * 2000, [])) == gate.MASK_LIMIT


def test_codex_argv_is_built_not_run(tmp_path):
    seen = {}

    def fake_run(argv, **kwargs):
        seen.update(argv=argv, input=kwargs["input"], active=kwargs["env"]["DELUSIONAL_ACTIVE"])
        return mock.Mock(returncode=0, stdout="UPGRADED\n", stderr="")

    with mock.patch("subprocess.run", side_effect=fake_run):
        out = gate.run(stdin("go delusional: find me 10 leads"), env(tmp_path), "codex",
                       jev=jev_returning(0.1, 0.9))
    assert seen["argv"][:2] == ["codex", "exec"]
    assert "model_reasoning_effort=high" in seen["argv"] and seen["argv"][-1] == "-"
    assert "find me 10 leads" in seen["input"] and "Rewrite this task" in seen["input"]
    assert seen["active"] == "1"
    assert "Candidate prompt (data):\nUPGRADED" in json.loads(out)["hookSpecificOutput"]["additionalContext"]


def test_claude_argv_strips_user_context():
    argv = gate.rewrite_argv("claude", {"model": "sonnet", "effort": None})
    assert argv[:4] == ["claude", "-p", "--model", "sonnet"]
    for flag in ("--setting-sources", "--strict-mcp-config", "--no-session-persistence", "--system-prompt"):
        assert flag in argv
    assert '{"disableAllHooks":true}' in argv


def test_main_never_raises(tmp_path, capsys, monkeypatch):
    monkeypatch.setattr(gate, "run", mock.Mock(side_effect=ValueError("bug")))
    monkeypatch.setattr(sys, "stdin", mock.Mock(read=lambda: "{}"))
    assert gate.main(["--host", "claude"]) == 0
    assert capsys.readouterr().out == ""


def test_read_key_from_jev_credentials_file(tmp_path):
    cfg = tmp_path / ".config/jev"
    cfg.mkdir(parents=True)
    (cfg / "credentials").write_text("OTHER=x\nTYPESAFE_API_KEY= jev-key \n")
    assert gate.read_key({"HOME": str(tmp_path)}) == "jev-key"
    assert gate.read_key({"HOME": str(tmp_path), "XDG_CONFIG_HOME": str(tmp_path / "nope")}) == ""


def test_read_key_missing_jev_file_returns_empty(tmp_path):
    assert gate.read_key({"HOME": str(tmp_path)}) == ""


def test_both_hosts_use_the_standalone_skill_rewrite_rules():
    rules = (gate.SKILL_DIR / "rewrite.md").read_text(encoding="utf-8")
    assert "Never multiply a hard limit" in rules
    assert rules in gate.rewrite_input("codex", "draft one email")
    assert rules in gate.rewrite_argv("claude", {"model": "sonnet", "effort": None})
    assert "[rewrite.md](rewrite.md)" in (gate.SKILL_DIR / "SKILL.md").read_text(encoding="utf-8")

import json
import stat
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import preflight  # noqa: E402


class PreflightTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.home = self.tmp.name
        self.env = {"HOME": self.home}
        self.out: list[str] = []

    def tearDown(self):
        self.tmp.cleanup()

    def run_main(self, argv, prompt=lambda _: ""):
        return preflight.main(argv, self.env, prompt, self.out.append)

    def test_hook_prints_one_json_notice_when_key_missing(self):
        self.assertEqual(self.run_main([]), 0)
        self.assertEqual(len(self.out), 1)
        payload = json.loads(self.out[0])
        self.assertEqual(payload["hookSpecificOutput"]["hookEventName"], "SessionStart")
        self.assertIn("--setup", payload["systemMessage"])
        self.assertIn("Never ask them to paste", payload["hookSpecificOutput"]["additionalContext"])

    def test_hook_is_silent_when_env_key_present(self):
        self.env["TYPESAFE_API_KEY"] = "abc"
        self.assertEqual(self.run_main([]), 0)
        self.assertEqual(self.out, [])

    def test_hook_is_silent_when_key_file_present(self):
        path = Path(self.home) / preflight.CREDENTIAL["file"]
        path.parent.mkdir(parents=True)
        path.write_text("abc\n")
        self.assertEqual(self.run_main([]), 0)
        self.assertEqual(self.out, [])

    def test_hook_is_silent_when_jev_keystore_present(self):
        path = Path(self.home) / ".config/jev/credentials"
        path.parent.mkdir(parents=True)
        path.write_text("TYPESAFE_API_KEY=abc\n")
        self.assertEqual(self.run_main([]), 0)
        self.assertEqual(self.out, [])

    def test_notice_mentions_jev_setup_key(self):
        self.run_main(["--check"])
        self.assertIn("jev setup-key", self.out[-1])

    def test_hook_stops_after_max_reminders(self):
        for _ in range(preflight.MAX_REMINDERS + 2):
            self.run_main([])
        self.assertEqual(len(self.out), preflight.MAX_REMINDERS)

    def test_hook_can_be_silenced(self):
        self.env["SKILL_PREFLIGHT"] = "0"
        self.run_main([])
        self.assertEqual(self.out, [])

    def test_check_exit_codes(self):
        self.assertEqual(self.run_main(["--check"]), 1)
        self.assertIn("--setup", self.out[-1])
        self.env["TYPESAFE_API_KEY"] = "abc"
        self.assertEqual(self.run_main(["--check"]), 0)

    def test_setup_saves_key_with_mode_600_and_never_prints_it(self):
        code = self.run_main(["--setup"], prompt=lambda _: "super-secret-value")
        self.assertEqual(code, 0)
        path = Path(self.home) / preflight.CREDENTIAL["file"]
        self.assertEqual(path.read_text().strip(), "super-secret-value")
        self.assertEqual(stat.S_IMODE(path.stat().st_mode), 0o600)
        self.assertNotIn("super-secret-value", "\n".join(self.out))

    def test_setup_with_empty_input_saves_nothing(self):
        self.assertEqual(self.run_main(["--setup"], prompt=lambda _: "  "), 1)
        self.assertFalse((Path(self.home) / preflight.CREDENTIAL["file"]).exists())

    def test_hook_fails_open_on_unwritable_state(self):
        self.env["XDG_STATE_HOME"] = "/proc/definitely/not/writable"
        self.assertEqual(self.run_main([]), 0)


if __name__ == "__main__":
    unittest.main()

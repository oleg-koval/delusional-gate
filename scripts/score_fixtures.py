#!/usr/bin/env python3
"""Score tests/fixtures.json against live Jev (masked) and print a threshold table. No rewrites run."""

import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

import delusional_gate as gate  # noqa: E402


def main():
    env = dict(os.environ)
    key = gate.read_key(env)
    if not key:
        sys.exit("no TypeSafe key (TYPESAFE_API_KEY or ~/.config/typesafe/key)")
    threshold = gate.parse_threshold(env.get("DELUSIONAL_THRESHOLD"))
    names_dir = env.get("DELUSIONAL_CLIENT_DIR")
    names = (gate.client_names(names_dir) if names_dir else []) + gate.mask_words(env)
    fixtures = json.loads((Path(__file__).resolve().parents[1] / "tests/fixtures.json").read_text())
    print(f"threshold {threshold}\n")
    print("| group | prompt | ambition | needs_frontier | route |")
    print("|---|---|---|---|---|")
    for group, prompts in fixtures.items():
        for prompt in prompts:
            scores = gate.read_scores(gate.call_jev(key, gate.jev_body(gate.mask(prompt, names))))
            if scores is None:
                print(f"| {group} | {prompt} | error | error | fail open |")
                continue
            ambition, frontier = scores
            route = ("pass-through" if ambition >= threshold
                     else f"upgrade via {gate.pick_model('claude', frontier, env)['model']}")
            print(f"| {group} | {prompt} | {ambition:.2f} | {frontier:.2f} | {route} |")


if __name__ == "__main__":
    main()

#!/usr/bin/env bash
# Structural checks for a skill repo. Run from anywhere: bash tests/check.sh
set -u
cd "$(dirname "$0")/.." || exit 1

fail=0
bad() { echo "FAIL: $*"; fail=1; }

# 1. JSON files parse
for f in .claude-plugin/plugin.json .claude-plugin/marketplace.json hooks/hooks.json; do
  [ -f "$f" ] || { bad "$f missing"; continue; }
  python3 -c 'import json,sys; json.load(open(sys.argv[1]))' "$f" 2>/dev/null || bad "$f is not valid JSON"
done

# 2. Every skill has frontmatter with name (matching its folder) and description
found=0
for skill in skills/*/SKILL.md; do
  [ -f "$skill" ] || continue
  found=1
  dir=$(basename "$(dirname "$skill")")
  [ "$(sed -n '1p' "$skill")" = "---" ] || { bad "$skill: first line is not ---"; continue; }
  name=$(sed -n '2,/^---$/p' "$skill" | sed -n 's/^name: *//p' | head -1)
  desc=$(sed -n '2,/^---$/p' "$skill" | sed -n 's/^description: *//p' | head -1)
  [ "$name" = "$dir" ] || bad "$skill: name '$name' does not match folder '$dir'"
  [ -n "$desc" ] || bad "$skill: description is empty"
  [ "${#desc}" -le 1024 ] || bad "$skill: description over 1024 characters"
done
[ "$found" = 1 ] || bad "no skills/*/SKILL.md found"

# 3. Every hook command points at a file that exists
python3 - <<'PY' || fail=1
import json, re, pathlib, sys
ok = True
data = json.load(open("hooks/hooks.json"))
for event, groups in data.get("hooks", {}).items():
    for group in groups:
        for hook in group.get("hooks", []):
            cmd = hook.get("command", "")
            for rel in re.findall(r'\$\{CLAUDE_PLUGIN_ROOT\}/([^"\s]+)', cmd):
                if not pathlib.Path(rel).is_file():
                    print(f"FAIL: hooks.json {event} points at missing file {rel}")
                    ok = False
sys.exit(0 if ok else 1)
PY

# 4. No unfinished markers or em dashes in tracked text
files=$(git ls-files 2>/dev/null || find . -type f -not -path './.git/*')
for f in $files; do
  case "$f" in tests/check.sh|*.png|*.jpg|*.gif) continue ;; esac
  [ -f "$f" ] || continue
  if grep -nE 'TBD|TODO|FIXME' "$f" >/dev/null 2>&1; then bad "$f has TBD/TODO/FIXME"; fi
  if grep -n "$(printf '\342\200\224')" "$f" >/dev/null 2>&1; then bad "$f has an em dash"; fi
done

# 4b. No secret-looking values
for f in $files; do
  [ -f "$f" ] || continue
  if grep -nE '(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{16})' "$f" >/dev/null 2>&1; then bad "$f looks like it holds a secret"; fi
done

if [ "$fail" = 0 ]; then echo "OK: skill structure checks passed"; fi
exit "$fail"

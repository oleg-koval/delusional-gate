# Contributing

1. Branch from `main`.
2. Make one change per PR, under about 200 changed lines.
3. Run `bash tests/check.sh` and `python3 -m unittest discover -s tests`.
4. Open a PR. The description opens with a plain "TL;DR (for humans)".

Commits follow [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`,
`docs:`, `chore:`. A breaking change gets a `!`.

## Skill rules

- `name` in the frontmatter matches the folder name.
- `description` says what the skill does, then when to use it. Keep it under 1024 characters.
- No client names, internal URLs or personal paths in any file.
- No em dashes.

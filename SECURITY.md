# Security Policy

## Reporting a vulnerability

Do not open a public issue for a security problem. Use GitHub's private vulnerability
reporting for this repository (Security tab, "Report a vulnerability"), or email the address
on the maintainer's GitHub profile.

Include what the problem is, how to reproduce it, and what it can affect.

## Secrets

A skill must never print, log, commit or pass a secret as a command argument. Credentials are
typed on a hidden terminal line or read from the environment, and stored with mode 600.

# Security Policy

## Reporting a vulnerability

Please do not publish exploitable vulnerabilities or secrets in a public issue.

Use GitHub's private vulnerability reporting feature for this repository when available. Include the affected version, impact, and steps to reproduce.

## Secret handling

- Never commit your Discord bot token.
- Store production secrets in your hosting provider's environment-variable settings.
- Rotate the bot token immediately if it is exposed.

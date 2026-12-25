# Moody

Moody is an open-source Discord moderation and utility bot built with **Node.js 22**, **discord.js v14**, and **SQLite**.

## Features

Moody includes the original eight core commands plus 59 additional slash commands.

### Core moderation
- `/warn`, `/warnings` — record and inspect SQLite-backed warnings.
- `/kick`, `/ban`, `/timeout` — moderation actions with Discord permission checks.
- `/untimeout`, `/softban`, `/unban` — additional moderation actions.
- `/clear`, `/purge-user`, `/purge-bots` — remove recent messages.
- `/slowmode`, `/lock`, `/unlock`, `/hide-channel`, `/unhide-channel` — channel controls.
- `/nickname`, `/role-add`, `/role-remove`, `/role-create`, `/role-delete` — member and role administration.
- `/channel-rename`, `/channel-topic`, `/pin-message`, `/unpin-message` — channel maintenance.

### Community tools
- `/announce`, `/say`, `/embed` — publish messages and embeds.
- `/poll`, `/suggest`, `/report` — polls, suggestions, and moderator reports.

### Information
- `/userinfo`, `/avatar`, `/banner`, `/user-created`, `/user-id`, `/member-roles`, `/permissions`.
- `/server`, `/server-icon`, `/server-stats`, `/member-count`, `/server-created`.
- `/role-info`, `/role-members`, `/list-roles`, `/channel-info`, `/channel-id`, `/list-channels`.
- `/emoji-info`, `/emoji-list`, `/server-invites`, `/bot-info`, `/uptime`, `/timestamp`.

### Fun and productivity
- `/coinflip`, `/roll`, `/8ball`, `/choose`, `/reverse`, `/mock`, `/rate`, `/ship`.
- `/color`, `/calculate`, `/remind`.

## Requirements

- Node.js 22 or newer
- A Discord application and bot token
- A Discord server where you have permission to add the bot

## Local setup

1. Clone the repository and enter the directory:

   ```bash
   git clone https://github.com/Detrixer/moody-bot.git
   cd moody-bot
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Copy `.env.example` to `.env` and fill in:

   - `DISCORD_TOKEN`: bot token from the Discord Developer Portal
   - `CLIENT_ID`: Application ID
   - `GUILD_ID`: test server ID
   - `DATABASE_PATH` (optional): defaults to `./data/moody.sqlite`

4. Register slash commands:

   ```bash
   npm run deploy:commands
   ```

5. Start Moody:

   ```bash
   npm start
   ```

Run `npm run check` to check JavaScript syntax.

## Railway deployment

The Docker image registers the guild slash commands before starting Moody. Configure `DISCORD_TOKEN`, `CLIENT_ID`, `GUILD_ID`, and `DATABASE_PATH=/app/data/moody.sqlite` as Railway variables. Mount a persistent Railway Volume at `/app/data` so the SQLite warning database survives container replacement.

## Permissions

Invite the bot with the `bot` and `applications.commands` OAuth2 scopes. Grant only the permissions it needs. Each administrative command has a Discord default-permission requirement; the bot also needs its own matching permission and a suitable role position.

## Notes and limitations

- `/remind` uses an in-memory timer; reminders are lost when Moody restarts.
- `/poll` and `/suggest` use reaction voting; they do not have a persistent poll database.
- `/role-members` reports the members currently present in the bot's member cache.
- Commands that inspect invites require the relevant Discord server permission.
- A command being available does not override Discord permissions, role hierarchy, or channel overwrites.

## Data and privacy

Warning records are stored in SQLite. Keep the bot token in your local `.env` file or hosting-provider secret variables. **Never commit `.env` or share your bot token.** The repository ignores local environment files and SQLite database files.

## Contributing

Issues and pull requests are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting changes. Please include clear reproduction steps for bug reports and remove secrets from logs.

## Security

Please do not publish exploitable vulnerabilities or credentials in a public issue. See [SECURITY.md](SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).

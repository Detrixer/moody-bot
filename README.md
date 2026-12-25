# Moody

Moody is an open-source Discord moderation bot built with **Node.js**, **discord.js v14**, and **SQLite**.

## Features

- `/ping` — check whether the bot is responding.
- `/server` — show basic server information.
- `/userinfo` — show information about a server member.
- `/kick` — remove a member from the server.
- `/ban` — ban a user.
- `/timeout` — temporarily restrict a member.
- `/warn` — record a moderation warning.
- `/warnings` — view a user's recent warnings.
- SQLite storage for warnings, persisted between restarts.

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

3. Copy `.env.example` to `.env` and fill in your values:

   - `DISCORD_TOKEN`: bot token from the Discord Developer Portal
   - `CLIENT_ID`: Application ID
   - `GUILD_ID`: test server ID
   - `DATABASE_PATH` (optional): SQLite file path; defaults to `./data/moody.sqlite`

4. Register the slash commands:

   ```bash
   npm run deploy:commands
   ```

5. Start the bot:

   ```bash
   npm start
   ```

Run the syntax check with `npm run check`.

## Permissions

Invite the bot with the `bot` and `applications.commands` OAuth2 scopes. Grant only the permissions it needs. Moderation commands also require the invoking moderator to have the corresponding Discord permission and the bot to have the matching server permission.

## Data and privacy

Warning records are stored in the SQLite database. The bot token belongs in your local `.env` file or your hosting provider's secret environment variables. **Never commit `.env` or share your bot token.** The repository ignores local environment files and SQLite database files.

For production hosting, mount persistent storage for the SQLite database and set `DATABASE_PATH` to a location on that volume.

## Contributing

Issues and pull requests are welcome. Please include clear reproduction steps for bug reports and explain the purpose of proposed changes.

## License

This project is released under the MIT License. See [LICENSE](LICENSE).

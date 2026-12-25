require('dotenv').config();

const { REST, Routes } = require('discord.js');
const commands = require('../src/commands');

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID } = process.env;

if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) {
  console.error('Missing DISCORD_TOKEN, CLIENT_ID, or GUILD_ID in your .env file.');
  process.exit(1);
}

const rest = new REST({ version: '10' }).setToken(DISCORD_TOKEN);

async function main() {
  await rest.put(
    Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID),
    { body: commands.map(command => command.data.toJSON()) },
  );

  console.log(`Registered ${commands.length} slash commands to guild ${GUILD_ID}.`);
}

main().catch(error => {
  console.error('Failed to register slash commands:', error);
  process.exitCode = 1;
});

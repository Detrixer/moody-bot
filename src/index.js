require('dotenv').config();

const { Client, GatewayIntentBits, Events } = require('discord.js');
const commands = require('./commands');
const { closeDatabase } = require('./database');

const token = process.env.DISCORD_TOKEN;

if (!token) {
  console.error('Missing DISCORD_TOKEN. Copy .env.example to .env and configure it.');
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds],
});

client.once(Events.ClientReady, readyClient => {
  console.log(`Moody Bot is online as ${readyClient.user.tag}`);
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const command = commands.find(item => item.data.name === interaction.commandName);
  if (!command) return;

  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`Command / ${interaction.commandName} failed:`, error);

    const message = 'Something went wrong while running this command.';
    if (interaction.replied || interaction.deferred) {
      await interaction.followUp({ content: message, ephemeral: true }).catch(() => {});
    } else {
      await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
    }
  }
});

client.on(Events.Error, error => {
  console.error('Discord client error:', error);
});

async function shutdown(signal) {
  console.log(`Received ${signal}; shutting down Moody.`);
  client.destroy();
  closeDatabase();
  process.exit(0);
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

client.login(token).catch(error => {
  console.error('Could not log in to Discord:', error);
  closeDatabase();
  process.exit(1);
});

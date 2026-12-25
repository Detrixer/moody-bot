const os = require('node:os');
const path = require('node:path');

// Load the full command list using a temporary SQLite database path.
process.env.DATABASE_PATH = path.join(os.tmpdir(), 'moody-command-check-' + process.pid + '.sqlite');

const commands = require('../src/commands');
const names = commands.map(command => command.data.name);
const duplicates = names.filter((name, index) => names.indexOf(name) !== index);

try {
  if (duplicates.length) {
    throw new Error('Duplicate slash command names: ' + [...new Set(duplicates)].join(', '));
  }

  if (commands.length !== 67) {
    throw new Error('Expected 67 total slash commands, found ' + commands.length);
  }

  // Serializing each builder invokes discord.js validation for command names and options.
  for (const command of commands) {
    const definition = command.data.toJSON();
    if (!definition.name || !definition.description) {
      throw new Error('Invalid command definition: ' + command.data.name);
    }
  }

  console.log('Validated all ' + commands.length + ' unique slash commands.');
} finally {
  require('../src/database').closeDatabase();
}

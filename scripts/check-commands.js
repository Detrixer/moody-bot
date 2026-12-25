const commands = require('../src/extra-commands');

const names = commands.map(command => command.data.name);
const duplicates = names.filter((name, index) => names.indexOf(name) !== index);

if (duplicates.length) {
  throw new Error('Duplicate slash command names: ' + [...new Set(duplicates)].join(', '));
}

if (commands.length !== 59) {
  throw new Error('Expected 59 additional commands, found ' + commands.length);
}

// Serializing each builder invokes discord.js validation for command names and options.
for (const command of commands) {
  const definition = command.data.toJSON();
  if (!definition.name || !definition.description) {
    throw new Error('Invalid command definition: ' + command.data.name);
  }
}

console.log('Validated ' + commands.length + ' additional slash commands.');

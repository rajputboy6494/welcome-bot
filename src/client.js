const fs = require('node:fs');
const path = require('node:path');
const { Client, Collection, GatewayIntentBits, Partials } = require('discord.js');
const { createLogger } = require('./utils/logger');

const logger = createLogger('client');

function loadCommands(client) {
  const commandsDir = path.join(__dirname, 'commands');
  client.commands = new Collection();

  if (!fs.existsSync(commandsDir)) return;
  const files = fs.readdirSync(commandsDir).filter((f) => f.endsWith('.js'));

  for (const file of files) {
    const filePath = path.join(commandsDir, file);
    const command = require(filePath);
    if (command?.data?.name && typeof command.execute === 'function') {
      client.commands.set(command.data.name, command);
      logger.debug(`Loaded command: /${command.data.name}`);
    } else {
      logger.warn(`Skipping invalid command module: ${file}`);
    }
  }
}

function loadEvents(client) {
  const eventsDir = path.join(__dirname, 'events');
  if (!fs.existsSync(eventsDir)) return;
  const files = fs.readdirSync(eventsDir).filter((f) => f.endsWith('.js'));

  for (const file of files) {
    const filePath = path.join(eventsDir, file);
    const event = require(filePath);
    if (!event?.name || typeof event.execute !== 'function') {
      logger.warn(`Skipping invalid event module: ${file}`);
      continue;
    }

    if (event.once) {
      client.once(event.name, (...args) => event.execute(...args));
    } else {
      client.on(event.name, (...args) => event.execute(...args));
    }
    logger.debug(`Loaded event: ${event.name} (once=${Boolean(event.once)})`);
  }
}

function createClient(appConfig) {
  const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
    partials: [Partials.GuildMember],
  });

  client.appConfig = appConfig;

  loadCommands(client);
  loadEvents(client);

  client.on('error', (err) => {
    logger.error('Discord client error', err);
  });

  return client;
}

module.exports = {
  createClient,
  loadCommands,
  loadEvents,
};

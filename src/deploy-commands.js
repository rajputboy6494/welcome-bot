const fs = require('node:fs');
const path = require('node:path');
const { REST, Routes } = require('discord.js');
const { loadConfig } = require('./config');
const { createLogger } = require('./utils/logger');

const logger = createLogger('deploy');

function collectCommandPayloads() {
  const commandsDir = path.join(__dirname, 'commands');
  const files = fs.readdirSync(commandsDir).filter((f) => f.endsWith('.js'));
  const payloads = [];

  for (const file of files) {
    const cmd = require(path.join(commandsDir, file));
    if (cmd?.data?.toJSON) {
      payloads.push(cmd.data.toJSON());
    }
  }
  return payloads;
}

async function deployCommands(appConfig) {
  const cfg = appConfig || loadConfig();
  const commands = collectCommandPayloads();
  const rest = new REST({ version: '10' }).setToken(cfg.token);

  if (cfg.guildId) {
    logger.info(`Registering ${commands.length} command(s) to guild ${cfg.guildId}...`);
    await rest.put(Routes.applicationGuildCommands(cfg.clientId, cfg.guildId), {
      body: commands,
    });
    logger.info(`Successfully registered ${commands.length} guild command(s).`);
  } else {
    logger.info(`Registering ${commands.length} global command(s)...`);
    logger.warn('Global command updates can take up to 1 hour to propagate across Discord.');
    await rest.put(Routes.applicationCommands(cfg.clientId), {
      body: commands,
    });
    logger.info(`Successfully registered ${commands.length} global command(s).`);
  }
}

if (require.main === module) {
  deployCommands()
    .then(() => process.exit(0))
    .catch((err) => {
      logger.error('Failed to deploy commands', err);
      process.exit(1);
    });
}

module.exports = {
  deployCommands,
};

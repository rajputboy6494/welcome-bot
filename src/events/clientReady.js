const { Events, ActivityType } = require('discord.js');
const { createLogger } = require('../utils/logger');
const configStore = require('../services/configStore');
const { isImageSupported } = require('../services/imageService');
const { deployCommands } = require('../deploy-commands');

const logger = createLogger('ready');

module.exports = {
  name: Events.ClientReady,
  once: true,
  async execute(client) {
    const guildCount = client.guilds.cache.size;
    client.user.setPresence({
      activities: [
        {
          name: `${guildCount} servers | /welcome`,
          type: ActivityType.Watching,
        },
      ],
      status: 'online',
    });

    logger.info('========================================');
    logger.info(`WelcomeBot is online as ${client.user.tag} (${client.user.id})`);
    logger.info(`Guilds: ${guildCount} | Commands: ${client.commands.size}`);
    logger.info(`Storage: ${configStore.filePath}`);
    logger.info(`Image cards: ${isImageSupported() ? 'enabled (@napi-rs/canvas)' : 'disabled (embed-only fallback)'}`);
    logger.info('========================================');

    if (client.appConfig?.autoDeploy) {
      try {
        await deployCommands(client.appConfig);
      } catch (err) {
        logger.error('Auto-deploy commands failed on startup', err);
      }
    }
  },
};

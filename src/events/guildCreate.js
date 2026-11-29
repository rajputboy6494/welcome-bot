const { Events } = require('discord.js');
const { createLogger } = require('../utils/logger');

const logger = createLogger('event:guildCreate');

module.exports = {
  name: Events.GuildCreate,
  once: false,
  async execute(guild) {
    logger.info(`Joined new guild: ${guild.name} (${guild.id}), members: ${guild.memberCount}`);

    const hint =
      `👋 Thanks for adding **WelcomeBot** to **${guild.name}**!\n\n` +
      `To get started, run \`/welcome setup #your-channel\` in your server.\n` +
      `Run \`/welcome help\` anytime to see all commands and placeholders.`;

    try {
      const owner = await guild.fetchOwner();
      await owner.send({ content: hint });
    } catch {
      try {
        if (guild.systemChannel && guild.systemChannel.isTextBased()) {
          await guild.systemChannel.send({ content: hint });
        }
      } catch (err) {
        logger.debug(`Could not send setup hint for guild ${guild.id}: ${err.message}`);
      }
    }
  },
};

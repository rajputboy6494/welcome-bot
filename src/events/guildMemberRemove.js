const { Events } = require('discord.js');
const configStore = require('../services/configStore');
const goodbyeService = require('../services/goodbyeService');
const { createLogger } = require('../utils/logger');

const logger = createLogger('event:leave');

module.exports = {
  name: Events.GuildMemberRemove,
  once: false,
  async execute(member) {
    if (member.user?.bot) return;

    try {
      const guildConfig = await configStore.getGuild(member.guild.id);
      await goodbyeService.handleMemberLeave(member, guildConfig);
    } catch (err) {
      logger.error(`Error in guildMemberRemove for ${member.id} in ${member.guild.id}`, err);
    }
  },
};

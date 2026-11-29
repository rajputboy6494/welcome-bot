const { Events } = require('discord.js');
const configStore = require('../services/configStore');
const welcomeService = require('../services/welcomeService');
const { createLogger } = require('../utils/logger');

const logger = createLogger('event:join');
const DEDUPE_TTL_MS = 30_000;
const recentJoins = new Map();

function isDuplicateJoin(guildId, userId) {
  const now = Date.now();
  const key = `${guildId}:${userId}`;
  const last = recentJoins.get(key);

  if (last && now - last < DEDUPE_TTL_MS) {
    return true;
  }

  recentJoins.set(key, now);
  if (recentJoins.size > 500) {
    for (const [k, ts] of recentJoins.entries()) {
      if (now - ts >= DEDUPE_TTL_MS) recentJoins.delete(k);
    }
  }
  return false;
}

module.exports = {
  name: Events.GuildMemberAdd,
  once: false,
  async execute(member) {
    if (member.user?.bot) return;
    if (isDuplicateJoin(member.guild.id, member.id)) {
      logger.debug(`Duplicate join event ignored for ${member.id} in ${member.guild.id}`);
      return;
    }

    try {
      const guildConfig = await configStore.getGuild(member.guild.id);
      await welcomeService.handleMemberJoin(member, guildConfig);
    } catch (err) {
      logger.error(`Error in guildMemberAdd for ${member.id} in ${member.guild.id}`, err);
    }
  },
};

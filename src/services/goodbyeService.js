const { EmbedBuilder } = require('discord.js');
const { renderTemplate, buildMemberContext } = require('./template');
const { LIMITS, GOODBYE_COLOR } = require('../constants');
const { createLogger } = require('../utils/logger');

const logger = createLogger('goodbye');

function buildGoodbyePayload(member, guild, goodbyeCfg, isTest = false) {
  const ctx = buildMemberContext(member, guild);
  const content = goodbyeCfg.message
    ? renderTemplate(goodbyeCfg.message, ctx, LIMITS.CONTENT)
    : undefined;

  const embeds = [];
  if (goodbyeCfg.embed?.enabled) {
    const embed = new EmbedBuilder().setColor(goodbyeCfg.embed.color || GOODBYE_COLOR);

    const title = renderTemplate(goodbyeCfg.embed.title || '', ctx, LIMITS.EMBED_TITLE);
    if (title) embed.setTitle(title);

    const description = renderTemplate(
      goodbyeCfg.embed.description || '',
      ctx,
      LIMITS.EMBED_DESCRIPTION
    );
    if (description) embed.setDescription(description);

    if (goodbyeCfg.embed.thumbnail && typeof member?.displayAvatarURL === 'function') {
      embed.setThumbnail(member.displayAvatarURL({ size: 256 }));
    }

    let footerText = renderTemplate(goodbyeCfg.embed.footer || '', ctx, LIMITS.EMBED_FOOTER);
    if (isTest) {
      footerText = footerText ? `${footerText} • Test preview` : 'Test preview';
    }
    if (footerText) {
      embed.setFooter({ text: footerText.slice(0, LIMITS.EMBED_FOOTER) });
    }

    embeds.push(embed);
  }

  return {
    content: content || undefined,
    embeds,
    allowedMentions: { parse: ['users'], repliedUser: false },
  };
}

async function handleMemberLeave(member, guildConfig) {
  const goodbyeCfg = guildConfig.goodbye;
  if (!goodbyeCfg?.enabled || !goodbyeCfg.channelId) {
    logger.debug(`Goodbye skipped for guild ${member.guild.id} (disabled or no channel).`);
    return;
  }

  const channel =
    member.guild.channels.cache.get(goodbyeCfg.channelId) ||
    (await member.guild.channels.fetch(goodbyeCfg.channelId).catch(() => null));

  if (!channel || !channel.isTextBased()) {
    logger.warn(
      `Goodbye channel ${goodbyeCfg.channelId} missing or not text-based in guild ${member.guild.id}.`
    );
    return;
  }

  const payload = buildGoodbyePayload(member, member.guild, goodbyeCfg, false);

  try {
    await channel.send(payload);
    logger.info(
      `Sent goodbye for ${member.user?.tag || member.id || 'Someone'} in ${member.guild.name} (${member.guild.id}).`
    );
  } catch (err) {
    logger.warn(
      `Failed to send goodbye message in guild ${member.guild.id} channel ${channel.id}: ${err.message}`
    );
  }
}

async function sendGoodbyeTest(member, channel, guildConfig) {
  const payload = buildGoodbyePayload(member, member.guild, guildConfig.goodbye, true);
  await channel.send(payload);
}

module.exports = {
  handleMemberLeave,
  sendGoodbyeTest,
};

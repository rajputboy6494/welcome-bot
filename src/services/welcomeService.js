const fs = require('node:fs');
const path = require('node:path');
const { EmbedBuilder, AttachmentBuilder } = require('discord.js');
const { renderTemplate, buildMemberContext } = require('./template');
const { generateWelcomeCard } = require('./imageService');
const { LIMITS, ACCENT_COLOR, ASSETS_DIR } = require('../constants');
const { createLogger } = require('../utils/logger');

const WELCOME_GIF_PATH = path.join(ASSETS_DIR, 'welcome.gif');

const logger = createLogger('welcome');

function buildWelcomePayload(member, guild, welcomeCfg, imageBuffer, isTest = false) {
  const ctx = buildMemberContext(member, guild);
  const content = welcomeCfg.message
    ? renderTemplate(welcomeCfg.message, ctx, LIMITS.CONTENT)
    : undefined;

  const files = [];
  let attachmentName = null;
  if (imageBuffer && imageBuffer.gifPath) {
    attachmentName = 'welcome.gif';
    files.push(new AttachmentBuilder(imageBuffer.gifPath, { name: attachmentName }));
  } else if (imageBuffer) {
    attachmentName = `welcome-${member.id}.png`;
    files.push(new AttachmentBuilder(imageBuffer, { name: attachmentName }));
  }

  const embeds = [];
  if (welcomeCfg.embed?.enabled) {
    const embed = new EmbedBuilder().setColor(welcomeCfg.embed.color || ACCENT_COLOR);

    const title = renderTemplate(welcomeCfg.embed.title || '', ctx, LIMITS.EMBED_TITLE);
    if (title) embed.setTitle(title);

    const description = renderTemplate(
      welcomeCfg.embed.description || '',
      ctx,
      LIMITS.EMBED_DESCRIPTION
    );
    if (description) embed.setDescription(description);

    if (welcomeCfg.embed.thumbnail && typeof member.displayAvatarURL === 'function') {
      embed.setThumbnail(member.displayAvatarURL({ size: 256 }));
    }

    let footerText = renderTemplate(welcomeCfg.embed.footer || '', ctx, LIMITS.EMBED_FOOTER);
    if (isTest) {
      footerText = footerText ? `${footerText} • Test preview` : 'Test preview';
    }
    if (footerText) {
      embed.setFooter({ text: footerText.slice(0, LIMITS.EMBED_FOOTER) });
    }

    if (attachmentName) {
      embed.setImage(`attachment://${attachmentName}`);
    }

    embeds.push(embed);
  }

  return {
    content: content || undefined,
    embeds,
    files,
    allowedMentions: { parse: ['users'], repliedUser: false },
  };
}

async function assignAutoroles(member, roleIds) {
  const results = { assigned: 0, failed: 0 };
  for (const roleId of roleIds || []) {
    try {
      await member.roles.add(roleId, 'WelcomeBot autorole');
      results.assigned += 1;
    } catch (err) {
      results.failed += 1;
      logger.warn(
        `Failed to assign autorole ${roleId} to ${member.user?.tag || member.id} in ${member.guild.id}: ${err.message}`
      );
    }
  }
  return results;
}

async function sendWelcomeDm(member, dmCfg) {
  if (!dmCfg?.enabled || !dmCfg.message) return false;
  try {
    const ctx = buildMemberContext(member, member.guild);
    const text = renderTemplate(dmCfg.message, ctx, LIMITS.CONTENT);
    if (!text) return false;
    await member.send({ content: text });
    return true;
  } catch (err) {
    logger.debug(`Could not DM ${member.user?.tag || member.id}: ${err.message}`);
    return false;
  }
}

async function handleMemberJoin(member, guildConfig) {
  const welcomeCfg = guildConfig.welcome;
  if (!welcomeCfg?.enabled || !welcomeCfg.channelId) {
    logger.debug(`Welcome skipped for guild ${member.guild.id} (disabled or no channel).`);
    return;
  }

  const channel =
    member.guild.channels.cache.get(welcomeCfg.channelId) ||
    (await member.guild.channels.fetch(welcomeCfg.channelId).catch(() => null));

  if (!channel || !channel.isTextBased()) {
    logger.warn(
      `Welcome channel ${welcomeCfg.channelId} missing or not text-based in guild ${member.guild.id}.`
    );
    return;
  }

  let imageBuffer = null;
  if (welcomeCfg.image?.enabled) {
    if (fs.existsSync(WELCOME_GIF_PATH)) {
      imageBuffer = { gifPath: WELCOME_GIF_PATH };
    } else {
      imageBuffer = await generateWelcomeCard(member, member.guild);
    }
  }

  const payload = buildWelcomePayload(member, member.guild, welcomeCfg, imageBuffer, false);

  try {
    await channel.send(payload);
  } catch (err) {
    logger.warn(
      `Failed to send welcome message in guild ${member.guild.id} channel ${channel.id}: ${err.message}`
    );
  }

  const roleResults = await assignAutoroles(member, welcomeCfg.autoroles);
  const dmSent = await sendWelcomeDm(member, welcomeCfg.dm);

  logger.info(
    `Welcomed ${member.user?.tag || member.id} (${member.id}) in ${member.guild.name} (${member.guild.id}) | ` +
      `image=${Boolean(imageBuffer)} dm=${dmSent} autoroles=${roleResults.assigned}/${(welcomeCfg.autoroles || []).length}`
  );
}

async function sendWelcomeTest(member, channel, guildConfig) {
  const welcomeCfg = guildConfig.welcome;
  let imageBuffer = null;
  if (welcomeCfg.image?.enabled) {
    if (fs.existsSync(WELCOME_GIF_PATH)) {
      imageBuffer = { gifPath: WELCOME_GIF_PATH };
    } else {
      imageBuffer = await generateWelcomeCard(member, member.guild);
    }
  }

  const payload = buildWelcomePayload(member, member.guild, welcomeCfg, imageBuffer, true);
  await channel.send(payload);
}

module.exports = {
  handleMemberJoin,
  sendWelcomeTest,
};

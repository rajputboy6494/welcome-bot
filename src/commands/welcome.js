const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  MessageFlags,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} = require('discord.js');
const configStore = require('../services/configStore');
const welcomeService = require('../services/welcomeService');
const { isImageSupported } = require('../services/imageService');
const {
  getMissingChannelPermissions,
  validateAssignableRole,
  hasManageRoles,
} = require('../utils/permissions');
const { parseHexColor } = require('../utils/format');
const { ACCENT_COLOR, MAX_AUTOROLES, PLACEHOLDERS } = require('../constants');
const { createLogger } = require('../utils/logger');

const logger = createLogger('cmd:welcome');

const data = new SlashCommandBuilder()
  .setName('welcome')
  .setDescription('Configure WelcomeBot welcome messages, cards, DMs, and autoroles')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false)
  .addSubcommand((sub) =>
    sub
      .setName('setup')
      .setDescription('Enable welcome messages in a channel')
      .addChannelOption((opt) =>
        opt
          .setName('channel')
          .setDescription('Target channel for welcome messages')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(true)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('channel')
      .setDescription('Change the welcome channel')
      .addChannelOption((opt) =>
        opt
          .setName('channel')
          .setDescription('New welcome channel')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(true)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('message')
      .setDescription('Set or view the welcome message content (supports \\n)')
      .addStringOption((opt) =>
        opt.setName('text').setDescription('Message text (leave empty to view current)').setRequired(false)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('embed')
      .setDescription('Configure or view the welcome embed')
      .addBooleanOption((opt) => opt.setName('enabled').setDescription('Enable or disable embed'))
      .addStringOption((opt) => opt.setName('title').setDescription('Embed title'))
      .addStringOption((opt) => opt.setName('description').setDescription('Embed description'))
      .addStringOption((opt) => opt.setName('color').setDescription('Hex color (#RRGGBB)'))
      .addBooleanOption((opt) => opt.setName('thumbnail').setDescription('Show user avatar thumbnail'))
      .addStringOption((opt) => opt.setName('footer').setDescription('Embed footer text'))
  )
  .addSubcommand((sub) =>
    sub
      .setName('image')
      .setDescription('Enable or disable the generated welcome card image')
      .addBooleanOption((opt) =>
        opt.setName('enabled').setDescription('Enable image card').setRequired(true)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('dm')
      .setDescription('Configure or view DM welcome settings')
      .addBooleanOption((opt) => opt.setName('enabled').setDescription('Enable or disable DM welcome'))
      .addStringOption((opt) => opt.setName('message').setDescription('DM message text'))
  )
  .addSubcommandGroup((group) =>
    group
      .setName('autorole')
      .setDescription('Manage roles assigned automatically on join')
      .addSubcommand((sub) =>
        sub
          .setName('add')
          .setDescription('Add an autorole (max 5)')
          .addRoleOption((opt) => opt.setName('role').setDescription('Role to assign').setRequired(true))
      )
      .addSubcommand((sub) =>
        sub
          .setName('remove')
          .setDescription('Remove an autorole')
          .addRoleOption((opt) => opt.setName('role').setDescription('Role to remove').setRequired(true))
      )
      .addSubcommand((sub) => sub.setName('list').setDescription('List configured autoroles'))
  )
  .addSubcommand((sub) =>
    sub.setName('test').setDescription('Post a live welcome preview using your account')
  )
  .addSubcommand((sub) =>
    sub.setName('status').setDescription('View welcome configuration and health check')
  )
  .addSubcommand((sub) =>
    sub.setName('disable').setDescription('Disable welcome messages without deleting config')
  )
  .addSubcommand((sub) =>
    sub.setName('reset').setDescription('Reset welcome and goodbye config to defaults')
  )
  .addSubcommand((sub) =>
    sub.setName('help').setDescription('Show all commands and available placeholders')
  );

async function handleSetup(interaction, channelOnly = false) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const channel = interaction.options.getChannel('channel', true);
  const botMember = interaction.guild.members.me || (await interaction.guild.members.fetchMe());
  const missing = getMissingChannelPermissions(channel, botMember);

  if (missing.length > 0) {
    return interaction.editReply({
      content:
        `❌ I am missing required permissions in ${channel}:\n` +
        missing.map((p) => `• **${p}**`).join('\n') +
        `\n\nFix: Open ${channel} → **Edit Channel → Permissions** and grant WelcomeBot those permissions.`,
    });
  }

  const patch = channelOnly
    ? { welcome: { channelId: channel.id } }
    : { welcome: { enabled: true, channelId: channel.id } };

  await configStore.updateGuild(interaction.guildId, patch);

  const summary = channelOnly
    ? `✅ Welcome channel updated to ${channel}.`
    : `✅ Welcome messages **enabled** in ${channel}!\n\n` +
      `**Next steps:**\n` +
      `• Run \`/welcome test\` to preview your welcome card\n` +
      `• Customize text with \`/welcome message\` or \`/welcome embed\`\n` +
      `• Add join roles with \`/welcome autorole add\``;

  return interaction.editReply({ content: summary });
}

async function handleMessage(interaction) {
  const text = interaction.options.getString('text');
  if (text === null) {
    const cfg = await configStore.getGuild(interaction.guildId);
    return interaction.reply({
      content: `**Current welcome message:**\n\`\`\`\n${cfg.welcome.message}\n\`\`\``,
      flags: MessageFlags.Ephemeral,
    });
  }

  const updated = await configStore.updateGuild(interaction.guildId, {
    welcome: { message: text },
  });

  return interaction.reply({
    content: `✅ Welcome message updated:\n\`\`\`\n${updated.welcome.message}\n\`\`\``,
    flags: MessageFlags.Ephemeral,
  });
}

async function handleEmbed(interaction) {
  const enabled = interaction.options.getBoolean('enabled');
  const title = interaction.options.getString('title');
  const description = interaction.options.getString('description');
  const color = interaction.options.getString('color');
  const thumbnail = interaction.options.getBoolean('thumbnail');
  const footer = interaction.options.getString('footer');

  const hasAny =
    enabled !== null ||
    title !== null ||
    description !== null ||
    color !== null ||
    thumbnail !== null ||
    footer !== null;

  if (!hasAny) {
    const cfg = await configStore.getGuild(interaction.guildId);
    const e = cfg.welcome.embed;
    return interaction.reply({
      content:
        `**Current Welcome Embed Config:**\n` +
        `• Enabled: **${e.enabled ? 'Yes' : 'No'}**\n` +
        `• Color: \`${e.color}\`\n` +
        `• Thumbnail: **${e.thumbnail ? 'Yes' : 'No'}**\n` +
        `• Title: \`${e.title || '(empty)'}\`\n` +
        `• Footer: \`${e.footer || '(empty)'}\`\n` +
        `• Description:\n\`\`\`\n${e.description || '(empty)'}\n\`\`\``,
      flags: MessageFlags.Ephemeral,
    });
  }

  const embedPatch = {};
  if (enabled !== null) embedPatch.enabled = enabled;
  if (title !== null) embedPatch.title = title;
  if (description !== null) embedPatch.description = description;
  if (thumbnail !== null) embedPatch.thumbnail = thumbnail;
  if (footer !== null) embedPatch.footer = footer;

  if (color !== null) {
    const parsed = parseHexColor(color);
    if (!parsed) {
      return interaction.reply({
        content: `❌ Invalid hex color \`${color}\`. Please use \`#RRGGBB\` format (example: \`#A5B4FC\`).`,
        flags: MessageFlags.Ephemeral,
      });
    }
    embedPatch.color = parsed;
  }

  await configStore.updateGuild(interaction.guildId, { welcome: { embed: embedPatch } });
  return interaction.reply({
    content: '✅ Welcome embed settings updated!',
    flags: MessageFlags.Ephemeral,
  });
}

async function handleImage(interaction) {
  const enabled = interaction.options.getBoolean('enabled', true);
  await configStore.updateGuild(interaction.guildId, {
    welcome: { image: { enabled } },
  });

  const note =
    enabled && !isImageSupported()
      ? '\n⚠️ Note: `@napi-rs/canvas` is not available on this host, so embeds will be sent without image cards.'
      : '';

  return interaction.reply({
    content: `✅ Welcome image card **${enabled ? 'enabled' : 'disabled'}**.${note}`,
    flags: MessageFlags.Ephemeral,
  });
}

async function handleDm(interaction) {
  const enabled = interaction.options.getBoolean('enabled');
  const message = interaction.options.getString('message');

  if (enabled === null && message === null) {
    const cfg = await configStore.getGuild(interaction.guildId);
    return interaction.reply({
      content:
        `**Current DM Welcome Config:**\n` +
        `• Enabled: **${cfg.welcome.dm.enabled ? 'Yes' : 'No'}**\n` +
        `• Message:\n\`\`\`\n${cfg.welcome.dm.message}\n\`\`\``,
      flags: MessageFlags.Ephemeral,
    });
  }

  const dmPatch = {};
  if (enabled !== null) dmPatch.enabled = enabled;
  if (message !== null) dmPatch.message = message;

  await configStore.updateGuild(interaction.guildId, { welcome: { dm: dmPatch } });
  return interaction.reply({
    content: '✅ DM welcome settings updated!',
    flags: MessageFlags.Ephemeral,
  });
}

async function handleAutorole(interaction) {
  const sub = interaction.options.getSubcommand();
  const cfg = await configStore.getGuild(interaction.guildId);
  const current = [...(cfg.welcome.autoroles || [])];

  if (sub === 'list') {
    if (current.length === 0) {
      return interaction.reply({
        content: 'No autoroles configured. Use `/welcome autorole add` to add one.',
        flags: MessageFlags.Ephemeral,
      });
    }
    const lines = current.map((id, idx) => `${idx + 1}. <@&${id}> (\`${id}\`)`);
    return interaction.reply({
      content: `**Configured Autoroles (${current.length}/${MAX_AUTOROLES}):**\n${lines.join('\n')}`,
      flags: MessageFlags.Ephemeral,
    });
  }

  const role = interaction.options.getRole('role', true);

  if (sub === 'add') {
    if (current.includes(role.id)) {
      return interaction.reply({
        content: `⚠️ ${role} is already in the autorole list.`,
        flags: MessageFlags.Ephemeral,
      });
    }
    if (current.length >= MAX_AUTOROLES) {
      return interaction.reply({
        content: `❌ Maximum **${MAX_AUTOROLES}** autoroles allowed per server.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    const botMember = interaction.guild.members.me || (await interaction.guild.members.fetchMe());
    const check = validateAssignableRole(role, botMember);
    if (!check.valid) {
      return interaction.reply({
        content: `❌ ${check.reason}`,
        flags: MessageFlags.Ephemeral,
      });
    }

    current.push(role.id);
    await configStore.updateGuild(interaction.guildId, {
      welcome: { autoroles: current },
    });

    return interaction.reply({
      content: `✅ Added ${role} to autoroles (${current.length}/${MAX_AUTOROLES}).`,
      flags: MessageFlags.Ephemeral,
    });
  }

  if (sub === 'remove') {
    const next = current.filter((id) => id !== role.id);
    if (next.length === current.length) {
      return interaction.reply({
        content: `⚠️ ${role} is not in the autorole list.`,
        flags: MessageFlags.Ephemeral,
      });
    }

    await configStore.updateGuild(interaction.guildId, {
      welcome: { autoroles: next },
    });

    return interaction.reply({
      content: `✅ Removed ${role} from autoroles.`,
      flags: MessageFlags.Ephemeral,
    });
  }
}

async function handleTest(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const cfg = await configStore.getGuild(interaction.guildId);
  let targetChannel = interaction.channel;

  if (cfg.welcome.channelId) {
    const fetched =
      interaction.guild.channels.cache.get(cfg.welcome.channelId) ||
      (await interaction.guild.channels.fetch(cfg.welcome.channelId).catch(() => null));
    if (fetched) {
      targetChannel = fetched;
    }
  }

  const botMember = interaction.guild.members.me || (await interaction.guild.members.fetchMe());
  const missing = getMissingChannelPermissions(targetChannel, botMember);
  if (missing.length > 0) {
    return interaction.editReply({
      content:
        `❌ Cannot post test preview in ${targetChannel}. Missing permissions:\n` +
        missing.map((p) => `• **${p}**`).join('\n'),
    });
  }

  await welcomeService.sendWelcomeTest(interaction.member, targetChannel, cfg);
  return interaction.editReply({
    content: `✅ Welcome preview posted in ${targetChannel}!`,
  });
}

async function handleStatus(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const cfg = await configStore.getGuild(interaction.guildId);
  const w = cfg.welcome;
  const botMember = interaction.guild.members.me || (await interaction.guild.members.fetchMe());

  let channelStatus = 'Not set';
  let permStatus = 'N/A';

  if (w.channelId) {
    const ch =
      interaction.guild.channels.cache.get(w.channelId) ||
      (await interaction.guild.channels.fetch(w.channelId).catch(() => null));
    if (!ch) {
      channelStatus = `❌ Deleted/Missing (<#${w.channelId}>)`;
      permStatus = 'Cannot check (channel missing)';
    } else {
      channelStatus = `✅ ${ch}`;
      const missing = getMissingChannelPermissions(ch, botMember);
      permStatus =
        missing.length === 0 ? '✅ All required permissions' : `❌ Missing: ${missing.join(', ')}`;
    }
  }

  const roleIssues = [];
  for (const roleId of w.autoroles || []) {
    const role = interaction.guild.roles.cache.get(roleId);
    if (!role) {
      roleIssues.push(`Missing role \`${roleId}\``);
    } else {
      const check = validateAssignableRole(role, botMember);
      if (!check.valid) roleIssues.push(`${role.name}: ${check.reason}`);
    }
  }

  const autoroleStatus =
    (w.autoroles || []).length === 0
      ? 'None configured'
      : roleIssues.length === 0
        ? `✅ ${w.autoroles.length} role(s) ready`
        : `⚠️ ${w.autoroles.length} role(s), issues: ${roleIssues.join(' | ')}`;

  const embed = new EmbedBuilder()
    .setTitle('WelcomeBot Status')
    .setColor(ACCENT_COLOR)
    .addFields(
      { name: 'Welcome Enabled', value: w.enabled ? '✅ Yes' : '❌ No', inline: true },
      { name: 'Channel', value: channelStatus, inline: true },
      { name: 'Channel Permissions', value: permStatus, inline: false },
      {
        name: 'Image Cards',
        value: w.image.enabled
          ? isImageSupported()
            ? '✅ Enabled & supported'
            : '⚠️ Enabled, but canvas unavailable (embed-only)'
          : 'Disabled',
        inline: true,
      },
      { name: 'DM Welcome', value: w.dm.enabled ? '✅ Enabled' : 'Disabled', inline: true },
      {
        name: 'Manage Roles',
        value: hasManageRoles(botMember) ? '✅ Granted' : '❌ Missing',
        inline: true,
      },
      { name: 'Autoroles', value: autoroleStatus, inline: false }
    );

  return interaction.editReply({ embeds: [embed] });
}

async function handleDisable(interaction) {
  await configStore.updateGuild(interaction.guildId, {
    welcome: { enabled: false },
  });
  return interaction.reply({
    content: '✅ Welcome messages **disabled**. Your settings were preserved.',
    flags: MessageFlags.Ephemeral,
  });
}

async function handleReset(interaction) {
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('welcome_reset_confirm')
      .setLabel('Confirm Reset')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('welcome_reset_cancel')
      .setLabel('Cancel')
      .setStyle(ButtonStyle.Secondary)
  );

  const reply = await interaction.reply({
    content:
      '⚠️ Are you sure you want to reset **all** welcome and goodbye settings for this server to defaults?',
    components: [row],
    flags: MessageFlags.Ephemeral,
    fetchReply: true,
  });

  const collector = reply.createMessageComponentCollector({
    time: 60_000,
    filter: (i) => i.user.id === interaction.user.id,
  });

  collector.on('collect', async (btn) => {
    if (btn.customId === 'welcome_reset_confirm') {
      await configStore.resetGuild(interaction.guildId);
      await btn.update({
        content: '✅ Server welcome & goodbye configuration has been reset to defaults.',
        components: [],
      });
    } else {
      await btn.update({
        content: 'Reset cancelled.',
        components: [],
      });
    }
    collector.stop('handled');
  });

  collector.on('end', async (_, reason) => {
    if (reason === 'time') {
      await interaction
        .editReply({
          content: 'Reset confirmation timed out.',
          components: [],
        })
        .catch(() => {});
    }
  });
}

async function handleHelp(interaction) {
  const placeholderText = PLACEHOLDERS.map((p) => `\`${p.name}\` — ${p.description}`).join('\n');

  const embed = new EmbedBuilder()
    .setTitle('WelcomeBot Help')
    .setColor(ACCENT_COLOR)
    .setDescription(
      '**Welcome Commands:**\n' +
        '`/welcome setup` • `/welcome channel` • `/welcome message`\n' +
        '`/welcome embed` • `/welcome image` • `/welcome dm`\n' +
        '`/welcome autorole add|remove|list` • `/welcome test`\n' +
        '`/welcome status` • `/welcome disable` • `/welcome reset`\n\n' +
        '**Goodbye Commands:**\n' +
        '`/goodbye setup` • `/goodbye channel` • `/goodbye message`\n' +
        '`/goodbye test` • `/goodbye status` • `/goodbye disable`'
    )
    .addFields({ name: 'Available Placeholders', value: placeholderText });

  return interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
}

async function execute(interaction) {
  if (!interaction.guild) {
    return interaction.reply({
      content: 'This command can only be used inside a server.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const group = interaction.options.getSubcommandGroup(false);
  const sub = interaction.options.getSubcommand();

  logger.debug(`/${interaction.commandName} ${group ? `${group} ` : ''}${sub} in ${interaction.guildId}`);

  if (group === 'autorole') {
    return handleAutorole(interaction);
  }

  switch (sub) {
    case 'setup':
      return handleSetup(interaction, false);
    case 'channel':
      return handleSetup(interaction, true);
    case 'message':
      return handleMessage(interaction);
    case 'embed':
      return handleEmbed(interaction);
    case 'image':
      return handleImage(interaction);
    case 'dm':
      return handleDm(interaction);
    case 'test':
      return handleTest(interaction);
    case 'status':
      return handleStatus(interaction);
    case 'disable':
      return handleDisable(interaction);
    case 'reset':
      return handleReset(interaction);
    case 'help':
      return handleHelp(interaction);
    default:
      return interaction.reply({
        content: 'Unknown subcommand.',
        flags: MessageFlags.Ephemeral,
      });
  }
}

module.exports = {
  data,
  execute,
};

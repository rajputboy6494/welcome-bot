const {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  MessageFlags,
  EmbedBuilder,
} = require('discord.js');
const configStore = require('../services/configStore');
const goodbyeService = require('../services/goodbyeService');
const { getMissingChannelPermissions } = require('../utils/permissions');
const { GOODBYE_COLOR } = require('../constants');

const data = new SlashCommandBuilder()
  .setName('goodbye')
  .setDescription('Configure WelcomeBot goodbye messages')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .setDMPermission(false)
  .addSubcommand((sub) =>
    sub
      .setName('setup')
      .setDescription('Enable goodbye messages in a channel')
      .addChannelOption((opt) =>
        opt
          .setName('channel')
          .setDescription('Target channel for goodbye messages')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(true)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('channel')
      .setDescription('Change the goodbye channel')
      .addChannelOption((opt) =>
        opt
          .setName('channel')
          .setDescription('New goodbye channel')
          .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)
          .setRequired(true)
      )
  )
  .addSubcommand((sub) =>
    sub
      .setName('message')
      .setDescription('Set or view the goodbye message content (supports \\n)')
      .addStringOption((opt) =>
        opt.setName('text').setDescription('Message text (leave empty to view current)').setRequired(false)
      )
  )
  .addSubcommand((sub) =>
    sub.setName('test').setDescription('Post a live goodbye preview using your account')
  )
  .addSubcommand((sub) =>
    sub.setName('status').setDescription('View goodbye configuration and health check')
  )
  .addSubcommand((sub) =>
    sub.setName('disable').setDescription('Disable goodbye messages without deleting config')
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
        missing.map((p) => `• **${p}**`).join('\n'),
    });
  }

  const patch = channelOnly
    ? { goodbye: { channelId: channel.id } }
    : { goodbye: { enabled: true, channelId: channel.id } };

  await configStore.updateGuild(interaction.guildId, patch);

  return interaction.editReply({
    content: channelOnly
      ? `✅ Goodbye channel updated to ${channel}.`
      : `✅ Goodbye messages **enabled** in ${channel}!`,
  });
}

async function handleMessage(interaction) {
  const text = interaction.options.getString('text');
  if (text === null) {
    const cfg = await configStore.getGuild(interaction.guildId);
    return interaction.reply({
      content: `**Current goodbye message:**\n\`\`\`\n${cfg.goodbye.message}\n\`\`\``,
      flags: MessageFlags.Ephemeral,
    });
  }

  const updated = await configStore.updateGuild(interaction.guildId, {
    goodbye: { message: text },
  });

  return interaction.reply({
    content: `✅ Goodbye message updated:\n\`\`\`\n${updated.goodbye.message}\n\`\`\``,
    flags: MessageFlags.Ephemeral,
  });
}

async function handleTest(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  const cfg = await configStore.getGuild(interaction.guildId);
  let targetChannel = interaction.channel;

  if (cfg.goodbye.channelId) {
    const fetched =
      interaction.guild.channels.cache.get(cfg.goodbye.channelId) ||
      (await interaction.guild.channels.fetch(cfg.goodbye.channelId).catch(() => null));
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

  await goodbyeService.sendGoodbyeTest(interaction.member, targetChannel, cfg);
  return interaction.editReply({
    content: `✅ Goodbye preview posted in ${targetChannel}!`,
  });
}

async function handleStatus(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const cfg = await configStore.getGuild(interaction.guildId);
  const g = cfg.goodbye;
  const botMember = interaction.guild.members.me || (await interaction.guild.members.fetchMe());

  let channelStatus = 'Not set';
  let permStatus = 'N/A';

  if (g.channelId) {
    const ch =
      interaction.guild.channels.cache.get(g.channelId) ||
      (await interaction.guild.channels.fetch(g.channelId).catch(() => null));
    if (!ch) {
      channelStatus = `❌ Deleted/Missing (<#${g.channelId}>)`;
      permStatus = 'Cannot check (channel missing)';
    } else {
      channelStatus = `✅ ${ch}`;
      const missing = getMissingChannelPermissions(ch, botMember);
      permStatus =
        missing.length === 0 ? '✅ All required permissions' : `❌ Missing: ${missing.join(', ')}`;
    }
  }

  const embed = new EmbedBuilder()
    .setTitle('Goodbye Status')
    .setColor(GOODBYE_COLOR)
    .addFields(
      { name: 'Goodbye Enabled', value: g.enabled ? '✅ Yes' : '❌ No', inline: true },
      { name: 'Channel', value: channelStatus, inline: true },
      { name: 'Channel Permissions', value: permStatus, inline: false }
    );

  return interaction.editReply({ embeds: [embed] });
}

async function handleDisable(interaction) {
  await configStore.updateGuild(interaction.guildId, {
    goodbye: { enabled: false },
  });
  return interaction.reply({
    content: '✅ Goodbye messages **disabled**. Your settings were preserved.',
    flags: MessageFlags.Ephemeral,
  });
}

async function execute(interaction) {
  if (!interaction.guild) {
    return interaction.reply({
      content: 'This command can only be used inside a server.',
      flags: MessageFlags.Ephemeral,
    });
  }

  const sub = interaction.options.getSubcommand();
  switch (sub) {
    case 'setup':
      return handleSetup(interaction, false);
    case 'channel':
      return handleSetup(interaction, true);
    case 'message':
      return handleMessage(interaction);
    case 'test':
      return handleTest(interaction);
    case 'status':
      return handleStatus(interaction);
    case 'disable':
      return handleDisable(interaction);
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

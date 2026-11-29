const { Events, MessageFlags } = require('discord.js');
const { createLogger } = require('../utils/logger');

const logger = createLogger('interaction');

module.exports = {
  name: Events.InteractionCreate,
  once: false,
  async execute(interaction) {
    if (!interaction.isChatInputCommand()) return;

    const command = interaction.client.commands.get(interaction.commandName);
    if (!command) {
      logger.warn(
        `Unknown command "/${interaction.commandName}" in guild ${interaction.guildId || 'DM'} by ${interaction.user?.id}`
      );
      return;
    }

    try {
      await command.execute(interaction);
    } catch (err) {
      logger.error(
        `Error executing "/${interaction.commandName}" in guild ${interaction.guildId || 'DM'} by ${interaction.user?.id}`,
        err
      );

      const errorMessage =
        'Something went wrong while running this command. Please try again in a moment.';
      try {
        if (interaction.deferred || interaction.replied) {
          await interaction.followUp({ content: errorMessage, flags: MessageFlags.Ephemeral });
        } else {
          await interaction.reply({ content: errorMessage, flags: MessageFlags.Ephemeral });
        }
      } catch (replyErr) {
        logger.debug(`Failed to send error reply: ${replyErr.message}`);
      }
    }
  },
};

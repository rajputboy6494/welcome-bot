const { PermissionFlagsBits } = require('discord.js');

const REQUIRED_CHANNEL_PERMS = [
  { flag: PermissionFlagsBits.ViewChannel, name: 'View Channel' },
  { flag: PermissionFlagsBits.SendMessages, name: 'Send Messages' },
  { flag: PermissionFlagsBits.EmbedLinks, name: 'Embed Links' },
  { flag: PermissionFlagsBits.AttachFiles, name: 'Attach Files' },
];

function getMissingChannelPermissions(channel, botMember) {
  if (!channel || !botMember) {
    return REQUIRED_CHANNEL_PERMS.map((p) => p.name);
  }

  const perms =
    typeof channel.permissionsFor === 'function'
      ? channel.permissionsFor(botMember)
      : null;

  if (!perms) {
    return REQUIRED_CHANNEL_PERMS.map((p) => p.name);
  }

  const missing = [];
  for (const { flag, name } of REQUIRED_CHANNEL_PERMS) {
    if (!perms.has(flag)) {
      missing.push(name);
    }
  }
  return missing;
}

function hasManageRoles(botMember) {
  if (!botMember || !botMember.permissions) return false;
  return botMember.permissions.has(PermissionFlagsBits.ManageRoles);
}

function validateAssignableRole(role, botMember) {
  if (!role) {
    return { valid: false, reason: 'Role not found.' };
  }
  if (role.id === role.guild?.id) {
    return { valid: false, reason: 'Cannot assign the @everyone role.' };
  }
  if (role.managed) {
    return { valid: false, reason: 'Cannot assign a managed/integration role.' };
  }
  if (!hasManageRoles(botMember)) {
    return { valid: false, reason: 'Bot is missing the **Manage Roles** permission.' };
  }
  if (botMember.roles?.highest && role.position >= botMember.roles.highest.position) {
    return {
      valid: false,
      reason: `Role **${role.name}** is higher than or equal to my highest role. Move my role above it in Server Settings > Roles.`,
    };
  }
  return { valid: true };
}

module.exports = {
  REQUIRED_CHANNEL_PERMS,
  getMissingChannelPermissions,
  hasManageRoles,
  validateAssignableRole,
};

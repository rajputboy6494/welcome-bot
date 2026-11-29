const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { PermissionFlagsBits } = require('discord.js');
const { getMissingChannelPermissions } = require('../src/utils/permissions');

describe('permissions utility', () => {
  it('returns the exact missing permission names for a mock channel', () => {
    const granted = new Set([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages]);
    const mockChannel = {
      permissionsFor: () => ({
        has: (flag) => granted.has(flag),
      }),
    };

    const missing = getMissingChannelPermissions(mockChannel, {});
    assert.deepEqual(missing, ['Embed Links', 'Attach Files']);
  });

  it('returns an empty array when all required permissions are present', () => {
    const mockChannel = {
      permissionsFor: () => ({
        has: () => true,
      }),
    };

    const missing = getMissingChannelPermissions(mockChannel, {});
    assert.deepEqual(missing, []);
  });
});

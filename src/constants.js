const path = require('node:path');

const SCHEMA_VERSION = 1;
const ACCENT_COLOR = '#A5B4FC';
const GOODBYE_COLOR = '#64748B';
const MAX_AUTOROLES = 5;

const LIMITS = {
  CONTENT: 2000,
  EMBED_TITLE: 256,
  EMBED_DESCRIPTION: 4096,
  EMBED_FOOTER: 2048,
};

const DATA_DIR = path.resolve(__dirname, '..', 'data');
const GUILDS_FILE = path.join(DATA_DIR, 'guilds.json');
const ASSETS_DIR = path.resolve(__dirname, '..', 'assets');
const FONTS_DIR = path.join(ASSETS_DIR, 'fonts');

const PLACEHOLDERS = [
  { name: '{user}', description: 'Member mention (@user)' },
  { name: '{username}', description: 'Username' },
  { name: '{displayname}', description: 'Server display name' },
  { name: '{server}', description: 'Server name' },
  { name: '{membercount}', description: 'Total member count' },
  { name: '{membercount_ordinal}', description: 'Ordinal member count (1st, 2nd, 3rd...)' },
  { name: '{createdat}', description: 'Account creation relative timestamp' },
  { name: '{joinedat}', description: 'Server join relative timestamp' },
  { name: '{id}', description: 'User ID' },
];

const DEFAULT_GUILD_CONFIG = {
  welcome: {
    enabled: false,
    channelId: null,
    message: 'Hey {user}, welcome to **{server}**! 🎉',
    embed: {
      enabled: true,
      title: 'Welcome to {server}!',
      description:
        'You are our **#{membercount}** member.\n• Read the rules\n• Grab your roles\n• Say hi in chat\n\nEnjoy your stay, {username}! ✨',
      color: ACCENT_COLOR,
      thumbnail: true,
      footer: 'Member #{membercount}',
    },
    image: {
      enabled: true,
    },
    dm: {
      enabled: false,
      message:
        'Hey {username}! Welcome to **{server}**. Rules padhna mat bhoolna — milte hain chat me! 👋',
    },
    autoroles: [],
  },
  goodbye: {
    enabled: false,
    channelId: null,
    message:
      '**{username}** just left the server. Ab hum **{membercount}** members hain. 👋',
    embed: {
      enabled: true,
      title: 'Goodbye',
      description: '{username} left {server}.',
      color: GOODBYE_COLOR,
      thumbnail: true,
      footer: '',
    },
  },
};

module.exports = {
  SCHEMA_VERSION,
  ACCENT_COLOR,
  GOODBYE_COLOR,
  MAX_AUTOROLES,
  LIMITS,
  DATA_DIR,
  GUILDS_FILE,
  ASSETS_DIR,
  FONTS_DIR,
  PLACEHOLDERS,
  DEFAULT_GUILD_CONFIG,
};

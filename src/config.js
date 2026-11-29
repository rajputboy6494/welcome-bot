require('dotenv').config();

function loadConfig() {
  const token = (process.env.DISCORD_TOKEN || '').trim();
  const clientId = (process.env.CLIENT_ID || '').trim();
  const guildId = (process.env.GUILD_ID || '').trim() || null;
  const autoDeploy = String(process.env.AUTO_DEPLOY ?? 'true').toLowerCase() !== 'false';
  const rawPort = (process.env.PORT || '').trim();
  const port = rawPort ? Number.parseInt(rawPort, 10) : null;
  const debug = String(process.env.DEBUG || 'false').toLowerCase() === 'true';

  const missing = [];
  if (!token || token === 'your_bot_token_here') {
    missing.push('DISCORD_TOKEN');
  }
  if (!clientId || clientId === 'your_application_id_here') {
    missing.push('CLIENT_ID');
  }

  if (missing.length > 0) {
    console.error(
      `\n[CONFIG ERROR] Missing required environment variable(s): ${missing.join(', ')}\n` +
        `Hinglish: .env file me ${missing.join(' aur ')} set nahi hai!\n` +
        `Fix: Copy .env.example to .env and fill in your Discord bot token and application (client) ID.\n`
    );
    process.exit(1);
  }

  if (rawPort && (Number.isNaN(port) || port <= 0 || port > 65535)) {
    console.error(
      `\n[CONFIG ERROR] Invalid PORT value "${rawPort}". Must be a number between 1 and 65535.\n`
    );
    process.exit(1);
  }

  return {
    token,
    clientId,
    guildId,
    autoDeploy,
    port,
    debug,
  };
}

module.exports = {
  loadConfig,
};

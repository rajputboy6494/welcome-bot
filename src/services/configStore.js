const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const {
  SCHEMA_VERSION,
  DEFAULT_GUILD_CONFIG,
  GUILDS_FILE,
  MAX_AUTOROLES,
  LIMITS,
} = require('../constants');
const { isValidSnowflake, parseHexColor, truncate } = require('../utils/format');

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function deepMerge(target, source) {
  if (!source || typeof source !== 'object' || Array.isArray(source)) {
    return target;
  }
  const result = { ...target };
  for (const key of Object.keys(source)) {
    const srcVal = source[key];
    const tgtVal = result[key];
    if (
      srcVal &&
      typeof srcVal === 'object' &&
      !Array.isArray(srcVal) &&
      tgtVal &&
      typeof tgtVal === 'object' &&
      !Array.isArray(tgtVal)
    ) {
      result[key] = deepMerge(tgtVal, srcVal);
    } else if (srcVal !== undefined) {
      result[key] = Array.isArray(srcVal) ? [...srcVal] : srcVal;
    }
  }
  return result;
}

function validateGuildConfig(config) {
  for (const sectionName of ['welcome', 'goodbye']) {
    const section = config[sectionName];
    if (!section) continue;

    if (section.channelId !== null && section.channelId !== undefined) {
      if (!isValidSnowflake(section.channelId)) {
        throw new Error(`Invalid ${sectionName} channel ID: "${section.channelId}".`);
      }
    }

    if (typeof section.message === 'string') {
      section.message = truncate(section.message, LIMITS.CONTENT);
    }

    if (section.embed) {
      if (section.embed.color !== undefined) {
        const normalized = parseHexColor(section.embed.color);
        if (!normalized) {
          throw new Error(
            `Invalid ${sectionName} embed color: "${section.embed.color}". Use #RRGGBB format (e.g. #A5B4FC).`
          );
        }
        section.embed.color = normalized;
      }
      if (typeof section.embed.title === 'string') {
        section.embed.title = truncate(section.embed.title, LIMITS.EMBED_TITLE);
      }
      if (typeof section.embed.description === 'string') {
        section.embed.description = truncate(section.embed.description, LIMITS.EMBED_DESCRIPTION);
      }
      if (typeof section.embed.footer === 'string') {
        section.embed.footer = truncate(section.embed.footer, LIMITS.EMBED_FOOTER);
      }
    }
  }

  if (config.welcome?.dm && typeof config.welcome.dm.message === 'string') {
    config.welcome.dm.message = truncate(config.welcome.dm.message, LIMITS.CONTENT);
  }

  const autoroles = config.welcome?.autoroles;
  if (autoroles !== undefined) {
    if (!Array.isArray(autoroles)) {
      throw new Error('Autoroles must be an array.');
    }
    if (autoroles.length > MAX_AUTOROLES) {
      throw new Error(`Maximum ${MAX_AUTOROLES} autoroles are allowed per server.`);
    }
    for (const roleId of autoroles) {
      if (!isValidSnowflake(roleId)) {
        throw new Error(`Invalid autorole ID: "${roleId}".`);
      }
    }
  }

  return config;
}

function createConfigStore(filePath = GUILDS_FILE) {
  let writeQueue = Promise.resolve();
  let cache = null;

  async function ensureFile() {
    const dir = path.dirname(filePath);
    await fsp.mkdir(dir, { recursive: true });
    if (!fs.existsSync(filePath)) {
      const initial = { schemaVersion: SCHEMA_VERSION, guilds: {} };
      await fsp.writeFile(filePath, JSON.stringify(initial, null, 2), 'utf8');
      cache = initial;
    }
  }

  async function loadData() {
    if (cache) return cache;
    await ensureFile();
    const raw = await fsp.readFile(filePath, 'utf8');
    const parsed = JSON.parse(raw || '{}');
    cache = {
      schemaVersion: parsed.schemaVersion || SCHEMA_VERSION,
      guilds: parsed.guilds && typeof parsed.guilds === 'object' ? parsed.guilds : {},
    };
    return cache;
  }

  async function persistData(data) {
    const dir = path.dirname(filePath);
    await fsp.mkdir(dir, { recursive: true });
    const tmpPath = `${filePath}.tmp`;
    const bakPath = `${filePath}.bak`;

    await fsp.writeFile(tmpPath, JSON.stringify(data, null, 2), 'utf8');
    if (fs.existsSync(filePath)) {
      await fsp.copyFile(filePath, bakPath);
    }
    await fsp.rename(tmpPath, filePath);
  }

  function enqueue(fn) {
    const next = writeQueue.then(fn, fn);
    writeQueue = next.catch(() => {});
    return next;
  }

  async function getGuild(guildId) {
    const data = await loadData();
    const saved = data.guilds[guildId] || {};
    return deepMerge(clone(DEFAULT_GUILD_CONFIG), saved);
  }

  async function updateGuild(guildId, patch) {
    if (!isValidSnowflake(guildId)) {
      throw new Error(`Invalid guild ID: "${guildId}".`);
    }

    return enqueue(async () => {
      const data = await loadData();
      const current = deepMerge(clone(DEFAULT_GUILD_CONFIG), data.guilds[guildId] || {});
      const updated = deepMerge(current, patch);
      validateGuildConfig(updated);

      data.guilds[guildId] = updated;
      cache = data;
      await persistData(data);
      return clone(updated);
    });
  }

  async function resetGuild(guildId) {
    if (!isValidSnowflake(guildId)) {
      throw new Error(`Invalid guild ID: "${guildId}".`);
    }

    return enqueue(async () => {
      const data = await loadData();
      const fresh = clone(DEFAULT_GUILD_CONFIG);
      data.guilds[guildId] = fresh;
      cache = data;
      await persistData(data);
      return clone(fresh);
    });
  }

  async function flush() {
    await writeQueue;
  }

  return {
    filePath,
    getGuild,
    updateGuild,
    resetGuild,
    flush,
  };
}

const defaultStore = createConfigStore();

module.exports = {
  createConfigStore,
  getGuild: defaultStore.getGuild,
  updateGuild: defaultStore.updateGuild,
  resetGuild: defaultStore.resetGuild,
  flush: defaultStore.flush,
  filePath: defaultStore.filePath,
};

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createConfigStore } = require('../src/services/configStore');
const { DEFAULT_GUILD_CONFIG } = require('../src/constants');

describe('configStore service', () => {
  let tmpDir;
  let storePath;
  let store;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'welcomebot-test-'));
    storePath = path.join(tmpDir, 'guilds.json');
    store = createConfigStore(storePath);
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('returns defaults for unknown guilds without mutating defaults', async () => {
    const cfg = await store.getGuild('111111111111111111');
    assert.equal(cfg.welcome.enabled, false);
    assert.equal(cfg.welcome.embed.color, DEFAULT_GUILD_CONFIG.welcome.embed.color);

    cfg.welcome.enabled = true;
    assert.equal(DEFAULT_GUILD_CONFIG.welcome.enabled, false);
  });

  it('deep-merges updates and persists/reloads from disk', async () => {
    await store.updateGuild('111111111111111111', {
      welcome: {
        enabled: true,
        channelId: '222222222222222222',
        embed: { color: '#ff00aa' },
      },
    });

    const reloadedStore = createConfigStore(storePath);
    const loaded = await reloadedStore.getGuild('111111111111111111');
    assert.equal(loaded.welcome.enabled, true);
    assert.equal(loaded.welcome.channelId, '222222222222222222');
    assert.equal(loaded.welcome.embed.color, '#FF00AA');
    assert.equal(loaded.welcome.embed.title, DEFAULT_GUILD_CONFIG.welcome.embed.title);
  });

  it('rejects invalid color, invalid snowflake, and more than 5 autoroles', async () => {
    await assert.rejects(
      () => store.updateGuild('111111111111111111', { welcome: { embed: { color: 'red' } } }),
      /Invalid welcome embed color/
    );

    await assert.rejects(
      () => store.updateGuild('111111111111111111', { welcome: { channelId: 'not-an-id' } }),
      /Invalid welcome channel ID/
    );

    await assert.rejects(
      () =>
        store.updateGuild('111111111111111111', {
          welcome: {
            autoroles: [
              '100000000000000001',
              '100000000000000002',
              '100000000000000003',
              '100000000000000004',
              '100000000000000005',
              '100000000000000006',
            ],
          },
        }),
      /Maximum 5 autoroles/
    );
  });

  it('survives concurrent updates without corrupting JSON', async () => {
    const guildId = '111111111111111111';
    const updates = Array.from({ length: 10 }, (_, i) =>
      store.updateGuild(guildId, {
        welcome: {
          message: `Welcome #${i}`,
        },
      })
    );

    await Promise.all(updates);
    await store.flush();

    const raw = fs.readFileSync(storePath, 'utf8');
    const parsed = JSON.parse(raw);
    assert.equal(parsed.schemaVersion, 1);
    assert.ok(parsed.guilds[guildId].welcome.message.startsWith('Welcome #'));
  });
});

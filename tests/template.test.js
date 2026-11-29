const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { renderTemplate, buildMemberContext } = require('../src/services/template');

describe('template service', () => {
  it('replaces every supported placeholder', () => {
    const member = {
      id: '123456789012345678',
      displayName: 'ShivamDisplay',
      joinedTimestamp: 1700000000000,
      user: {
        id: '123456789012345678',
        username: 'shivam',
        createdTimestamp: 1600000000000,
      },
    };
    const guild = { name: 'Test Guild', memberCount: 21 };
    const ctx = buildMemberContext(member, guild);

    const out = renderTemplate(
      '{user} | {username} | {displayname} | {server} | {membercount} | {membercount_ordinal} | {createdat} | {joinedat} | {id}',
      ctx
    );

    assert.equal(
      out,
      '<@123456789012345678> | shivam | ShivamDisplay | Test Guild | 21 | 21st | <t:1600000000:R> | <t:1700000000:R> | 123456789012345678'
    );
  });

  it('leaves unknown placeholders untouched', () => {
    const out = renderTemplate('Hello {username}, {unknown_tag}!', { username: 'ali' });
    assert.equal(out, 'Hello ali, {unknown_tag}!');
  });

  it('converts literal \\n into real newlines', () => {
    const out = renderTemplate('Line 1\\nLine 2\\nLine 3', {});
    assert.equal(out, 'Line 1\nLine 2\nLine 3');
  });

  it('does not recursively expand replacement values (no template injection)', () => {
    const out = renderTemplate('Hi {username} from {server}', {
      username: '{server}',
      server: 'Injected',
    });
    assert.equal(out, 'Hi {server} from Injected');
  });

  it('truncates output to the specified limit', () => {
    const out = renderTemplate('Hello {username}', { username: 'A'.repeat(50) }, 20);
    assert.equal(out.length, 20);
    assert.ok(out.endsWith('...'));
  });
});

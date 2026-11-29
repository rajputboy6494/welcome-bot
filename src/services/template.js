const { toOrdinal, truncate } = require('../utils/format');

function renderTemplate(template, context = {}, maxLength) {
  if (typeof template !== 'string') return '';

  const withNewlines = template.replace(/\\n/g, '\n');
  const rendered = withNewlines.replace(/\{(\w+)\}/g, (match, key) => {
    if (Object.prototype.hasOwnProperty.call(context, key) && context[key] !== undefined) {
      return String(context[key]);
    }
    return match;
  });

  if (typeof maxLength === 'number' && maxLength > 0) {
    return truncate(rendered, maxLength);
  }
  return rendered;
}

function toRelativeTimestamp(dateLike) {
  if (!dateLike) return 'Unknown';
  const ms = dateLike instanceof Date ? dateLike.getTime() : Number(dateLike);
  if (!Number.isFinite(ms)) return 'Unknown';
  return `<t:${Math.floor(ms / 1000)}:R>`;
}

function buildMemberContext(member, guild) {
  const user = member?.user || null;
  const userId = user?.id || member?.id || '0';
  const username = user?.username || 'Someone';
  const displayname = member?.displayName || user?.globalName || username;
  const server = guild?.name || 'this server';
  const memberCount = typeof guild?.memberCount === 'number' ? guild.memberCount : 0;

  return {
    user: userId !== '0' ? `<@${userId}>` : username,
    username,
    displayname,
    server,
    membercount: String(memberCount),
    membercount_ordinal: toOrdinal(memberCount),
    createdat: toRelativeTimestamp(user?.createdTimestamp),
    joinedat: toRelativeTimestamp(member?.joinedTimestamp),
    id: String(userId),
  };
}

module.exports = {
  renderTemplate,
  buildMemberContext,
  toRelativeTimestamp,
};

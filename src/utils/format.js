/**
 * Convert a positive integer into its English ordinal form (1st, 2nd, 3rd, 11th...).
 * @param {number} n
 * @returns {string}
 */
function toOrdinal(n) {
  const num = Number(n);
  if (!Number.isFinite(num)) return String(n);
  const abs = Math.abs(Math.trunc(num));
  const mod100 = abs % 100;
  if (mod100 >= 11 && mod100 <= 13) {
    return `${num}th`;
  }
  switch (abs % 10) {
    case 1:
      return `${num}st`;
    case 2:
      return `${num}nd`;
    case 3:
      return `${num}rd`;
    default:
      return `${num}th`;
  }
}

/**
 * Truncate a string to maxLength characters.
 * @param {string} str
 * @param {number} maxLength
 * @returns {string}
 */
function truncate(str, maxLength) {
  if (typeof str !== 'string') return '';
  if (maxLength <= 0) return '';
  if (str.length <= maxLength) return str;
  if (maxLength <= 3) return str.slice(0, maxLength);
  return `${str.slice(0, maxLength - 3)}...`;
}

/**
 * Validate and normalize a #RRGGBB hex color string.
 * @param {string} color
 * @returns {string|null} Normalized uppercase #RRGGBB or null if invalid
 */
function parseHexColor(color) {
  if (typeof color !== 'string') return null;
  const trimmed = color.trim();
  if (!/^#[0-9a-fA-F]{6}$/.test(trimmed)) return null;
  return trimmed.toUpperCase();
}

/**
 * Check whether a value is a valid Discord snowflake ID.
 * @param {string} id
 * @returns {boolean}
 */
function isValidSnowflake(id) {
  return typeof id === 'string' && /^\d{17,20}$/.test(id);
}

module.exports = {
  toOrdinal,
  truncate,
  parseHexColor,
  isValidSnowflake,
};

const fs = require('node:fs');
const path = require('node:path');
const { ASSETS_DIR, FONTS_DIR, ACCENT_COLOR } = require('../constants');
const { createLogger } = require('../utils/logger');

const logger = createLogger('image');

let canvasLib = null;
try {
  canvasLib = require('@napi-rs/canvas');
} catch (err) {
  logger.warn(`@napi-rs/canvas unavailable (${err.message}). Using embed-only fallback.`);
}

const WIDTH = 1024;
const HEIGHT = 400;
const MAX_CONCURRENT = 3;
const MAX_QUEUE = 20;
const RENDER_TIMEOUT_MS = 5000;

let fontsRegistered = false;
let cachedBackground = null;
let activeRenders = 0;
const queue = [];

function isImageSupported() {
  return Boolean(canvasLib && typeof canvasLib.createCanvas === 'function');
}

function registerFonts() {
  if (fontsRegistered || !canvasLib?.GlobalFonts) return;
  fontsRegistered = true;

  const fontFiles = ['Poppins-Bold.ttf', 'Poppins-SemiBold.ttf', 'Poppins-Regular.ttf'];
  for (const file of fontFiles) {
    const fullPath = path.join(FONTS_DIR, file);
    if (fs.existsSync(fullPath)) {
      try {
        canvasLib.GlobalFonts.registerFromPath(fullPath, 'Poppins');
      } catch (err) {
        logger.debug(`Could not register font ${file}: ${err.message}`);
      }
    }
  }
}

function getFontFamily() {
  if (canvasLib?.GlobalFonts?.has?.('Poppins')) {
    return 'Poppins, sans-serif';
  }
  return 'sans-serif';
}

async function getBackgroundCanvas() {
  if (cachedBackground) return cachedBackground;

  const { createCanvas, loadImage } = canvasLib;
  const bgCanvas = createCanvas(WIDTH, HEIGHT);
  const ctx = bgCanvas.getContext('2d');

  const customBgPath = path.join(ASSETS_DIR, 'background.png');
  if (fs.existsSync(customBgPath)) {
    try {
      const img = await loadImage(customBgPath);
      const scale = Math.max(WIDTH / img.width, HEIGHT / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      ctx.drawImage(img, (WIDTH - w) / 2, (HEIGHT - h) / 2, w, h);
      ctx.fillStyle = 'rgba(10, 12, 24, 0.65)';
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
      cachedBackground = bgCanvas;
      return cachedBackground;
    } catch (err) {
      logger.warn(`Failed to load custom background.png: ${err.message}`);
    }
  }

  const grad = ctx.createLinearGradient(0, 0, 0, HEIGHT);
  grad.addColorStop(0, '#101322');
  grad.addColorStop(1, '#1E1B4B');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const glow1 = ctx.createRadialGradient(180, 120, 10, 180, 120, 320);
  glow1.addColorStop(0, 'rgba(99, 102, 241, 0.18)');
  glow1.addColorStop(1, 'rgba(99, 102, 241, 0)');
  ctx.fillStyle = glow1;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const glow2 = ctx.createRadialGradient(860, 300, 10, 860, 300, 340);
  glow2.addColorStop(0, 'rgba(236, 72, 153, 0.12)');
  glow2.addColorStop(1, 'rgba(236, 72, 153, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  const vignette = ctx.createRadialGradient(
    WIDTH / 2,
    HEIGHT / 2,
    WIDTH * 0.25,
    WIDTH / 2,
    HEIGHT / 2,
    WIDTH * 0.7
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(0, 0, 0, 0.35)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  cachedBackground = bgCanvas;
  return cachedBackground;
}

async function fetchAvatarBuffer(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RENDER_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const arrayBuf = await res.arrayBuffer();
    return Buffer.from(arrayBuf);
  } finally {
    clearTimeout(timer);
  }
}

function fitText(ctx, text, maxWidth, startSize, minSize, weight, family) {
  let size = startSize;
  while (size > minSize) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) {
      return { text, size };
    }
    size -= 2;
  }

  ctx.font = `${weight} ${minSize}px ${family}`;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return {
    text: trimmed.length < text.length ? `${trimmed}...` : trimmed,
    size: minSize,
  };
}

function ellipsize(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

async function renderCardInternal(member, guild) {
  registerFonts();
  const { createCanvas, loadImage } = canvasLib;
  const family = getFontFamily();

  const canvas = createCanvas(WIDTH, HEIGHT);
  const ctx = canvas.getContext('2d');

  const bg = await getBackgroundCanvas();
  ctx.drawImage(bg, 0, 0);

  const centerX = 200;
  const centerY = 200;
  const radius = 88;

  ctx.save();
  ctx.shadowColor = 'rgba(165, 180, 252, 0.45)';
  ctx.shadowBlur = 24;
  ctx.beginPath();
  ctx.arc(centerX, centerY, radius + 3, 0, Math.PI * 2);
  ctx.strokeStyle = ACCENT_COLOR;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();

  const displayName = member.displayName || member.user?.username || 'Member';
  const username = member.user?.username || 'user';

  let avatarDrawn = false;
  try {
    const avatarUrl = member.displayAvatarURL({ extension: 'png', size: 512 });
    const buf = await fetchAvatarBuffer(avatarUrl);
    const avatarImg = await loadImage(buf);

    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(avatarImg, centerX - radius, centerY - radius, radius * 2, radius * 2);
    ctx.restore();
    avatarDrawn = true;
  } catch (err) {
    logger.debug(`Avatar fetch failed, using fallback circle: ${err.message}`);
  }

  if (!avatarDrawn) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#312E81';
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.font = `bold 64px ${family}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(displayName.charAt(0).toUpperCase() || '?', centerX, centerY + 2);
    ctx.restore();
  }

  const textX = 330;
  const maxTextWidth = 620;

  ctx.fillStyle = ACCENT_COLOR;
  ctx.font = `bold 22px ${family}`;
  ctx.fillText('W E L C O M E', textX, 140);

  const fittedName = fitText(ctx, displayName, maxTextWidth, 56, 28, 'bold', family);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `bold ${fittedName.size}px ${family}`;
  ctx.fillText(fittedName.text, textX, 205);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = `normal 24px ${family}`;
  ctx.fillText(ellipsize(ctx, `@${username}`, maxTextWidth), textX, 245);

  ctx.fillStyle = '#334155';
  ctx.fillRect(textX, 272, maxTextWidth, 2);

  const memberCount = guild?.memberCount ?? 0;
  ctx.fillStyle = '#E2E8F0';
  ctx.font = `600 22px ${family}`;
  ctx.fillText(`MEMBER #${memberCount}`, textX, 312);

  ctx.fillStyle = '#94A3B8';
  ctx.font = `normal 20px ${family}`;
  ctx.fillText(ellipsize(ctx, guild?.name || 'Discord Server', maxTextWidth), textX, 346);

  return canvas.toBuffer('image/png');
}

function processQueue() {
  while (activeRenders < MAX_CONCURRENT && queue.length > 0) {
    const job = queue.shift();
    activeRenders += 1;

    const timeout = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Image render timed out')), RENDER_TIMEOUT_MS)
    );

    Promise.race([renderCardInternal(job.member, job.guild), timeout])
      .then((buffer) => job.resolve(buffer))
      .catch((err) => job.reject(err))
      .finally(() => {
        activeRenders -= 1;
        processQueue();
      });
  }
}

async function generateWelcomeCard(member, guild) {
  if (!isImageSupported()) return null;
  if (queue.length >= MAX_QUEUE) {
    logger.warn('Image render queue full (>20); skipping image for this welcome.');
    return null;
  }

  try {
    return await new Promise((resolve, reject) => {
      queue.push({ member, guild, resolve, reject });
      processQueue();
    });
  } catch (err) {
    logger.warn(`Welcome card generation failed: ${err.message}`);
    return null;
  }
}

module.exports = {
  isImageSupported,
  generateWelcomeCard,
};

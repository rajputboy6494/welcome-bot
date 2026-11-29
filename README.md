# WelcomeBot

> **Quick Start (Hinglish):**
> 1. `npm install` chalao.
> 2. `.env.example` ko `.env` me copy karo aur `DISCORD_TOKEN` + `CLIENT_ID` daalo.
> 3. Discord Developer Portal me **Server Members Intent** ON karo.
> 4. `npm start` chalao (slash commands auto-register ho jayengi), phir server me `/welcome setup #channel` run karo!

---

## 1. What WelcomeBot Does

**WelcomeBot** is a production-ready, multi-server Discord welcome & goodbye bot built with `discord.js` v14 and `@napi-rs/canvas`.

- **Generated Welcome Cards:** 1024×400 PNG cards with avatar, display name, `@username`, member count, and optional custom background (`assets/background.png`). Gracefully falls back to embed-only if canvas is unavailable.
- **Custom Embeds & Messages:** Per-server customizable text, embeds, colors, thumbnails, and footers.
- **Autoroles on Join:** Assign up to 5 roles automatically with hierarchy and permission checks.
- **Optional DM Welcome:** Send a custom welcome DM to new members (silently ignores closed DMs).
- **Goodbye Messages:** Sends farewell messages when members leave, including uncached/partial members.
- **Slash Commands Only:** Requires `ManageGuild` permission; no prefix commands or Message Content intent needed.
- **Resilient Storage:** Atomic JSON writes to `data/guilds.json` with `.bak` backups and a serialized write queue.

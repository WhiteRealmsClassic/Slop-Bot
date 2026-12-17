# Slop Studio

**Slop Studio** builds practical tools for Discord communities. This repository contains the Slop Studio community bot: a modular Discord.js application with moderation, server management, economy, tickets, leveling, events, utility commands, and music.

<p align="center">
  <strong>One bot. The tools your community actually uses.</strong>
</p>

## Features

| Category | What it includes |
| --- | --- |
| Moderation | Bulk actions, moderation notes, case history, and staff utilities |
| Community | Welcome messages, auto-roles, reaction roles, birthdays, and reports |
| Engagement | Leveling and XP, giveaways, events, and economy features |
| Server management | Tickets, member and voice counters, configuration tools |
| Music | Lavalink v4 playback, queues, player controls, and supported music sources |
| Operations | PostgreSQL persistence, migrations, backups, health checks, and structured logging |

The bot is built with [Discord.js v14](https://discord.js.org/) and Node.js, with PostgreSQL as its primary persistent database. An in-memory fallback is available for limited development use; it does not persist data across restarts.

## Requirements

- Node.js 20.10.0 or newer
- A Discord application and bot token
- PostgreSQL (recommended for persistent deployments)
- Docker Compose (optional, for containerized deployment)

## Quick start with Docker

1. Clone the repository:

   ```bash
   git clone https://github.com/WhiteRealmsClassic/Slop-Bot.git
   cd Slop-Bot
   ```

2. Create your environment file:

   ```bash
   cp .env.example .env
   ```

3. Set `DISCORD_TOKEN` and `CLIENT_ID` in `.env`. Configure the PostgreSQL credentials as needed.

4. Build and start:

   ```bash
   docker compose up -d --build
   ```

5. Check the service:

   ```bash
   docker compose ps
   curl http://localhost:3000/health
   ```

Docker Compose starts the bot and PostgreSQL. The optional self-hosted Lavalink service can be started with the `local-lavalink` profile.

## Manual setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy `.env.example` to `.env` and configure your Discord credentials and PostgreSQL connection.

3. Check the database migration state:

   ```bash
   npm run migrate:check
   ```

4. Start the bot:

   ```bash
   npm start
   ```

Slash commands are registered globally using `CLIENT_ID`. Global command changes can take some time to appear in every server. Invite the bot through the Discord Developer Portal with the `bot` and `applications.commands` OAuth2 scopes, and grant only the permissions your server configuration requires.

## Music setup

Music playback uses [Lavalink v4](https://github.com/lavalink-devs/Lavalink) through [Riffy](https://github.com/riffy-rb/riffy).

- The default configuration reads public Lavalink nodes from `lavalink/nodes.json`.
- To run your own Lavalink instance, start Compose with `--profile local-lavalink` and configure the Lavalink environment variables in `.env`.
- Use `/play` from a voice channel to start playback. Additional controls are available through the music commands and player interface.

Public Lavalink nodes are third-party services and may be unavailable or change without notice.

## Health endpoints

The built-in web service exposes:

- `GET /` — service identity and version
- `GET /health` — process and database health
- `GET /ready` — readiness status and operational metrics

The default port is `3000`. Set `PORT` to change it.

## Useful scripts

| Command | Purpose |
| --- | --- |
| `npm start` | Start the bot |
| `npm run migrate:check` | Check migration state |
| `npm run migrate:status` | Show migration status |
| `npm run migrate` | Apply database migrations |
| `npm run migrate:keys:dry` | Preview legacy key migration |
| `npm run backup:db` | Back up the database |
| `npm run restore:db` | Restore a database backup |
| `npm run backup:drill` | Run a restore verification drill |

## Configuration

All runtime configuration is documented in `.env.example`. Keep your real `.env`, Discord token, database credentials, and API keys private. Never commit secrets to the repository.

## About Slop Studio

Slop Studio is the project brand behind this customized community bot. The codebase retains its MIT license; see [LICENSE](LICENSE) for the applicable terms. Third-party libraries and services remain subject to their own licenses and terms.

---

**Slop Studio** · Community tools, built to be useful.

# Discord Ticket Bot

Production-grade ticket bot built with Discord.js v14, TypeScript, and MongoDB.

## Setup

```bash
npm install
cp .env.example .env  # fill in your values
npm run build
npm start
```

## Development

```bash
npm run dev    # ts-node with transpile-only for fast iteration
npm run watch  # tsc in watch mode
```

## Architecture

```
src/
  commands/       # slash commands — one file per command, auto-loaded
  events/         # discord.js event listeners, auto-loaded
  interactions/   # button/modal handlers via registry pattern
  models/         # Mongoose schemas (Ticket, GuildConfig)
  utils/          # logger, transcript builder, cooldown, constants
  config/         # env parsing + validation
  client.ts       # extended Client with command/interaction registries
  index.ts        # entry point — connect DB, login, done
```

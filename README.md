# Reading Room

A personal catalogue of interesting articles. A private Google spreadsheet is the database; a web app shows it as tiles grouped by genre. See [SPEC.md](SPEC.md) for the design.

Live at https://kicu.github.io/reading-room/

## Setup

Requires Node.js 22+ and a service account key with access to the spreadsheet named in [config.json](config.json).

1. `npm install`
2. Set `GOOGLE_APPLICATION_CREDENTIALS` to the key file's path. Keep the key outside the repo.

## Commands

- `npm start`: browse locally at http://127.0.0.1:5173
- `npm run add -- <url> [--genre G] [--tags T] [--note N]`: add an article
- `npm run deploy`: build from the sheet and publish to GitHub Pages
- `npm test` / `npm run typecheck`

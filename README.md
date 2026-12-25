# Reading Room

A personal catalogue of interesting articles. A private Google spreadsheet is the database; a local web app shows it as a grid of tiles grouped by genre. See [SPEC.md](SPEC.md) for the design.

## Setup on a new machine

Requires Node.js 22 or newer.

1. Clone the repo and run `npm install`.
2. Copy the service account key file to the machine, outside the repo.
3. Set `GOOGLE_APPLICATION_CREDENTIALS` to the key file's path, e.g. in your shell profile.
4. Run `npm start` and open http://127.0.0.1:5173.

The spreadsheet ID and the default genre are in [config.json](config.json). The spreadsheet must already exist, with the `articles` and `genres` tabs described in the spec, and be shared with the service account as Editor.

## Browsing

`npm start` serves the catalogue. The sheet is kept in memory and re-pulled when the copy is older than five minutes, or when you press Refresh. If the sheet is malformed, the page names the tab, row and column to fix.

## Adding an article

```
npm run add -- <url> [--genre G] [--tags T] [--note N] [--title T] [--description D] [--image URL]
```

Only the URL is required. The command fetches the page's title, description, site and thumbnail; a flag always wins over what was fetched. Without `--genre` the article goes to the default genre. If the page cannot be fetched, the row is still written with a title built from the URL.

Nothing is written when the URL is already in the sheet, the genre is not in the `genres` tab, or the sheet is malformed.

## Development

- `npm test` runs the unit tests.
- `npm run typecheck` checks types.

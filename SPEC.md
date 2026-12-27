# Reading Room: MVP 1 spec

A personal catalogue of interesting articles from the internet. A Google spreadsheet is the database; a local app displays it as a grid of tiles that link to the original articles.

## Goals and non-goals

**In MVP 1**

- Store articles in a Google spreadsheet that works as the single source of truth.
- Add an article with one command, run by me or by an agent.
- Browse the catalogue in a local web app, grouped by genre, and click through to the original article.
- Run the app on any of my machines with minimal setup.
- Publish a public, read-only copy of the catalogue to GitHub Pages, built from the sheet.

**Not in MVP 1**

- Tags or read/unread status in the UI (the columns exist, the UI ignores them).
- Filtering, search, sorting controls.
- Adding or editing articles from the UI.
- Reading article content inside the app.
- Any hosting other than the static GitHub Pages copy.
- Any code that creates, deletes or sets up the spreadsheet.

## Storage

- One private Google spreadsheet in my personal Google account.
- Access through a Google Cloud service account that has Editor rights on the spreadsheet.
- The service account key file lives outside the repo. Its path is in the `GOOGLE_APPLICATION_CREDENTIALS` environment variable.
- The spreadsheet ID and the default genre name live in a committed config file. Neither is a secret.
- The spreadsheet is assumed to exist with the correct structure. The first fill is done by hand, by me and an agent, outside the codebase.

## Sheet layout

### Tab `articles`

One row per article. The first row holds the headers.

| Column | Filled by | Required | Notes |
|---|---|---|---|
| `url` | me / `add` | yes | Identity of the article. Duplicates are invalid. |
| `genre` | me / `add` | yes | Must match a `name` in the `genres` tab. |
| `tags` | me / `add` | no | Comma-separated. Not used by the UI yet. |
| `status` | me | no | `read`, or empty for unread. Not used by the UI yet. |
| `added_at` | `add` | yes | Date as `YYYY-MM-DD`. |
| `title` | `add` | yes | |
| `site` | `add` | no | |
| `author` | `add` | no | |
| `description` | `add` | no | Shown on hover. |
| `image_url` | `add` | no | Tile thumbnail, loaded from the source site. |
| `note` | me | no | My own comment. Shown on hover. |

Columns are matched by header name, not by position, so they can be reordered in the sheet.

### Tab `genres`

One row per genre. The first row holds the headers.

| Column | Notes |
|---|---|
| `name` | The value used in the `articles.genre` column. |
| `order` | Number. Sections appear on the page in ascending order. |
| `colour` | Hex colour for the fallback tile, e.g. `#4a6fa5`. |

The tab always contains a row named `other`. It is the default genre for articles added without one.

### Validity

The sheet is malformed if any of these is true:

- A tab or a header is missing.
- A row in `articles` lacks `url`, `genre`, `title` or `added_at`.
- A `genre` value does not match any `name` in the `genres` tab.
- Two rows share the same `url`.
- `added_at` is not a `YYYY-MM-DD` date.

Keeping the sheet valid when editing by hand is my responsibility.

### Cell format

Every cell in both tabs is formatted as plain text, and code writes values as raw text. The spreadsheet's locale is Polish, so without this Sheets would turn `2026-12-25` into a localised date, and the app would read back something other than what was typed.

## Architecture

One TypeScript repo with three parts.

| Part | Responsibility |
|---|---|
| `sheet` module | Auth, read both tabs, validate, append one article row. The only part that knows about Google. |
| `add` command | Fetch page metadata and append a row through the `sheet` module. The only writer. |
| App | Node server holding the sheet in memory, plus a Vite + React UI. Read-only. |
| Static build | Reads the sheet once and bundles the UI with a snapshot of it, for GitHub Pages. Read-only. |

### `sheet` module

- Authenticates with the key file named by `GOOGLE_APPLICATION_CREDENTIALS`.
- Fails with a clear message if the variable is unset or the file is unreadable.
- Reads both tabs and returns typed articles and genres, or a validation error that names the tab, row and column at fault.
- Appends one row to `articles`.

### `add` command

Usage: `add <url> [--genre] [--tags] [--note] [--title] [--description] [--image]`

- Only the URL is required.
- Fetches the page and reads its Open Graph tags, falling back to the HTML `<title>`.
- A flag always wins over fetched metadata.
- Always writes a valid row, using placeholders for required fields it cannot fill:
  - `title`: built from the URL (domain plus last path segment).
  - `genre`: the default genre from config (`other`).
  - `added_at`: today's date.
- Optional fields it cannot fill are left empty.
- Refuses to write when:
  - the URL is already in the sheet;
  - `--genre` names a genre that is not in the `genres` tab (it lists the valid ones);
  - the sheet is malformed;
  - the default genre is missing from the `genres` tab.

### App server

- Loads the sheet into memory on start.
- Serves one endpoint, `/api/articles`, returning articles and genres or the validation error.
- Re-pulls the sheet when the in-memory copy is older than a few minutes, and on an explicit refresh request.
- Writes no files and never writes to the sheet.

### UI

- One page. For each genre, in `order`: a heading followed by a grid of tiles.
- Genres with no articles are not shown.
- Within a genre, articles are ordered newest `added_at` first.
- Tile contents: thumbnail, title, site and date added.
- Tile without an image, or whose image fails to load: a plain tile in the genre's colour showing the site name.
- Hover: a light animation (slight lift, image zoom) that reveals the description and my note.
- Click: opens the original article in a new tab.
- The only control on the page is a refresh button.
- Malformed sheet: an error page naming the tab, row and column, instead of the catalogue.

### Static build

Usage: `npm run build`

- Reads the sheet through the `sheet` module, then writes the built UI and an `articles.json` snapshot to `dist/`.
- The snapshot has the same shape as a successful `/api/articles` response; the static UI loads it instead of the API.
- Asset paths are relative, so the site works under any path, such as `<user>.github.io/reading-room/`.
- The static UI has no refresh button: the snapshot only changes when the site is rebuilt.
- Malformed sheet: the build fails and names the tab, row and column, so the last good deploy stays live.

### Deploy

Usage: `npm run deploy`

- Runs on my machine only. The service account key never leaves it and is never stored on GitHub.
- Runs the typecheck, the tests and the static build, then force-pushes `dist/` as a single commit to the `gh-pages` branch of `origin`. That branch holds only the latest build.
- GitHub Pages serves the `gh-pages` branch. The site changes only when I deploy.

## Setup on a new machine

1. Clone the repo and install dependencies.
2. Copy the service account key file to the machine, outside the repo.
3. Set `GOOGLE_APPLICATION_CREDENTIALS` to the key file's path.
4. Run the start command.

## Work to be done

### Manual, by me

- [ ] Create the Google Cloud project and enable the Google Sheets API.
- [ ] Create the service account and download its JSON key.
- [ ] Place the key file outside the repo and set `GOOGLE_APPLICATION_CREDENTIALS`.
- [ ] Create the empty spreadsheet in my personal account and share it with the service account as Editor.
- [ ] Provide the spreadsheet ID, the first list of genres and the starter links.

### First fill, by me and an agent

- [ ] Create the `articles` and `genres` tabs with their header rows.
- [ ] Fill the `genres` tab, including `other`.
- [ ] Add a dropdown validation on `articles.genre` that points at `genres.name`.
- [ ] Add the starter articles (with the `add` command once it exists).

### Code

- [ ] Scaffold the TypeScript repo, with the config file holding the spreadsheet ID and default genre.
- [ ] `sheet` module: auth and reading both tabs.
- [ ] `sheet` module: validation with errors that name tab, row and column.
- [ ] `sheet` module: append an article row.
- [ ] `add` command: metadata fetch, flags, placeholders, refusal cases.
- [ ] App server: in-memory copy, expiry, refresh, `/api/articles`.
- [ ] UI: genre sections and tile grids.
- [ ] UI: tile fallback, hover animation, link to the original.
- [ ] UI: refresh button and error page.
- [ ] README with setup steps for a new machine.

## Deferred ideas

- Tags and read/unread status in the UI.
- Filtering and search.
- Adding articles and marking them read from the UI.
- Saving article content for in-app reading and protection against link rot.

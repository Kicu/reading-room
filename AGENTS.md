# Notes for agents

Read [SPEC.md](SPEC.md) before changing code. This file covers the one routine task: adding an article.

## Adding an article

When the owner gives you a link to add, run the `add` command from the repo root. It is the only way anything is written to the spreadsheet; never write to the sheet through any other tool or API.

```
npm run add -- "<url>" [--genre G] [--tags "a, b"] [--note "..."] [--title "..."] [--description "..."] [--image URL]
```

1. **Pick the genre.** Use what the owner said. If they did not say, choose the best fit from the `genres` tab; if nothing fits or you are unsure, leave `--genre` out and the article goes to `other`. Genre names are case-sensitive. A wrong name writes nothing and prints the valid names, so you can correct it and run again.
2. **Pass only what the owner gave you.** `--note` is the owner's own comment; never invent one. `--tags` is comma-separated. Leave `--title`, `--description` and `--image` out unless the owner supplied them or step 4 applies; the command fetches them from the page.
3. **Run the command once per URL**, with the URL exactly as given, in quotes.
4. **Read the output.**
   - `Added:` followed by the fields means the row is written. Report the title and genre to the owner.
   - `Could not fetch the page (...); writing placeholders.` means the row was still written, with a title built from the URL and no description or image. There is no command to edit a row, so tell the owner which cells to fix by hand in the sheet. If you already know a site blocks fetching (qntm.org does), pass `--title` and friends up front instead.
   - `Not added. ...` means nothing was written. For a duplicate URL, tell the owner it is already in the catalogue. For a malformed sheet, pass on the tab, row and column; the owner fixes the sheet by hand.
5. **Do not retry after `Added:`.** A second run is refused as a duplicate, and a slightly different URL (for example with a trailing slash) would create a second row.

The command needs `GOOGLE_APPLICATION_CREDENTIALS` set in the shell. If it reports the variable is missing, tell the owner; never open, print or copy the key file.

## Rules

- The app is read-only; `add` is the only writer.
- No code or command may create, delete or restructure the spreadsheet, and rows are never edited or removed by an agent.
- Do not commit or push unless asked.

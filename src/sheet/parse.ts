export type Article = {
  url: string;
  genre: string;
  tags: string;
  status: string;
  added_at: string;
  title: string;
  site: string;
  author: string;
  description: string;
  image_url: string;
  note: string;
};
export type Genre = { name: string; order: number; colour: string };
export type SheetError = { tab: string; row?: number; column?: string; message: string };
export type SheetResult = { ok: true; articles: Article[]; genres: Genre[] } | { ok: false; error: SheetError };

const ARTICLE_COLUMNS = [
  "url",
  "genre",
  "tags",
  "status",
  "added_at",
  "title",
  "site",
  "author",
  "description",
  "image_url",
  "note",
] as const satisfies readonly (keyof Article)[];
const REQUIRED_ARTICLE_COLUMNS = ["url", "genre", "title", "added_at"] as const;
const GENRE_COLUMNS = ["name", "order", "colour"] as const;

type Rows = string[][];

function isEmpty(cell: string | undefined): boolean {
  return (cell ?? "").trim() === "";
}

function dropTrailingEmptyRows(rows: Rows): Rows {
  let end = rows.length;
  while (end > 0 && rows[end - 1].every((cell) => cell === "")) end--;
  return rows.slice(0, end);
}

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value);
  return !isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// Returns objects keyed by column name plus each row's 1-based sheet row number.
function readTab<C extends string>(
  tab: string,
  rows: Rows | undefined,
  columns: readonly C[],
): { error: SheetError } | { records: { row: number; values: Record<C, string> }[] } {
  if (!rows) return { error: { tab, message: `Tab "${tab}" is missing` } };
  const [header = [], ...body] = dropTrailingEmptyRows(rows);
  const index = {} as Record<C, number>;
  for (const column of columns) {
    const i = header.indexOf(column);
    if (i === -1) return { error: { tab, row: 1, column, message: `Header "${column}" is missing` } };
    index[column] = i;
  }
  const records = body.map((cells, i) => {
    const values = {} as Record<C, string>;
    for (const column of columns) values[column] = cells[index[column]] ?? "";
    return { row: i + 2, values };
  });
  return { records };
}

export function parseSheet(articleRows: Rows | undefined, genreRows: Rows | undefined): SheetResult {
  const genreTab = readTab("genres", genreRows, GENRE_COLUMNS);
  if ("error" in genreTab) return { ok: false, error: genreTab.error };
  const articleTab = readTab("articles", articleRows, ARTICLE_COLUMNS);
  if ("error" in articleTab) return { ok: false, error: articleTab.error };

  const genres = genreTab.records.map(({ values }) => ({ ...values, order: Number(values.order) }));
  const genreNames = new Set(genres.map((g) => g.name));
  const seenUrls = new Set<string>();
  const fail = (row: number, column: string, message: string): SheetResult => ({
    ok: false,
    error: { tab: "articles", row, column, message },
  });

  for (const { row, values } of articleTab.records) {
    for (const column of REQUIRED_ARTICLE_COLUMNS) {
      if (isEmpty(values[column])) return fail(row, column, `"${column}" is empty`);
    }
    if (!genreNames.has(values.genre)) return fail(row, "genre", `Genre "${values.genre}" is not in the genres tab`);
    if (!isDate(values.added_at)) return fail(row, "added_at", `"${values.added_at}" is not a YYYY-MM-DD date`);
    if (seenUrls.has(values.url)) return fail(row, "url", `URL "${values.url}" appears more than once`);
    seenUrls.add(values.url);
  }

  return { ok: true, articles: articleTab.records.map((r) => r.values), genres };
}

export function articleToRow(header: string[], article: Article): string[] {
  return header.map((name) => (Object.hasOwn(article, name) ? article[name as keyof Article] : ""));
}

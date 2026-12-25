import { describe, expect, it } from "vitest";
import { articleToRow, parseSheet, type Article } from "./parse";

const articleHeader = ["url", "genre", "tags", "status", "added_at", "title", "site", "author", "description", "image_url", "note"];
const genreRows = [
  ["name", "order", "colour"],
  ["Tech", "2", "#111111"],
  ["other", "9", "#999999"],
];

function articleRow(overrides: Record<string, string> = {}): string[] {
  const values: Record<string, string> = { url: "https://a.example/x", genre: "Tech", added_at: "2026-12-25", title: "X", ...overrides };
  return articleHeader.map((h) => values[h] ?? "");
}

function errorOf(articles: string[][] | undefined, genres: string[][] | undefined = genreRows) {
  const result = parseSheet(articles, genres);
  if (result.ok) throw new Error("expected an error");
  return result.error;
}

describe("parseSheet", () => {
  it("returns typed articles and genres", () => {
    const result = parseSheet([articleHeader, articleRow({ note: "hi" })], genreRows);
    expect(result).toEqual({
      ok: true,
      articles: [
        {
          url: "https://a.example/x",
          genre: "Tech",
          tags: "",
          status: "",
          added_at: "2026-12-25",
          title: "X",
          site: "",
          author: "",
          description: "",
          image_url: "",
          note: "hi",
        },
      ],
      genres: [
        { name: "Tech", order: 2, colour: "#111111" },
        { name: "other", order: 9, colour: "#999999" },
      ],
    });
  });

  it("matches columns by header name and ignores unknown columns", () => {
    const header = ["extra", ...[...articleHeader].reverse()];
    const row = ["junk", ...articleRow({ title: "Reordered" }).reverse()];
    const result = parseSheet([header, row], genreRows);
    expect(result.ok && result.articles[0]).toMatchObject({ title: "Reordered", url: "https://a.example/x" });
    expect(result.ok && result.articles[0]).not.toHaveProperty("extra");
  });

  it("treats short rows as having empty trailing cells", () => {
    const row = articleRow().slice(0, 6);
    expect(parseSheet([articleHeader, row], genreRows).ok).toBe(true);
  });

  it("ignores fully empty trailing rows", () => {
    expect(parseSheet([articleHeader, articleRow(), [], ["", ""]], genreRows).ok).toBe(true);
  });

  it("reports a whitespace-only row, which Sheets counts as data", () => {
    expect(errorOf([articleHeader, articleRow(), [" "]])).toMatchObject({ tab: "articles", row: 3, column: "url" });
  });

  it("reports a missing tab", () => {
    expect(parseSheet([articleHeader], undefined)).toMatchObject({ ok: false, error: { tab: "genres" } });
    expect(errorOf(undefined)).toMatchObject({ tab: "articles" });
  });

  it("reports a missing header", () => {
    const header = articleHeader.filter((h) => h !== "note");
    expect(errorOf([header])).toMatchObject({ tab: "articles", row: 1, column: "note" });
    expect(errorOf([articleHeader], [["name", "order"]])).toMatchObject({ tab: "genres", row: 1, column: "colour" });
    expect(errorOf([])).toMatchObject({ tab: "articles", row: 1, column: "url" });
  });

  it.each(["url", "genre", "title", "added_at"])("reports a missing required %s with its sheet row", (column) => {
    const rows = [articleHeader, articleRow({ url: "https://a.example/1" }), articleRow({ [column]: "" })];
    expect(errorOf(rows)).toMatchObject({ tab: "articles", row: 3, column });
  });

  it("reports an unknown genre", () => {
    expect(errorOf([articleHeader, articleRow({ genre: "Poetry" })])).toMatchObject({ row: 2, column: "genre" });
  });

  it("reports a duplicate url on the second occurrence", () => {
    const rows = [articleHeader, articleRow(), articleRow({ url: "https://b.example" }), articleRow()];
    expect(errorOf(rows)).toMatchObject({ tab: "articles", row: 4, column: "url" });
  });

  it.each(["25.12.2026", "2026-12-25T10:00", "2026-02-30", "2026-1-5"])("rejects added_at %s", (added_at) => {
    expect(errorOf([articleHeader, articleRow({ added_at })])).toMatchObject({ row: 2, column: "added_at" });
  });
});

describe("articleToRow", () => {
  const article: Article = {
    url: "https://a.example/x",
    genre: "Tech",
    tags: "a,b",
    status: "",
    added_at: "2026-12-25",
    title: "X",
    site: "a.example",
    author: "",
    description: "d",
    image_url: "",
    note: "",
  };

  it("places each value under its header name and leaves unknown columns empty", () => {
    const header = ["title", "", "extra", "url", "added_at", "genre", "tags", "site", "description"];
    expect(articleToRow(header, article)).toEqual(["X", "", "", "https://a.example/x", "2026-12-25", "Tech", "a,b", "a.example", "d"]);
  });

  it("does not pick up object prototype keys", () => {
    expect(articleToRow(["toString", "constructor"], article)).toEqual(["", ""]);
  });
});

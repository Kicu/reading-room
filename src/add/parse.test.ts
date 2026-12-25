import { describe, expect, it } from "vitest";
import type { Article, SheetResult } from "../sheet/parse";
import { buildArticle, decodeEntities, localDate, parseMetadata, refusalReason, titleFromUrl } from "./parse";

describe("decodeEntities", () => {
  it("decodes numeric, hex and named entities", () => {
    expect(decodeEntities("It&#39;s &mdash; a &quot;test&quot; &#x2013; &amp;amp; &hellip;")).toBe(
      "It's — a \"test\" – &amp; …",
    );
  });

  it("leaves unknown or invalid entities alone", () => {
    expect(decodeEntities("&bogus; &#0; &#x110000; AT&T &constructor;")).toBe("&bogus; &#0; &#x110000; AT&T &constructor;");
  });
});

describe("parseMetadata", () => {
  it("reads Open Graph tags and author, preferring og:title", () => {
    const html = `<html><head>
      <title>Doc - Dokumenty Google</title>
      <meta property="og:title" content="The &#39;Real&#39; Title">
      <meta content='A description &mdash; here' property='og:description' />
      <meta property=og:image content="http://img.example/a.png">
      <meta property="og:site_name" content="Example">
      <meta name="author" content="Jane Doe">
    </head></html>`;
    expect(parseMetadata(html)).toEqual({
      title: "The 'Real' Title",
      description: "A description — here",
      image: "http://img.example/a.png",
      siteName: "Example",
      author: "Jane Doe",
    });
  });

  it("falls back to the HTML title and leaves missing fields empty", () => {
    const html = `<HTML><HEAD><TITLE lang="en">\n  Plain &amp; simple\n  page </TITLE><META NAME="Description" CONTENT="x"></HEAD></HTML>`;
    expect(parseMetadata(html)).toEqual({ title: "Plain & simple page", description: "", image: "", siteName: "", author: "" });
  });

  it("keeps the first non-empty value of a repeated tag", () => {
    const html = `<meta property="og:title" content=""><meta property="og:title" content="First"><meta property="og:title" content="Second">`;
    expect(parseMetadata(html).title).toBe("First");
  });

  it("returns empty metadata for a page without tags", () => {
    expect(parseMetadata("not html")).toEqual({ title: "", description: "", image: "", siteName: "", author: "" });
  });
});

describe("titleFromUrl", () => {
  it("uses the domain plus the last path segment", () => {
    expect(titleFromUrl("https://www.example.com/blog/my%20post/?q=1")).toBe("example.com/my post");
  });

  it("uses the domain alone when there is no path", () => {
    expect(titleFromUrl("https://example.com/")).toBe("example.com");
  });
});

describe("localDate", () => {
  it("formats the local date as YYYY-MM-DD", () => {
    expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});

describe("buildArticle", () => {
  it("treats a whitespace-only flag as not given", () => {
    expect(buildArticle("https://a.example/x", { title: " " }, undefined, "other", "2026-12-25").title).toBe("a.example/x");
  });

  const meta = { title: "Meta title", description: "Meta desc", image: "https://img/x.png", siteName: "Site", author: "Ann" };

  it("fills from metadata", () => {
    expect(buildArticle("https://a.example/x", {}, meta, "other", "2026-12-25")).toEqual({
      url: "https://a.example/x",
      genre: "other",
      tags: "",
      status: "",
      added_at: "2026-12-25",
      title: "Meta title",
      site: "Site",
      author: "Ann",
      description: "Meta desc",
      image_url: "https://img/x.png",
      note: "",
    });
  });

  it("lets flags win over metadata", () => {
    const flags = { genre: "Tech", tags: "a,b", note: "mine", title: "T", description: "D", image: "https://img/y.png" };
    expect(buildArticle("https://a.example/x", flags, meta, "other", "2026-12-25")).toMatchObject({
      genre: "Tech",
      tags: "a,b",
      note: "mine",
      title: "T",
      description: "D",
      image_url: "https://img/y.png",
    });
  });

  it("uses placeholders when the page could not be fetched", () => {
    expect(buildArticle("https://www.a.example/p/slug", {}, undefined, "other", "2026-12-25")).toMatchObject({
      genre: "other",
      title: "a.example/slug",
      site: "a.example",
      author: "",
      description: "",
      image_url: "",
    });
  });
});

describe("refusalReason", () => {
  const genres = [
    { name: "Tech", order: 1, colour: "#111111" },
    { name: "other", order: 9, colour: "#999999" },
  ];
  const existing = { url: "https://a.example/x" } as Article;
  const sheet: SheetResult = { ok: true, articles: [existing], genres };

  it("allows a new URL with a known or no genre", () => {
    expect(refusalReason(sheet, "https://a.example/new", undefined, "other")).toBeUndefined();
    expect(refusalReason(sheet, "https://a.example/new", "Tech", "other")).toBeUndefined();
  });

  it("refuses a URL already in the sheet", () => {
    expect(refusalReason(sheet, "https://a.example/x", undefined, "other")).toMatch(/already in the sheet/);
  });

  it("refuses an unknown genre and lists the valid ones", () => {
    expect(refusalReason(sheet, "https://a.example/new", "Nope", "other")).toMatch(/"Nope".*Valid genres: Tech, other/);
  });

  it("refuses when the default genre is missing", () => {
    expect(refusalReason(sheet, "https://a.example/new", "Tech", "misc")).toMatch(/default genre "misc" is missing/);
  });

  it("refuses a malformed sheet, naming tab, row and column", () => {
    const bad: SheetResult = { ok: false, error: { tab: "articles", row: 4, column: "genre", message: "bad genre" } };
    expect(refusalReason(bad, "https://a.example/new", undefined, "other")).toBe(
      'The sheet is malformed (tab "articles", row 4, column "genre"): bad genre',
    );
  });
});

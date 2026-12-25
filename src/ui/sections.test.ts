import { describe, expect, it } from "vitest";
import type { Article, Genre } from "../sheet/parse";
import { toSections } from "./sections";

const genre = (name: string, order: number): Genre => ({ name, order, colour: "#000000" });
const article = (url: string, genre: string, added_at: string): Article => ({
  url,
  genre,
  added_at,
  title: url,
  tags: "",
  status: "",
  site: "",
  author: "",
  description: "",
  image_url: "",
  note: "",
});

const urls = (sections: ReturnType<typeof toSections>) =>
  sections.map((s) => [s.genre.name, s.articles.map((a) => a.url)]);

describe("toSections", () => {
  it("orders genres by ascending order and hides empty ones", () => {
    const genres = [genre("other", 9), genre("Tech", 2), genre("Empty", 1), genre("History", 3)];
    const articles = [article("a", "other", "2026-01-01"), article("b", "History", "2026-01-01"), article("c", "Tech", "2026-01-01")];
    expect(urls(toSections(articles, genres))).toEqual([
      ["Tech", ["c"]],
      ["History", ["b"]],
      ["other", ["a"]],
    ]);
  });

  it("puts the newest added_at first, later sheet rows first on equal dates", () => {
    const articles = [
      article("old", "Tech", "2025-06-30"),
      article("new", "Tech", "2026-12-25"),
      article("same-1", "Tech", "2026-03-01"),
      article("same-2", "Tech", "2026-03-01"),
    ];
    expect(urls(toSections(articles, [genre("Tech", 1)]))).toEqual([["Tech", ["new", "same-2", "same-1", "old"]]]);
  });

  it("returns nothing when there are no articles", () => {
    expect(toSections([], [genre("Tech", 1)])).toEqual([]);
  });
});

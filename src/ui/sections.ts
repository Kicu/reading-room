import type { Article, Genre } from "../sheet/parse";

export type Section = { genre: Genre; articles: Article[] };

// Newest first; on equal dates the row added to the sheet later comes first.
export function toSections(articles: Article[], genres: Genre[]): Section[] {
  const newestFirst = [...articles].reverse().sort((a, b) => b.added_at.localeCompare(a.added_at));
  return [...genres]
    .sort((a, b) => a.order - b.order)
    .map((genre) => ({ genre, articles: newestFirst.filter((a) => a.genre === genre.name) }))
    .filter((section) => section.articles.length > 0);
}

import type { Article, SheetResult } from "../sheet/parse";

export type PageMetadata = { title: string; description: string; image: string; siteName: string; author: string };
export type Flags = { genre?: string; tags?: string; note?: string; title?: string; description?: string; image?: string };

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
  laquo: "«",
  raquo: "»",
  bull: "•",
  middot: "·",
  copy: "©",
  reg: "®",
  trade: "™",
};

export function decodeEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] !== "#") {
      const name = code.toLowerCase();
      return Object.hasOwn(NAMED_ENTITIES, name) ? NAMED_ENTITIES[name] : match;
    }
    const point = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
    return point > 0 && point <= 0x10ffff ? String.fromCodePoint(point) : match;
  });
}

function clean(text: string): string {
  return decodeEntities(text).replace(/\s+/g, " ").trim();
}

function attributes(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const [, name, double, single, bare] of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
    attrs[name.toLowerCase()] = double ?? single ?? bare;
  }
  return attrs;
}

export function parseMetadata(html: string): PageMetadata {
  const meta = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = attributes(tag);
    const key = (attrs.property ?? attrs.name)?.toLowerCase();
    const content = attrs.content === undefined ? "" : clean(attrs.content);
    if (key && content && !meta.has(key)) meta.set(key, content);
  }
  const htmlTitle = clean(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "");
  return {
    title: meta.get("og:title") ?? htmlTitle,
    description: meta.get("og:description") ?? "",
    image: meta.get("og:image") ?? "",
    siteName: meta.get("og:site_name") ?? "",
    author: meta.get("author") ?? "",
  };
}

export function domainOf(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "");
}

export function titleFromUrl(url: string): string {
  const segment = new URL(url).pathname.split("/").filter(Boolean).at(-1);
  if (!segment) return domainOf(url);
  let decoded = segment;
  try {
    decoded = decodeURIComponent(segment);
  } catch {}
  return `${domainOf(url)}/${decoded}`;
}

export function localDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function buildArticle(url: string, flags: Flags, meta: PageMetadata | undefined, defaultGenre: string, today: string): Article {
  const flag = (name: keyof Flags) => flags[name]?.trim() ?? "";
  return {
    url,
    genre: flag("genre") || defaultGenre,
    tags: flag("tags"),
    status: "",
    added_at: today,
    title: flag("title") || meta?.title || titleFromUrl(url),
    site: meta?.siteName || domainOf(url),
    author: meta?.author ?? "",
    description: flag("description") || meta?.description || "",
    image_url: flag("image") || meta?.image || "",
    note: flag("note"),
  };
}

// Returns why the row must not be written, or undefined when it may be.
export function refusalReason(sheet: SheetResult, url: string, genre: string | undefined, defaultGenre: string): string | undefined {
  if (!sheet.ok) {
    const { tab, row, column, message } = sheet.error;
    const where = [`tab "${tab}"`, row && `row ${row}`, column && `column "${column}"`].filter(Boolean).join(", ");
    return `The sheet is malformed (${where}): ${message}`;
  }
  const names = sheet.genres.map((g) => g.name);
  if (!names.includes(defaultGenre)) return `The default genre "${defaultGenre}" is missing from the genres tab.`;
  if (genre && !names.includes(genre)) return `Genre "${genre}" is not in the genres tab. Valid genres: ${names.join(", ")}`;
  if (sheet.articles.some((a) => a.url === url)) return `${url} is already in the sheet.`;
  return undefined;
}

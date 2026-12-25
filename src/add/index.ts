import { parseArgs } from "node:util";
import config from "../../config.json" with { type: "json" };
import { appendArticle, readSheet } from "../sheet";
import { buildArticle, localDate, parseMetadata, refusalReason, type PageMetadata } from "./parse";

const USAGE =
  "Usage: npm run add -- <url> [--genre G] [--tags T] [--note N] [--title T] [--description D] [--image URL]";
const USER_AGENT =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

function decoderFor(contentType: string | null): TextDecoder {
  const charset = /charset=["']?([\w-]+)/i.exec(contentType ?? "")?.[1];
  try {
    return new TextDecoder(charset);
  } catch {
    return new TextDecoder();
  }
}

async function fetchMetadata(url: string): Promise<PageMetadata> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml" },
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const meta = parseMetadata(decoderFor(response.headers.get("content-type")).decode(await response.arrayBuffer()));
  return { ...meta, image: (meta.image && URL.parse(meta.image, response.url)?.href) || "" };
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

async function main() {
  const option = { type: "string" } as const;
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: { genre: option, tags: option, note: option, title: option, description: option, image: option },
    });
  } catch (error) {
    fail(`${(error as Error).message}\n${USAGE}`);
  }
  const { values: flags, positionals } = parsed;
  if (positionals.length !== 1) fail(USAGE);
  const url = positionals[0].trim();
  if (!/^https?:$/.test(URL.parse(url)?.protocol ?? "")) fail(`Not an http(s) URL: ${url}`);

  const reason = refusalReason(await readSheet(), url, flags.genre, config.defaultGenre);
  if (reason) fail(`Not added. ${reason}`);

  let meta: PageMetadata | undefined;
  try {
    meta = await fetchMetadata(url);
  } catch (error) {
    const { message, cause } = error as Error;
    const detail = cause instanceof Error ? `${message}: ${cause.message}` : message;
    console.warn(`Could not fetch the page (${detail}); writing placeholders.`);
  }

  const article = buildArticle(url, flags, meta, config.defaultGenre, localDate(new Date()));
  await appendArticle(article);
  console.log("Added:");
  for (const [key, value] of Object.entries(article)) if (value) console.log(`  ${key}: ${value}`);
}

main().catch((error: Error) => fail(error.message));

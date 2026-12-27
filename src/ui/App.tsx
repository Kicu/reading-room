import { useEffect, useState } from "react";
import type { ArticlesResponse } from "../server/cache";
import type { Article } from "../sheet/parse";
import { toSections } from "./sections";

// The static build serves a snapshot taken at build time; there is no server to refresh from.
const IS_STATIC = import.meta.env.PROD;

const dateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

async function fetchArticles(refresh: boolean): Promise<ArticlesResponse> {
  try {
    const url = IS_STATIC ? "articles.json" : refresh ? "/api/articles?refresh=1" : "/api/articles";
    const response = await fetch(url);
    return await response.json();
  } catch {
    return { ok: false, message: "The Reading Room server is not responding." };
  }
}

export function App() {
  const [data, setData] = useState<ArticlesResponse>();
  const [loading, setLoading] = useState(true);

  async function load(refresh: boolean) {
    setLoading(true);
    setData(await fetchArticles(refresh));
    setLoading(false);
  }

  useEffect(() => {
    load(false);
  }, []);

  return (
    <div className="page">
      <header className="masthead">
        <div>
          <h1>Reading Room</h1>
          <p className="subtitle">Curated list of articles and webpages that I fancy</p>
        </div>
        {!IS_STATIC && (
          <button type="button" className="refresh" onClick={() => load(true)} disabled={loading}>
            {loading && data ? "Refreshing…" : "Refresh"}
          </button>
        )}
      </header>
      <main>{data ? <Content data={data} /> : <p className="status">Loading…</p>}</main>
    </div>
  );
}

function Content({ data }: { data: ArticlesResponse }) {
  if ("message" in data) {
    return (
      <div className="notice">
        <h2>Could not load the catalogue</h2>
        <p>{data.message}</p>
      </div>
    );
  }
  if (!data.ok) {
    const { tab, row, column, message } = data.error;
    return (
      <div className="notice">
        <h2>The spreadsheet needs fixing</h2>
        <p className="where">
          Tab <strong>{tab}</strong>
          {row !== undefined && <>, row <strong>{row}</strong></>}
          {column && <>, column <strong>{column}</strong></>}
        </p>
        <p>{message}</p>
      </div>
    );
  }
  const sections = toSections(data.articles, data.genres);
  if (sections.length === 0) return <p className="status">No articles yet.</p>;
  return sections.map(({ genre, articles }) => (
    <section key={genre.name} className="section">
      <h2>{genre.name}</h2>
      <div className="grid">
        {articles.map((article) => (
          <Tile key={article.url + article.image_url} article={article} colour={genre.colour} />
        ))}
      </div>
    </section>
  ));
}

function isLight(hex: string): boolean {
  const n = parseInt(hex.slice(1), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) > 160;
}

function Tile({ article, colour }: { article: Article; colour: string }) {
  const [imageFailed, setImageFailed] = useState(false);
  const site = article.site || (URL.canParse(article.url) ? new URL(article.url).hostname : article.url);
  return (
    <a className="tile" href={article.url} target="_blank" rel="noopener noreferrer">
      <div className="thumb" style={{ backgroundColor: colour }}>
        {article.image_url && !imageFailed ? (
          <img
            src={article.image_url}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <span className="thumb-site" style={{ color: isLight(colour) ? "#222" : "#fff" }}>
            {site}
          </span>
        )}
        {(article.description || article.note) && (
          <div className="reveal">
            {article.description && <p className="description">{article.description}</p>}
            {article.note && <p className="note">{article.note}</p>}
          </div>
        )}
      </div>
      <h3 className="title">{article.title}</h3>
      <p className="meta">
        {site} · {dateFormat.format(new Date(article.added_at))}
      </p>
    </a>
  );
}

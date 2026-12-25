import { access, constants } from "node:fs/promises";
import { GoogleAuth } from "google-auth-library";
import config from "../../config.json" with { type: "json" };
import { articleToRow, parseSheet, type Article, type SheetResult } from "./parse";

export type { Article, Genre, SheetError, SheetResult } from "./parse";

const API = `https://sheets.googleapis.com/v4/spreadsheets/${config.spreadsheetId}`;

let auth: GoogleAuth | undefined;

async function getAuth(): Promise<GoogleAuth> {
  if (auth) return auth;
  const keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (!keyFile) throw new Error("GOOGLE_APPLICATION_CREDENTIALS is not set; point it at the service account key file.");
  try {
    await access(keyFile, constants.R_OK);
  } catch {
    throw new Error(`GOOGLE_APPLICATION_CREDENTIALS points to a file that cannot be read: ${keyFile}`);
  }
  // GoogleAuth reads the key file from GOOGLE_APPLICATION_CREDENTIALS itself.
  const candidate = new GoogleAuth({ scopes: ["https://www.googleapis.com/auth/spreadsheets"] });
  try {
    await candidate.getClient();
  } catch {
    throw new Error(`GOOGLE_APPLICATION_CREDENTIALS does not point to a valid service account key: ${keyFile}`);
  }
  auth = candidate;
  return auth;
}

async function request<T>(url: string, options: { method?: "GET" | "POST"; data?: object } = {}): Promise<T> {
  const client = await getAuth();
  const response = await client.request<T>({ url, method: options.method ?? "GET", data: options.data });
  return response.data;
}

type ValueRange = { values?: string[][] };

export async function readSheet(): Promise<SheetResult> {
  const meta = await request<{ sheets: { properties: { title: string } }[] }>(`${API}?fields=sheets.properties.title`);
  const titles = new Set(meta.sheets.map((s) => s.properties.title));
  const read = async (tab: string) =>
    titles.has(tab) ? ((await request<ValueRange>(`${API}/values/${tab}`)).values ?? []) : undefined;
  const [articles, genres] = await Promise.all([read("articles"), read("genres")]);
  return parseSheet(articles, genres);
}

export async function appendArticle(article: Article): Promise<void> {
  const header = (await request<ValueRange>(`${API}/values/articles!1:1`)).values?.[0] ?? [];
  // Sheets appends from the table's first column, so an empty column A would shift the row.
  if (!header[0]) throw new Error('Column A of the "articles" tab has no header; nothing was written.');
  // Whole-tab range so the table is detected from the header row, not from one column.
  await request(`${API}/values/articles:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: "POST",
    data: { values: [articleToRow(header, article)] },
  });
}

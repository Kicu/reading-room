import { createServer } from "node:http";
import react from "@vitejs/plugin-react";
import { createServer as createViteServer } from "vite";
import { readSheet } from "../sheet";
import { createSheetCache } from "./cache";

const HOST = "127.0.0.1";
const PORT = 5173;

const getArticles = createSheetCache(readSheet);
getArticles();

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${HOST}`);
  if (url.pathname !== "/api/articles") return vite.middlewares(req, res);
  const result = await getArticles(url.searchParams.has("refresh"));
  if ("message" in result) console.error(`Could not read the sheet: ${result.message}`);
  res.writeHead("message" in result ? 502 : 200, { "content-type": "application/json" });
  res.end(JSON.stringify(result));
});

// Middleware mode with HMR on the same server keeps everything on one port.
const vite = await createViteServer({
  configFile: false,
  root: `${import.meta.dirname}/../ui`,
  plugins: [react()],
  appType: "spa",
  server: { middlewareMode: true, hmr: { server } },
});

server.listen(PORT, HOST, () => console.log(`Reading Room: http://${HOST}:${PORT}`));

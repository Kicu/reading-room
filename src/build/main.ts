import { writeFile } from "node:fs/promises";
import react from "@vitejs/plugin-react";
import { build } from "vite";
import { readSheet } from "../sheet";

const OUT_DIR = `${import.meta.dirname}/../../dist`;

async function main() {
  const sheet = await readSheet();
  if (!sheet.ok) {
    const { tab, row, column, message } = sheet.error;
    const where = [`tab "${tab}"`, row && `row ${row}`, column && `column "${column}"`].filter(Boolean).join(", ");
    throw new Error(`Not built. The sheet is malformed (${where}): ${message}`);
  }

  await build({
    configFile: false,
    root: `${import.meta.dirname}/../ui`,
    base: "./",
    plugins: [react()],
    build: { outDir: OUT_DIR, emptyOutDir: true },
  });
  await writeFile(`${OUT_DIR}/articles.json`, JSON.stringify(sheet));
  console.log(`Built ${sheet.articles.length} articles into dist/`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});

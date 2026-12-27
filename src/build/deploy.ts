import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DIST = join(import.meta.dirname, "../../dist");
const BRANCH = "gh-pages";

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] }).trim();
}

if (!existsSync(join(DIST, "articles.json"))) {
  console.error("Not deployed. dist/ has no build; run npm run build first.");
  process.exit(1);
}

const remote = git("remote", "get-url", "origin");
const source = git("describe", "--always", "--dirty");
// A throwaway repository with dist/ as its work tree, so dist/ never holds git files.
const gitDir = mkdtempSync(join(tmpdir(), "reading-room-deploy-"));
const deployGit = (...args: string[]) => git(`--git-dir=${gitDir}`, `--work-tree=${DIST}`, ...args);

try {
  writeFileSync(join(DIST, ".nojekyll"), "");
  deployGit("init", "-q", "-b", BRANCH);
  deployGit("add", "-A");
  deployGit("commit", "-q", "-m", `Deploy from ${source}`);
  deployGit("push", "-q", "-f", remote, BRANCH);
} finally {
  rmSync(gitDir, { recursive: true, force: true });
}
console.log(`Deployed ${source} to the ${BRANCH} branch of ${remote}`);

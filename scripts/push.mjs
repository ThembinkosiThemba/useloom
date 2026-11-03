// Pushes main to origin as is, then to the deploy remote with an empty commit on top authored by
// that account, so Vercel deploys there too. The empty commit never lands on local main or origin,
// so each run replaces the last one on deploy (hence the lease).
import { execFileSync } from "node:child_process";

const REMOTE = "deploy";
const NAME = "ThembinkosiMkhonta";
const EMAIL = "207023700+ThembinkosiMkhonta@users.noreply.github.com";

const read = (args, env) =>
  execFileSync("git", args, { encoding: "utf8", env: { ...process.env, ...env } }).trim();
const run = (args) => execFileSync("git", args, { stdio: "inherit" });

if (read(["branch", "--show-current"]) !== "main") {
  console.error("Run this from main.");
  process.exit(1);
}

run(["push", "origin", "main"]);

const commit = read(["commit-tree", "HEAD^{tree}", "-p", "HEAD", "-m", "chore: deploy"], {
  GIT_AUTHOR_NAME: NAME,
  GIT_AUTHOR_EMAIL: EMAIL,
  GIT_COMMITTER_NAME: NAME,
  GIT_COMMITTER_EMAIL: EMAIL,
});

run(["push", "--force-with-lease", REMOTE, `${commit}:refs/heads/main`]);

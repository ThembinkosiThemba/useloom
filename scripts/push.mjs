// Pushes the current branch to origin as-is. On main, also pushes the same
// history to the deploy remote with an empty "chore: deploy" commit on top,
// authored by the account Vercel is linked to. That commit never enters local
// history or origin, and is replaced on every deploy (hence the force push).
import { execFileSync } from "node:child_process";

const DEPLOY_REMOTE = "deploy";
const DEPLOY_BRANCH = "main";
const DEPLOY_AUTHOR = {
  GIT_AUTHOR_NAME: "thembinkositempdb",
  GIT_AUTHOR_EMAIL: "thembinkosi.tempdb@gmail.com",
  GIT_COMMITTER_NAME: "thembinkositempdb",
  GIT_COMMITTER_EMAIL: "thembinkosi.tempdb@gmail.com",
};

const read = (args, env) =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    env: { ...process.env, ...env },
  }).trim();
const run = (args) => execFileSync("git", args, { stdio: "inherit" });

const branch = read(["rev-parse", "--abbrev-ref", "HEAD"]);
run(["push", "origin", branch]);

if (branch !== DEPLOY_BRANCH) {
  console.log(`On ${branch}, skipping deploy.`);
  process.exit(0);
}

const ref = `refs/heads/${DEPLOY_BRANCH}`;
const head = read(["rev-parse", "HEAD"]);
const current = read(["ls-remote", DEPLOY_REMOTE, ref]).split(/\s/)[0];
if (current) {
  run(["fetch", DEPLOY_REMOTE, DEPLOY_BRANCH]);
  if (read(["rev-parse", `${current}^`]) === head) {
    console.log("Deploy remote is already up to date.");
    process.exit(0);
  }
}

const commit = read(
  ["commit-tree", "HEAD^{tree}", "-p", head, "-m", "chore: deploy"],
  DEPLOY_AUTHOR,
);
run(["push", "--force", DEPLOY_REMOTE, `${commit}:${ref}`]);

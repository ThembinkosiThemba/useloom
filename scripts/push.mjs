// Pushes the current branch to origin as-is. On main, also pushes the same
// history to the deploy remote with an empty "chore: deploy" commit on top,
// authored by the account Vercel is linked to (local git config deploy.name and
// deploy.email). That commit never enters local history or origin. It takes
// HEAD's dates, so the same HEAD always yields the same commit and re-runs are no-ops.
import { execFileSync } from "node:child_process";

const DEPLOY_REMOTE = "deploy";
const DEPLOY_BRANCH = "main";

const read = (args, env) =>
  execFileSync("git", args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    env: { ...process.env, ...env },
  }).trim();
const run = (args) => execFileSync("git", args, { stdio: "inherit" });
const config = (key) => {
  try {
    return read(["config", "--get", key]);
  } catch {
    return "";
  }
};

const branch = read(["rev-parse", "--abbrev-ref", "HEAD"]);
run(["push", "origin", branch]);

if (branch !== DEPLOY_BRANCH) {
  console.log(`On ${branch}, skipping deploy.`);
  process.exit(0);
}

const name = config("deploy.name");
const email = config("deploy.email");
if (!name || !email) {
  console.error('Set the deploy author first: git config deploy.name "<name>" && git config deploy.email "<email>"');
  process.exit(1);
}

const date = read(["log", "-1", "--format=%cd", "--date=raw", "HEAD"]);
const commit = read(["commit-tree", "HEAD^{tree}", "-p", "HEAD", "-m", "chore: deploy"], {
  GIT_AUTHOR_NAME: name,
  GIT_AUTHOR_EMAIL: email,
  GIT_AUTHOR_DATE: date,
  GIT_COMMITTER_NAME: name,
  GIT_COMMITTER_EMAIL: email,
  GIT_COMMITTER_DATE: date,
});

const ref = `refs/heads/${DEPLOY_BRANCH}`;
const current = read(["ls-remote", DEPLOY_REMOTE, ref]).split(/\s/)[0];
if (current === commit) {
  console.log("Deploy remote is already up to date.");
  process.exit(0);
}

run(["push", "--force", DEPLOY_REMOTE, `${commit}:${ref}`]);

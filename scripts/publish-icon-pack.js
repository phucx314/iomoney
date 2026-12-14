#!/usr/bin/env node
/**
 * Makes the next icon-pack branch commits from a built pack (node scripts/build-icon-pack.js first),
 * without touching the working tree or any branch, and without pushing:
 *
 *   A  pack.json, LICENSE-simple-icons.md, custom/ and manifest.json {version, bytes, sha256}
 *   B  A with manifest.json {version, bytes, sha256, commit: A}
 *
 * B goes on the branch. The app reads the branch's manifest.json from raw.githubusercontent.com and
 * downloads pack.json from commit A (a fixed jsDelivr URL), so a manifest is never paired with another commit's pack while the CDN's
 * caches of the branch catch up. pack.json stays at the branch root for app versions that do not read
 * `commit`. A commit cannot hold its own hash, hence two commits.
 *
 *   node scripts/publish-icon-pack.js [--dir icon-pack] [--parent origin/icon-pack] [--message "Adds ..."]
 *
 * Fetch first, so --parent is the branch as published. Prints the push command, the jsDelivr URLs to
 * purge for older app versions, and the URLs to check.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");

const REPO_CDN = "https://cdn.jsdelivr.net/gh/phucx314/iomoney";
const PURGE = "https://purge.jsdelivr.net/gh/phucx314/iomoney";
const RAW = "https://raw.githubusercontent.com/phucx314/iomoney";
const BRANCH = "icon-pack";
/** What a published pack is made of; anything else in the folder stays out. */
const TOP_FILES = ["pack.json", "LICENSE-simple-icons.md"];
const CUSTOM = "custom";

/** git in `cwd`: trimmed text out; `.bytes` for a blob's exact bytes. */
function gitRunner(cwd) {
  const call = (args, input, encoding) => {
    const result = spawnSync("git", args, { cwd, input, encoding, maxBuffer: 64 * 1024 * 1024 });
    if (result.status !== 0) throw new Error(`git ${args.join(" ")}: ${String(result.stderr || result.stdout).trim()}`);
    return result.stdout;
  };
  const git = (args, input) => call(args, input, "utf8").trim();
  git.bytes = (args) => call(args, undefined, "buffer");
  return git;
}

const sha256 = (text) => crypto.createHash("sha256").update(text).digest("hex");
const manifestText = (manifest) => `${JSON.stringify(manifest, null, 2)}\n`;

/** The built manifest, checked against the built pack; `commit` from an earlier run is dropped. */
function readBuilt(dir) {
  const pack = fs.readFileSync(path.join(dir, "pack.json"));
  const built = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
  const manifest = { version: built.version, bytes: built.bytes, sha256: built.sha256 };
  if (!Number.isInteger(manifest.version)) throw new Error("manifest.json: no version");
  if (manifest.bytes !== pack.length || manifest.sha256 !== sha256(pack)) {
    throw new Error("manifest.json does not describe pack.json: run node scripts/build-icon-pack.js again");
  }
  return { manifest, icons: JSON.parse(pack.toString("utf8")).icons.length };
}

/** A tree from blobs: entries {name, mode, type, sha}. */
function mktree(git, entries) {
  const lines = entries
    .slice()
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .map((entry) => `${entry.mode} ${entry.type} ${entry.sha}\t${entry.name}`);
  return git(["mktree"], lines.length ? `${lines.join("\n")}\n` : "");
}

/** Blobs are stored as `git add` would (line endings normalised by the repository's settings). */
function blobOf(git, file, repoPath) {
  return git(["hash-object", "-w", `--path=${repoPath}`, file]);
}

function blobOfText(git, text, repoPath) {
  return git(["hash-object", "-w", "--stdin", `--path=${repoPath}`], text);
}

function packTree(git, dir, manifestBlob) {
  const entries = TOP_FILES.filter((name) => fs.existsSync(path.join(dir, name))).map((name) => ({ name, mode: "100644", type: "blob", sha: blobOf(git, path.join(dir, name), name) }));
  if (!entries.some((entry) => entry.name === "pack.json")) throw new Error("no pack.json");
  const customDir = path.join(dir, CUSTOM);
  if (fs.existsSync(customDir)) {
    const files = fs.readdirSync(customDir).filter((name) => fs.statSync(path.join(customDir, name)).isFile());
    const custom = files.map((name) => ({ name, mode: "100644", type: "blob", sha: blobOf(git, path.join(customDir, name), `${CUSTOM}/${name}`) }));
    if (custom.length) entries.push({ name: CUSTOM, mode: "040000", type: "tree", sha: mktree(git, custom) });
  }
  entries.push({ name: "manifest.json", mode: "100644", type: "blob", sha: manifestBlob });
  return entries;
}

/** Makes commits A and B on top of `parent`; writes B's manifest back into the folder. Returns both. */
function publish({ git, dir, parent, message }) {
  const { manifest, icons } = readBuilt(dir);
  const parentCommit = git(["rev-parse", "--verify", `${parent}^{commit}`]);
  let published = null;
  try {
    published = JSON.parse(git(["show", `${parentCommit}:manifest.json`]));
  } catch {
    published = null;
  }
  if (published && typeof published.version === "number" && published.version >= manifest.version) {
    throw new Error(`${parent} already has version ${published.version}; this build is ${manifest.version}`);
  }

  const entries = packTree(git, dir, blobOfText(git, manifestText(manifest), "manifest.json"));
  const subject = `Icon pack ${manifest.version} (${icons} icons)`;
  const packCommit = git(["commit-tree", mktree(git, entries), "-p", parentCommit, "-m", subject, ...(message ? ["-m", message] : [])]);

  const pinned = { ...manifest, commit: packCommit };
  const pinnedBlob = blobOfText(git, manifestText(pinned), "manifest.json");
  const pinnedEntries = entries.map((entry) => (entry.name === "manifest.json" ? { ...entry, sha: pinnedBlob } : entry));
  const tip = git(["commit-tree", mktree(git, pinnedEntries), "-p", packCommit, "-m", `Icon pack ${manifest.version}: manifest names commit ${packCommit.slice(0, 7)}`]);

  // What the CDN will serve from A is the pack the manifest describes.
  const packAtA = git.bytes(["cat-file", "blob", `${packCommit}:pack.json`]);
  if (packAtA.length !== manifest.bytes || sha256(packAtA) !== manifest.sha256) throw new Error("pack.json in the new commit does not match the manifest");

  fs.writeFileSync(path.join(dir, "manifest.json"), manifestText(pinned));
  return { packCommit, tip, manifest: pinned };
}

function args(argv) {
  const options = { dir: path.join(__dirname, "..", "icon-pack"), parent: `origin/${BRANCH}`, message: "" };
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, value] = [argv[i], argv[i + 1]];
    if (value === undefined) throw new Error(`${flag} needs a value`);
    if (flag === "--dir") options.dir = path.resolve(value);
    else if (flag === "--parent") options.parent = value;
    else if (flag === "--message") options.message = value;
    else throw new Error(`unknown option ${flag}`);
  }
  return options;
}

function main() {
  const options = args(process.argv.slice(2));
  const root = path.join(__dirname, "..");
  const git = gitRunner(root);
  const { packCommit, tip, manifest } = publish({ git, ...options });
  console.log(`A ${packCommit}  pack.json, custom/, manifest without commit`);
  console.log(`B ${tip}  manifest.json with commit ${packCommit.slice(0, 7)} (version ${manifest.version}, ${manifest.bytes} bytes)`);
  console.log("");
  console.log("Nothing is pushed. To publish:");
  console.log(`  git push origin ${tip}:refs/heads/${BRANCH}`);
  console.log("The app reads the manifest from GitHub (new within 5 minutes) and the pinned pack, which needs no purge.");
  console.log("For app versions 2.36.1 and older, which read both from jsDelivr's branch copy, purge:");
  console.log(`  ${PURGE}@${BRANCH}/manifest.json`);
  console.log(`  ${PURGE}@${BRANCH}/pack.json`);
  console.log("Check:");
  console.log(`  ${RAW}/${BRANCH}/manifest.json  should name commit ${packCommit}`);
  console.log(`  ${REPO_CDN}@${packCommit}/pack.json`);
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

module.exports = { publish, gitRunner, readBuilt };

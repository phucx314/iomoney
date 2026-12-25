// scripts/publish-icon-pack.js in a throwaway git repository: two commits on top of the branch, the
// second's manifest naming the first, which holds exactly the built pack. Made-up icons; nothing pushed.
const { test } = require("node:test");
const assert = require("assert");
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawnSync } = require("child_process");
const { publish, gitRunner } = require("../scripts/publish-icon-pack");

const sha = (text) => crypto.createHash("sha256").update(text).digest("hex");

function repo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "iomoney-publish-"));
  const env = { ...process.env, GIT_AUTHOR_NAME: "Test", GIT_AUTHOR_EMAIL: "test@example.invalid", GIT_COMMITTER_NAME: "Test", GIT_COMMITTER_EMAIL: "test@example.invalid", GIT_CONFIG_GLOBAL: path.join(root, "no-global"), GIT_CONFIG_NOSYSTEM: "1" };
  Object.assign(process.env, env);
  const run = (args, cwd = root) => {
    const result = spawnSync("git", args, { cwd, encoding: "utf8" });
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  run(["init", "-q", "-b", "icon-pack"]);
  return { root, run, git: gitRunner(root) };
}

function build(dir, version, slugs) {
  fs.mkdirSync(path.join(dir, "custom"), { recursive: true });
  const pack = JSON.stringify({ version, generatedAt: "2030-01-01T00:00:00.000Z", icons: slugs.map((slug) => ({ slug, title: slug, hex: "112233", path: "M0 0h24v24H0z", aliases: [], domains: [] })) });
  fs.writeFileSync(path.join(dir, "pack.json"), pack);
  fs.writeFileSync(path.join(dir, "manifest.json"), `${JSON.stringify({ version, bytes: pack.length, sha256: sha(pack) }, null, 2)}\n`);
  fs.writeFileSync(path.join(dir, "LICENSE-simple-icons.md"), "licence\n");
  fs.writeFileSync(path.join(dir, "custom", "streamy.svg"), '<svg viewBox="0 0 24 24"><path d="M0 0h24v24H0z"/></svg>\n');
  fs.writeFileSync(path.join(dir, "custom", "streamy.json"), '{"title":"Streamy","hex":"112233"}\n');
  fs.writeFileSync(path.join(dir, "stray.txt"), "not part of a pack\n");
  return pack;
}

test("two commits: A holds the pack, B's manifest names A; the branch is not moved", () => {
  const { root, run, git } = repo();
  try {
    const dir = path.join(root, "built");
    fs.mkdirSync(dir);
    // What is published now.
    build(dir, 100, ["oldone"]);
    fs.copyFileSync(path.join(dir, "pack.json"), path.join(root, "pack.json"));
    fs.copyFileSync(path.join(dir, "manifest.json"), path.join(root, "manifest.json"));
    run(["add", "pack.json", "manifest.json"]);
    run(["commit", "-q", "-m", "Icon pack 100"]);
    const before = run(["rev-parse", "icon-pack"]);

    const pack = build(dir, 200, ["oldone", "streamy"]);
    const { packCommit, tip, manifest } = publish({ git, dir, parent: "icon-pack", message: "Adds Streamy." });

    assert.equal(run(["rev-parse", "icon-pack"]), before);
    assert.equal(run(["rev-parse", `${packCommit}^`]), before);
    assert.equal(run(["rev-parse", `${tip}^`]), packCommit);
    assert.match(packCommit, /^[0-9a-f]{40}$/);

    assert.equal(run(["show", `${packCommit}:pack.json`]), pack);
    const inA = JSON.parse(run(["show", `${packCommit}:manifest.json`]));
    assert.deepEqual(inA, { version: 200, bytes: pack.length, sha256: sha(pack) });
    const inB = JSON.parse(run(["show", `${tip}:manifest.json`]));
    assert.deepEqual(inB, { ...inA, commit: packCommit });
    assert.deepEqual(manifest, inB);
    // pack.json stays at the root of B for older app versions; the stray file stays out.
    assert.equal(run(["show", `${tip}:pack.json`]), pack);
    assert.deepEqual(run(["ls-tree", "-r", "--name-only", tip]).split("\n"), ["LICENSE-simple-icons.md", "custom/streamy.json", "custom/streamy.svg", "manifest.json", "pack.json"]);
    assert.match(run(["log", "-1", "--format=%B", packCommit]), /Icon pack 200 \(2 icons\)\s+Adds Streamy\./);
    // The folder's manifest is now the published one.
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8")), inB);
    // Running again from that folder drops the old commit field and still matches.
    const again = publish({ git, dir, parent: "icon-pack" });
    assert.equal(JSON.parse(run(["show", `${again.packCommit}:manifest.json`])).commit, undefined);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("refused: a manifest that does not describe the pack, or a version not newer than the branch's", () => {
  const { root, run, git } = repo();
  try {
    const dir = path.join(root, "built");
    fs.mkdirSync(dir);
    build(dir, 300, ["oldone"]);
    fs.copyFileSync(path.join(dir, "manifest.json"), path.join(root, "manifest.json"));
    run(["add", "manifest.json"]);
    run(["commit", "-q", "-m", "Icon pack 300"]);
    assert.throws(() => publish({ git, dir, parent: "icon-pack" }), /already has version 300/);
    build(dir, 400, ["oldone"]);
    fs.writeFileSync(path.join(dir, "pack.json"), "{}");
    assert.throws(() => publish({ git, dir, parent: "icon-pack" }), /does not describe pack.json/);
    assert.equal(run(["rev-list", "--count", "--all"]), "1");
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

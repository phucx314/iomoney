// The icon pack check: manifest first, the whole pack only when newer, checked by size and SHA-256;
// a missing pack (404) is quiet, a broken one keeps the old. Fake downloads and storage; no network.
const { test } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const crypto = require("crypto");
const sync = require(path.join(BUILD, "application/iconPackSync.js"));
const b = require(path.join(BUILD, "domain/brandIcons.js"));

const packText = (version) => JSON.stringify({ version, generatedAt: "2030-01-01T00:00:00.000Z", icons: [{ slug: "streamy", title: "Streamy", hex: "112233", path: "M0 0h24v24H0z", aliases: [], domains: [] }] });
const manifestFor = (text, version) => JSON.stringify({ version, bytes: text.length, sha256: crypto.createHash("sha256").update(text).digest("hex") });

function fake(files) {
  const state = { saved: null, meta: null, gets: [] };
  const deps = {
    get: async (url) => {
      state.gets.push(url);
      if (files.offline) throw new TypeError("Network request failed");
      const file = files[url];
      return file === undefined ? { status: 404, text: "" } : { status: 200, text: file };
    },
    savePack: async (text) => {
      state.saved = text;
    },
    getMeta: async () => state.meta,
    setMeta: async (meta) => {
      state.meta = meta;
    }
  };
  return { deps, state };
}
const yes = { manifest: async () => true, pack: async () => true };
const now = new Date("2030-01-02T00:00:00.000Z");

test("not published yet (404): no pack, quietly, and the check time is kept", async () => {
  const { deps, state } = fake({});
  const result = await sync.checkIconPack(deps, yes, now);
  assert.equal(result.kind, "none");
  assert.deepEqual(state.gets, [b.ICON_PACK_MANIFEST_URL]);
  assert.equal(state.meta.checkedAt, now.toISOString());
});

test("a newer pack is downloaded whole, checked and kept; the same version is not downloaded again", async () => {
  const text = packText(5);
  const { deps, state } = fake({ [b.ICON_PACK_MANIFEST_URL]: manifestFor(text, 5), [b.ICON_PACK_URL]: text });
  const first = await sync.checkIconPack(deps, yes, now);
  assert.equal(first.kind, "updated");
  assert.deepEqual(first.pack.icons.map((i) => i.slug), ["streamy"]);
  assert.equal(state.saved, text);
  assert.deepEqual([state.meta.version, state.meta.bytes], [5, text.length]);
  const second = await sync.checkIconPack(deps, yes, now);
  assert.equal(second.kind, "current");
  assert.deepEqual(state.gets, [b.ICON_PACK_MANIFEST_URL, b.ICON_PACK_URL, b.ICON_PACK_MANIFEST_URL]);
});

test("a pack that does not match its manifest, or is not a pack, keeps the old one", async () => {
  const text = packText(6);
  const tampered = text.replace("Streamy", "Streamz");
  const { deps, state } = fake({ [b.ICON_PACK_MANIFEST_URL]: manifestFor(text, 6), [b.ICON_PACK_URL]: tampered });
  state.meta = { version: 5, bytes: 10, checkedAt: "2030-01-01T00:00:00.000Z" };
  const result = await sync.checkIconPack(deps, yes, now);
  assert.equal(result.kind, "failed");
  assert.equal(state.saved, null);
  assert.equal(state.meta.version, 5);
  const broken = fake({ [b.ICON_PACK_MANIFEST_URL]: "{not json" });
  assert.equal((await sync.checkIconPack(broken.deps, yes, now)).kind, "failed");
});

test("the policy says no: the manifest is not read, or the pack is not downloaded", async () => {
  const text = packText(7);
  const { deps, state } = fake({ [b.ICON_PACK_MANIFEST_URL]: manifestFor(text, 7), [b.ICON_PACK_URL]: text });
  assert.equal((await sync.checkIconPack(deps, { manifest: async () => false, pack: async () => true }, now)).kind, "skipped");
  assert.deepEqual(state.gets, []);
  let askedBytes = null;
  const declined = await sync.checkIconPack(deps, { manifest: async () => true, pack: async (bytes) => ((askedBytes = bytes), false) }, now);
  assert.equal(declined.kind, "skipped");
  assert.equal(askedBytes, text.length);
  assert.deepEqual(state.gets, [b.ICON_PACK_MANIFEST_URL]);
  assert.equal(state.saved, null);
});

test("offline: failed, nothing changes", async () => {
  const { deps, state } = fake({ offline: true });
  assert.equal((await sync.checkIconPack(deps, yes, now)).kind, "failed");
  assert.equal(state.meta, null);
});

test("automatic checks once a day", () => {
  assert.equal(sync.packCheckDue(null, now), true);
  assert.equal(sync.packCheckDue({ version: 1, bytes: 1, checkedAt: "2030-01-01T12:00:00.000Z" }, now), false);
  assert.equal(sync.packCheckDue({ version: 1, bytes: 1, checkedAt: "2030-01-01T00:00:00.000Z" }, now), true);
  assert.equal(sync.packCheckDue({ version: 1, bytes: 1, checkedAt: "2030-01-03T00:00:00.000Z" }, now), true);
});

test("the real GET skips the phone's HTTP cache: same URL, only a no-cache header", async () => {
  require("./support/harness");
  const store = require(path.join(BUILD, "data/iconPackStore.js"));
  const calls = [];
  const realFetch = global.fetch;
  global.fetch = async (url, init) => {
    calls.push({ url, init });
    return { status: 200, text: async () => "{}" };
  };
  try {
    assert.deepEqual(await store.packDeps.get(b.ICON_PACK_MANIFEST_URL), { status: 200, text: "{}" });
  } finally {
    global.fetch = realFetch;
  }
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, b.ICON_PACK_MANIFEST_URL);
  assert.deepEqual(calls[0].init, { headers: { "Cache-Control": "no-cache" } });
  assert.equal(calls[0].init.cache, undefined);
});

const COMMIT_A = "0123456789abcdef0123456789abcdef01234567";
const manifestJson = (extra) => JSON.stringify({ version: 9, bytes: 10, sha256: "a".repeat(64), ...extra });

test("a manifest may name the commit of its pack; old fields alone still read", () => {
  assert.deepEqual(b.parseManifest(manifestJson({})), { version: 9, bytes: 10, sha256: "a".repeat(64) });
  assert.equal(b.parseManifest(manifestJson({ commit: COMMIT_A })).commit, COMMIT_A);
  assert.equal(b.parseManifest(manifestJson({ commit: "0123abc" })).commit, "0123abc");
  // Other unknown fields are ignored, as before.
  assert.equal(b.parseManifest(manifestJson({ note: "x" })).version, 9);
});

test("a commit that is not a plain hash makes the manifest unreadable: nothing of it gets into a URL", () => {
  for (const commit of ["", "0123ab", "0123456789ABCDEF", "a".repeat(41), "icon-pack", "0123abc/../x", "0123abc?x=1", " 0123abc", 1234567, null]) {
    assert.equal(b.parseManifest(manifestJson({ commit })), null, String(commit));
  }
});

test("the manifest comes straight from GitHub; the pack from jsDelivr", () => {
  assert.equal(b.ICON_PACK_MANIFEST_URL, "https://raw.githubusercontent.com/phucx314/iomoney/icon-pack/manifest.json");
  assert.equal(b.ICON_PACK_URL, "https://cdn.jsdelivr.net/gh/phucx314/iomoney@icon-pack/pack.json");
});

test("the pack is downloaded from the manifest's commit, or from the branch when it names none", () => {
  const plain = b.parseManifest(manifestJson({}));
  assert.equal(b.packUrl(plain), b.ICON_PACK_URL);
  assert.equal(b.packUrl({ ...plain, commit: COMMIT_A }), `https://cdn.jsdelivr.net/gh/phucx314/iomoney@${COMMIT_A}/pack.json`);
});

test("a pinned manifest: the pack comes from that commit and is checked as before", async () => {
  const text = packText(11);
  const pinnedUrl = `https://cdn.jsdelivr.net/gh/phucx314/iomoney@${COMMIT_A}/pack.json`;
  const manifest = JSON.stringify({ ...JSON.parse(manifestFor(text, 11)), commit: COMMIT_A });
  // The branch's pack.json is another commit's: never read.
  const { deps, state } = fake({ [b.ICON_PACK_MANIFEST_URL]: manifest, [pinnedUrl]: text, [b.ICON_PACK_URL]: packText(10) });
  const result = await sync.checkIconPack(deps, yes, now);
  assert.equal(result.kind, "updated");
  assert.deepEqual(state.gets, [b.ICON_PACK_MANIFEST_URL, pinnedUrl]);
  assert.equal(state.saved, text);
  // A commit whose pack is not the one described still fails and keeps the old pack.
  const wrong = fake({ [b.ICON_PACK_MANIFEST_URL]: manifest, [pinnedUrl]: packText(10) });
  assert.equal((await sync.checkIconPack(wrong.deps, yes, now)).kind, "failed");
  assert.equal(wrong.state.saved, null);
});

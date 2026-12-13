// Subscription icons: pack parsing and checks, SHA-256, and picking a plan's icon by name or link.
// Made-up icons and data; no network.
const { test } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const crypto = require("crypto");
const b = require(path.join(BUILD, "domain/brandIcons.js"));
const { sha256Hex } = require(path.join(BUILD, "domain/sha256.js"));

const icon = (slug, title, extra = {}) => ({ slug, title, hex: "112233", path: "M0 0h24v24H0z", aliases: [], domains: [], ...extra });
const ICONS = [
  icon("streamy", "Streamy", { domains: ["streamy.example"] }),
  icon("streamymusic", "Streamy Music", { domains: ["music.streamy.example"] }),
  icon("cloudbox", "CloudBox", { aliases: ["CloudBox One"], domains: ["cloudbox.example", "cloudbox.example/plans"] }),
  icon("x", "X", { aliases: ["Twitter"] }),
  icon("max", "Max")
];

test("SHA-256: standard values and the same as node's on longer text", () => {
  assert.equal(sha256Hex(""), "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  assert.equal(sha256Hex("abc"), "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  const long = "Made-up pack text 0123456789 ".repeat(5000) + "Tiếng Việt";
  assert.equal(sha256Hex(long), crypto.createHash("sha256").update(long, "utf8").digest("hex"));
});

test("a pack is read with its good icons only; anything else is not a pack", () => {
  const text = JSON.stringify({
    version: 7,
    generatedAt: "2030-01-01T00:00:00.000Z",
    icons: [
      icon("good", "Good"),
      icon("Bad Slug", "Bad"),
      icon("badhex", "Bad", { hex: "red" }),
      icon("badpath", "Bad", { path: "M0 0<script>" }),
      { slug: "notitle", hex: "112233", path: "M0 0z" }
    ]
  });
  const pack = b.parsePack(text);
  assert.deepEqual([pack.version, pack.icons.map((i) => i.slug)], [7, ["good"]]);
  assert.equal(b.parsePack("not json"), null);
  assert.equal(b.parsePack(JSON.stringify({ version: 1, icons: [] })), null);
  assert.equal(b.parsePack(JSON.stringify({ icons: [icon("a", "A")] })), null);
  assert.equal(b.parsePack("<html>404</html>"), null);
});

test("manifest: version, bytes and a sha256; the pack must match both", () => {
  const text = JSON.stringify({ version: 2, generatedAt: "", icons: [icon("good", "Good")] });
  const manifest = { version: 2, bytes: text.length, sha256: crypto.createHash("sha256").update(text).digest("hex") };
  assert.deepEqual(b.parseManifest(JSON.stringify(manifest)), manifest);
  assert.equal(b.parseManifest(JSON.stringify({ ...manifest, sha256: "short" })), null);
  assert.equal(b.parseManifest("Not Found"), null);
  assert.equal(b.packMatches(text, manifest), true);
  assert.equal(b.packMatches(text + " ", manifest), false);
  assert.equal(b.packMatches(text.replace("Good", "Gooe"), manifest), false);
});

test("matching by name: whole words, the longest wins; short titles only as the whole name", () => {
  assert.equal(b.matchBrandIcon("Streamy Premium", "", ICONS).slug, "streamy");
  assert.equal(b.matchBrandIcon("Streamy Music Family", "", ICONS).slug, "streamymusic");
  assert.equal(b.matchBrandIcon("cloudbox one 2TB", "", ICONS).slug, "cloudbox");
  assert.equal(b.matchBrandIcon("X", "", ICONS).slug, "x");
  assert.equal(b.matchBrandIcon("Twitter Blue", "", ICONS).slug, "x");
  assert.equal(b.matchBrandIcon("Xe buýt", "", ICONS), null);
  assert.equal(b.matchBrandIcon("Maximum gym", "", ICONS), null);
  assert.equal(b.matchBrandIcon("Gói Max", "", ICONS).slug, "max");
  assert.equal(b.matchBrandIcon("Học tiếng Anh", "", ICONS), null);
});

test("matching by the manage link's domain when the name says nothing", () => {
  assert.equal(b.matchBrandIcon("Family plan", "https://www.streamy.example/account", ICONS).slug, "streamy");
  assert.equal(b.matchBrandIcon("Family plan", "https://music.streamy.example/", ICONS).slug, "streamymusic");
  assert.equal(b.matchBrandIcon("Storage", "https://cloudbox.example/plans/2tb", ICONS).slug, "cloudbox");
  assert.equal(b.matchBrandIcon("Storage", "https://notstreamy.example/", ICONS), null);
  assert.equal(b.matchBrandIcon("Storage", "", ICONS), null);
});

test("a plan's icon: chosen, letters, or matched; the pack's icons win over the bundled ones", () => {
  assert.equal(b.iconForPlan({ name: "Streamy", iconSlug: "cloudbox" }, ICONS).slug, "cloudbox");
  assert.equal(b.iconForPlan({ name: "Streamy", iconSlug: b.ICON_MONOGRAM }, ICONS), null);
  assert.equal(b.iconForPlan({ name: "Streamy", iconSlug: "" }, ICONS).slug, "streamy");
  // A chosen icon the pack no longer has falls back to matching.
  assert.equal(b.iconForPlan({ name: "Streamy", iconSlug: "gone" }, ICONS).slug, "streamy");
  const merged = b.mergeIcons([icon("streamy", "Old"), icon("solo", "Solo")], [icon("streamy", "New")]);
  assert.deepEqual(merged.map((i) => `${i.slug}:${i.title}`), ["streamy:New", "solo:Solo"]);
  assert.equal(b.mergeIcons(ICONS, null), ICONS);
  assert.equal(b.monogramLetters("Học tiếng Anh"), "HT");
  assert.equal(b.monogramLetters("gym"), "GY");
});

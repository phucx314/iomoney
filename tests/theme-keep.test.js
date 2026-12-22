// Reward themes kept up: which themes are always open, which badge opens each, the 30-day keep-it
// window with its 7-day warning, opening again after one completion, the theme in use falling back,
// and a backup restored giving the same answer. All data here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const rw = require(path.join(BUILD, "domain/rewards.js"));
const repo = require(path.join(BUILD, "data/challengeRepository.js"));
const database = require(path.join(BUILD, "data/database.js")).database;
async function test(name, fn) {
  return nodeTest(name, async () => {
    await fn();
  });
}

// Every theme file: its id and the badge it asks for (none: always open).
const themeDir = path.join(__dirname, "..", "src", "theme", "themes");
const themes = fs.readdirSync(themeDir).map((name) => {
  const text = fs.readFileSync(path.join(themeDir, name), "utf8");
  const id = text.match(/^\s+id: "([^"]+)"/m)[1];
  const unlock = text.match(/unlockedBy: \{ kind: "(\w+)", tier: "(\w+)" \}/);
  return unlock ? { id, unlockedBy: { kind: unlock[1], tier: unlock[2] } } : { id };
});
const byId = (id) => themes.find((theme) => theme.id === id);
const done = (kind, day) => ({ kind, day });
const badge = (kind, tier, day) => ({ id: rw.badgeRewardId(kind, tier), day });

(async () => {
  await test("always open: the default, Jungle and the event themes; every other theme is a reward", () => {
    const open = themes.filter((theme) => !theme.unlockedBy).map((theme) => theme.id).sort();
    assert.deepEqual(open, ["christmas", "classic", "jungle", "tet2027"]);
    for (const theme of themes) {
      const access = rw.themeAccess(theme, [], [], "2027-01-10");
      assert.equal(access.state, theme.unlockedBy ? "locked" : "open", theme.id);
    }
  });

  await test("which badge opens which theme", () => {
    const map = Object.fromEntries(themes.filter((theme) => theme.unlockedBy).map((theme) => [theme.id, `${theme.unlockedBy.kind}:${theme.unlockedBy.tier}`]));
    assert.deepEqual(map, {
      autumn: "cut_down:silver",
      beach: "cap:bronze",
      cosmos: "streak:bronze",
      cottoncandy: "cut_down:bronze",
      desert: "no_spend:bronze",
      lanterns: "streak:silver",
      luxury: "any:gold",
      vault: "cap:silver",
      zen: "no_spend:silver"
    });
    // Noir & Gold: any gold badge, of any kind.
    const gold = rw.earnedRewards({ streak: 5 }, [byId("luxury"), byId("beach")]);
    assert.ok(gold.includes("theme:luxury") && !gold.includes("theme:beach"));
    assert.equal(rw.themeAccess(byId("luxury"), [], [badge("cut_down", "gold", "2027-01-01")], "2027-01-02").state, "unlocked");
    assert.equal(rw.themeAccess(byId("luxury"), [], [badge("cut_down", "silver", "2027-01-01")], "2027-01-02").state, "locked");
  });

  await test("kept for 30 days from the badge or the latest completion of its kind; warned from 7 days before", () => {
    const beach = byId("beach");
    const rewards = [badge("cap", "bronze", "2027-01-01")];
    const completions = [done("cap", "2027-01-01")];
    assert.deepEqual(rw.themeAccess(beach, completions, rewards, "2027-01-01"), { state: "unlocked", until: "2027-01-31", daysLeft: 30, atRisk: false });
    assert.equal(rw.themeAccess(beach, completions, rewards, "2027-01-23").atRisk, false);
    assert.deepEqual(rw.themeAccess(beach, completions, rewards, "2027-01-24"), { state: "unlocked", until: "2027-01-31", daysLeft: 7, atRisk: true });
    assert.equal(rw.themeAccess(beach, completions, rewards, "2027-01-30").daysLeft, 1);
    // Day 30 after it: locked again.
    assert.deepEqual(rw.themeAccess(beach, completions, rewards, "2027-01-31"), { state: "relocked", since: "2027-01-31" });
    // Another kind does not keep it; the same kind does, and the clock starts again.
    assert.equal(rw.themeAccess(beach, [...completions, done("streak", "2027-01-20")], rewards, "2027-01-31").state, "relocked");
    assert.deepEqual(rw.themeAccess(beach, [...completions, done("cap", "2027-01-20")], rewards, "2027-01-31"), { state: "unlocked", until: "2027-02-19", daysLeft: 19, atRisk: false });
    // Noir & Gold: any completion keeps it.
    const luxury = byId("luxury");
    assert.equal(rw.themeAccess(luxury, [done("no_spend", "2027-02-10")], [badge("cap", "gold", "2027-01-01")], "2027-03-01").state, "unlocked");
    assert.equal(rw.themeAccess(luxury, [], [badge("cap", "gold", "2027-01-01")], "2027-03-01").state, "relocked");
  });

  await test("locked again: the badge stays; one more completion of its kind opens it again", () => {
    const vault = byId("vault");
    const rewards = [badge("cap", "bronze", "2026-10-01"), badge("cap", "silver", "2026-10-20")];
    const before = [done("cap", "2026-10-01"), done("cap", "2026-10-10"), done("cap", "2026-10-20")];
    assert.equal(rw.themeAccess(vault, before, rewards, "2027-01-05").state, "relocked");
    // The badge itself is never taken back.
    assert.equal(rw.isThemeEarned(vault, new Set(rewards.map((item) => item.id))), true);
    // Three are not needed again: one does it.
    const after = [...before, done("cap", "2027-01-05")];
    assert.equal(rw.themeAccess(vault, after, rewards, "2027-01-05").state, "unlocked");
    // Both cap themes (bronze and silver) come back with it; a theme of another kind does not.
    assert.deepEqual(rw.reopenedThemes([vault, byId("beach"), byId("zen")], before, after, rewards, "2027-01-05"), ["vault", "beach"]);
    // A theme never earned is not "reopened".
    assert.ok(!rw.reopenedThemes([byId("zen")], before, after, rewards, "2027-01-05").includes("zen"));
  });

  await test("the theme in use: kept while it can be picked, otherwise the default; an unknown theme is left alone", () => {
    const access = { beach: { state: "relocked", since: "2027-01-31" }, vault: { state: "unlocked", until: "2027-02-01", daysLeft: 3, atRisk: true }, classic: { state: "open" } };
    assert.equal(rw.themeToUse("beach", access), "classic");
    assert.equal(rw.themeToUse("vault", access), "vault");
    assert.equal(rw.themeToUse("classic", access), "classic");
    assert.equal(rw.themeToUse("desert", { desert: { state: "locked" } }), "classic");
    assert.equal(rw.themeToUse("retired-theme", access), "retired-theme");
    assert.equal(rw.themeToUse("beach", null), "beach");
  });

  await test("a completion's day: when it was completed (on the phone's clock), else its last day", () => {
    const noon = new Date(2027, 0, 9, 12).toISOString();
    assert.deepEqual(
      rw.completionsOf([
        { kind: "cap", status: "completed", finishedAt: noon, endDate: "2027-01-08" },
        { kind: "streak", status: "completed", finishedAt: null, endDate: "2027-01-03" },
        { kind: "no_spend", status: "failed", finishedAt: noon, endDate: "2027-01-08" }
      ]),
      [done("cap", "2027-01-09"), done("streak", "2027-01-03")]
    );
  });

  // --- In the database: from what is stored, the same after a restore ------------------------

  h.freshDb();
  await db.initDb();
  const conn = await database();
  const at = (key) => {
    const [y, m, d] = key.split("-").map(Number);
    return new Date(y, m - 1, d, 12).toISOString();
  };
  const addCompleted = (uid, kind, endKey) =>
    h
      .raw()
      .prepare(
        `INSERT INTO challenges (uid, kind, category, target, baseline, start_date, end_date, status, result, finished_at, created_at, updated_at, deleted_at)
         VALUES (?, ?, '', 7, 0, ?, ?, 'completed', 7, ?, ?, ?, NULL)`
      )
      .run(uid, kind, endKey, endKey, at(endKey), at(endKey), at(endKey));
  const addReward = (id, key) => h.raw().prepare("INSERT INTO rewards_unlocked (reward_id, challenge_uid, unlocked_at) VALUES (?, '', ?)").run(id, at(key));

  await test("the board says which themes can be picked; a backup restored says the same, and never brings one back", async () => {
    addCompleted("chl-test-1", "cap", "2026-11-01");
    addReward("badge:cap:bronze", "2026-11-01");
    addCompleted("chl-test-2", "streak", "2026-12-20");
    addReward("badge:streak:bronze", "2026-12-20");
    const board = await repo.evaluateChallenges(themes, "2027-01-05");
    assert.equal(board.access.beach.state, "relocked");
    assert.equal(board.access.cosmos.state, "unlocked");
    assert.equal(board.access.classic.state, "open");
    assert.equal(board.access.desert.state, "locked");
    // The cap badge stays, and its theme is stored as earned without a celebration (not kept up).
    assert.ok(board.unlocked.includes("theme:beach"));
    assert.ok(!board.justUnlocked.includes("theme:beach"));
    assert.ok(board.justUnlocked.includes("theme:cosmos"));

    const challenges = await repo.allChallengesForExport();
    const rewards = await repo.allRewardsForExport();
    h.freshDb();
    await db.initDb();
    const fresh = await database();
    await fresh.withTransactionAsync(() => repo.importChallengesInside(fresh, challenges, rewards, true));
    const back = await repo.evaluateChallenges(themes, "2027-01-05");
    assert.deepEqual(back.access, board.access);
    assert.deepEqual(back.justReopened, []);
  });

  await test("one new completion opens a theme again (Unlocked again)", async () => {
    h.raw()
      .prepare(
        `INSERT INTO challenges (uid, kind, category, target, baseline, start_date, end_date, status, result, finished_at, created_at, updated_at, deleted_at)
         VALUES ('chl-test-3', 'no_spend', '', 1, 0, '2027-01-01', '2027-01-07', 'active', NULL, NULL, ?, ?, NULL)`
      )
      .run(at("2027-01-01"), at("2027-01-01"));
    // A cap one, done today: Summer Beach comes back.
    h.raw()
      .prepare(
        `INSERT INTO challenges (uid, kind, category, target, baseline, start_date, end_date, status, result, finished_at, created_at, updated_at, deleted_at)
         VALUES ('chl-test-4', 'cap', '', 1000000, 0, '2026-12-29', '2027-01-04', 'active', NULL, NULL, ?, ?, NULL)`
      )
      .run(at("2026-12-29"), at("2026-12-29"));
    const board = await repo.evaluateChallenges(themes, "2027-01-05");
    assert.ok(board.justCompleted.some((item) => item.uid === "chl-test-4"));
    assert.deepEqual(board.justReopened, ["beach"]);
    assert.equal(board.access.beach.state, "unlocked");
    // Already open: not again the next time.
    assert.deepEqual((await repo.evaluateChallenges(themes, "2027-01-05")).justReopened, []);
    void conn;
  });
})();

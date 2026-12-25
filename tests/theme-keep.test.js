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
const ev = require(path.join(BUILD, "domain/themeEvents.js"));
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
  await test("always open: only the default and Jungle; event themes by date, every other theme a reward", () => {
    // A day outside every event window, with nothing earned.
    const open = themes.filter((theme) => rw.themeAccess(theme, [], [], "2027-05-10").state === "open").map((theme) => theme.id).sort();
    assert.deepEqual(open, ["classic", "jungle"]);
    for (const theme of themes) {
      const state = rw.themeAccess(theme, [], [], "2027-05-10").state;
      assert.equal(state, ev.themeEvent(theme.id) ? "eventLocked" : theme.unlockedBy ? "locked" : "open", theme.id);
    }
  });

  await test("event windows: open 25 days before the event through its end, for everyone", () => {
    const christmas = ev.themeEvent("christmas");
    assert.deepEqual(ev.eventWindow(christmas, 2026), { opens: "2026-11-30", event: "2026-12-25", ends: "2026-12-26" });
    assert.deepEqual(ev.eventWindow(ev.themeEvent("tet2027"), 2027), { opens: "2027-01-12", event: "2027-02-06", ends: "2027-02-12" });
    assert.deepEqual(ev.eventWindow(ev.themeEvent("nationalday"), 2027), { opens: "2027-08-08", event: "2027-09-02", ends: "2027-09-03" });
    const at = (day) => ev.eventAccess(christmas, [], day);
    assert.deepEqual(at("2026-11-29"), { state: "eventLocked", opens: "2026-11-30", afterEvent: false });
    assert.deepEqual(at("2026-11-30"), { state: "event", until: "2026-12-26", ends: "2026-12-26", extension: 0, daysLeft: 27 });
    assert.equal(at("2026-12-26").state, "event");
    assert.deepEqual(at("2026-12-27"), { state: "eventLocked", opens: "2027-11-30", afterEvent: true });
    // Through the theme rules too, and for the theme in use.
    assert.equal(rw.themeAccess(byId("christmas"), [], [], "2026-12-01").state, "event");
    assert.equal(rw.themeToUse("christmas", { christmas: rw.themeAccess(byId("christmas"), [], [], "2026-12-27") }), "classic");
  });

  await test("each challenge completed while it is open keeps it 7 more days, at most 28", () => {
    const christmas = ev.themeEvent("christmas");
    const one = ev.eventAccess(christmas, ["2026-12-10"], "2027-01-01");
    assert.deepEqual(one, { state: "event", until: "2027-01-02", ends: "2026-12-26", extension: 7, daysLeft: 2 });
    // Completions before it opened do not count; five inside give the most, 28.
    assert.equal(ev.eventAccess(christmas, ["2026-11-29", "2026-12-01"], "2026-12-20").extension, 7);
    const many = ["2026-12-01", "2026-12-05", "2026-12-09", "2026-12-15", "2026-12-20"];
    assert.equal(ev.eventAccess(christmas, many, "2027-01-23").until, "2027-01-23");
    assert.equal(ev.eventAccess(christmas, many, "2027-01-23").extension, 28);
    // After the extension: locked until next year's window (the year rolled over).
    assert.deepEqual(ev.eventAccess(christmas, many, "2027-01-24"), { state: "eventLocked", opens: "2027-11-30", afterEvent: false });
  });

  await test("Christmas comes back every year; Tết 2027 never opens again in 2028", () => {
    const christmas = ev.themeEvent("christmas");
    assert.equal(ev.eventAccess(christmas, [], "2027-12-01").state, "event");
    assert.equal(ev.eventAccess(christmas, [], "2030-12-25").state, "event");
    const tet = ev.themeEvent("tet2027");
    assert.equal(ev.eventAccess(tet, [], "2027-01-12").state, "event");
    assert.equal(ev.eventAccess(tet, [], "2027-02-12").state, "event");
    assert.deepEqual(ev.eventAccess(tet, [], "2027-02-13"), { state: "eventLocked", opens: null, afterEvent: true });
    for (const day of ["2028-01-20", "2028-01-26", "2028-02-06"]) assert.deepEqual(ev.eventAccess(tet, [], day), { state: "eventLocked", opens: null, afterEvent: true });
    assert.deepEqual(ev.eventAccess(tet, [], "2026-12-20"), { state: "eventLocked", opens: "2027-01-12", afterEvent: false });
  });

  await test("an event for a theme that does not exist yet is ignored", () => {
    // National Day is in the table before its theme is drawn: nothing asks for it, nothing breaks.
    assert.ok(ev.themeEvent("nationalday"));
    const map = rw.themeAccessMap(themes, [], [], "2027-08-20");
    assert.deepEqual(Object.keys(map).sort(), themes.map((theme) => theme.id).sort());
    if (!themes.some((theme) => theme.id === "nationalday")) assert.equal(map.nationalday, undefined);
    else assert.equal(map.nationalday.state, "event");
    assert.equal(ev.themeEvent("no-such-theme"), null);
    assert.equal(rw.themeAccess({ id: "no-such-theme" }, [], [], "2027-08-20").state, "open");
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

// Spending challenges and their rewards: progress from the ledger, status, badges, locked reward
// themes and backups. All data here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const ch = require(path.join(BUILD, "domain/challenges.js"));
const rw = require(path.join(BUILD, "domain/rewards.js"));
const repo = require(path.join(BUILD, "data/challengeRepository.js"));
const txRepo = require(path.join(BUILD, "data/transactionsRepository.js"));
const csv = require(path.join(BUILD, "data/csv.js"));
const nativeBackup = require(path.join(BUILD, "data/nativeBackup.js"));
const database = require(path.join(BUILD, "data/database.js")).database;
async function test(name, fn) {
  return nodeTest(name, async () => {
    await fn();
  });
}

const day = (key, spend, count = spend > 0 ? 1 : 0) => ({ day: key, spend, count });
const window7 = { startDate: "2026-03-02", endDate: "2026-03-08" };
// A made-up expense on a dd/MM/yyyy date.
const expense = (note, amount, date, category = "Eating out", extra = {}) => ({
  externalId: null,
  note,
  amount: -Math.abs(amount),
  category,
  reportGroup: "expense",
  debtId: null,
  account: "Cash",
  currency: "VND",
  date,
  event: "",
  excludeReport: false,
  important: false,
  ...extra
});
const noThemes = [];

(async () => {
  // --- Pure rules -----------------------------------------------------------------------------

  await test("a spending cap fails as soon as it goes over, and completes only when its window is over", () => {
    const cap = { kind: "cap", target: 500000, baseline: 0, ...window7 };
    assert.equal(ch.evaluateChallenge(cap, [day("2026-03-02", 200000)], "2026-03-04").status, "active");
    const over = ch.evaluateChallenge(cap, [day("2026-03-02", 200000), day("2026-03-04", 300001)], "2026-03-04");
    assert.deepEqual([over.status, over.spent, over.limit], ["failed", 500001, 500000]);
    // Exactly at the cap is fine; it completes the day after the last.
    assert.equal(ch.evaluateChallenge(cap, [day("2026-03-02", 500000)], "2026-03-08").status, "active");
    assert.equal(ch.evaluateChallenge(cap, [day("2026-03-02", 500000)], "2026-03-09").status, "completed");
    // Rows dated outside the window do not count.
    assert.equal(ch.evaluateChallenge(cap, [day("2026-03-01", 900000), day("2026-03-09", 900000)], "2026-03-05").spent, 0);
  });

  await test("no-spend days: only days that are over count; done early, failed when too few days are left", () => {
    const quiet = { kind: "no_spend", target: 3, baseline: 0, ...window7 };
    // Today (the 4th) has no spending yet but is not over: 2 quiet days so far.
    const early = ch.evaluateChallenge(quiet, [day("2026-03-04", 0, 1)], "2026-03-04");
    assert.deepEqual([early.status, early.days, early.goalDays], ["active", 2, 3]);
    assert.equal(ch.evaluateChallenge(quiet, [], "2026-03-05").status, "completed");
    // Spending on 4 of the first 5 days, and today too: at most 1 + 2 later days are left... still 3.
    const spentDays = ["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05"].map((key) => day(key, 10000));
    assert.equal(ch.evaluateChallenge(quiet, [...spentDays, day("2026-03-06", 5000)], "2026-03-06").status, "failed");
    assert.equal(ch.evaluateChallenge(quiet, spentDays, "2026-03-06").status, "active");
  });

  await test("cut down is judged at the end against what the days before cost", () => {
    const cut = { kind: "cut_down", target: 20, baseline: 1000000, ...window7 };
    assert.equal(ch.cutDownLimit(1000000, 20), 800000);
    // Over the goal midway: not judged yet.
    assert.equal(ch.evaluateChallenge(cut, [day("2026-03-03", 900000)], "2026-03-05").status, "active");
    assert.equal(ch.evaluateChallenge(cut, [day("2026-03-03", 900000)], "2026-03-09").status, "failed");
    assert.equal(ch.evaluateChallenge(cut, [day("2026-03-03", 800000)], "2026-03-09").status, "completed");
  });

  await test("a logging streak needs a row every day; today counts once it has one", () => {
    const streak = { kind: "streak", target: 7, baseline: 0, ...window7 };
    const logged = (keys) => keys.map((key) => day(key, 0, 1));
    const run = ["2026-03-02", "2026-03-03", "2026-03-04"];
    assert.deepEqual([ch.evaluateChallenge(streak, logged(run), "2026-03-04").status, ch.evaluateChallenge(streak, logged(run), "2026-03-04").days], ["active", 3]);
    assert.equal(ch.evaluateChallenge(streak, logged(["2026-03-02", "2026-03-04"]), "2026-03-04").status, "failed");
    const week = ["02", "03", "04", "05", "06", "07", "08"].map((d) => `2026-03-${d}`);
    assert.equal(ch.evaluateChallenge(streak, logged(week), "2026-03-08").status, "completed");
  });

  await test("suggestions come from the user's own spending: the top category, a cap at 80%, rounded", () => {
    const before = { total: 1250000, byCategory: [{ category: "Eating out", spend: 812345 }, { category: "Fuel", spend: 437655 }] };
    assert.deepEqual(ch.suggestDraft("cap", 7, before), { kind: "cap", category: "Eating out", target: 640000, days: 7 });
    assert.equal(ch.suggestDraft("cap", 7, before, "").target, 1000000);
    assert.deepEqual(ch.suggestDraft("cut_down", 30, before), { kind: "cut_down", category: "Eating out", target: 20, days: 30 });
    assert.equal(ch.suggestDraft("no_spend", 7, before).target, 2);
    assert.deepEqual(ch.suggestDraft("streak", 14, null), { kind: "streak", category: "", target: 14, days: 14 });
    assert.equal(ch.suggestDraft("cap", 7, null).target, 0);
    assert.equal(ch.draftProblem({ kind: "cut_down", category: "Gifts", target: 20, days: 7 }, 0, before), "nothing_before");
    assert.equal(ch.draftProblem({ kind: "no_spend", category: "", target: 10, days: 7 }, 0, before), "too_many_days");
    assert.equal(ch.draftProblem({ kind: "cap", category: "", target: 1, days: 7 }, 3, before), "too_many");
  });

  await test("badges: one per kind and tier, earned at 1, 3 and 5 completions", () => {
    assert.equal(rw.BADGES.length, 12);
    assert.deepEqual(rw.earnedRewards({ cap: 3, streak: 1 }, noThemes), ["badge:cap:bronze", "badge:cap:silver", "badge:streak:bronze"]);
    assert.deepEqual(rw.nextBadge("cap", 3), { tier: "gold", more: 2 });
    assert.equal(rw.nextBadge("cap", 5), null);
    // Already unlocked rewards are not new again.
    assert.deepEqual(rw.newRewards(["badge:cap:bronze", "badge:cap:silver"], new Set(["badge:cap:bronze"])), ["badge:cap:silver"]);
  });

  await test("a reward theme is locked until its badge, then stays unlocked; other themes never lock", () => {
    const dummy = { id: "test-reward", unlockedBy: { kind: "no_spend", tier: "silver" } };
    const free = { id: "test-free" };
    assert.equal(rw.isThemeLocked(free, new Set()), false);
    assert.equal(rw.isThemeLocked(dummy, new Set()), true);
    assert.equal(rw.isThemeLocked(dummy, new Set(["badge:no_spend:bronze"])), true);
    assert.equal(rw.isThemeLocked(dummy, new Set(["badge:no_spend:silver"])), false);
    // Stored as unlocked: open even if its rule were changed later.
    assert.equal(rw.isThemeLocked({ ...dummy, unlockedBy: { kind: "cap", tier: "gold" } }, new Set(["theme:test-reward"])), false);
    assert.deepEqual(rw.earnedRewards({ no_spend: 3 }, [dummy, free]), ["badge:no_spend:bronze", "badge:no_spend:silver", "theme:test-reward"]);
  });

  await test("the reward themes: each kind at bronze and silver, Noir & Gold at any gold badge", () => {
    const fs = require("fs");
    const dir = path.join(__dirname, "..", "src", "theme", "themes");
    const locked = fs
      .readdirSync(dir)
      .map((name) => fs.readFileSync(path.join(dir, name), "utf8").match(/unlockedBy: \{ kind: "(\w+)", tier: "(\w+)" \}/))
      .filter(Boolean)
      .map((m) => `${m[1]}:${m[2]}`)
      .sort();
    assert.deepEqual(locked, ["any:gold", "cap:bronze", "cap:silver", "cut_down:bronze", "cut_down:silver", "no_spend:bronze", "no_spend:silver", "streak:bronze", "streak:silver"]);
  });

  // --- In the database ------------------------------------------------------------------------

  h.freshDb();
  await db.initDb();

  await test("new tables; a cap counts only spending dated inside its window, in its category", async () => {
    const tables = h.raw().prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => row.name);
    assert.ok(tables.includes("challenges") && tables.includes("rewards_unlocked"));
    // The 7 days before 02/03: 600k eating out, 200k fuel.
    await txRepo.upsertTransaction(expense("Bún chả", 600000, "25/02/2026"));
    await txRepo.upsertTransaction(expense("Xăng", 200000, "26/02/2026", "Fuel"));
    const before = await repo.readSpendingBefore(7, "2026-03-02");
    assert.deepEqual(before, { total: 800000, byCategory: [{ category: "Eating out", spend: 600000 }, { category: "Fuel", spend: 200000 }] });

    const cap = await repo.createChallenge({ kind: "cap", category: "Eating out", target: 480000, days: 7 }, "2026-03-02");
    assert.deepEqual([cap.startDate, cap.endDate, cap.status], ["2026-03-02", "2026-03-08", "active"]);
    await txRepo.upsertTransaction(expense("Phở", 150000, "03/03/2026"));
    await txRepo.upsertTransaction(expense("Xăng", 900000, "03/03/2026", "Fuel"));
    // Income, a transfer leg and a row excluded from reports are not spending.
    await txRepo.upsertTransaction(expense("Hoàn tiền", 50000, "03/03/2026", "Eating out", { amount: 50000, reportGroup: "refund" }));
    await txRepo.upsertTransaction(expense("Không tính", 400000, "04/03/2026", "Eating out", { excludeReport: true }));
    const board = await repo.evaluateChallenges(noThemes, "2026-03-04");
    assert.deepEqual([board.progress[cap.id].status, board.progress[cap.id].spent], ["active", 150000]);
  });

  await test("going over fails at once; fixing the row brings it back; at the end it completes and earns a badge once", async () => {
    const [cap] = (await repo.listChallenges()).filter((item) => item.kind === "cap");
    await txRepo.upsertTransaction(expense("Lẩu", 400000, "05/03/2026"));
    let board = await repo.evaluateChallenges(noThemes, "2026-03-05");
    assert.equal(board.challenges.find((item) => item.id === cap.id).status, "failed");
    // A typo: it was 40k.
    const bigId = h.raw().prepare("SELECT id FROM transactions WHERE note = 'Lẩu'").get().id;
    await txRepo.upsertTransaction(expense("Lẩu", 40000, "05/03/2026"), bigId);
    board = await repo.evaluateChallenges(noThemes, "2026-03-06");
    assert.equal(board.challenges.find((item) => item.id === cap.id).status, "active");

    board = await repo.evaluateChallenges(noThemes, "2026-03-09");
    const done = board.challenges.find((item) => item.id === cap.id);
    assert.deepEqual([done.status, done.result], ["completed", 190000]);
    assert.deepEqual(board.justCompleted.map((item) => item.id), [cap.id]);
    assert.deepEqual(board.justUnlocked, ["badge:cap:bronze"]);
    // Again: nothing new to celebrate, the badge is stored once.
    board = await repo.evaluateChallenges(noThemes, "2026-03-10");
    assert.deepEqual([board.justCompleted.length, board.justUnlocked.length], [0, 0]);
    assert.equal(h.raw().prepare("SELECT COUNT(*) AS n FROM rewards_unlocked").get().n, 1);
  });

  await test("a completed challenge and its badge are never taken back by later edits", async () => {
    const [cap] = (await repo.listChallenges()).filter((item) => item.kind === "cap");
    await txRepo.upsertTransaction(expense("Tiệc", 2000000, "06/03/2026"));
    const board = await repo.evaluateChallenges(noThemes, "2026-03-11");
    assert.equal(board.challenges.find((item) => item.id === cap.id).status, "completed");
    assert.ok(board.unlocked.includes("badge:cap:bronze"));
  });

  await test("at most three run at once; a stopped one frees a place, and what was earned stays", async () => {
    const made = [];
    for (let index = 0; index < 3; index += 1) made.push(await repo.createChallenge({ kind: "streak", category: "", target: 7, days: 7 }, "2026-03-11"));
    await assert.rejects(() => repo.createChallenge({ kind: "streak", category: "", target: 7, days: 7 }, "2026-03-11"), /too_many/);
    await repo.giveUpChallenge(made[0].id);
    const stopped = (await repo.listChallenges()).find((item) => item.id === made[0].id);
    assert.equal(stopped.status, "cancelled");
    await repo.createChallenge({ kind: "no_spend", category: "", target: 2, days: 7 }, "2026-03-11");
    assert.ok((await repo.listUnlockedRewards()).includes("badge:cap:bronze"));
  });

  await test("a cut-down challenge keeps the cost of the days before as its goal", async () => {
    await assert.rejects(() => repo.createChallenge({ kind: "cut_down", category: "Gifts", target: 20, days: 7 }, "2026-03-11"), /nothing_before|too_many/);
    // Free a place first.
    for (const item of (await repo.listChallenges()).filter((row) => row.status === "active")) await repo.giveUpChallenge(item.id);
    const cut = await repo.createChallenge({ kind: "cut_down", category: "", target: 50, days: 7 }, "2026-03-11");
    // 04/03..10/03 spending: 40k + 2,000k (the excluded 400k is not counted; 03/03 is before it).
    assert.equal(cut.baseline, 2040000);
  });

  await test("backup: challenges and rewards go out and come back; a restore never removes a reward", async () => {
    const { csv: text } = await nativeBackup.buildNativeCsv();
    const parsed = csv.parseIOMoneyCsv(text);
    assert.equal(parsed.invalidRows.length, 0);
    assert.equal(parsed.challenges.length, (await repo.listChallenges()).length);
    assert.deepEqual(parsed.rewards.map((item) => item.rewardId), ["badge:cap:bronze"]);

    // A fresh phone gets them back.
    h.freshDb();
    await db.initDb();
    const conn = await database();
    await conn.withTransactionAsync(() => repo.importChallengesInside(conn, parsed.challenges, parsed.rewards, true));
    const back = await repo.listChallenges();
    assert.equal(back.length, parsed.challenges.length);
    assert.ok(back.some((item) => item.kind === "cap" && item.status === "completed" && item.result === 190000));
    assert.deepEqual(await repo.listUnlockedRewards(), ["badge:cap:bronze"]);

    // A file that says a completed one failed: it stays completed, and the badge stays.
    const cap = parsed.challenges.find((item) => item.kind === "cap");
    await conn.withTransactionAsync(() => repo.importChallengesInside(conn, [{ ...cap, status: "failed", updatedAt: "2099-01-01T00:00:00.000Z" }], [], true));
    assert.equal((await repo.listChallenges()).find((item) => item.uid === cap.uid).status, "completed");
    assert.deepEqual(await repo.listUnlockedRewards(), ["badge:cap:bronze"]);
  });
})();

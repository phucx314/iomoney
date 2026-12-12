// Merging two people keeps their places in shared subscriptions, never twice. Data here is made up.
const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const db = require(path.join(BUILD, "data/db.js"));
const c = require(path.join(BUILD, "data/contactsRepository.js"));
const sr = require(path.join(BUILD, "data/subscriptionRepository.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}
const draft = (name, amount) => ({ name, amount, cycleCount: 1, cycleUnit: "month", nextRenewal: "15/12/2026", account: "Card", category: "Subscriptions", note: "", startDate: "", trial: false, trialEnd: "" });

(async () => {
  h.freshDb();
  await db.initDb();
  const person = async (name) => {
    const id = await c.createPerson({ name, phone: "", email: "", note: "" });
    return (await db.listCounterparties()).find((p) => p.id === id);
  };
  const byName = async (name) => (await sr.listSubscriptions()).find((item) => item.name === name);
  const membersOf = async (name) => {
    const plan = await byName(name);
    const people = await db.listCounterparties();
    return (await sr.listSubscriptionMembers())
      .filter((m) => m.subscriptionUid === plan.uid)
      .map((m) => [people.find((p) => p.uid === m.counterpartyUid)?.name ?? "?", m.share]);
  };

  const lan = await person("Lan");
  const lanToo = await person("Lan (Zalo)");
  const minh = await person("Minh");
  for (const [name, amount] of [["Netflix", 300000], ["Spotify", 59000], ["YouTube", 90000], ["iCloud", 60000]]) await sr.createSubscription(draft(name, amount));
  const plan = async (name) => (await byName(name)).id;
  // Netflix: one even, one set amount; Spotify: only the merged person; YouTube: both even; iCloud: both set.
  await sr.saveSubscriptionMembers(await plan("Netflix"), [{ counterpartyUid: lan.uid, share: null }, { counterpartyUid: lanToo.uid, share: 50000 }, { counterpartyUid: minh.uid, share: null }], true);
  await sr.saveSubscriptionMembers(await plan("Spotify"), [{ counterpartyUid: lanToo.uid, share: null }], true);
  await sr.saveSubscriptionMembers(await plan("YouTube"), [{ counterpartyUid: lan.uid, share: null }, { counterpartyUid: lanToo.uid, share: null }], true);
  await sr.saveSubscriptionMembers(await plan("iCloud"), [{ counterpartyUid: lan.uid, share: 20000 }, { counterpartyUid: lanToo.uid, share: 15000 }], true);

  await test("merging moves the merged person's places to the one kept, one row per plan", async () => {
    await c.mergePeople(lanToo.id, lan.id);
    // Netflix: 300.000 - 50.000 = 250.000 split by Lan, Minh and me: 83.333 each; Lan now pays 50.000 + 83.333.
    assert.deepEqual(await membersOf("Netflix"), [["Lan", 133333], ["Minh", null]]);
    assert.deepEqual(await membersOf("Spotify"), [["Lan", null]]);
    assert.deepEqual(await membersOf("YouTube"), [["Lan", null]]);
    assert.deepEqual(await membersOf("iCloud"), [["Lan", 35000]]);
    // Nobody shows as a removed person.
    const live = new Set((await db.listCounterparties()).filter((p) => !p.deletedAt).map((p) => p.uid));
    assert.ok((await sr.listSubscriptionMembers()).every((m) => live.has(m.counterpartyUid)));
  });

  await test("Undo of the merge puts every member back as it was", async () => {
    const undo = (await db.listUndoItems())[0];
    await db.undoItem(undo.id);
    assert.deepEqual(await membersOf("Netflix"), [["Lan", null], ["Lan (Zalo)", 50000], ["Minh", null]]);
    assert.deepEqual(await membersOf("Spotify"), [["Lan (Zalo)", null]]);
    assert.deepEqual(await membersOf("YouTube"), [["Lan", null], ["Lan (Zalo)", null]]);
    assert.deepEqual(await membersOf("iCloud"), [["Lan", 20000], ["Lan (Zalo)", 15000]]);
  });
})();

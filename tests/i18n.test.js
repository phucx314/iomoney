const { test: nodeTest } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const h = require("./support/harness");
const B = BUILD;
const db = require(path.join(B, "data/db.js"));
const i18n = require(path.join(B, "i18n/index.js"));
const fmt = require(path.join(B, "shared/format.js"));
async function test(name, fn) {
  return nodeTest(name, async () => { await fn(); });
}

(async () => {
  h.freshDb();
  await db.initDb();

  await test("default is English; no saved choice keeps English", async () => {
    assert.equal(await i18n.loadSavedLanguage(), "en");
    assert.equal(i18n.currentLanguage(), "en");
    assert.equal(i18n.t("Save"), "Save");
    assert.equal(fmt.formatVnd(300000), "300,000 VND");
    assert.equal(fmt.formatVnd(-1234567), "-1,234,567 VND");
    assert.equal(fmt.compactVnd(1500000), "1.5M");
    assert.equal(fmt.monthLabel("2026-11"), "Nov 2026");
  });

  await test("English plural: one vs many", async () => {
    assert.equal(i18n.t("{{count}} records", { count: 1 }), "1 record");
    assert.equal(i18n.t("{{count}} records", { count: 5 }), "5 records");
    assert.equal(i18n.t("{{count}} items need your decision", { count: 1 }), "1 item needs your decision");
  });

  await test("Vietnamese: saved in settings, applied, money as 300.000đ", async () => {
    await i18n.setLanguage("vi");
    assert.equal(h.raw().prepare("SELECT value FROM settings WHERE key = 'language'").get().value, "vi");
    assert.equal(i18n.t("Save"), "Lưu");
    assert.equal(i18n.t("{{count}} records", { count: 1 }), "1 bản ghi");
    assert.equal(i18n.t("{{count}} records", { count: 7 }), "7 bản ghi");
    assert.equal(i18n.t("Settled {{amount}} with {{name}}.", { amount: "1đ", name: "Lan" }), "Đã tất toán 1đ với Lan.");
    assert.equal(fmt.formatVnd(300000), "300.000đ");
    assert.equal(fmt.formatVnd(-1234567), "-1.234.567đ");
    assert.equal(fmt.formatSignedVnd(50000), "+50.000đ");
    assert.equal(fmt.compactVnd(1500000), "1,5tr");
    assert.equal(fmt.compactVnd(300000), "300k");
    assert.equal(fmt.monthLabel("2026-11"), "Th11 2026");
    // a key nobody translated falls back to English, never blank
    assert.equal(i18n.t("Some text with no translation"), "Some text with no translation");
  });

  await test("saved language is read back on the next start", async () => {
    await i18n.i18n.changeLanguage("en");
    assert.equal(await i18n.loadSavedLanguage(), "vi");
    assert.equal(i18n.currentLanguage(), "vi");
  });

  await test("data layer messages follow the language (undo labels, errors)", async () => {
    await assert.rejects(() => db.createDebt({ counterpartyId: null, newCounterpartyName: "", newCounterpartyType: "person", direction: "they_owe_me", kind: "cash", amount: 5, category: "", account: "", date: "01/11/2026", dueDate: "", note: "" }), /Hãy chọn người/);
    await i18n.setLanguage("en");
    await assert.rejects(() => db.createDebt({ counterpartyId: null, newCounterpartyName: "", newCounterpartyType: "person", direction: "they_owe_me", kind: "cash", amount: 5, category: "", account: "", date: "01/11/2026", dueDate: "", note: "" }), /Choose who this debt is with/);
  });
})();

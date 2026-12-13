// An Undo toast also writes its message to the bell (with the debt or plan it is about). Made-up data.
const { test } = require("node:test");
const { BUILD } = require("./support/paths");
const assert = require("assert");
const path = require("path");
const { makeShowUndo } = require(path.join(BUILD, "application/undoNotice.js"));

test("the toast is shown as it was, and the bell gets the same message with its target", () => {
  const toasts = [];
  const bell = [];
  const showUndo = makeShowUndo((toast) => toasts.push(toast), (message, target) => bell.push([message, target]));
  const onUndo = () => undefined;
  showUndo({ id: 1, message: "Settled 100.000đ with Lan.", onUndo }, { targetType: "debt", targetId: 7 });
  showUndo({ id: 2, message: "Deleted account", onUndo });
  assert.deepEqual(toasts.map((toast) => [toast.id, toast.message, toast.onUndo === onUndo]), [[1, "Settled 100.000đ with Lan.", true], [2, "Deleted account", true]]);
  assert.deepEqual(bell, [["Settled 100.000đ with Lan.", { targetType: "debt", targetId: 7 }], ["Deleted account", undefined]]);
});

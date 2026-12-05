# Tests

```
npm test
```

This runs every `tests/*.test.js` file with Node's built-in test runner and exits non-zero when a
test fails. It needs Node 22.13 or newer (for `node:sqlite`) and nothing beyond the app's own
packages. A whole run takes about 10 seconds.

- One file: `npm test -- tests/account-text.test.js`
- Other random samples: `IOMONEY_TEST_SEED=random npm test` (or a number). The seed used is printed;
  run it again with `IOMONEY_TEST_SEED=<that number>`. By default the seed is fixed.
- Types are not checked here: run `npm run typecheck` for that.

## How it works

- `run.js` first turns `src/` into plain CommonJS (`support/build.js`, one file at a time with
  TypeScript, no type check) under `node_modules/.cache/iomoney-tests/build`. The tests `require`
  the app code from there (`support/paths.js` gives `BUILD`).
- The data tests run the real repositories against an in-memory SQLite database, with Expo's
  SQLite and file system faked (`support/harness.js`). Each test file runs in its own process with
  its own scratch folder (`OUT`, under the system temp folder, removed at the end).
- Hooks run for real with `support/render.js`: React Native's own renderer (already in
  `node_modules/react-native`) with a fake native side, so state, effects and transitions behave as
  on the phone (`ledger-reads.test.js` uses it with the real `useLedgerData`).
- Nothing in `tests/` is imported by the app, so Metro never bundles it.

## Data

Every number, name, phone and address in the tests is made up. Never paste anything from a real
screenshot, statement or contact: change every digit and use names like `NGUYEN VAN A`.

## Adding an OCR case

`fixtures/account-corpus.js` holds made-up transfer and receipt screens. Add an entry:

```js
{
  name: "What the screen is",
  // Pasted text...
  text: "STK 0123456789\nVietcombank",
  // ...or boxes as text recognition gives them (helpers at the top: row, col, wordsLine).
  // items: [...row(300, col("Số tài khoản", 40), col("0123456789", 520))],
  want: { accountNumber: "0123456789", bankId: "vietcombank", clear: true, choices: 1 }
}
```

`want` lists only what matters: `accountNumber`, `bankId`, `clear` (filled in without asking),
`choices` (how many numbers are offered). `account-money.test.js` checks every case.

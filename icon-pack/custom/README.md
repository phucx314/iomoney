# Hand-made icons

For services simple-icons does not have (for example VieON, FPT Play, Zing MP3). Each icon is two files:

- `<slug>.svg`: one `<path d="...">` drawn on a `viewBox="0 0 24 24"` canvas, single colour, no fill or stroke attributes needed.
- `<slug>.json`: `{ "title": "VieON", "hex": "1A1A1A", "aliases": ["VieON VIP"], "domains": ["vieon.vn"] }`.
  `hex` is the brand colour as 6 hex digits; `aliases` are other names people give the plan; `domains` are the
  web addresses of its account page (used to pick the icon from a plan's manage link).

Then run `node scripts/build-icon-pack.js`: it checks the files, adds them to `pack.json` (a hand-made icon
with the same slug as a simple-icons one replaces it) and updates `manifest.json`.

Only draw marks the brand allows to be shown this way; keep it simple and recognisable at 24 px.

## Publishing

Each version is two commits on this branch, made by `node scripts/publish-icon-pack.js` in an app checkout:

1. A: `pack.json`, `custom/`, the licence and `manifest.json` (`version`, `bytes`, `sha256`).
2. B: the same with `manifest.json` also naming A as `commit`.

The app reads `manifest.json` from the branch and downloads `pack.json` from commit A, a fixed URL, so the
CDN can never pair a manifest with another version's pack. `pack.json` stays at the root for older app
versions. Never edit `manifest.json` by hand: `commit` must be the commit that holds exactly that `pack.json`.

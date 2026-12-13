# Hand-made icons

For services simple-icons does not have (for example VieON, FPT Play, Zing MP3). Each icon is two files:

- `<slug>.svg`: one `<path d="...">` drawn on a `viewBox="0 0 24 24"` canvas, single colour, no fill or stroke attributes needed.
- `<slug>.json`: `{ "title": "VieON", "hex": "1A1A1A", "aliases": ["VieON VIP"], "domains": ["vieon.vn"] }`.
  `hex` is the brand colour as 6 hex digits; `aliases` are other names people give the plan; `domains` are the
  web addresses of its account page (used to pick the icon from a plan's manage link).

Then run `node scripts/build-icon-pack.js`: it checks the files, adds them to `pack.json` (a hand-made icon
with the same slug as a simple-icons one replaces it) and updates `manifest.json`.

Only draw marks the brand allows to be shown this way; keep it simple and recognisable at 24 px.

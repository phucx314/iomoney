# Copy and voice

## Voice

Calm, plain and short, like a tidy friend helping out. No hype, no exclamation marks, no jokes
that mock the user. A little warmth that matches the product's decoration is welcome in
empty states ("Nothing growing yet", "Your shelf is empty", "Clear skies today").

## Rules

- **Plain words over jargon.** Say what the user would say: "Due date", not "Deadline
  timestamp"; "Servings", not "Yield quantity". Explain a necessary term once, in a hint.
- **Sentence case** everywhere: "New task", "Back up now", "Add to shopping list". UPPERCASE
  only through styling, on short caption labels.
- **Buttons are verbs**, one to three words, saying exactly what happens: "Save", "Cancel",
  "Add step", "Mark done", "Book table", "Apply filters". Put the key detail in when it matters:
  "Send to {{count}} people", "Remove {{name}}".
- **Titles name the thing**: "Edit task", "Recipe details", "Notifications".
- **Confirm with a question, then the consequence**: "Delete this list?" followed by what is lost
  and whether Undo brings it back. The destructive button uses the danger style and the same
  verb as the title ("Delete").
- **Errors say what failed, in the user's terms**: "Cannot load your lists", "Cannot read this
  file", "Choose two different dates." No codes, no blame.
- **Empty states**: a short title of what is missing plus one line on how to fill it: "No tasks
  yet." / "Add one above, or import a list."
- **Hints** go under the field, one sentence, explaining a rule or a side effect: "Leave empty
  to keep it undated."
- **Help behind a "?"**: the button's name is the question people would ask, and it is also the
  help sheet's title: "What is the estimated time?", "How is this score worked out?". The answer is one
  short sentence that says one thing and does not repeat the hint under the field: "Worked out
  from your last five times; type another number if you prefer."
- **Name a tap after what it does** when that differs from the title: a row titled "Book club"
  that opens the one invite waiting is read as "Review the Book club invite".
- **Dates in lists** show day and month within this year and add the year otherwise
  ("16/11/2027"). Near dates are words: "today", "tomorrow" ("Due tomorrow"), never "in 1 day".
- **Ask before a cost** that is not destructive with the question and the size: "Download on
  mobile data?" / "Icon pack: about 2 MB." The remembered answer is "Don't ask again", and the
  same choice is a switch in Settings.
- **Hidden values**: the eye button says what it will do, "Hide values" / "Show values".
- **Reassure about data**: say where it lives and what is not touched: "Clears data on this
  device only. Your exported files are not touched." Warn when a file holds personal details.
- **Counts use placeholders** with plural forms: "{{count}} items this week".
- **Middle dot** joins short facts on one line: "Home · Due tomorrow", "Dinner · 30 min".
- Dates and numbers follow the user's language and region (see `layout-patterns.md`).
- Accessibility labels for icon-only buttons are short verbs: "Back", "Close editor",
  "Clear search", "Show details".

## Examples across products

| Product | Title | Button | Empty state | Error |
|---|---|---|---|---|
| Tasks | New task | Mark done | No tasks yet. | Cannot save this task |
| Recipes | Recipe details | Add to shopping list | No saved recipes yet. | Cannot load recipes |
| Bookings | Choose a time | Book table | Nothing booked this week. | That time was just taken. Pick another. |
| Notes | Edit note | Pin note | Nothing here yet. | Cannot open this note |

## Translation

Write the source language first and keep it short enough that the longest translation still
fits at 360px. Never build a sentence from translated fragments; keep whole sentences with
placeholders. Example pair (English / German): "Back up now" / "Jetzt sichern"; "Nothing here
yet." / "Noch nichts hier."

## Example data

Use made-up, neutral data in samples and mockups: tasks like "Water the plants", recipes like
"Lemon pasta", people like "Lan", "Minh", "Sam". Never real names, phone numbers, addresses or
account numbers.

Reference: tone taken from IOMoney's English and Vietnamese strings (`src/i18n/*`).

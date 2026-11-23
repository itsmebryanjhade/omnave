# O3.9 explicit template drafts: verification

**Date:** 2026-11-13. **Automated:** 320/320 tests (13 new in `tests/template-drafts.test.mjs`, 1 added to `tests/desk-ui-contract.test.mjs`), `tsc` clean, `eslint` has no errors on `features/desk`. **Browser:** dev server (`localhost:3000`), headless Edge, fresh throwaway profiles.

## What changed

- `features/desk/templates/drafts.ts` (pure, no storage):
  - `parseTermDefinitions`: lines written as `Term :: Definition` (a leading `-`, `*` or `+` is tolerated).
  - `parseTable`: two-column Markdown tables (with or without outer pipes, alignment row, escaped `\|`).
  - `buildDrafts`: both kinds merged in document order.
  - `clozeFromSelection`: the learner's selected words hidden as `[...]` in their own line, the hidden words as the answer.
  - `draftsToCards`: only the ticked drafts, as plain flashcard fields.
- `FlashcardDraftPanel.tsx`: a "Make flashcards from this note" button on a local note. It scans the text **only when pressed**, lists every proposal for editing and un-ticking, lists skipped lines with reasons, offers a cloze picker over a read-only copy of the note text, and creates a **new** flashcard set through the same `createSet` as hand-made sets.
- `NoteWorkspaceController.tsx`: mounts the panel for any editable local note or converted document.
- `tests/helpers/render-component.mjs`: also resolves the pure drafts module.

## Rules it keeps

- **Never guessed:** a line with `::` and an empty side, a line with more than one `::`, text over 4,000 characters, an exact repeated pair, and tables that are not two columns are skipped and reported with their line number; prose with no marker, `std::vector`, and anything inside code fences produce nothing and are not reported.
- **Not automatic:** nothing runs on upload, import or edit; there is no draft until the button is pressed.
- **Not destructive:** it always makes a new set; existing cards, sets and the note are never changed.
- **Validated like hand-written cards:** accepted drafts pass the same checks as any set (the unit test sends them through `normalizeFlashcardSet`).

## Results

| Check | Result |
| --- | --- |
| Before pressing the button | No panel; zero flashcard sets stored |
| Scan a note with a `::` line, a bullet `::` line, a table row, a broken line and an ambiguous line | Three drafts proposed in order (Mitochondria, Nucleus, Ribosome) |
| Skipped lines | "Line 4: one side is empty (Broken ::)" and "Line 5: more than one separator, so it is unclear where the card splits (A :: B :: C)" |
| Cloze with nothing selected | Refused with "Select the words to hide first." |
| Cloze from "cell membrane" | Front "The [...] controls what enters and leaves the cell." with the answer "cell membrane" |
| Edit one front, un-tick one draft, create | A new set "Biology notes flashcards" with three cards: the edited front, the table card, and the cloze; the un-ticked card was left out |
| The note | Unchanged (same revision, markers still in the text) |
| Cloud requests | None |

One earlier run wrote the note text with literal `\n` characters (a mistake in my test script); the product correctly found nothing to propose, created nothing, and left the note alone.

## Not verified

- **Larger notes and many drafts** (hundreds of rows) in the browser; the parsers are unit-tested but the panel was not stress-tested.
- **Keyboard and screen-reader pass** over the draft list and cloze picker, and the mobile layout.
- **Selecting text with a touch screen** for the cloze picker.
- **Adding drafts to an existing set**, linking the new set to its source note, and clozes that span lines, are out of scope.
- **Languages and right-to-left text:** the parsing is plain-text and was only exercised with English.
- Offline production build with the panel; O3.10 repeats the cold-offline run.

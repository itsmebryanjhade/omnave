# Save and transfer safely

Continue the completed native saving, portable-package, account-transfer and selected-regeneration work. No replacement system, dependency install, hosted migration or commit.

- [x] ST1 — Close concrete transfer-client safety gaps: stop oversized download streams before accumulating excess data, normalize interrupted/cancelled reads, and never claim remote cleanup succeeded without confirmation. Four regression tests passed after reproducing the failures; existing client/route checks also passed.
- [x] ST2 — Verify a real native v2 export → import into another local Library → reopen/duplicate/conflict flow, including reviewed replacements, source snapshots, attached text, study history and original bytes. Six native browser checks passed. Unaccepted drafts stay local; committed receiver edits survive conflicts.
- [x] ST3 — Verify file download and the main Library import controls, record evidence and reconcile the named milestone. The user explicitly chose **file transfer only for now**. Hosted O5B.7 remains unchecked; no signed-in transfer or hosted write was performed. Automated checks and production build results are recorded in the verification document.

File-based verification is complete; see [evidence](../../verification/2026-11-17-save-and-transfer.md). Account transfer exists, but live verification is deferred by the user's scope decision. Before that decision the app reported no signed-in session, and the configured project was absent from the connected database account's project list. Only synthetic study content was used. Separate local Library IDs exercised sender/receiver behavior in one browser; this does not qualify a second physical device.

The hosted send remains explicit and optional; the file path works without sign-in, AI or credits. Keep current checksums, validation, per-workspace atomic imports, retry deduplication, conflict copies and updated source metadata. Never mark downloaded-but-uncommitted data available offline. A failed remote cleanup may leave a temporary transfer and must say so honestly. Separate remaining live/platform gates from completed implementation.

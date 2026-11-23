import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

// Pages and Desk components inside the shell. The landing, welcome, legal and hosted study-kit pages are out of scope (U8).
const inScope = [
  'app/library/page.tsx',
  'app/progress/page.tsx',
  'app/profile/page.tsx',
  'app/settings/page.tsx',
  'components/Header.tsx',
  'features/desk/import/LocalImportSection.tsx',
  'features/desk/storage/DeskStorageProvider.tsx',
  ...[
    'AccountTransferPanel', 'CloudDraftSection', 'DeskLandingController', 'FlashcardDraftPanel', 'LocalLibraryView',
    'ManualFlashcardPreview', 'ManualQuizAttempt', 'ManualQuizEditor', 'ManualQuizFlow', 'ManualSummaryPanel', 'NoteBackupControls',
    'NoteWorkspaceController', 'OfflineDeskRuntime', 'PortableExportControls', 'PortableImportPanel', 'TransferInboxPanel',
    'TransferSendPanel', 'UploadMaterialPreview',
  ].map((name) => `features/desk/components/${name}.tsx`),
]

const legacy = [
  [/\b(?:bg|text|border|ring|divide|placeholder)-neutral-\d+/, 'neutral palette'],
  [/\b(?:bg|text|border|ring|divide)-gray-\d+/, 'gray palette'],
  [/\bbg-purple-50\b/, 'purple-50 fill'],
  [/\b(?:bg|text|border)-omnave-[a-z-]+/, 'old omnave utility tokens'],
  [/#EBEBEB|#525252|#563b8c|#583d8e|#6949a8/i, 'hard-coded brand or grey hex'],
  [/shadow-\[0px_10px_10px_rgba\(0,0,0,0\.09\)\]|\bshadow-(?:sm|xs)\b/, 'card drop shadow'],
  [/rounded-bento|rounded-\[15px\]/, '15 px card radius'],
]

for (const file of inScope) {
  test(`${file} uses the new tokens only`, () => {
    const source = read(file)
    for (const [pattern, name] of legacy) {
      const hit = source.match(pattern)
      assert.equal(hit, null, `${name}: ${hit?.[0]}`)
    }
  })
}

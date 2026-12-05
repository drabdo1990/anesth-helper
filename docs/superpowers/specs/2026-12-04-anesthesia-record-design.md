# Anesthesia record (voice dictation, Project 1 of 2): design

Date: 2026-12-04. Status: design approved by the user in brainstorming; this written spec awaits the user's review.

## Purpose

The user asked for voice dictation of OR documents. Brainstorming settled this as a **full anesthesia record** covering pre-op, intra-op and post-op, with any speech turned into text **on the device only**.

No built-in browser speech API works on-device across all three target platforms (Android Chrome, iPhone Safari, desktop): Chrome's on-device mode (`processLocally`) is desktop-only, Android is unsupported, iPhone Safari is unconfirmed. The only engine that would work everywhere is a bundled model (Whisper via Transformers.js), a 40-120 MB download with unproven iPhone speed.

The work is therefore split:

- **Project 1 (this spec):** the record itself. Text is entered by typing or with each phone keyboard's own microphone.
- **Project 2 (separate brainstorm, spec and plan):** a device test of on-device Whisper on the user's phones, then an in-app microphone button that writes into the same text box. Project 1 leaves a seam for it (section 5).

Out of this version: the UI restyle (a third project), the in-app speech engine, speech-to-field parsing.

## Decisions (all made by the user)

| Topic | Decision |
|---|---|
| Purpose | Full anesthesia record |
| Speech | On the device only (Project 2) |
| Storage | On device until New case, auto-wiped 24 hours after the first entry |
| Structure | Fixed sections of timed free-text entries, plus app data pulled in automatically |
| Export | Copy as plain text |
| Placement | Inside each phase (Pre-op, Intra-op, Post-op), no new tab |
| Devices | Android Chrome, iPhone Safari, desktop |

## Policy change (explicit)

The app currently promises that no patient data and no free text is stored (README "What is and is not stored", PRIVACY.md "zero-PHI architecture", the handoff's "no free-text fields"). This feature **deliberately stores free text on the device**. Safeguards:

- A standing banner in every record panel: "Do not enter names, hospital numbers or dates of birth."
- Own storage key, cleared by New case and by a 24 hour expiry.
- The record holds only what the user types; patient numbers entered in the patient bar remain unsaved.

The handoff and pre-op note builders are unchanged and still contain no free text.

## Design

### 1. Data and storage

New store `src/store/useRecordStore.ts`: Zustand `persist`, localStorage key `anesthassist-record`, `version: 1`. It is **not** added to the main store's `partialize`, so `migratePersisted` and the patient-data tests on `anesthassist-storage` (`src/store/__tests__/patientSex.test.ts`, `assess.test.ts`, `anesthesiaTypes.test.ts`) stay valid unchanged.

State:

- `startedAtMs: number | null`
- `entries: RecordEntry[]`, `RecordEntry = { id: string; section: RecordSection; atMs: number; text: string }`
- `RecordSection = 'preop' | 'induction' | 'maintenance' | 'events' | 'emergence' | 'postop'`

Actions:

- `addEntry(section, text, atMs = Date.now())`: trims text; ignores empty or whitespace-only text; sets `startedAtMs` on the first entry; generates the id like `useAppStore` does for LA entries.
- `updateEntry(id, { text?, atMs? })`: same trim and empty rules (empty text is rejected, the entry is unchanged).
- `deleteEntry(id)`: removes the entry; deleting the last entry also resets `startedAtMs` to `null`.
- `clear()`: empties `entries` and sets `startedAtMs = null`.

Expiry: named constant `RECORD_MAX_AGE_MS = 24 * 60 * 60 * 1000`. A record is expired when `startedAtMs !== null && now - startedAtMs > RECORD_MAX_AGE_MS`. The check runs (a) on rehydrate and (b) on every `visibilitychange` to visible, calling `clear()` when expired. A record of exactly 24 h is kept; one millisecond older is wiped.

New case: `useAppStore.newCase()` also calls `useRecordStore.getState().clear()`. This is the only coupling between the stores.

### 2. Where it shows

One shared component, `src/components/record/RecordPanel.tsx`, takes `sections: RecordSection[]` and is mounted in three places in `App.tsx`:

- **Pre-op tab**, after `PreopNotePanel`: `['preop']`.
- **Intra-op, `lists` view**, which is present whichever anesthesia types are ticked: `['induction', 'maintenance', 'events', 'emergence']`.
- **Post-op tab**, after the handoff: `['postop']`.

Each panel shows:

- the privacy banner;
- per section: its entries in time order as time plus text, each with Edit and Delete;
- an add-entry form: a `<textarea>` (the phone keyboard's mic works there) and a native `<input type="time">` prefilled with the current local time, so an event can be back-dated; the time is combined with today's local date, except that a time more than 1 hour after the current time is taken as yesterday (a case running past midnight); this rule lives in a small tested helper;
- a "Copy full record" button that copies the entire record, whichever panel it is pressed in.

Controls are at least 48 px. At 320 px there is no horizontal scroll. Labels and roles are accessible (textarea and time input have labels; the section blocks are regions).

### 3. App data pulled in at copy time (never stored by the record)

Computed when "Copy full record" is pressed, from the existing store:

- **Pre-op:** `buildPreopNote(...)` (`src/lib/preopNote.ts`) with the same selectors `PreopNotePanel` uses.
- **Intra-op header:** ticked anesthesia types; every logged local anesthetic entry (label, agent, percent, mL, mg); the case local anesthetic total via `laCaseStatus` and `formatCasePercent` (`src/lib/calc/laCase.ts`); block-height readings with their times (`blockReadings`).
- The handoff form's state is local to its component, so the handoff is **not** pulled in. Lifting it into the store is out of scope.

Stated limit (shown in the UI and kept in the README): patient numbers are never saved, so after a reload the pulled-in app data is blank until the patient bar is re-entered; typed entries survive.

### 4. Export format

Pure function `buildRecordText(entries, appData)` in `src/lib/recordText.ts`:

```
--- ANESTHESIA RECORD (identifiers must not be entered) ---
[PRE-OP]
<pre-op note, when weight/age etc. are entered>
08:02  <entry>
[INDUCTION / AIRWAY]
08:10  <entry>
[MAINTENANCE]
...
[EVENTS]
...
[EMERGENCE]
...
[POST-OP]
...
No patient identifiers should be included. Draft clinical data <DATA_VERSION>.
```

- Sections always appear in this fixed order; entries are sorted by time within a section; an empty section prints a dash.
- Copying uses `copyText` (`src/lib/copyText.ts`) with the copied/failed feedback pattern from `PreopNotePanel`.
- `hhmm()` moves out of `src/components/technique/NeuraxialPanel.tsx` into `src/lib/` and is reused for entry times and block readings.

### 5. Seam for Project 2

The text box is its own component, `src/components/record/EntryInput.tsx`, with the interface `{ value: string; onChange: (v: string) => void }`. Project 2 adds a microphone button inside it that appends recognised text. The store and the export do not change.

### 6. Documents to update

- README "What is and is not stored", PRIVACY.md and SECURITY.md: describe the record, its own storage key, the 24 h wipe, New case, and that the free text is the user's responsibility.
- The header comments of `src/store/useAppStore.ts` and `src/lib/handoff.ts` that state "no free text" (the handoff itself is unchanged).

## Reuse

`buildPreopNote`, `laCaseStatus`, `formatCasePercent`, `copyText`, `hhmm` (moved), `WarningBanner`, the `PreopNotePanel` copy-feedback pattern, `useAppStore.newCase`.

## Out of scope

The in-app speech engine (Project 2); parsing speech into structured fields; share sheet and PDF export; encryption or a PIN; lifting the handoff form into the store; timestamps on local anesthetic entries.

## Testing

Unit:

- `useRecordStore`: add, edit, delete; empty and whitespace text ignored; deleting the last entry resets `startedAtMs`; expiry at the boundary using a mocked clock (23 h 59 m keeps, exactly 24 h keeps, 24 h plus 1 ms wipes); rehydrate wipe; `clear`; `newCase` clears the record.
- `buildRecordText`: fixed section order, time sorting, empty-section dash, footer with `DATA_VERSION`, the pulled-in pre-op note and local anesthetic lines with hand-computed mg and percent.
- Existing `patientSex`, `assess` and `anesthesiaTypes` persistence tests stay unchanged and green.

E2E (new `e2e/record.spec.ts`):

- Add an entry in Pre-op, in Intra-op Lists and in Post-op.
- Reload: the entries are still there.
- Copy full record: the clipboard holds the expected text, including a logged local anesthetic entry with hand-computed mg.
- New case empties the record.
- With a mocked clock, a 25 hour old record is gone after reload.
- At 320 px there is no horizontal scroll.
- Existing F17 and F18 pass.

Gate: `npx tsc -b`, `npm test`, `npm run build`, and `npm run test:e2e` twice in a row, all green.

## Risks and open limits

- Free text can contain identifiers despite the banner; that is a conscious policy change the user accepted.
- A lost or shared phone exposes the record for up to 24 hours (no encryption in this version).
- The record is per browser profile; clearing site data deletes it, and there is no sync.

## Change log

Decisions made while planning and building Project 1 (the typed anesthesia record):

- **Export `[INTRA-OP SUMMARY]` section:** Appended as a distinct `[INTRA-OP SUMMARY]` block directly between `[PRE-OP]` and `[INDUCTION / AIRWAY]`, always printing `Anesthesia types:` (`—` if empty) and printing logged local anesthetic lines, the combined case local anesthetic summary line, and block-height lines only when present.
- **`[PRE-OP]` export note behavior:** `[PRE-OP]` always prints the pre-op note from `buildPreopNote` (which outputs `"not entered"` for missing biometrics), followed by any typed pre-op entries, and never prints a lone dash.
- **Time input prefill and fallback:** Focusing the entry text box prefills the time input with current local `HH:MM` when empty; submitting with an empty or invalid time falls back to `Date.now()`.
- **Expiry anchor (`startedAtMs`):** Anchored to real wall-clock `Date.now()` at the time the first entry is added, not a back-dated entry's timestamp.
- **Unsaved draft clearing:** `SectionBlock` components are keyed by `caseEpoch`, so tapping **New case** also clears unsaved draft text and time fields in addition to stored entries.
- **Blocked clipboard manual fallback:** When `copyText` is blocked, the built record string is stored in component state and rendered inside a read-only `<textarea aria-label="Record text to copy manually" rows={8}>` below the failure banner so the user can select and copy it manually.
- **Combined local anesthetic threshold wording:** `100 mg` out of `140 mg` (`71%`) is `>= CAUTION_FRACTION` (`0.7`), so its status word is `Caution` (not `Below limit`, which applies strictly below `0.7`).

# On-device speech dictation (Project 2 of 2): design

Date: 2026-12-05. Status: **not built.** Stage A (the device test) ran on 2026-12-05 and the accuracy bar failed on every model and device; the decision to stop is recorded in `docs/speech-device-test-results.md`. This spec stays as the starting point if the project is reopened.

## Purpose

Project 1 (merged, PR #21) added the anesthesia record: typed timed entries. The phone keyboard's own microphone already works in its text box, but its engine is the vendor's and may send audio to a server. Project 2 adds an **in-app microphone button** that turns speech into text **on the device only**, so no audio leaves the phone.

## Decisions (all made by the user)

| Topic | Decision |
|---|---|
| Language | English only |
| Engine | Whisper running on the device (Transformers.js in a Web Worker) |
| Model delivery | Optional download from Settings; the mic button is hidden until the model is installed |
| Dictation mode | Tap to start, speak, tap to stop; text appears after a few seconds |
| Devices | Android Chrome, iPhone Safari, desktop |
| Order | Stage A device test on the user's phones first; Stage B (the feature) only if it passes |

Out of scope: other languages, live words while speaking, hold-to-talk, parsing speech into structured fields (doses, drugs), any cloud engine, storing audio.

## Constraints found in the repo

`vercel.json` currently sends `Permissions-Policy: microphone=()` (mic blocked), CSP `connect-src 'self'` (no outside download), and `script-src` without `'wasm-unsafe-eval'` (no WASM). Stage B changes exactly these and nothing else (section 3).

## Stage A: device test (throwaway, never merged to `main`)

- Branch `spike/whisper-device-test`, a standalone `speech-test.html` served by a Vercel preview deployment (HTTPS is required for the microphone). Header overrides apply to that path only; the real app's headers stay unchanged.
- It loads `whisper-tiny.en` and `whisper-base.en` (quantized ONNX) through Transformers.js in a Web Worker: WebGPU where available, WASM otherwise.
- It records a clip and shows per model: load time, transcription time for 5 s and 15 s clips, whether the tab survived, and the transcript.
- The user reads six fixed phrases aloud on each device: a local anesthetic by percent and mL, a relaxant dose in mg, an opioid dose in mcg, a time, an event ("induction started"), and a drug name alone. Transcripts are compared with what was said. The phrases are test inputs only; no clinical value is introduced into the app.
- **Pass bar (proposed, the user may change it):** the model loads in under 60 s on Wi-Fi; a 10 s clip transcribes in under 10 s; the tab does not crash or reload; drug names and numbers are mostly correct. It is judged per device.
- **Outcome:** a short results note in `docs/`. It picks the model (tiny or base) and decides: ship all three devices, ship only those that pass, or stop. A clear failure on iPhone Safari means the button is hidden there (feature-detected) rather than shipped broken.

## Stage B: the feature (only if Stage A passes)

### 1. Model manager (`src/lib/speech/modelManager.ts`)

- States: `not-installed`, `downloading (progress)`, `installed`, `error`.
- Download writes the model files to Cache Storage; Delete removes them; status is read from the cache. The size is shown before the download starts.
- The service worker precache excludes the model files (they are not in `globPatterns`), so app updates never re-download the model.
- Model hosting is an **open decision, closed after Stage A**: (a) static files on the same Vercel origin kept outside git history, so `connect-src` stays `'self'`; or (b) one named host added to `connect-src`. Option (a) is preferred. The spec is updated with the choice before the plan is written.

### 2. Engine and recorder

- `src/lib/speech/engine.worker.ts`: owns the model; takes 16 kHz mono float audio and returns text. Loaded only when the mic is tapped; terminated after the transcription to free memory.
- `src/lib/speech/recorder.ts`: microphone to 16 kHz mono audio, with a maximum clip length (proposed 60 s) that ends the recording automatically.
- Audio lives only in memory and is discarded as soon as the transcription returns or fails. It is never stored or sent.

### 3. UI and headers

- `EntryInput` gets a mic button, shown only when the model is installed and the device's platform is one Stage A passed (the check, for example a missing `MediaRecorder` or an iOS version, is chosen from the Stage A results and written into the plan). States: idle, recording (timer), transcribing, error. The transcript is **appended** to the box; the user still checks it and presses Add entry. `EntryInput`'s `{ value, onChange }` interface is unchanged.
- Settings gets a "Speech model" section: status, size, Download, Delete, and the line "Audio is processed on this device and never stored or sent."
- `vercel.json`: `Permissions-Policy` becomes `microphone=(self)`; CSP `script-src` gains `'wasm-unsafe-eval'` and `worker-src 'self'` is added. `connect-src` changes only if hosting option (b) is chosen.

### 4. Failure handling

Microphone permission denied, model missing or corrupted, out of memory, or a transcription error each show one plain message next to the button. Typing keeps working in every case, and nothing is lost from the box.

### 5. Documents

README, PRIVACY.md and SECURITY.md describe the microphone permission, the on-device processing, the optional model download (and from where), that audio is never stored or sent, and the headers that were relaxed and why.

## Testing

- **Unit:** model manager state transitions with a fake Cache Storage; audio conversion to 16 kHz mono; maximum-length cutoff; append-to-text behaviour.
- **E2E (stubbed engine):** the button is hidden when no model is installed and shown when installed; record, stop, transcribing, then text appended; permission denied shows the message and typing still works; New case clears a draft containing dictated text.
- **By hand on the user's phones:** real transcription accuracy and speed (CI cannot run the model). Results go into the audit doc.
- Existing tests stay unchanged and green.

## Risks and open limits

- iPhone Safari memory limits and speed are unproven; Stage A exists to find this before building.
- A 40-80 MB model download needs Wi-Fi once and storage space; the browser may evict Cache Storage under pressure, so Settings must show the real installed state.
- Whisper can mishear drug names and numbers. The transcript is only a draft in the box; the user must read it before adding it, and the record's "do not enter names, hospital numbers or dates of birth" banner still applies to dictated text.
- Relaxing `microphone` and adding `'wasm-unsafe-eval'` widens the page's permissions; each is limited to what the feature needs.

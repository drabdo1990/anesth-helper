# Speech device test results (Stage A of Project 2)

Date: 2026-12-05. Page: `public/speech-test.html` on the throwaway branch `spike/whisper-device-test` (draft PR #22, never merged). Engine: Transformers.js 3.8.1 loaded from jsDelivr, Whisper English-only models from `onnx-community/*` on Hugging Face, `wasm` device with `q8` dtype. All numbers below were pasted by the user from the page's own log; nothing here is estimated unless marked.

## Method

The user read six test phrases aloud in this fixed order, as one clip of about 11 to 17 s per run: bupivacaine 0.5 percent twenty millilitres; rocuronium fifty milligrams; fentanyl one hundred micrograms; "at oh eight fifteen"; "induction started"; dexmedetomidine. The phrases are speech inputs only, not dosing statements. Pass bar from the spec: load under 60 s on Wi-Fi; a 10 s clip transcribed in under 10 s; no crash or reload; drug names and numbers mostly correct.

## Model file sizes (measured on Hugging Face, quantized)

| Model | Encoder | Decoder | Total |
|---|---|---|---|
| `whisper-base.en` | 23,201,320 B | 53,692,803 B | about 77 MB |
| `whisper-small.en` | 92,326,170 B | 156,750,076 B | about 249 MB |

`tiny.en` was not sized. The ONNX Runtime WebAssembly file (`ort-wasm-simd-threaded.jsep.wasm`) is about 3 MB.

Files the page fetched for `tiny.en` (the same names apply to the other models): from `huggingface.co/onnx-community/<model>/resolve/main/`: `config.json`, `generation_config.json`, `preprocessor_config.json`, `tokenizer.json`, `tokenizer_config.json`, `onnx/encoder_model_quantized.onnx`, `onnx/decoder_model_merged_quantized.onnx`; from `cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/`: `ort-wasm-simd-threaded.jsep.mjs` (13,540 B), `ort-wasm-simd-threaded.jsep.wasm` (2,988,171 B).

## Results by device

### iPhone, Safari (iOS 18.7, 4 cores, WebGPU reported)

| Model | Load | Clip | Transcribe | Crash |
|---|---|---|---|---|
| `tiny.en` | 9.1 s | 17.4 s | 1.5 s | none |
| `base.en` | 9.8 s | 16.9 s | 3.1 s | none |
| `small.en` | 26.5 s | 15.4 s | 11.1 s | none |

Transcripts (verbatim):

- `tiny.en`: "Maybe we can 0.5% 20 millimeters. Around 150 milligrams, sent an ill 100 micrograms at 0.815 induction started the X-MEDI-2 MIDI."
- `base.en`: "BOB vacane 0.5%, 20 millimeters, ocoronium 50 milligrams, fentanyl 100 micrograms, at 0.815, induction started, diximidito medin."
- `small.en`: "Bupivacain 0.5% 20 mm, Rokhoraia 50 mg, Rokhoraia of Intanil 100 micrograms, at 0815 induction started Dexmedito medin."

An earlier 3.4 s `tiny.en` clip returned "in the background." (near-silent or mistimed recording; kept as evidence that Whisper invents text on silence).

### Android (Samsung Browser 31 / Chrome 148 engine, Android 10, 8 cores, 8 GB, WebGPU reported)

Clean run, one load at a time. (A first run with two loads started together gave unreliable load times and is not used.)

| Model | Load | Clip | Transcribe | Crash |
|---|---|---|---|---|
| `tiny.en` | 18.6 s | 11.5 s | 5.1 s | none |
| `base.en` | 30.4 s | 13.0 s | 8.7 s | none |
| `small.en` | not tested | | | |

Transcripts (verbatim):

- `tiny.en`: "You'll be back at 0.5% 20mm, or cranium 50mm, spent an 100mm at 0.0850mm, induction started at X-Meditomedine."
- `base.en`: "The OB-Vac A and 0.5% 20 millimeters or cranium 50 milligrams, 50 milligrams microgram at 0.815 and that can start it. Take some video to me."

### Desktop Chrome (Chrome 158, Windows, 20 cores, 16 GB, WebGPU reported)

| Model | Load | Clip | Transcribe | Crash |
|---|---|---|---|---|
| `tiny.en` | 6.1 s | not recorded | | none |
| `base.en` | 4.8 s | 14.2 s | 3.3 s | none |
| `small.en` | not tested | | | |

`base.en` transcript: "Bühbe vacain 0.5%, 20 millimeters, rachronium 50 milligrams, fountain 100 microgram, at 0.815 and production started Dix medito medine."

## Findings against the pass bar

1. **Speed, load and stability: pass** for `tiny.en` and `base.en` on all three devices; `small.en` passes on the iPhone (load 26.5 s; 15.4 s of speech took 11.1 s, about 7 s per 10 s of speech). No tab crashed or reloaded in any run.
2. **Accuracy: not met on any model.** Numbers were right for `base.en` and `small.en` on iPhone and desktop, but not on Android: its `base.en` line lost the fentanyl dose ("50 milligrams microgram" where 100 mcg was said). `tiny.en` produced a wrong number on the iPhone ("150 milligrams" for 50). Drug names were mostly wrong in every run: the best result was `small.en` on the iPhone, with bupivacaine nearly right, and rocuronium and fentanyl wrong.
3. **Systematic errors in every model and device:** "millilitres" is heard as "millimeters" or "mm" (a unit mix-up in a dosing context); "oh eight fifteen" is heard as "0.815" (`small.en`: "0815"); drug names vary between runs and devices (the same word came out differently on each).
4. **Silence:** a near-silent clip produced invented text, so a silence check before transcribing is needed (Task B3).
5. **Microphone quality matters:** desktop (laptop microphone) was slightly worse than the iPhone for the same model.
6. **Size:** `base.en` is about 77 MB; `small.en` is about 249 MB, double the spec's 40 to 120 MB ceiling.
7. **Not tested:** `small.en` on Android and desktop; WebGPU on any device; a second voice or a quiet-room repeat. `small.en` on Android is expected, not measured, to miss the speed bar (`base.en` already took 8.7 s for 13 s of speech there).

## Decision

**Stop: Project 2 is not built in this version.** Decided on 2026-12-05 after the results above, without the Android `small.en` run.

Reasons:
1. The accuracy bar failed on every model and device. Drug names were wrong in nearly every run, and "millilitres" became "mm" or "millimeters" every time. In a clinical record, text that looks plausible but has a wrong drug, unit or dose is worse than no text.
2. The only model that came close, `small.en`, is a 249 MB download, double the spec's ceiling, and was already at the speed limit on the iPhone (11.1 s for 15.4 s of speech); Android was expected, not measured, to miss it.
3. A draft helper would still need every drug name, unit and time re-checked by the user, which is the work dictation is meant to save. It also adds a download manager, two relaxed security headers and a service-worker exception to a cognitive aid whose main promise is safe, offline, no-surprise behaviour.
4. The phone keyboard's own microphone already works in the record's text box today. It is not on-device by guarantee, which is why the record's banner forbids identifiers, but it is more accurate than these models.

Reversible: this can be reopened. A future round would start by testing a larger or purpose-built model, or one biased toward the app's drug vocabulary, with the same six phrases and the same pass bar. The spec and plan stay in the repository as the starting point; nothing from Stage B was built.

Cleanup after this decision: close draft PR #22 and delete `spike/whisper-device-test`; switch Vercel Deployment Protection back on.

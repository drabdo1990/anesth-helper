# On-device speech dictation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. (In this project the user runs each task in another agent while the controller prompts and verifies; one task = one prompt.)

**Goal:** Add an in-app microphone button to the anesthesia record's text box that turns speech into text on the device only, after an optional model download from Settings.

**Architecture:** Stage A is a throwaway browser test page that proves Whisper runs acceptably on the user's phones and fixes the model, device and file list. Stage B adds a model manager (Cache Storage), a Web Worker engine (Transformers.js), a recorder, a dictation state machine and a mic button inside `EntryInput`, plus the two header changes the feature needs. The model files are not in git: a build-time script fetches them into `public/speech/` on Vercel only.

**Tech Stack:** React 19, TypeScript strict, Zustand 5, Vite 6 (vite-plugin-pwa / workbox), Vitest 4, Playwright 1.65, `@huggingface/transformers` v3 (added in Task B2; used only inside a worker chunk).

**Spec:** `docs/superpowers/specs/2026-12-05-speech-dictation-design.md`

## Global Constraints

- English only. Engine: Whisper English-only model through Transformers.js in a Web Worker. No cloud engine, ever.
- The model is an **optional download from Settings**; the mic button is **hidden until the model is installed** (and the platform passed Stage A).
- Dictation is **tap to start, speak, tap to stop**; text appears after a few seconds and is **appended** to the box; the user still presses Add entry.
- Audio lives only in memory and is discarded when transcription returns or fails. Never stored, never sent.
- Headers (Stage B, `vercel.json`): `Permissions-Policy` becomes `microphone=(self)`; CSP `script-src` gains `'wasm-unsafe-eval'`; add `worker-src 'self'`. `connect-src` stays `'self'`. Nothing else is loosened.
- `EntryInput`'s interface `{ value, onChange, label, onFocus? }` is unchanged. Controls are at least 48 px. No horizontal scroll at 320 px.
- Existing tests are never edited or weakened. Baselines before this plan: 599 unit tests in 55 files, 114 E2E tests.
- No clinical value is invented or added. Phrases in the device test are speech inputs only.
- Clinical data stays DRAFT; the record banner "Do not enter names, hospital numbers or dates of birth." still applies to dictated text.
- Stage A code is throwaway: it lives only on branch `spike/whisper-device-test` and is never merged to `main`.

## Review Focus

Failure modes the spec implies that no single task's happy path covers (each has its pinning test in the owning task):

1. **New case while recording or transcribing:** dictated text must never land in the next patient's draft (privacy). Pinned in B6 (reducer/hook) and SP5 (E2E).
2. **Silence or noise:** Whisper invents words (for example "Thank you.") on silence; that must not be inserted. Pinned in B3 (`isSilent`) and B6.
3. **Cache evicted by the browser:** status says installed but a file is gone; the mic must disappear and Settings must say reinstall. Pinned in B2 (`refresh`).
4. **App sent to the background or the phone locked while recording:** recording is cancelled with a message, not left running. Pinned in B6.
5. **Dictated text longer than the box limit (2000):** appended text is cut to 2000 characters, as typing is. Pinned in B6.

## File Structure

| File | Responsibility |
|---|---|
| `public/speech-test.html` (spike branch only) | Stage A device test page |
| `src/lib/speech/config.ts` | Model id, device, dtype, paths, cache name, platform rule (values fixed from Stage A) |
| `src/lib/speech/types.ts` | `ModelStatus`, `SpeechManifest`, `Transcriber`, `Recording` |
| `src/lib/speech/modelManager.ts` | Download, status, delete, size of the model in Cache Storage |
| `src/lib/speech/useSpeechModel.ts` | React hooks over the manager |
| `src/lib/speech/audio.ts` | Pure helpers: `toMono`, `clampClip`, `isSilent` |
| `src/lib/speech/engine.worker.ts` | Worker that owns the model and transcribes |
| `src/lib/speech/engineClient.ts` | `Transcriber` over the worker (one worker per transcription, terminated after) |
| `src/lib/speech/recorder.ts` | Microphone to 16 kHz mono `Float32Array`; error messages |
| `src/lib/speech/runtime.ts` | Seam so E2E can stub the recorder and transcriber (DEV only) |
| `src/lib/speech/dictation.ts` | Pure reducer for the dictation states |
| `src/components/record/useDictation.ts`, `MicButton.tsx` | Hook and button used by `EntryInput` |
| `src/components/SpeechModelSection.tsx` | Settings section |
| `scripts/fetch-speech-model.mjs` | Build-time fetch of model and ORT files into `public/speech/` |
| `e2e/speech.spec.ts` | SP1 to SP7 |

---

# Stage A: device test (throwaway)

### Task A1: Test page and preview deployment

**Files (branch `spike/whisper-device-test`, cut from `main`):**
- Create: `public/speech-test.html`
- Modify: `vercel.json` (relax headers for this preview branch only)

**Interfaces:** none (throwaway).

- [ ] **Step 1: Branch**

```bash
git checkout main && git pull --ff-only && git checkout -b spike/whisper-device-test
```

- [ ] **Step 2: Relax headers on this branch only.** In `vercel.json` replace the `Permissions-Policy` value with `camera=(), microphone=(self), geolocation=()` and the CSP value with:

```
default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://cdn.jsdelivr.net https://huggingface.co https://*.huggingface.co https://*.hf.co; worker-src 'self' blob:; frame-ancestors 'none';
```

- [ ] **Step 3: Create `public/speech-test.html`**

```html
<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Speech device test</title>
<style>
  body{font:16px system-ui;margin:12px;max-width:640px}
  button,select{min-height:48px;font-size:16px;margin:4px 4px 4px 0}
  pre{white-space:pre-wrap;background:#eee;padding:8px;font-size:13px}
  li{margin:6px 0}
</style></head><body>
<h1>Whisper device test</h1>
<p id="env"></p>
<label>Model <select id="model">
  <option value="onnx-community/whisper-tiny.en">tiny.en</option>
  <option value="onnx-community/whisper-base.en">base.en</option>
</select></label>
<label>Device <select id="device"><option value="wasm">wasm</option><option value="webgpu">webgpu</option></select></label><br>
<button id="load">1. Load model</button>
<button id="rec" disabled>2. Start recording</button>
<span id="timer"></span>
<p>Read one phrase per clip (test phrases only, not dosing statements):</p>
<ol id="phrases"></ol>
<pre id="log">Ready.</pre>
<button id="files">3. List downloaded files</button>
<button id="copy">4. Copy results</button>
<script type="module">
import { pipeline } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3/+esm';

const PHRASES = [
  'Bupivacaine zero point five percent, twenty millilitres.',
  'Rocuronium fifty milligrams.',
  'Fentanyl one hundred micrograms.',
  'At oh eight fifteen.',
  'Induction started.',
  'Dexmedetomidine.',
];
const $ = (id) => document.getElementById(id);
const log = (s) => { $('log').textContent += '\n' + s; };
PHRASES.forEach((p) => { const li = document.createElement('li'); li.textContent = p; $('phrases').appendChild(li); });
$('env').textContent = `UA: ${navigator.userAgent} | webgpu: ${!!navigator.gpu} | cores: ${navigator.hardwareConcurrency} | memory(GB): ${navigator.deviceMemory ?? 'n/a'}`;
window.addEventListener('error', (e) => log('PAGE ERROR: ' + e.message));
window.addEventListener('unhandledrejection', (e) => log('PROMISE ERROR: ' + (e.reason?.message ?? e.reason)));

let asr = null; let loaded = null;
$('load').onclick = async () => {
  const id = $('model').value; const device = $('device').value;
  log(`Loading ${id} on ${device} ...`);
  const t0 = performance.now();
  try {
    asr = await pipeline('automatic-speech-recognition', id, {
      device,
      dtype: device === 'webgpu' ? { encoder_model: 'fp32', decoder_model_merged: 'q4' } : 'q8',
    });
    loaded = `${id} | ${device}`;
    log(`LOADED ${loaded} in ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    $('rec').disabled = false;
  } catch (e) { log('LOAD FAILED: ' + e.message); }
};

const resample = async (buf) => {
  const ctx = new AudioContext(); const dec = await ctx.decodeAudioData(buf); await ctx.close();
  const len = Math.ceil(dec.duration * 16000);
  const off = new OfflineAudioContext(1, len, 16000);
  const src = off.createBufferSource(); src.buffer = dec; src.connect(off.destination); src.start();
  return { audio: (await off.startRendering()).getChannelData(0), seconds: dec.duration };
};

let mr = null; let chunks = []; let stream = null; let tick = null; let t0 = 0;
$('rec').onclick = async () => {
  if (mr && mr.state === 'recording') { mr.stop(); return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    chunks = []; mr = new MediaRecorder(stream);
    mr.ondataavailable = (e) => chunks.push(e.data);
    mr.onstop = async () => {
      clearInterval(tick); $('timer').textContent = ''; $('rec').textContent = '2. Start recording';
      stream.getTracks().forEach((t) => t.stop());
      try {
        const { audio, seconds } = await resample(await new Blob(chunks).arrayBuffer());
        const t1 = performance.now();
        const out = await asr(audio);
        const took = (performance.now() - t1) / 1000;
        log(`CLIP ${seconds.toFixed(1)} s | ${loaded} | transcribe ${took.toFixed(1)} s | "${out.text.trim()}"`);
      } catch (e) { log('TRANSCRIBE FAILED: ' + e.message); }
    };
    mr.start(); t0 = Date.now(); $('rec').textContent = '2. Stop recording';
    tick = setInterval(() => { $('timer').textContent = ((Date.now() - t0) / 1000).toFixed(0) + ' s'; }, 500);
  } catch (e) { log('MIC FAILED: ' + e.name + ' ' + e.message); }
};

$('files').onclick = () => {
  const rows = performance.getEntriesByType('resource')
    .filter((r) => /huggingface|hf\.co|jsdelivr/.test(r.name) && /\.(onnx|json|wasm|mjs|txt)(\?|$)/.test(r.name))
    .map((r) => `${r.name} | ${r.encodedBodySize || r.transferSize} bytes`);
  log('FILES:\n' + rows.join('\n'));
};
$('copy').onclick = () => navigator.clipboard.writeText($('env').textContent + '\n' + $('log').textContent).then(() => log('Copied.'));
</script></body></html>
```

- [ ] **Step 4: Verify locally.** `npm run build` succeeds and `dist/speech-test.html` exists. Run `npm run dev`, open `http://localhost:5173/speech-test.html` in desktop Chrome: Load tiny.en (wasm), record a few seconds, confirm a `CLIP ...` line appears and "List downloaded files" prints `.onnx` and `.wasm` entries. (Local dev uses the unmodified dev headers; the CDN loads work because Vite dev sends no CSP.)

- [ ] **Step 5: Commit, push, deploy a preview.**

```bash
git add public/speech-test.html vercel.json
git commit -m "spike: whisper device test page (throwaway, do not merge)"
git push -u origin spike/whisper-device-test
gh pr create --draft --base main --head spike/whisper-device-test --title "SPIKE do not merge: whisper device test" --body "Throwaway preview to test on-device speech on phones. Never merge."
```

The Vercel bot comment on that draft PR contains the preview URL. The test page is `<preview-url>/speech-test.html`.

### Task A2: Run on the devices and decide (user + controller)

**Files:**
- Create (on `docs/speech-dictation-spec` branch): `docs/speech-device-test-results.md`

**Interfaces — Produces:** the decision values Task B1 needs: `SPEECH_MODEL_ID`, `SPEECH_DEVICE`, `SPEECH_DTYPE`, the exact asset file list with byte sizes, and the platform rule.

- [ ] **Step 1: The user runs the page on Android Chrome, iPhone Safari and desktop Chrome**, once per model (`tiny.en`, then `base.en`), device `wasm` first, then `webgpu` where the device has it. Per run: tap Load, read each of the six phrases as one clip (5 to 15 s), tap "List downloaded files", tap Copy results and paste the text to the controller.
- [ ] **Step 2: The controller writes `docs/speech-device-test-results.md`**: one table per device (model, device, load seconds, transcribe seconds for the 5 s and 15 s clips, tab survived yes/no, the six transcripts next to the six phrases) and the pasted file list.
- [ ] **Step 3: Decide against the pass bar** (spec): loads in under 60 s on Wi-Fi; a 10 s clip transcribes in under 10 s; no crash or reload; drug names and numbers mostly correct. Record per device pass/fail and the chosen model, device and dtype. If no device passes, stop here and tell the user. If iPhone fails, Stage B hides the button there (rule written in B1).
- [ ] **Step 4: Commit the results note** on `docs/speech-dictation-spec`: `git add docs/speech-device-test-results.md && git commit -m "docs: speech device test results and decision"`.

---

# Stage B: the feature (only if Stage A passes)

Branch `feat/speech-dictation` from `main`. Precondition: the spec, this plan and the results note are merged to `main` through a docs PR.

### Task B1: Config, types and recorded decisions

**Files:**
- Create: `src/lib/speech/config.ts`, `src/lib/speech/types.ts`
- Modify: `docs/superpowers/specs/2026-12-05-speech-dictation-design.md` (hosting decision, platform rule)

**Interfaces — Produces:**

```ts
// types.ts
export interface SpeechManifest { files: { path: string; bytes: number }[]; totalBytes: number }
export type ModelStatus =
  | { state: 'not-installed' }
  | { state: 'downloading'; doneBytes: number; totalBytes: number }
  | { state: 'installed'; totalBytes: number }
  | { state: 'error'; message: string };
export interface Transcriber { transcribe: (audio: Float32Array) => Promise<string>; dispose: () => void }
export interface Recording { stop: () => Promise<Float32Array>; cancel: () => void }
```

- [ ] **Step 1: Create `types.ts`** with exactly the block above.
- [ ] **Step 2: Create `config.ts`.** The three marked values come from the Task A2 decision; nothing else here is a choice.

```ts
// Values marked (A2) are fixed by docs/speech-device-test-results.md.
export const SPEECH_MODEL_ID = 'onnx-community/whisper-base.en'; // (A2) tiny.en or base.en
export const SPEECH_DEVICE: 'wasm' | 'webgpu' = 'wasm'; // (A2)
export const SPEECH_DTYPE = 'q8' as const; // (A2) the dtype that passed
export const SPEECH_BASE_PATH = '/speech/';
export const SPEECH_CACHE_NAME = 'speech-assets-v1';
export const MAX_CLIP_SECONDS = 60;

/** Stage A decided which platforms can dictate. Replace the body of `blockedPlatform` with the rule from the results note (for example an iOS version check); it returns false when every tested platform passed. */
export const blockedPlatform = (): boolean => false; // (A2)

export const speechPlatformSupported = (): boolean =>
  typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && !blockedPlatform();
```

- [ ] **Step 3: Edit the spec:** in section 1 replace the open hosting decision with: model files are **not in git**; `scripts/fetch-speech-model.mjs` fetches them into `public/speech/` during the Vercel build, so they are served from the same origin and `connect-src` stays `'self'`. Add the chosen model, device and platform rule.
- [ ] **Step 4: Run** `npx tsc -b` (clean) and commit: `git add -A && git commit -m "feat(speech): config, types and recorded Stage A decisions"`.

### Task B2: Model manager

**Files:**
- Create: `src/lib/speech/modelManager.ts`, `src/lib/speech/useSpeechModel.ts`, `src/lib/speech/__tests__/modelManager.test.ts`

**Interfaces — Consumes:** `SPEECH_BASE_PATH`, `SPEECH_CACHE_NAME`, `ModelStatus`, `SpeechManifest`.
**Produces:**

```ts
export interface ManagerDeps { cacheStorage: Pick<CacheStorage, 'open' | 'delete'> | undefined; fetchFn: typeof fetch; freeBytes: () => Promise<number | null> }
export const createModelManager: (deps?: ManagerDeps) => {
  getStatus: () => ModelStatus; subscribe: (l: () => void) => () => void;
  refresh: () => Promise<void>; download: () => Promise<void>; remove: () => Promise<void>;
  size: () => Promise<number | null>; // totalBytes from the manifest, null when unavailable
};
export const speechModel: ReturnType<typeof createModelManager>;
// useSpeechModel.ts
export const useSpeechModel: () => ModelStatus;      // also triggers one refresh() on first use
export const useSpeechInstalled: () => boolean;       // status installed && speechPlatformSupported()
```

- [ ] **Step 1: Add the dependency:** `npm install @huggingface/transformers@^3` (used by B4 only).
- [ ] **Step 2: Write the failing tests** in `src/lib/speech/__tests__/modelManager.test.ts` using in-memory fakes (vitest node environment; `Response` exists in Node 22):

```ts
import { describe, expect, it } from 'vitest';
import { createModelManager, type ManagerDeps } from '../modelManager';

const MANIFEST = { files: [{ path: '/speech/a.bin', bytes: 3 }, { path: '/speech/b.bin', bytes: 5 }], totalBytes: 8 };

const fakeCaches = () => {
  const stores = new Map<string, Map<string, string>>();
  const cacheStorage = {
    open: async (name: string) => {
      const m = stores.get(name) ?? new Map<string, string>();
      stores.set(name, m);
      return {
        match: async (k: string) => (m.has(k) ? new Response(m.get(k)) : undefined),
        put: async (k: string, r: Response) => { m.set(k, await r.text()); },
      } as unknown as Cache;
    },
    delete: async (name: string) => stores.delete(name),
  };
  return { stores, cacheStorage };
};

const deps = (over: Partial<ManagerDeps> & { failOn?: string } = {}) => {
  const c = fakeCaches();
  const d: ManagerDeps = {
    cacheStorage: c.cacheStorage,
    freeBytes: async () => 1_000_000,
    fetchFn: (async (url: string) => {
      if (url === '/speech/manifest.json') return new Response(JSON.stringify(MANIFEST));
      if (url === over.failOn) return new Response('x', { status: 500 });
      return new Response('abc'.repeat(2));
    }) as unknown as typeof fetch,
    ...over,
  };
  return { d, ...c };
};

describe('model manager', () => {
  it('downloads every file, then reports installed', async () => {
    const { d, stores } = deps();
    const m = createModelManager(d);
    await m.download();
    expect(m.getStatus()).toEqual({ state: 'installed', totalBytes: 8 });
    expect([...stores.get('speech-assets-v1')!.keys()].sort()).toEqual(['/speech/a.bin', '/speech/b.bin', '/speech/manifest.json']);
  });

  it('a failed file leaves nothing installed and reports the error', async () => {
    const { d, stores } = deps({ failOn: '/speech/b.bin' });
    const m = createModelManager(d);
    await m.download();
    expect(m.getStatus().state).toBe('error');
    expect(stores.has('speech-assets-v1')).toBe(false);
  });

  it('refuses to start when free storage is below 1.2 times the size', async () => {
    const { d } = deps({ freeBytes: async () => 9 });
    const m = createModelManager(d);
    await m.download();
    expect(m.getStatus()).toEqual({ state: 'error', message: 'Not enough free storage on this device.' });
  });

  it('refresh sees a missing file (cache evicted) as not installed', async () => {
    const { d, stores } = deps();
    const m = createModelManager(d);
    await m.download();
    stores.get('speech-assets-v1')!.delete('/speech/a.bin');
    await m.refresh();
    expect(m.getStatus()).toEqual({ state: 'not-installed' });
  });

  it('remove deletes the cache and reports not installed', async () => {
    const { d, stores } = deps();
    const m = createModelManager(d);
    await m.download();
    await m.remove();
    expect(m.getStatus()).toEqual({ state: 'not-installed' });
    expect(stores.has('speech-assets-v1')).toBe(false);
  });

  it('reports an error when the browser has no Cache Storage', async () => {
    const { d } = deps({ cacheStorage: undefined });
    const m = createModelManager(d);
    await m.download();
    expect(m.getStatus().state).toBe('error');
  });

  it('size returns the manifest total, null when the manifest is missing', async () => {
    expect(await createModelManager(deps().d).size()).toBe(8);
    const none = deps({ fetchFn: (async () => new Response('', { status: 404 })) as unknown as typeof fetch });
    expect(await createModelManager(none.d).size()).toBeNull();
  });
});
```

- [ ] **Step 3: Run** `npx vitest run src/lib/speech/__tests__/modelManager.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 4: Implement `modelManager.ts`**

```ts
import { SPEECH_BASE_PATH, SPEECH_CACHE_NAME } from './config';
import type { ModelStatus, SpeechManifest } from './types';

const MANIFEST_URL = `${SPEECH_BASE_PATH}manifest.json`;

export interface ManagerDeps {
  cacheStorage: Pick<CacheStorage, 'open' | 'delete'> | undefined;
  fetchFn: typeof fetch;
  freeBytes: () => Promise<number | null>;
}

const browserDeps = (): ManagerDeps => ({
  cacheStorage: typeof caches === 'undefined' ? undefined : caches,
  fetchFn: (...a) => fetch(...a),
  freeBytes: async () => {
    const e = await navigator.storage?.estimate?.();
    return e?.quota !== undefined && e.usage !== undefined ? e.quota - e.usage : null;
  },
});

const NO_CACHE: ModelStatus = { state: 'error', message: 'This browser cannot store the speech model.' };

export const createModelManager = (deps: ManagerDeps = browserDeps()) => {
  let status: ModelStatus = { state: 'not-installed' };
  const listeners = new Set<() => void>();
  const set = (s: ModelStatus): void => {
    status = s;
    listeners.forEach((l) => l());
  };

  const refresh = async (): Promise<void> => {
    if (status.state === 'downloading') return;
    if (!deps.cacheStorage) return set(NO_CACHE);
    const cache = await deps.cacheStorage.open(SPEECH_CACHE_NAME);
    const hit = await cache.match(MANIFEST_URL);
    if (!hit) return set({ state: 'not-installed' });
    const m = (await hit.json()) as SpeechManifest;
    for (const f of m.files) if (!(await cache.match(f.path))) return set({ state: 'not-installed' });
    set({ state: 'installed', totalBytes: m.totalBytes });
  };

  const download = async (): Promise<void> => {
    if (status.state === 'downloading') return;
    if (!deps.cacheStorage) return set(NO_CACHE);
    const storage = deps.cacheStorage;
    try {
      const mres = await deps.fetchFn(MANIFEST_URL);
      if (!mres.ok) throw new Error('The speech model is not available from this site.');
      const manifest = (await mres.json()) as SpeechManifest;
      const free = await deps.freeBytes();
      if (free !== null && free < manifest.totalBytes * 1.2) throw new Error('Not enough free storage on this device.');
      await storage.delete(SPEECH_CACHE_NAME);
      const cache = await storage.open(SPEECH_CACHE_NAME);
      let doneBytes = 0;
      set({ state: 'downloading', doneBytes, totalBytes: manifest.totalBytes });
      for (const f of manifest.files) {
        const res = await deps.fetchFn(f.path);
        if (!res.ok || !res.body) throw new Error(`Download failed (${f.path}).`);
        const reader = res.clone().body!.getReader();
        const counting = (async () => {
          for (;;) {
            const r = await reader.read();
            if (r.done) break;
            doneBytes += r.value.length;
            set({ state: 'downloading', doneBytes, totalBytes: manifest.totalBytes });
          }
        })();
        await Promise.all([cache.put(f.path, res), counting]);
      }
      // The manifest is written last: a half-finished download never reads as installed.
      await cache.put(MANIFEST_URL, new Response(JSON.stringify(manifest)));
      set({ state: 'installed', totalBytes: manifest.totalBytes });
    } catch (e) {
      await storage.delete(SPEECH_CACHE_NAME);
      set({ state: 'error', message: e instanceof Error ? e.message : 'Download failed.' });
    }
  };

  const remove = async (): Promise<void> => {
    await deps.cacheStorage?.delete(SPEECH_CACHE_NAME);
    set({ state: 'not-installed' });
  };

  const size = async (): Promise<number | null> => {
    try {
      const r = await deps.fetchFn(MANIFEST_URL);
      return r.ok ? ((await r.json()) as SpeechManifest).totalBytes : null;
    } catch {
      return null;
    }
  };

  return {
    getStatus: () => status,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    refresh,
    download,
    remove,
    size,
  };
};

export const speechModel = createModelManager();
```

- [ ] **Step 5: Implement `useSpeechModel.ts`**

```ts
import { useEffect, useSyncExternalStore } from 'react';
import { speechPlatformSupported } from './config';
import { speechModel } from './modelManager';
import type { ModelStatus } from './types';

let refreshed = false;

export const useSpeechModel = (): ModelStatus => {
  useEffect(() => {
    if (!refreshed) {
      refreshed = true;
      void speechModel.refresh();
    }
  }, []);
  return useSyncExternalStore(speechModel.subscribe, speechModel.getStatus);
};

export const useSpeechInstalled = (): boolean => useSpeechModel().state === 'installed' && speechPlatformSupported();
```

- [ ] **Step 6: Run** the model manager tests (expect all 7 pass) and `npx tsc -b` (clean). Failability proof: temporarily write the manifest *first* in `download`; the "failed file leaves nothing installed" test must still pass only because of the cache delete, so instead mutate by removing the `storage.delete` in the catch block and confirm that test fails; restore.
- [ ] **Step 7: Commit:** `git add -A && git commit -m "feat(speech): model manager over Cache Storage"`.

### Task B3: Audio helpers

**Files:**
- Create: `src/lib/speech/audio.ts`, `src/lib/speech/__tests__/audio.test.ts`

**Interfaces — Produces:**

```ts
export const TARGET_RATE = 16000;
export const toMono: (channels: Float32Array[]) => Float32Array;
export const clampClip: (audio: Float32Array, maxSeconds: number) => Float32Array;
export const isSilent: (audio: Float32Array, threshold?: number) => boolean; // RMS below threshold (default 0.005)
```

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest';
import { TARGET_RATE, clampClip, isSilent, toMono } from '../audio';

describe('audio helpers', () => {
  it('toMono averages channels sample by sample', () => {
    // (1+3)/2 = 2 and (0+2)/2 = 1
    expect(Array.from(toMono([Float32Array.of(1, 0), Float32Array.of(3, 2)]))).toEqual([2, 1]);
  });
  it('toMono of one channel returns it unchanged', () => {
    expect(Array.from(toMono([Float32Array.of(0.25, -0.5)]))).toEqual([0.25, -0.5]);
  });
  it('clampClip cuts to maxSeconds at 16 kHz and keeps shorter clips', () => {
    expect(clampClip(new Float32Array(20000), 1).length).toBe(TARGET_RATE);
    expect(clampClip(new Float32Array(100), 1).length).toBe(100);
  });
  it('isSilent: zeros are silent, a steady 0.1 is not (RMS 0.1 against 0.005)', () => {
    expect(isSilent(new Float32Array(1000))).toBe(true);
    expect(isSilent(new Float32Array(1000).fill(0.1))).toBe(false);
  });
  it('isSilent treats an empty clip as silent', () => {
    expect(isSilent(new Float32Array(0))).toBe(true);
  });
});
```

- [ ] **Step 2: Run** `npx vitest run src/lib/speech/__tests__/audio.test.ts`; expected FAIL.
- [ ] **Step 3: Implement**

```ts
export const TARGET_RATE = 16000;

export const toMono = (channels: Float32Array[]): Float32Array => {
  if (channels.length === 1) return channels[0];
  const out = new Float32Array(channels[0].length);
  for (const ch of channels) for (let i = 0; i < out.length; i++) out[i] += ch[i] / channels.length;
  return out;
};

export const clampClip = (audio: Float32Array, maxSeconds: number): Float32Array =>
  audio.length > maxSeconds * TARGET_RATE ? audio.slice(0, maxSeconds * TARGET_RATE) : audio;

/** Whisper invents words on silence, so a clip this quiet is never transcribed. 0.005 is an engineering default; tune it from the Stage A recordings if real speech is flagged. */
export const isSilent = (audio: Float32Array, threshold = 0.005): boolean => {
  if (audio.length === 0) return true;
  let sum = 0;
  for (let i = 0; i < audio.length; i++) sum += audio[i] * audio[i];
  return Math.sqrt(sum / audio.length) < threshold;
};
```

- [ ] **Step 4: Run tests (5 pass) and tsc. Mutation:** change `<` to `>` in `isSilent`; the two silence tests must fail; restore.
- [ ] **Step 5: Commit:** `git add -A && git commit -m "feat(speech): pure audio helpers"`.

### Task B4: Engine worker and client

**Files:**
- Create: `src/lib/speech/engine.worker.ts`, `src/lib/speech/engineClient.ts`, `src/lib/speech/__tests__/engineClient.test.ts`

**Interfaces — Consumes:** `Transcriber` (B1), config values. **Produces:** `createWorkerTranscriber(make?): Transcriber`.

- [ ] **Step 1: Write the failing tests** (a fake worker; the real worker is exercised on devices in B8)

```ts
import { describe, expect, it } from 'vitest';
import { createWorkerTranscriber, type WorkerLike } from '../engineClient';

const fakeWorker = (reply: (w: FakeWorker, audio: Float32Array) => void) => {
  class FakeWorker implements WorkerLike {
    terminated = false;
    onmessage: ((e: MessageEvent) => void) | null = null;
    onerror: ((e: ErrorEvent) => void) | null = null;
    postMessage(m: unknown): void { reply(this, (m as { audio: Float32Array }).audio); }
    terminate(): void { this.terminated = true; }
  }
  return new FakeWorker();
};

describe('worker transcriber', () => {
  it('resolves with the text and terminates the worker on dispose', async () => {
    const w = fakeWorker((self) => self.onmessage?.({ data: { type: 'result', text: 'induction started' } } as MessageEvent));
    const t = createWorkerTranscriber(() => w);
    expect(await t.transcribe(new Float32Array(10))).toBe('induction started');
    t.dispose();
    expect(w.terminated).toBe(true);
  });
  it('rejects with the engine message on an error reply', async () => {
    const w = fakeWorker((self) => self.onmessage?.({ data: { type: 'error', message: 'out of memory' } } as MessageEvent));
    const t = createWorkerTranscriber(() => w);
    await expect(t.transcribe(new Float32Array(10))).rejects.toThrow('out of memory');
  });
  it('rejects when the worker fails to start', async () => {
    const w = fakeWorker((self) => self.onerror?.({} as ErrorEvent));
    const t = createWorkerTranscriber(() => w);
    await expect(t.transcribe(new Float32Array(10))).rejects.toThrow('The speech engine failed to start.');
  });
});
```

- [ ] **Step 2: Run; expected FAIL.**
- [ ] **Step 3: Implement `engineClient.ts`**

```ts
import type { Transcriber } from './types';

export interface WorkerLike {
  postMessage: (m: unknown, t?: Transferable[]) => void;
  terminate: () => void;
  onmessage: ((e: MessageEvent) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
}

type Reply = { type: 'result'; text: string } | { type: 'error'; message: string };

/** One worker per transcription, terminated by dispose(), so the model's memory is freed after each clip. */
export const createWorkerTranscriber = (
  make: () => WorkerLike = () => new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' }),
): Transcriber => {
  let w: WorkerLike | null = null;
  return {
    transcribe: (audio) =>
      new Promise<string>((resolve, reject) => {
        w = make();
        w.onmessage = (e) => {
          const d = e.data as Reply;
          if (d.type === 'result') resolve(d.text);
          else reject(new Error(d.message));
        };
        w.onerror = () => reject(new Error('The speech engine failed to start.'));
        w.postMessage({ audio }, [audio.buffer]);
      }),
    dispose: () => {
      w?.terminate();
      w = null;
    },
  };
};
```

- [ ] **Step 4: Implement `engine.worker.ts`.** The call shape is the one Stage A proved in `speech-test.html`; if the installed library's types differ, adjust the options object, not the behaviour.

```ts
/// <reference lib="webworker" />
import { env, pipeline } from '@huggingface/transformers';
import { SPEECH_BASE_PATH, SPEECH_DEVICE, SPEECH_DTYPE, SPEECH_MODEL_ID } from './config';

// Everything comes from this site (cached by the model manager); nothing is fetched from the internet.
env.allowRemoteModels = false;
env.allowLocalModels = true;
env.localModelPath = `${SPEECH_BASE_PATH}models/`;
if (env.backends.onnx.wasm) env.backends.onnx.wasm.wasmPaths = `${SPEECH_BASE_PATH}ort/`;

self.onmessage = async (e: MessageEvent<{ audio: Float32Array }>) => {
  try {
    const asr = await pipeline('automatic-speech-recognition', SPEECH_MODEL_ID, { device: SPEECH_DEVICE, dtype: SPEECH_DTYPE });
    const out = await asr(e.data.audio);
    const text = Array.isArray(out) ? out.map((o) => o.text).join(' ') : out.text;
    self.postMessage({ type: 'result', text });
  } catch (err) {
    self.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) });
  }
};
```

- [ ] **Step 5: Run** the 3 client tests, `npx tsc -b`, and `npm run build` (the worker must bundle; note the chunk size in the report).
- [ ] **Step 6: Commit:** `git add -A && git commit -m "feat(speech): worker engine and transcriber client"`.

### Task B5: Recorder and runtime seam

**Files:**
- Create: `src/lib/speech/recorder.ts`, `src/lib/speech/runtime.ts`, `src/lib/speech/__tests__/recorder.test.ts`

**Interfaces — Produces:**

```ts
export const micErrorMessage: (e: unknown) => string;
export const startRecording: () => Promise<Recording>;
export interface SpeechRuntime { startRecording: () => Promise<Recording>; createTranscriber: () => Transcriber }
declare global { interface Window { __speechTest?: SpeechRuntime } }
export const speechRuntime: () => SpeechRuntime;
```

- [ ] **Step 1: Write the failing test** (only the pure part; capture is proven on devices)

```ts
import { describe, expect, it } from 'vitest';
import { micErrorMessage } from '../recorder';

const named = (name: string) => Object.assign(new Error('x'), { name });

describe('micErrorMessage', () => {
  it('permission denied', () => {
    expect(micErrorMessage(named('NotAllowedError'))).toBe('Microphone access was blocked. Allow the microphone for this site, or type instead.');
  });
  it('no microphone', () => {
    expect(micErrorMessage(named('NotFoundError'))).toBe('No microphone was found on this device.');
  });
  it('anything else', () => {
    expect(micErrorMessage(new Error('boom'))).toBe('Recording failed. Type instead.');
  });
});
```

- [ ] **Step 2: Run; expected FAIL.**
- [ ] **Step 3: Implement `recorder.ts`**

```ts
import { TARGET_RATE, toMono } from './audio';
import type { Recording } from './types';

export const micErrorMessage = (e: unknown): string => {
  const name = e instanceof Error ? e.name : '';
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'Microphone access was blocked. Allow the microphone for this site, or type instead.';
  if (name === 'NotFoundError') return 'No microphone was found on this device.';
  return 'Recording failed. Type instead.';
};

/** Decodes the recorded blob and resamples it to 16 kHz mono with the browser's own resampler (the same approach Stage A proved). */
const toAudio = async (blob: Blob): Promise<Float32Array> => {
  const ctx = new AudioContext();
  const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
  await ctx.close();
  const off = new OfflineAudioContext(1, Math.ceil(decoded.duration * TARGET_RATE), TARGET_RATE);
  const src = off.createBufferSource();
  src.buffer = decoded;
  src.connect(off.destination);
  src.start();
  const rendered = await off.startRendering();
  return toMono([rendered.getChannelData(0)]);
};

export const startRecording = async (): Promise<Recording> => {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const chunks: Blob[] = [];
  const mr = new MediaRecorder(stream);
  mr.ondataavailable = (e) => chunks.push(e.data);
  const release = (): void => stream.getTracks().forEach((t) => t.stop());
  mr.start();
  return {
    stop: () =>
      new Promise<Float32Array>((resolve, reject) => {
        mr.onstop = () => {
          release();
          toAudio(new Blob(chunks)).then(resolve, reject);
        };
        mr.stop();
      }),
    cancel: () => {
      mr.onstop = null;
      if (mr.state !== 'inactive') mr.stop();
      release();
    },
  };
};
```

- [ ] **Step 4: Implement `runtime.ts`**

```ts
import { createWorkerTranscriber } from './engineClient';
import { startRecording } from './recorder';
import type { Recording, Transcriber } from './types';

export interface SpeechRuntime {
  startRecording: () => Promise<Recording>;
  createTranscriber: () => Transcriber;
}

declare global {
  interface Window {
    __speechTest?: SpeechRuntime;
  }
}

const real: SpeechRuntime = { startRecording, createTranscriber: () => createWorkerTranscriber() };

/** E2E replaces the recorder and engine through window.__speechTest. The override exists only in dev builds (the branch is removed from production). */
export const speechRuntime = (): SpeechRuntime => (import.meta.env.DEV && window.__speechTest) || real;
```

- [ ] **Step 5: Run** the 3 tests, `npx tsc -b`. Confirm the production build has no `__speechTest` string: `npm run build` then search `dist/assets/*.js` for `__speechTest` (expect none).
- [ ] **Step 6: Commit:** `git add -A && git commit -m "feat(speech): recorder and dev-only runtime seam"`.

### Task B6: Dictation state machine and hook

**Files:**
- Create: `src/lib/speech/dictation.ts`, `src/lib/speech/__tests__/dictation.test.ts`, `src/components/record/useDictation.ts`

**Interfaces — Consumes:** `speechRuntime`, `clampClip`, `isSilent`, `MAX_CLIP_SECONDS`, `micErrorMessage`, `useAppStore.getState().caseEpoch`.
**Produces:**

```ts
export type DictationState = { phase: 'idle' } | { phase: 'recording'; startedAt: number } | { phase: 'transcribing' } | { phase: 'error'; message: string };
export type DictationEvent = { type: 'start'; at: number } | { type: 'stop' } | { type: 'done' } | { type: 'fail'; message: string } | { type: 'reset' };
export const dictationReducer: (s: DictationState, e: DictationEvent) => DictationState;
export const appendDictation: (current: string, text: string, max: number) => string;
export const useDictation: (append: (text: string) => void) => { state: DictationState; seconds: number; toggle: () => void };
```

- [ ] **Step 1: Write the failing tests**

```ts
import { describe, expect, it } from 'vitest';
import { appendDictation, dictationReducer, type DictationState } from '../dictation';

const idle: DictationState = { phase: 'idle' };

describe('dictation reducer', () => {
  it('idle -> recording -> transcribing -> idle', () => {
    const r = dictationReducer(idle, { type: 'start', at: 5 });
    expect(r).toEqual({ phase: 'recording', startedAt: 5 });
    const t = dictationReducer(r, { type: 'stop' });
    expect(t).toEqual({ phase: 'transcribing' });
    expect(dictationReducer(t, { type: 'done' })).toEqual(idle);
  });
  it('ignores start while recording or transcribing and stop while idle', () => {
    const rec = dictationReducer(idle, { type: 'start', at: 1 });
    expect(dictationReducer(rec, { type: 'start', at: 2 })).toBe(rec);
    expect(dictationReducer({ phase: 'transcribing' }, { type: 'start', at: 2 })).toEqual({ phase: 'transcribing' });
    expect(dictationReducer(idle, { type: 'stop' })).toBe(idle);
  });
  it('fail from any phase shows the message, and a new start clears it', () => {
    const e = dictationReducer({ phase: 'transcribing' }, { type: 'fail', message: 'No speech heard.' });
    expect(e).toEqual({ phase: 'error', message: 'No speech heard.' });
    expect(dictationReducer(e, { type: 'start', at: 9 })).toEqual({ phase: 'recording', startedAt: 9 });
  });
  it('reset returns to idle', () => {
    expect(dictationReducer({ phase: 'error', message: 'x' }, { type: 'reset' })).toEqual(idle);
  });
});

describe('appendDictation', () => {
  it('joins with one space and trims', () => {
    expect(appendDictation('Induction', ' started ', 2000)).toBe('Induction started');
    expect(appendDictation('Induction ', 'started', 2000)).toBe('Induction started');
  });
  it('fills an empty box with the bare text', () => {
    expect(appendDictation('', 'started', 2000)).toBe('started');
  });
  it('cuts to the box limit like typing does', () => {
    expect(appendDictation('a'.repeat(1995), 'bbbbbbbbbb', 2000)).toHaveLength(2000);
  });
});
```

- [ ] **Step 2: Run; expected FAIL.**
- [ ] **Step 3: Implement `dictation.ts`**

```ts
export type DictationState =
  | { phase: 'idle' }
  | { phase: 'recording'; startedAt: number }
  | { phase: 'transcribing' }
  | { phase: 'error'; message: string };

export type DictationEvent =
  | { type: 'start'; at: number }
  | { type: 'stop' }
  | { type: 'done' }
  | { type: 'fail'; message: string }
  | { type: 'reset' };

export const dictationReducer = (s: DictationState, e: DictationEvent): DictationState => {
  switch (e.type) {
    case 'start':
      return s.phase === 'idle' || s.phase === 'error' ? { phase: 'recording', startedAt: e.at } : s;
    case 'stop':
      return s.phase === 'recording' ? { phase: 'transcribing' } : s;
    case 'done':
      return s.phase === 'transcribing' ? { phase: 'idle' } : s;
    case 'fail':
      return { phase: 'error', message: e.message };
    case 'reset':
      return { phase: 'idle' };
  }
};

export const appendDictation = (current: string, text: string, max: number): string =>
  `${current.trimEnd()}${current.trim() === '' ? '' : ' '}${text.trim()}`.slice(0, max);
```

- [ ] **Step 4: Implement `useDictation.ts`.** `caseEpoch` is read from the store when recording starts and again when the text arrives; a change means New case happened and the text is dropped.

```ts
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { dictationReducer } from '../../lib/speech/dictation';
import { MAX_CLIP_SECONDS } from '../../lib/speech/config';
import { clampClip, isSilent } from '../../lib/speech/audio';
import { micErrorMessage } from '../../lib/speech/recorder';
import { speechRuntime } from '../../lib/speech/runtime';
import type { Recording } from '../../lib/speech/types';
import { useAppStore } from '../../store/useAppStore';

export const useDictation = (append: (text: string) => void) => {
  const [state, dispatch] = useReducer(dictationReducer, { phase: 'idle' });
  const [seconds, setSeconds] = useState(0);
  const rec = useRef<Recording | null>(null);
  const epoch = useRef(0);
  const appendRef = useRef(append);
  appendRef.current = append;

  const stop = useCallback(async () => {
    const r = rec.current;
    if (!r) return;
    rec.current = null;
    dispatch({ type: 'stop' });
    try {
      const audio = clampClip(await r.stop(), MAX_CLIP_SECONDS);
      if (isSilent(audio)) return dispatch({ type: 'fail', message: 'No speech heard. Try again closer to the microphone.' });
      const t = speechRuntime().createTranscriber();
      try {
        const text = (await t.transcribe(audio)).trim();
        // New case since recording began: the text belongs to the previous patient, so it is dropped.
        if (text !== '' && useAppStore.getState().caseEpoch === epoch.current) appendRef.current(text);
      } finally {
        t.dispose();
      }
      dispatch({ type: 'done' });
    } catch (e) {
      dispatch({ type: 'fail', message: e instanceof Error && e.message ? `Dictation failed: ${e.message}` : 'Dictation failed. Type instead.' });
    }
  }, []);

  const start = useCallback(async () => {
    epoch.current = useAppStore.getState().caseEpoch;
    try {
      rec.current = await speechRuntime().startRecording();
      dispatch({ type: 'start', at: Date.now() });
    } catch (e) {
      dispatch({ type: 'fail', message: micErrorMessage(e) });
    }
  }, []);

  const cancel = useCallback((message: string) => {
    rec.current?.cancel();
    rec.current = null;
    dispatch({ type: 'fail', message });
  }, []);

  // While recording: tick the timer, end at the maximum length, and cancel if the app is left or New case happens.
  useEffect(() => {
    if (state.phase !== 'recording') return;
    const started = state.startedAt;
    setSeconds(0);
    const tick = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 250);
    const limit = setTimeout(() => void stop(), MAX_CLIP_SECONDS * 1000);
    const onHide = (): void => {
      if (document.visibilityState === 'hidden') cancel('Recording stopped because the app was left.');
    };
    document.addEventListener('visibilitychange', onHide);
    const unsub = useAppStore.subscribe((s) => {
      if (s.caseEpoch !== epoch.current) cancel('Recording cancelled by New case.');
    });
    return () => {
      clearInterval(tick);
      clearTimeout(limit);
      document.removeEventListener('visibilitychange', onHide);
      unsub();
    };
  }, [state, stop, cancel]);

  useEffect(() => () => rec.current?.cancel(), []);

  const toggle = useCallback(() => {
    if (state.phase === 'recording') void stop();
    else if (state.phase !== 'transcribing') void start();
  }, [state.phase, stop, start]);

  return { state, seconds, toggle };
};
```

- [ ] **Step 5: Run** the reducer tests (7 pass) and `npx tsc -b`. Mutation: make `start` also accept `transcribing`; the "ignores start" test must fail; restore.
- [ ] **Step 6: Commit:** `git add -A && git commit -m "feat(speech): dictation state machine and hook"`.

### Task B7: Mic button, Settings section and E2E

**Files:**
- Create: `src/components/record/MicButton.tsx`, `src/components/SpeechModelSection.tsx`, `e2e/speech.spec.ts`
- Modify: `src/components/record/EntryInput.tsx`, `src/components/SettingsSheet.tsx` (mount the section; read the file for where the other sections sit)

**Interfaces — Consumes:** `useDictation`, `appendDictation`, `useSpeechInstalled`, `useSpeechModel`, `speechModel`, `speechPlatformSupported`.
**Produces:** `EntryInput` keeps `{ value, onChange, label, onFocus? }`; renders `MicButton` only when `useSpeechInstalled()`.

- [ ] **Step 1: Implement `MicButton.tsx`**

```tsx
import React from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { appendDictation } from '../../lib/speech/dictation';
import { useDictation } from './useDictation';

export const ENTRY_MAX_LENGTH = 2000;

export const MicButton: React.FC<{ value: string; onChange: (v: string) => void; label: string }> = ({ value, onChange, label }) => {
  const valueRef = React.useRef(value);
  valueRef.current = value;
  const { state, seconds, toggle } = useDictation((text) => onChange(appendDictation(valueRef.current, text, ENTRY_MAX_LENGTH)));
  const busy = state.phase === 'transcribing';
  const recording = state.phase === 'recording';
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        onClick={toggle}
        disabled={busy}
        aria-label={recording ? `Stop dictating ${label}` : `Dictate ${label}`}
        className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-3 text-sm font-bold touch-manipulation disabled:opacity-60 ${
          recording ? 'border-red-400 bg-red-500 text-white' : 'border-clinical-border bg-clinical-card text-slate-200'
        }`}
      >
        {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : recording ? <Square className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
        {busy ? 'Transcribing…' : recording ? `Stop (${seconds} s)` : 'Dictate'}
      </button>
      {state.phase === 'error' && <p role="alert" className="text-xs text-red-300">{state.message}</p>}
    </div>
  );
};
```

- [ ] **Step 2: Modify `EntryInput.tsx`.** Wrap the textarea and render the button below it only when installed; keep the exported props identical:

```tsx
import React from 'react';
import { useSpeechInstalled } from '../../lib/speech/useSpeechModel';
import { ENTRY_MAX_LENGTH, MicButton } from './MicButton';

/** The record's text box. Typing and the phone keyboard's microphone both work here; the in-app Dictate button appears once the speech model is installed. */
export const EntryInput: React.FC<{ value: string; onChange: (v: string) => void; label: string; onFocus?: () => void }> = ({ value, onChange, label, onFocus }) => {
  const dictation = useSpeechInstalled();
  return (
    <div className="flex flex-col gap-2">
      <textarea
        aria-label={label}
        value={value}
        rows={3}
        maxLength={ENTRY_MAX_LENGTH}
        onChange={(e) => onChange(e.target.value)}
        onFocus={onFocus}
        className="min-h-[48px] w-full resize-y whitespace-pre-wrap break-words rounded-xl border border-clinical-border bg-clinical-card p-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
      />
      {dictation && <MicButton value={value} onChange={onChange} label={label} />}
    </div>
  );
};
```

- [ ] **Step 3: Implement `SpeechModelSection.tsx`** and mount it in `SettingsSheet.tsx` (follow the file's existing section markup and heading style):

```tsx
import React, { useEffect, useState } from 'react';
import { speechPlatformSupported } from '../lib/speech/config';
import { speechModel } from '../lib/speech/modelManager';
import { useSpeechModel } from '../lib/speech/useSpeechModel';

const mb = (b: number): string => `${Math.round(b / 1e6)} MB`;
const btn = 'min-h-[48px] rounded-xl border border-clinical-border bg-clinical-card px-3 text-sm font-bold text-slate-200 touch-manipulation disabled:opacity-40';

export const SpeechModelSection: React.FC = () => {
  const status = useSpeechModel();
  const [size, setSize] = useState<number | null>(null);
  useEffect(() => {
    void speechModel.size().then(setSize);
  }, []);
  if (!speechPlatformSupported()) return null;
  return (
    <section aria-label="Speech to text" className="flex flex-col gap-2">
      <h3 className="text-sm font-extrabold text-slate-100">Speech to text (English)</h3>
      <p className="text-xs text-slate-400">Audio is processed on this device and never stored or sent. Download once on Wi-Fi; the Dictate button appears in the record after that.</p>
      {status.state === 'not-installed' && (
        <button type="button" className={btn} disabled={size === null} onClick={() => void speechModel.download()}>
          {size === null ? 'Speech model not available' : `Download speech model (${mb(size)})`}
        </button>
      )}
      {status.state === 'downloading' && (
        <div role="status">
          <progress className="w-full" value={status.doneBytes} max={status.totalBytes} aria-label="Speech model download" />
          <p className="text-xs text-slate-300">{mb(status.doneBytes)} of {mb(status.totalBytes)}</p>
        </div>
      )}
      {status.state === 'installed' && (
        <>
          <p className="text-xs text-slate-300">Speech model installed ({mb(status.totalBytes)}).</p>
          <button type="button" className={btn} onClick={() => void speechModel.remove()}>Delete speech model</button>
        </>
      )}
      {status.state === 'error' && (
        <>
          <p role="alert" className="text-xs text-red-300">{status.message}</p>
          <button type="button" className={btn} onClick={() => void speechModel.download()}>Try again</button>
        </>
      )}
    </section>
  );
};
```

- [ ] **Step 4: Write `e2e/speech.spec.ts`.** Read `e2e/record.spec.ts` first and reuse its helpers and its way of opening the Pre-op Note step and Settings. The stub replaces the engine through `window.__speechTest`; the installed state is made real by seeding Cache Storage and a route for the manifest. Tests:
  - **SP1:** with nothing cached, the Pre-op Note step has no `Dictate` button; Settings shows "Speech model not available" or the Download button, never a Dictate control.
  - **SP2:** route `**/speech/manifest.json` and two tiny files (`/speech/a.bin`, `/speech/b.bin`; manifest `{files:[{path:'/speech/a.bin',bytes:3},{path:'/speech/b.bin',bytes:5}],totalBytes:8}`); in Settings click `Download speech model (0 MB)`; expect "Speech model installed"; close Settings; the Note step now shows `Dictate Pre-op entry text`. Click Delete speech model; the button disappears.
  - **SP3:** install as in SP2 (seed the cache via `addInitScript` so it persists across reload); stub `window.__speechTest = { startRecording: async () => ({ stop: async () => new Float32Array(16000).fill(0.1), cancel() {} }), createTranscriber: () => ({ transcribe: async () => 'induction started', dispose() {} }) }`; type `Pre-op` text "Consent", click Dictate, click Stop, expect the textarea value `Consent induction started`.
  - **SP4:** stub `startRecording` to throw `Object.assign(new Error('x'), { name: 'NotAllowedError' })`; click Dictate; expect the alert "Microphone access was blocked. Allow the microphone for this site, or type instead."; typing in the textarea and Add entry still works.
  - **SP5:** transcriber waits on a promise the test resolves later; click Dictate, Stop; before resolving, trigger New case (open Dosing, click New case, as REC5 does); resolve; go back to Pre-op Note; expect the textarea empty (the dictated text was dropped).
  - **SP6:** stub returns silent audio (`new Float32Array(16000)`); expect the alert "No speech heard. Try again closer to the microphone." and the textarea unchanged.
  - **SP7:** at 320 px with the model installed, `Dictate` has a bounding-box height of at least 48 and the page has no horizontal overflow (`scrollWidth - clientWidth` is 0).
- [ ] **Step 5: Run** `npx tsc -b`, `npm test` (599 + the new unit tests), `npm run build`, then `npm run test:e2e` **twice** (expect 114 + 7 = 121 passed both times; existing tests unedited). Failability proofs, each failing the named test and restored afterwards: drop the epoch comparison in `useDictation` (SP5 fails); remove the `isSilent` check (SP6 fails); render `MicButton` regardless of `useSpeechInstalled()` (SP1 fails).
- [ ] **Step 6: Commit:** `git add -A && git commit -m "feat(speech): Dictate button in the record and Speech model settings"`.

### Task B8: Hosting, headers, service worker, docs and the device check

**Files:**
- Create: `scripts/fetch-speech-model.mjs`, `docs/e2e-audit-2026-12-05-speech-dictation.md`
- Modify: `vercel.json`, `vite.config.ts`, `.gitignore`, `README.md`, `PRIVACY.md`, `SECURITY.md`

**Interfaces — Consumes:** the Stage A asset list (Task A2) and `SPEECH_MODEL_ID`.

- [ ] **Step 1: `.gitignore`:** add the line `public/speech/`.
- [ ] **Step 2: Create `scripts/fetch-speech-model.mjs`.** Behaviour (write it exactly this way): read `SPEECH_MODEL_ID` by importing nothing from `src` (duplicate the id as a constant at the top with the comment `keep equal to src/lib/speech/config.ts`); for each file in the `FILES` list (from the Stage A results: the model's `config.json`, tokenizer and preprocessor JSON files and the two `.onnx` files for the chosen dtype, saved under `public/speech/models/<id>/...`) fetch `https://huggingface.co/<id>/resolve/main/<file>` with Node's `fetch`, write it to disk, and record its byte length; copy the ONNX Runtime `.wasm` and `.mjs` files that Stage A's file list shows from `node_modules/onnxruntime-web/dist/` to `public/speech/ort/`; finally write `public/speech/manifest.json` as `{ files: [{ path: '/speech/...', bytes }], totalBytes }` covering every file. Exit non-zero on any failed download. When the environment variable `SKIP_SPEECH_MODEL=1` is set, exit 0 immediately (CI and local runs).
- [ ] **Step 3: `vercel.json`:** set `buildCommand` to `node scripts/fetch-speech-model.mjs && npm run verify`; set `Permissions-Policy` to `camera=(), microphone=(self), geolocation=()`; in the CSP add `'wasm-unsafe-eval'` to `script-src` and add `worker-src 'self';`. `connect-src` stays `'self'`.
- [ ] **Step 4: `vite.config.ts`:** in `workbox` add `globIgnores: ['speech/**']`, and replace the comment "No runtime caching" with a note that the speech files are cached by the model manager (not precached). Keep everything else.
- [ ] **Step 5: Run the fetch script once for real** (`node scripts/fetch-speech-model.mjs`), then `npm run build` and `npm run preview`; in the preview open Settings, Download, wait for Installed, turn the network off in DevTools and confirm Dictate works offline on desktop Chrome. Then delete `public/speech/` (it is git-ignored) before the gates.
- [ ] **Step 6: Docs.** README: a "Speech to text" paragraph (English, optional download from Settings, on-device, audio never stored or sent) and updated test counts; PRIVACY.md and SECURITY.md: the microphone permission, on-device processing, the optional model download from this site, the two relaxed headers and why. Keep every other statement unchanged.
- [ ] **Step 7: Audit doc** `docs/e2e-audit-2026-12-05-speech-dictation.md`: real tails of `tsc`, `npm test`, `npm run build`, both `npm run test:e2e` runs, the SP1 to SP7 list, the mutation proofs from B7, and a **device check** table the user fills in on the deployed preview: for Android Chrome, iPhone Safari and desktop, whether Settings download works, whether Dictate transcribes the six Stage A phrases, and the load and transcribe times.
- [ ] **Step 8: Gates and commit:** `npx tsc -b`, `npm test`, `npm run build`, `npm run test:e2e` twice, all green. `git add -A && git commit -m "feat(speech): hosting script, headers and docs"`.
- [ ] **Step 9 (user): device check on the Vercel preview** of the PR before merge; the controller records the results in the audit doc.

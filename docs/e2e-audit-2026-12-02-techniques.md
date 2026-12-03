# E2E & Verification Audit: Intra-op Anesthesia Types (2026-12-02 / 2026-12-03)

Supersedes nothing in `docs/e2e-audit-2026-11-25.md` and adds full automated and manual verification for the new **Intra-op Anesthesia Types** workflows in `e2e/techniques.spec.ts` against Chrome + Vite dev server (`http://localhost:5173`). Expected values were computed by hand from the cited reference data and formulas (`src/lib/calc/*`, `src/data/*`), never copied from app output.

## Scope

- **Branch / HEAD verified:** `feat/intraop-anesthesia-types` @ `e7f6d91` (`DATA_VERSION = '2026.12.02-draft35'`)
- **Features covered:**
  - Anesthesia-type chip bar (`GA` on by default, `Neuraxial`, `Nerve block`, `Sedation/MAC`, `TIVA`), fixed view ordering with `Lists` last, and `New case` reset.
  - Shared `TechniqueWorkflow` (Adult/Pediatric view switch, four phase tabs `Prepare / Perform / Monitor / Complications`, repeating cycle timers that continue alerting across view switches without duplicate timer instances).
  - `NeuraxialPanel` (adult spinal/epidural/EPCA reference regimens, Miller weight-banded pediatric spinal bupivacaine cards, weight-scaled pediatric caudal cards with volume ceiling & dilute concentration handling, dermatomal block-height tracker, SOS -> LAST link, shared LA logging).
  - `BlockPanel` (14 ultrasound-guided upper-limb, lower-limb, and truncal blocks, Miller Table 45-11 pediatric weight bands, per-side vs total dosing, Left/Right/Both sides + mandatory "Stop before you block" confirmation gate clearing on side change and log, volume ceiling warning, vasoconstrictor contraindications, shared LA logging).
  - `SedationPanel` (ASA sedation depth selector Minimal/Moderate/Deep + monitoring, manual TBW infusion calculator, `Enter actual weight` guard, source discrepancy banners, `NoSourceValue` for omitted agents).
  - `TivaPanel` (cited induction bolus reference, manual TBW maintenance infusion calculator, explicit manual-only / no-TCI notice, pediatric PRIS caution & age-derived `<3 years` propofol warning).
  - Case-wide shared local anesthetic total across `Neuraxial`, `Block`, and `Dosing`, governed by one age-derived safety population (`defaultPopulation(age)`).

---

## Real Verification Command Outputs

All four commands passed on `e7f6d91` prior to doc edits (note: on Windows, `npx tsc -b` and `npm run build` ran unsandboxed due to parent `node_modules/@types/*` resolution outside the workspace sandbox, and `playwright` spawned its `webServer` using 4 workers; `npm run test:e2e` ran `76` total specs: `21` in `e2e/audit.spec.ts`, `5` in `e2e/pediatric.spec.ts`, and `50` in `e2e/techniques.spec.ts`).

### 1. `npm test` (46 test files, 547 tests passed)

```text
 ✓ src/lib/__tests__/flow.test.ts (5 tests) 3ms

 Test Files  46 passed (46)
      Tests  547 passed (547)
   Start at  13:17:19
   Duration  2.65s (transform 11.27s, setup 0ms, import 16.22s, tests 652ms, environment 6ms)
```

### 2. `npx tsc -b` (strict TypeScript build)

```text
(Command exited with code 0; no errors or output)
```

### 3. `npm run build` (`tsc -b && vite build`)

```text
✓ 1727 modules transformed.
rendering chunks...
computing gzip size...
dist/manifest.webmanifest                            0.64 kB
dist/index.html                                      1.63 kB │ gzip:   0.80 kB
dist/assets/index-DbBv8KD1.css                      38.27 kB │ gzip:   7.42 kB
dist/assets/workbox-window.prod.es5-BBnX5xw4.js      5.75 kB │ gzip:   2.36 kB
dist/assets/index-DkaSSlau.js                    1,023.48 kB │ gzip: 305.72 kB
✓ built in 2.92s

PWA v0.21.2
mode      generateSW
precache  16 entries (1097.42 KiB)
files generated
  dist/sw.js
  dist/workbox-2fbc6a65.js
```

### 4. `npm run test:e2e -- --workers=4` (76 of 76 tests printed `ok`)

Real output tail from the 76-test run (`ok 1`..`ok 76`, zero failures):

```text
  ok 67 e2e\techniques.spec.ts:788:1 › S3 selecting Deep sedation depth shows ASA depth description and capnography monitoring (4.1s)
  ok 68 e2e\techniques.spec.ts:796:1 › S4 missing weight shows Enter actual weight instead of 0 or NaN (2.6s)
  ok 70 e2e\techniques.spec.ts:823:1 › V1 adult 70 kg propofol maintenance default 6 mg/kg/h at 10 mg/mL = 42 mL/h (4.2s)
  ok 69 e2e\techniques.spec.ts:803:1 › S5 changing propofol rate stepper updates pump mL/h proportionally (4.9s)
  ok 72 e2e\techniques.spec.ts:845:1 › V3 the manual-infusion notice replaces TCI models (4.2s)
  ok 73 e2e\techniques.spec.ts:850:1 › V4 missing weight shows Enter actual weight instead of 0 or NaN (2.6s)
  ok 71 e2e\techniques.spec.ts:833:1 › V2 pediatric 20 kg age 5 propofol maintenance default 4 mg/kg/h at 10 mg/mL = 8 mL/h (5.9s)
  ok 74 e2e\techniques.spec.ts:857:1 › V5 changing propofol rate stepper updates pump mL/h proportionally (4.0s)
  ok 76 e2e\techniques.spec.ts:880:1 › V7 age not entered in the Pediatric view shows the amber under-3 note (3.4s)
  ok 75 e2e\techniques.spec.ts:869:1 › V6 age 2 propofol maintenance shows the red under-3-years warning but still calculates (4.8s)
```

---

## E2E Results Table (`e2e/techniques.spec.ts`: 50 of 50 PASS)

| ID | What it proves | Hand-computed value (from test comment) | Result |
|---|---|---|---|
| `T1` | `GA` chip is active by default and exposes classic views (`Dosing`, `Airway`, `Vent`, `Lists`) | — | PASS |
| `T2` | Ticking multiple anesthesia types adds views in fixed order with `Lists` last (`Neuraxial`, `Block`, `Lists`) | — | PASS |
| `T3` | Unticking the currently open technique view falls back cleanly to the first view (`Dosing`) | — | PASS |
| `T4` | `New case` resets ticked anesthesia types back to `GA` only | — | PASS |
| `T5` | Mobile `320 px` viewport with all 5 chips ticked causes zero horizontal scroll (`scrollWidth <= clientWidth`) | — | PASS |
| `T6` | Technique view renders Adult/Pediatric switch, 4 phase tabs, and `Open LAST crisis steps` button without weight | — | PASS |
| `N1` | Adult neuraxial regimens show `70 kg` unscaled; logging spinal 0.5% bupivacaine updates case LA total & room | `0.5% x 3 mL = 15 mg`; adult max `min(2x70, 175) = 140 mg`; `15/140 = 11%`; room `140 -> 125 mg` (`28 -> 25 mL`) | PASS |
| `N2` | Pediatric caudal scales by TBW (`mL/kg x kg`) and flags regimens exceeding pediatric max | Child `20 kg`: max `2x20 = 40 mg`; sacral `0.5x20 = 10 mL` (`25.0 mg <= 40`, no tag); lumbar `1x20 = 20 mL` (`50.0 mg > 40`, red tag) | PASS |
| `N3` | Block-height tracker flags rising level above Cesarean target (`T10 -> T2` shows `Rising` + `Level above target`); Undo clears warning | — | PASS |
| `N4` | Ropivacaine (pediatric plain) shows "No sourced maximum... NOT counted"; Bupivacaine warns when planned > room | Child `20 kg`: room `40 mg`; `0.25% x 20 mL = 50 mg > 40 mg` warning | PASS |
| `N5` | Missing weight renders adult reference and pediatric formula text (`0.1 mL/kg`, "Enter actual weight") without crashing | — | PASS |
| `N6` | `Caudal` neuraxial technique option appears only in Pediatric view | — | PASS |
| `N7` | `New case` clears neuraxial sensory readings and logged LA injections | `0%` after reset | PASS |
| `A1 (20 kg)` | Pediatric spinal bupivacaine 0.5% cards compute only inside matching Miller weight band (`>15 kg`) | `20 kg`: `0.3 mg/kg x 20 = 6.00 mg`, `0.06 mL/kg x 20 = 1.2 mL`; `0–5` & `5–15` dimmed | PASS |
| `A1 (12 kg)` | Pediatric spinal bupivacaine 0.5% uses `5–15 kg` band at `12 kg` | `0.4 x 12 = 4.80 mg`, `0.08 x 12 = 0.96 mL`; `0–5` & `>15` dimmed | PASS |
| `A1 (boundaries)` | Exact boundary weights stay in lower inclusive Miller band (`5 kg -> 0–5`, `15 kg -> 5–15`) | `5 kg`: `2.50 mg` (`0.50 mL`); `15 kg`: `6.00 mg` (`1.2 mL`) | PASS |
| `A3` | Safety limits follow age (`20 kg`, age `5`), staying pediatric even when Adult view is selected (pinned with lidocaine 0.5%) | Bupivacaine: `40 mg` (`0.5% x 10 mL = 50 mg > 40`); Lidocaine `0.5%`: ped max `min(5x20, 200) = 100 mg -> 20 mL` (adult would be `90 mg -> 18 mL`) | PASS |
| `A3a` | When age is omitted (`20 kg`), switching to Pediatric view still enforces adult limits and warns | Adult lidocaine `20 kg`: `min(4.5x20, 300) = 90 mg -> 18 mL` at `0.5%` | PASS |
| `A3b` | Adolescent (`60 kg`, age `15`) in Adult view enforces pediatric bupivacaine absolute cap (`100 mg`, not adult `175 mg`) | `min(2x60=120, 100) = 100 mg -> 20 mL` at `0.5%` (adult would be `120 mg -> 24 mL`); single banner | PASS |
| `A5` | Caudal ropivacaine `0.2%` highlights weight-scaled volume exceeding cited `20 mL` maximum | `40 kg`: `20.0–50.0 mL`; `20 kg`: `10.0–25.0 mL`; both show `Above the cited maximum volume (20 mL)` | PASS |
| `A6` | Diluted thoracolumbar caudal shows volume only and omits mg calculation | `20 kg`: `1.25 x 20 = 25.0 mL`, `"Concentration varies (diluted): mg not calculated"`, no mg tag | PASS |
| `B2` | Running technique timer keeps sounding Web Audio gong while another Intra-op view is open, without mounting a duplicate timer | `2 min` interval: `120_000 ms -> 2 oscStarts` (1 gong); `240_000 ms -> 4 oscStarts` (2 gongs); 1 `Timer` instance on return | PASS |
| `B4` | Age/limit mismatch warning banner renders once (never duplicated) on the Neuraxial view | — | PASS |
| `B5` | Sub-milliliter pediatric volumes format to two decimal places on neuraxial regimen cards | `3.5 kg` (`0–5`): `0.35 mL (1.75 mg)`; `12 kg` (`5–15`): `0.96 mL (4.80 mg)` | PASS |
| `K1` | Adult Interscalene shows `20–30 mL`, side + confirmation gate, `Use 20 mL` fill, logs to Dosing, clears confirmation after log | `0.5% x 20 mL = 100 mg` logged as `Block: Interscalene (L)` | PASS |
| `K2` | Child `40 kg` Interscalene selects Miller Table 45-11 weight-band row | `40 kg -> 22.5 mL` | PASS |
| `K3` | Adult TAP shows per-side wording; `Both sides` doubles planned mg over remaining room, while `Left` stays within room | `70 kg` max `140 mg`; Both sides `20x2 = 40 mL x 5 mg/mL = 200 mg > 140 mg`; Left `100 mg <= 140 mg` | PASS |
| `K4` | Dorsal penile nerve block disables epinephrine checkbox and warns against vasoconstrictors while allowing plain lidocaine logging | `10 mL` `0.5%` lidocaine logged as `Block: Dorsal penile nerve (L)` | PASS |
| `K5` | Switching from one nerve block to another (`Interscalene -> Supraclavicular`) clears selected side, confirmation, and disables Log | — | PASS |
| `X1` | Single combined LA total shares across Neuraxial, Block, and Dosing LA calculator, following `CAUTION_FRACTION` | `70 kg`: spinal `15 mg` (`11%`), +block `100 mg` (`115/140 = 82%` Caution, room `40->25 mg`), +Dosing lido `100 mg` (`15/140 + 100/140 + 100/300 = 1.1548 -> 1.15 / 115% At or over 1.0`) | PASS |
| `X2` | Pediatric block maxima stay age-derived when switching view to Adult (`20 kg`, age `5`, popliteal + femoral + lidocaine) | Popliteal `5 mL x 2.5 = 12.5 mg` (`31%`, room `27.5 mg`); Femoral `12 mL x 2.5 = 30 mg` (`42.5/40 = 106%`); +lido `50 mg` (`42.5/40 + 50/100 = 156%`; adult lido max `90 mg` would be `162%`); stays `156%` + 1 banner in Adult view | PASS |
| `X3` | `New case` clears LA entries, active block selection, side selection, and confirmation checkbox | Returns to `0%` / `No entries. The combined fraction starts at 0.00.` | PASS |
| `X4` | Bilateral per-side room wording splits room by 2; single-value block volume ranges collapse equal bounds | `70 kg` bupivacaine room `140 mg / 5 / 2 = 14 mL per side (both sides) at 0.5%`; Axillary `[20,20] -> 20 mL`; Penile `[10,10] -> 10 mL` | PASS |
| `E1` | Changing block side (`Left -> Right -> Both sides -> Left`) clears side confirmation and disables `Log injection` each time | — | PASS |
| `E2` | `Both sides` block logs doubled volume, doubled exact mg, and updated combined fraction across views | `70 kg` TAP Both sides: `20 mL x 2 = 40.0 mL`, `0.5% = 200.0 mg`, `200/140 = 143%`, `At or over 1.0` | PASS |
| `E3` | `LaCaseSummary` renders immediately on Block view even before any block is chosen; one mismatch banner in Pediatric view | `70 kg` spinal `3 mL x 5 = 15 mg -> 11%`, visible immediately on Block with `Below limit` | PASS |
| `E4a` | Switching blocks remounts `LaLogForm` (`key={block.id}`) so previously typed volume does not leak across blocks | `20.0 mL` on Interscalene resets on Penile | PASS |
| `E4b` | Volume above age-derived cited block ceiling (`10 mL`) triggers warning even when total mg is below systemic max | `50 kg` age `10` popliteal band `10 mL`: `0.25% x 20 mL = 50 mg <= 100 mg` ped max, warns `Above the cited volume for this block (10 mL).` | PASS |
| `S1` | Adult `70 kg` Propofol sedation computes default `mL/h` and `mg/h` on TBW and updates when switching concentration | `25 mcg/kg/min`: `mg/h = (25x70x60)/1000 = 105.0 mg/h`; at `10 mg/mL = 10.5 mL/h`; at `5 mg/mL = 21.0 mL/h` | PASS |
| `S2` | Pediatric `20 kg` sedation shows sourced Ketamine infusion only (no pediatric propofol) with hand-computed rate | `0.05 mg/kg/h x 20 = 1.0 mg/h`; at `10 mg/mL = 0.10 mL/h` | PASS |
| `S3` | Selecting `Deep` sedation depth shows ASA depth description and capnography monitoring requirement | — | PASS |
| `S4` | Missing patient weight shows `Enter actual weight` inside sedation card and renders no `mL/h` number (`0`/`NaN` guarded) | — | PASS |
| `S5` | Editing Propofol sedation rate via keypad updates pump `mL/h` and `mg/h` proportionally | `50 mcg/kg/min` at `70 kg`: `210.0 mg/h`, at `10 mg/mL = 21.0 mL/h` | PASS |
| `V1` | Adult `70 kg` Propofol TIVA maintenance default rate computes exact `mL/h` and `mg/h` | `6 mg/kg/h x 70 = 420.0 mg/h`; at `10 mg/mL = 42.0 mL/h` | PASS |
| `V2` | Pediatric `20 kg` (age `5`) Propofol TIVA maintenance defaults to cited minimum (`4 mg/kg/h`), shows PRIS caution, omits `<3y` alert | `4 mg/kg/h x 20 = 80.0 mg/h`; at `10 mg/mL = 8.0 mL/h` | PASS |
| `V3` | TIVA panel shows explicit manual-only notice (`Manual infusion only. No target-controlled infusion model in this version.`) | — | PASS |
| `V4` | Missing patient weight shows `Enter actual weight` inside TIVA card and renders no `mL/h` number | — | PASS |
| `V5` | Stepping Propofol TIVA rate (`+1`) updates `mL/h` proportionally | `7 mg/kg/h x 70 = 490 mg/h`; at `10 mg/mL = 49.0 mL/h` | PASS |
| `V6` | Child age `2` (`10 kg`) triggers red `Propofol maintenance not recommended under 3 years` banner while calculator remains usable | `4 mg/kg/h x 10 = 40.0 mg/h`; at `10 mg/mL = 4.0 mL/h` | PASS |
| `V7` | Pediatric view with no age entered shows amber note (`Age not entered: propofol maintenance is not recommended under 3 years (Oxford 5e)`) without triggering the confirmed `<3y` red banner | — | PASS |

---

## Not Sourced / Omitted Values (From All Four Sourcing Logs)

Where uploaded references did not state a value, had unresolved incompatible units/ceilings, or fell outside the scope of this release, nothing was invented — omitted items are left out of data tables and surfaced in the UI via `NoSourceValue` notices.

1. **Neuraxial (`docs/superpowers/sourcing/2026-12-02-neuraxial.md`):**
   - *Pediatric spinal tetracaine `1%` & caudal levobupivacaine `0.25%`:* Cited in primary notebook, omitted from `NEURAXIAL_PEDS_REGIMENS` because neither agent exists in `LOCAL_ANESTHETICS`.
   - *Pediatric lidocaine maximum dose (neuraxial):* Conflicting ceilings between *Hadzic* 2e (`5 mg/kg` plain / `7` with epi) and *Miller* 6e (`5–8 mg/kg`; max `7.5` / `10`); omitted from pediatric neuraxial regimens rather than picking silently.
   - *Standalone single-dermatome targets for knee surgery and inguinal hernia:* Omitted from `NEURAXIAL_TARGET_LEVELS` because sources give broad or insertion-site guidance (`L1–4` catheter; `"Lower abdominal T6/7"` or `"not >T10"`) rather than an isolated target dermatome.
   - *Fixed absolute `maxMg` on pediatric neuraxial regimens:* Omitted because sources give `mg/kg` ceilings or a `20 mL` volume cap rather than a fixed `mg` ceiling.
   - *Recurring 2- or 3-minute clinical check intervals:* Not stated verbatim in sources (step text quotes only `1-minute`, `5-minute`, and `15–20 minutes`; timer intervals follow UI options).
   - *Regional notebook neuraxial coverage:* Regional ultrasound notebook contains peripheral/truncal blocks only.

2. **Nerve blocks (`docs/superpowers/sourcing/2026-12-02-blocks.md`):**
   - *Pediatric volumes (`pedsMlPerKg`) for Adductor canal, Erector spinae plane (ESP), and Quadratus lumborum (QL):* Not stated in either notebook; those three blocks are marked `population: 'adult'`.
   - *Pediatric max volume (`pedsMaxMl`) for TAP, PECS, Rectus sheath, and Ilioinguinal blocks:* Not stated in either notebook (left undefined).
   - *Pediatric per-side basis (`pedsPerSide`) for TAP:* Not stated in the pediatric table (only adult per-side is stated).
   - *Levobupivacaine in `typicalAgents`:* Cited in text for several blocks, omitted because `levobupivacaine` is not in `LOCAL_ANESTHETICS`.

3. **Sedation / MAC (`docs/superpowers/sourcing/2026-12-02-sedation.md`):**
   - *Adult and pediatric dexmedetomidine sedation infusions:* Maintenance rates are cited (`0.2–0.7` / `0.4–0.7` / `0.1–1 mcg/kg/h` adult; `0.2–1 mcg/kg/h` pediatric), but **no standard syringe/vial concentration (`mg/mL`)** is stated in the uploaded sources; omitted from `INFUSION_REGIMENS` and surfaced in `SedationPanel` via `NoSourceValue`.
   - *Pediatric propofol procedural sedation infusion:* Not stated for non-ICU procedural sedation without a secured airway (*Oxford* PICU rate `2–5 mg/kg/h` is ICU; *Fundamentals* Ch. 30 p. 614 states propofol is not suitable for ICU sedation `<16 yr` due to PRIS); omitted.
   - *Pediatric remifentanil procedural sedation infusion:* Not stated for non-intubated sedation and explicitly advised against by *Miller* Ch. 51 p. 1778 without securing the airway; omitted.

4. **TIVA (`docs/superpowers/sourcing/2026-12-02-tiva.md`):**
   - *Dexmedetomidine TIVA adjunct regimen:* Adult maintenance rate cited (`0.4–0.7 mcg/kg/h`), pediatric TIVA maintenance rate not stated, and standard syringe concentration not stated in uploaded sources; surfaced via `NoSourceValue`.
   - *TCI pharmacokinetic models (Marsh, Schnider, Eleveld, Kataria, Paedfusor):* Explicitly out of scope for this release; not encoded or implemented.
   - *Propofol induction as an infusion rate:* Induction is a bolus (`mg/kg`) in every source; represented as cited bolus text in `TIVA_INDUCTION_DOSES` rather than forcing into `mlPerHour`.
   - *Clinical Cases Table 77.2 `0.5–2.0 mg/kg/min` propofol figure:* Recorded as a discrepancy / suspected unit error in source; not used as the calculator range.
   - *Numeric IV-line inspection interval:* Sources mandate continuous line visibility without specifying a minute interval; the `tiva-line-check` timer (`600 / 900 s`) is a UI reminder only.

---

## Known Limits

1. **Draft clinical data status:** Every clinical value remains `DRAFT: pending clinician sign-off` (`DATA_VERSION = '2026.12.02-draft35'`). Several primary guidelines could not be verified directly in full text during sourcing (`ASRA`, `MHAUS`, `EMHG`, `ASA 2022`).
2. **Unreconciled source disagreements:** When uploaded textbooks or labels cite conflicting ranges (e.g. adult/pediatric TIVA propofol, remifentanil, sedation ketamine, neuraxial test/hypotension ranges), the app displays the recorded alternatives verbatim in amber **Source discrepancy / Source range variation** banners and sourcing logs rather than silently averaging or reconciling them.
3. **Manual infusions only / deferred features:** TCI models (Marsh, Schnider, Eleveld), voice dictation, and the planned visual restyle are not included in this version.
4. **Infusion weight basis (TBW only):** `SedationPanel` and `TivaPanel` compute `mg/h` and `mL/h` on **actual body weight (`tbwKg`)** only and withhold pump rates (`Enter actual weight`) whenever weight is unset or invalid; lean/adjusted-weight scaling in obesity remains a clinical decision.
5. **Age-derived safety rule:** Local anesthetic limits, block volume ceilings, and the TIVA propofol `<3 years` maintenance warning always follow `defaultPopulation(ageYears)` (defaulting to adult when age is not entered), independent of the manual Adult/Pediatric view switch.
6. **Test environment limits:** Automated E2E and the manual browser check drove installed desktop Chrome (`1024x900` manual / `1280x720` default + `320 px` responsive checks) against the Vite dev server (`http://localhost:5173`), not the built `dist/` service worker bundle, Safari/iOS, or physical touch hardware.

---

## Manual Browser Drive & Screenshots

Because `preview_start` and Chrome DevTools MCP interactive navigation/screenshot tools were unavailable in this environment, the live Vite dev server (`npm run dev -- --port 5173 --strictPort`, matching `.claude/launch.json` `"anesth-helper-dev"`) was driven interactively in installed Chrome (`1024x900`) and all three PNGs were visually inspected.

1. **Patient & Anesthesia-type chips ([techniques-01-types.png](screenshots/techniques-01-types.png)):**
   - Entered `70.0 kg`, `175 cm`, `Male`, `40 y` (`BMI 22.9`, `PBW 70.5 kg`, `IBW 70.0 kg`, `LBW 55.9 kg`, `ABW40 70.0 kg`).
   - Confirmed `GA` pressed (`aria-pressed="true"`) and ticked `Nerve block` (`aria-pressed="true"`).
   - `Intra-op tools` displayed: `Dosing`, `Airway`, `Vent`, `Block`, `Lists`.
2. **Interscalene block & shared case LA total ([techniques-02-block-total.png](screenshots/techniques-02-block-total.png)):**
   - Opened `Block` -> `Upper limb` -> `Interscalene`, selected `Left`, checked `Site and side confirmed (stop before you block)`, chose `Bupivacaine` `0.5%`, tapped `Use 20 mL (low end of the cited volume)`, and clicked `Log injection`.
   - Observed summary: `Case local anesthetic: 71% of combined maximum` (`CAUTION`), `Room left before combined maximum: 40 mg ≈ 8 mL at 0.5%`, and confirmation checkbox automatically unchecked (`false`) after logging.
   - Expected post-log behaviour observed: because `20.0 mL` remained in the volume field while remaining room dropped to `40 mg` (`8 mL`), the red banner `PLANNED DOSE ABOVE THE REMAINING MAXIMUM (room 40 mg)` immediately appeared to warn against a repeat `20 mL` bolus, with `LOG INJECTION` disabled until re-confirmed.
3. **SOS -> LAST crisis cross-link:**
   - Opened `Complications` tab -> clicked `Open LAST crisis steps`.
   - Observed LAST dialog rendered with `20% LIPID EMULSION · ACTUAL WEIGHT 70.0 KG · 70 KG OR MORE`, `BOLUS OVER 2-3 MIN: 100.0 mL`, `THEN OVER 15-20 MIN: 250 mL`, `Infusion pump equivalent: 750-1000 mL/hr` (`ASRA LAST`), and closed cleanly on `Escape`.
4. **New case reset ([techniques-03-after-new-case.png](screenshots/techniques-03-after-new-case.png)):**
   - Pressed `New case`. Observed anesthesia chips reset to `GA` only (`Nerve block` `aria-pressed="false"`), views back to `['Dosing', 'Airway', 'Vent', 'Lists']`, patient parameters cleared, and `Dosing` showing the `AGE REQUIRED` guard (`"Enter age in the patient bar before using the dosing calculator. This prevents adult doses being shown for an unknown child."`).
   - Verified `Block` separately after `New case`: zero sides selected (`sideCountAfter: 0`), LA summary reset (`"Case local anesthetic: Enter actual weight to see the combined maximum."`), and `0` console errors / `0` page errors across the entire session.

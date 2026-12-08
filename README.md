# AnesthAssist

An offline, mobile-first cognitive aid for anesthesia providers in the operating room: dosing, airway sizing, ventilation settings, checklists and emergency pathways (LAST, malignant hyperthermia, CICO).

**Live demo:** _add deployed URL here_ (load once online, then it works offline; add to home screen to install).

**Feedback welcome:** clinicians are invited to challenge doses, safety wording and usability. Please open an issue and cite a source for any correction.

> **Educational and cognitive aid. Clinical judgment supercedes all calculated suggestions.**
>
> It is not an electronic health record, a patient monitor, a prescribing system or a remote decision-making tool.

## Clinical data status: clinician sign-off 2026-12-08 (data version 2026.12.08)

The reference layer in `src/data/` was transcribed from product labels (DailyMed) and published references. Several primary texts could not be read in the build session (ASRA, MHAUS, EMHG, ASA 2022 full texts). Each source carries a `verification` field (`primary`, `label` or `secondary`) and an `accessNote`, and the in-app **References** view lists every source with the values derived from it.

**A clinician signed off this data version on 2026-12-08. That does not mean every primary text was verified: check values against your local protocol before clinical use. A later data change needs a new sign-off.** Where no high-quality source value was available, the app shows **"No high-quality source value specified."** instead of a number. That includes face-mask sizing by contour, video-laryngoscope geometry and most scenario-specific ventilation settings. Aspiration prophylaxis, metaraminol, epinephrine bolus and PONV agents have **no calculated dose**; their label or guideline figures are listed in the in-app reference list instead.

## Run locally

```bash
npm ci
npm run dev        # http://localhost:5173
npm test           # unit tests (clinical calculations and data integrity; 599 tests across 55 files)
npm run test:e2e   # Playwright E2E suite in Chrome (114 tests; starts the dev server if needed)
npm run verify     # tests + type-check + production build
```

Requires Node 20+.

## Build and deploy for offline use

```bash
npm run build      # type-check (strict), build, generate the service worker
npm run preview    # serve dist/ locally to test offline behaviour
```

`vite-plugin-pwa` precaches the app shell, bundle, icons and manifest. The app data makes no network requests after the first load; the service worker checks every 15 minutes for an update and **waits** for the clinician to tap “Update ready”. It never reloads a live case automatically. To check offline use: open `npm run preview`, load once, then switch the browser to Offline and reload.

Deploy the `dist/` folder to any static host. `vercel.json` already sets cache headers (service worker and manifest are never cached; hashed assets are immutable).

PWA icons are generated from the favicon artwork by `python scripts/generate-icons.py` (needs `pip install pillow`). Re-run only if you change the logo.

## App structure

The bottom bar has three case phases plus a **Plans** tab of rapid case-type cards (pediatric, obstetric cesarean under neuraxial, obesity, RSI / full stomach) that group items already in the app and add no new clinical statements. A **Diseases** tab searches, offline, a catalog of 185 conditions: the 110 from Stoelting's *Anesthesia and Co-Existing Disease* (8th edition), 24 acute intraoperative emergencies and 51 board-style subspecialty conditions, each with a full four-section perioperative plan (Pre-op, Intra-op, Avoid, Post-op). **Pre-op** is four guided steps: **Assess** (serum creatinine, Cockcroft-Gault creatinine clearance, the RCRI and STOP-Bang), **Medications** (SGLT2 inhibitors and DOACs with the manufacturers' label wording; the ASRA intervals for spinal, epidural and deep blocks with warfarin, heparins, fondaparinux, DOACs, antiplatelet drugs and thrombolytics; the AHA/ACC and ESC statements on beta-blockers, statins, RAAS inhibitors, antiplatelet drugs after a stent and bridging; and a pointer for GLP-1 agonists), **Fasting** (the Fasting / NPO checklist) and **Note** (an anonymous plain-text pre-op summary, with a Copy button, of the numbers, ASA class, fasting status, scores and ticked medications, followed by the **Anesthesia record** Pre-op panel and **Copy full record**). Every step stays mounted while hidden, so typed values and tick marks survive moving between steps, and **New case** returns Pre-op to Assess.

**Intra-op** starts with an **Anesthesia type** chip bar (`GA` on by default, plus `Neuraxial`, `Nerve block`, `Sedation/MAC`, `TIVA`). Multiple types can be combined for a case; the view switcher below shows the active views in fixed order with **Lists** always last, and **New case** resets types back to `GA` only. Inside **Lists**, the **Anesthesia record** panel holds timed free-text entries (`Induction / airway`, `Maintenance`, `Events`, `Emergence`) and **Copy full record** (pulling in ticked types, logged local anesthetics, combined local anesthetic total and block-height readings without storing them). Across **Neuraxial**, **Block**, and **Dosing**, a single **case-wide local anesthetic total** accumulates every logged injection against a single **age-derived safety population** (`defaultPopulation(age)` — under 18 uses pediatric limits, 18+ or unknown age uses adult limits), regardless of any manual Adult/Pediatric view toggle (an amber warning banner appears whenever the displayed view differs from the safety population or age is unentered). On the Neuraxial and Block views that total is pinned above the content on every step. **TCI models (Marsh, Schnider, Eleveld) and in-app voice dictation are not in this version.** **Post-op** holds the Apfel PONV risk score (adults) with what the 2025 consensus advises, the modified Aldrete score and PADSS with their 9-of-10 discharge mark, the 4AT delirium screen, the emergence checklist, the handoff summary, and the Post-op **Anesthesia record** panel with **Copy full record**. The rows below describe each tool.

Pre-op, Dosing and the four technique views share one step frame: a tappable progress bar, Back / Next (disabled at the first and last step, never hidden), the step title announced on change, and the screen's own content. This restyle changed presentation only: no clinical value, dose, range, threshold, citation, warning text or calculation changed.

| Tab / control | What it does |
|---|---|
| **Dosing** | Adult and pediatric drug cards in eight categories, shown one category per step in case order (Pre-induction through Local anesthetics) plus a final **Other references** step. Includes an interactive Adult / Pediatric segmented mode switch (auto-defaults to Pediatric when patient age < 18). In Pediatric mode, calculations strictly lock to actual body weight (TBW), auto-match age brackets (e.g. Infant vs. Child), enforce hard caps at adult single-dose maximum ceilings, and pre-select safe pediatric dilution presets (e.g. Fentanyl 10 mcg/mL, Atropine 0.1 mg/mL) with preparation steps and exact volume (mL) calculations. A non-empty search replaces the steps with all matching full drug cards across categories; a situation chip does the same with a **Back to all steps** button, and both return to the category step you were on. Also holds the shared local anesthetic maximum calculator (including entries logged from Neuraxial and Block), a neuraxial reference, and a searchable reference-drug list. |
| **Airway** | Adult and pediatric ETT/blade summaries, age-gated DLT sizing, LMA size by weight, OPA/NPA landmarks, ASA difficult-airway principles. |
| **Vent** | Scenario selector, tidal volume from **PBW** (adult age required; never actual weight), minute ventilation, I:E timing, plateau and driving-pressure warnings, mode/alarm/troubleshooting prompts. |
| **Neuraxial** | Four steps (`Prepare`, `Dose`, `Monitor`, `Complications`), Adult / Pediatric view switch, repeating timers (BP and block-height checks, alerting even when another Intra-op view or step is open), spinal/epidural/EPCA/caudal regimens (with Miller weight-banded pediatric spinal cards and weight-scaled caudal cards), dermatomal target & sensory block-height tracker, `NoSourceValue` notices where sources are silent, and local anesthetic logging into the shared case total, which stays pinned on every step. |
| **Block** | Four steps (`Prepare`, `Dose`, `Monitor`, `Complications`), Adult / Pediatric view switch, 14 ultrasound-guided upper-limb, lower-limb, and truncal blocks (Miller Table 45-11 pediatric weight bands, per-side vs total flags, vasopressor contraindications), mandatory Left / Right / Both sides + "Stop before you block" confirmation gate (clearing on side change or after logging), block volume ceiling warnings, `NoSourceValue` notices, and shared case local anesthetic logging, with the case total pinned on every step and the chosen block, side and confirmation shown on the Dose step. |
| **Sedation** | Four steps (`Prepare`, `Dose`, `Monitor`, `Complications`), Adult / Pediatric view switch, reassessment timer, ASA sedation continuum depth selector (`Minimal`, `Moderate`, `Deep`) with required monitoring, manual infusion calculator on TBW (`mL/h` and `mg/h`, withholding pump rates until actual weight is entered), source discrepancy banners, and `NoSourceValue` placeholders for omitted agents (e.g. dexmedetomidine without a sourced standard concentration, pediatric propofol/remifentanil sedation). |
| **TIVA** | Four steps (`Prepare`, `Dose`, `Monitor`, `Complications`), Adult / Pediatric view switch, IV-line check timer, cited induction bolus reference cards, manual maintenance infusion calculator on TBW (propofol and remifentanil, with `Enter actual weight` guard and age-derived `<3 years` propofol maintenance warning), amber source discrepancy banners, `NoSourceValue` notices for omitted adjuncts, and an explicit manual-only notice (no TCI models in this version). |
| **Lists** | Pre-induction, a sourced Fasting / NPO checklist (routine, pediatric, obstetric, GLP-1 and urgent/unscheduled scenarios), machine check (generic structure), intraoperative prompts, emergence/extubation, grouped lists for airway planning, lung-protective and one-lung ventilation, ventilator troubleshooting, local anesthetic dose checking and neuraxial preparation (these restate values cited elsewhere in the app), crisis lists for anaphylaxis, massive blood loss, bronchospasm and laryngospasm adapted from the Association of Anaesthetists Quick Reference Handbook, an anonymous handoff summary built only from fixed choices and numeric fields, and the **Anesthesia record** panel (`Induction / airway`, `Maintenance`, `Events`, `Emergence`) with **Copy full record**. |
| **Diseases** | Offline search over 185 conditions (name, other names, abbreviations; accents and hyphens ignored): 110 Stoelting 8e conditions, 24 acute intraoperative emergencies and 51 board-style subspecialty conditions. Every card shows a complete Pre-op / Intra-op / Avoid / Post-op plan with source citations and no `mg/kg` dose prose. Emergency cards link to the SOS screen (LAST, MH) or to their crisis checklist in Lists. |
| **SOS** (red, bottom bar) | Full-screen LAST, MH and CICO support from any tab. |
| **References** (book icon) | Source registry, verification status and the values derived from each source, plus a side-by-side comparison of the published conflicting GLP-1 perioperative protocols. The old prose guide is archived in `docs/reference-archive-2026-10-14.md` and is not a dosing source. |

### Biometric formulas (exact)

- Devine IBW/PBW: male `50 + 0.905 x max(0, height - 152.4)`, female `45.5 + ...`. **PBW** is the uncapped value used for ventilation; **IBW** is capped at TBW for IBW-based dosing.
- ABW40: `IBW + 0.4 x (TBW - IBW)` if TBW > IBW, else TBW.
- Janmahasatian LBW: male `9270 x TBW / (6680 + 216 x BMI)`, female `9270 x TBW / (8780 + 244 x BMI)`, capped at TBW.
- Invalid inputs (zero/negative weight or height, height outside 30-250 cm) are **rejected**, outputs go blank and an error is shown. Nothing is silently corrected.
- Rounding happens only for display. Maximum-dose checks use unrounded values.

## Update the clinical reference layer

All clinical content is in `src/data/`:

| File | Content |
|---|---|
| `sources.ts` | Source registry (id, tag, year/version, URL, tier, verification) and `DATA_VERSION` |
| `medications.ts` | Drugs, doses, concentrations, scalars, ceilings; local anesthetic limits; documented gaps |
| `airwayDevices.ts` | Airway tables and formulas; list of unsourced airway topics |
| `ventilation.ts` | Scenarios and reference prompts |
| `checklists.ts` | Checklists and handoff option lists |
| `emergencies.ts` | LAST, MH and CICO steps |
| `neuraxialPeds.ts` | Pediatric spinal, caudal, and epidural regimens and target dermatomes |
| `blockCatalog.ts` | Peripheral nerve and truncal block catalog (volumes, weight bands, per-side flags, contraindications) |
| `infusionRegimens.ts` | Sedation depths, sedation infusion regimens, TIVA induction boluses, and TIVA maintenance infusions |
| `techniques/` | Four-phase guided workflow steps and timer definitions for Neuraxial, Nerve block, Sedation/MAC, and TIVA |
| `localOverrides.ts` | **Local protocol overrides (ships empty)** |

To change a value:

1. Edit the data file. Every dose, concentration, rule and step needs `sourceIds` that exist in `sources.ts`; add the source first if it is new.
2. Bump `DATA_VERSION` in `sources.ts`.
3. Run `npm test`. The integrity tests fail if any `sourceId` does not resolve, a record has no source, a default lies outside its range, or a weight-based dose has no scalar and basis.
4. Update the source's `verification` and `accessNote` honestly (for example promote `secondary` to `primary` after you read the full text).
5. `npm run build` and redeploy. The service worker updates installed apps automatically.

Do not add a value you cannot tie to a named source. Leave it out so the UI shows the "No high-quality source value specified" placeholder.

## International guidelines vs local protocol

Settings (gear icon) has an **Active reference set** switch and an **Appearance** switch (System, Light or Dark; System is the default and follows the device). The look is a navy-tinted dark theme (near-black `#0A131B` page, navy cards and borders) with a matching light theme; body text uses **Geist** and numbers **Geist Mono**, both bundled locally so the app stays fully offline. The SOS screen stays dark in both themes.

- Local values go in `src/data/localOverrides.ts`, keyed as documented in that file. **No local notebook was supplied, so this build contains none.**
- Rules applied by `src/data/resolve.ts`:
  - same as the guideline: used and labelled guideline-consistent;
  - **more restrictive** than the guideline: the local value is used and tagged **Local protocol**;
  - **less restrictive** (a conflict): both values are shown, the guideline value is used, and the local value applies only if the user selects **Use local protocol**.
- A guideline safety limit is never silently overridden.

## What is and is not stored

**Stored on the device (localStorage, key `anesthassist-storage`):** reference set choice, preferred weight scalar, chosen concentration for each dose, last ventilation scenario, recently used drugs, timer-sound setting, the creatinine unit (mg/dL or µmol/L), the color theme (key `anesthassist-theme`, absent when set to System), and anonymous checklist tick marks.

**Stored on the device, your typing (localStorage, key `anesthassist-record`):** the anesthesia record entries you type (section, time and text) and when the first one was made. It is cleared by **New case** (including unsaved draft text and times), and wiped automatically the next time the app is opened or brought to the front more than 24 hours after the first entry (the text stays in browser storage until then). It is free text: the app cannot check it for identifiers, so do not type names, hospital numbers or dates of birth. **Stated limits:** after a reload, the copied record's pre-op and local anesthetic lines are blank until you re-enter the patient bar (typed entries survive); the record is not encrypted, so a lost or shared phone exposes it until it is wiped (at least 24 hours if the app is not reopened); clearing site data deletes it; there is no sync.

**Never stored:** patient weight, height, sex, age, serum creatinine, risk-score and 4AT answers, ASA class, emergency flag and fasting-status picks, ticked medications, dose selections, cumulative dose logs, local anesthetic entries, emergency logs, timers and handoff text. They live in memory and disappear when the app closes. **New case** clears them (plus checklist ticks and the anesthesia record) on demand. The MH hotline/contact you type in Settings is never saved either: it lives only until the app is reloaded, and **New case** leaves it in place rather than clearing it. Older saved data (including the previous version's patient values) is discarded on upgrade.

**Never done:** authentication, analytics or telemetry, clinical network calls, logging of clinical entries. The only background request is the service-worker update check. The handoff generator only uses fixed choices and numeric fields, has no free-text fields, and adds no weight, height or biometrics (it does not read the anesthesia record). The pre-op note does include the age, sex, weight, height, BMI and creatinine you enter, but it is built only on screen, never stored, and copied to the clipboard only when you tap Copy (or pulled into **Copy full record** on demand); it has no free-text field and no identifier, so paste it only where patient data is allowed. The Diseases search runs on the device and its text is never stored; the "Open my NotebookLM notebook" link opens an external site only when you tap it, and the app sends nothing to it.

## Tests

`npm test` runs 599 unit tests across 55 test files covering IBW/PBW, LBW, ABW40 and BMI; dose and volume math (including mcg/mg conversion); single and cumulative maximum-dose flags; infusion rates; ETT/LMA/DLT sizing; pediatric age guards; tidal volume and minute ventilation; the local anesthetic combined fraction, block weight bands, and block volume ceilings; LAST lipid bolus, infusion and the 12 mL/kg ceiling; dantrolene dose, vial counts and the cumulative warning; guideline-vs-local resolution; the fasting/NPO checklist and its source coverage; anonymous handoff construction; the theme tokens and contrast rules; the step helpers, step frame and case epoch; time-of-day midnight resolution, the 24-hour anesthesia record store/expiry, plain-text record export, and source traceability of every clinical record. `npm run test:e2e` runs 114 Playwright E2E tests in Chrome (`e2e/audit.spec.ts`, `e2e/pediatric.spec.ts`, `e2e/techniques.spec.ts`, `e2e/steps.spec.ts`, `e2e/style.spec.ts`, `e2e/record.spec.ts`). CI and Vercel run `npm run verify`.

## Repository Policies

- **Security & Vulnerability Disclosure:** See [SECURITY.md](SECURITY.md) for details on client-side storage boundaries, the 24-hour anesthesia record, and reporting security concerns.
- **Privacy Policy:** See [PRIVACY.md](PRIVACY.md) for our local-only device storage policies (ephemeral patient parameters, 24-hour anesthesia record), and privacy posture.
- **Contribution Guidelines:** See [CONTRIBUTING.md](CONTRIBUTING.md) for instructions on proposing clinical data updates, evidence tier requirements, and engineering standards.
- **Code of Conduct:** See [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community participation and clinical discussion standards.

## License

MIT, see [LICENSE](LICENSE). The software is provided as is, and the clinical-use disclaimer above still applies.

Exception: `src/data/checklistsQrh.ts` is adapted from the Association of Anaesthetists Quick Reference Handbook (www.anaesthetists.org/qrh) and is shared under CC BY-NC-SA 4.0 (attribution, non-commercial, share-alike), not MIT. Remove that file if you need a purely MIT or commercial build.


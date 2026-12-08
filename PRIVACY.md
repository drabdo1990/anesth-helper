# Privacy Policy

**Effective Date:** November 2026  
**Clinical Lead & Maintainer:** Dr. Mohamed Abdelwahab ([@drabdo1990](https://github.com/drabdo1990))

---

## 1. Local-Only Storage Architecture (Patient Privacy)

AnesthAssist stores no patient numbers and sends nothing to any server:

* **Ephemeral Patient Parameters Only:** Clinical numbers entered during a case—including patient weight, height, age, biological sex, serum creatinine, airway classification, and local anesthetic logs—are retained solely in volatile browser memory (RAM).
* **Automatic Discard:** Navigating away from the application, closing the browser tab, or tapping **"New Case"** clears clinical numbers and calculated outputs from memory; **"New Case"** also clears saved workflow checklist ticks.
* **MH Hotline Contact, Never Saved:** The local MH hotline/contact typed in Settings is never written to disk. It is forgotten when the app is reloaded, and **"New Case"** does not clear it.
* **No Saved Patient Numbers:** The app never saves patient numbers or calculation outputs to disk (`localStorage`, `sessionStorage`, `IndexedDB`, or cookies). The only clinical text saved on this device is what you explicitly type into the optional **Anesthesia record** (described in Section 2).
* **Zero Network Transmission:** Calculations and the anesthesia record run 100% locally on the device using bundled client-side JavaScript. Neither patient numbers nor typed anesthesia record entries are ever sent to any remote server or third-party service.

---

## 2. Information Stored Locally on Your Device

To support an optimal user experience across shifts, the application stores only anonymous user preferences in `localStorage` under the key `anesthassist-storage`:

* **Color Theme Preference:** System, Light, or Dark (`anesthassist-theme`).
* **Clinical Reference Preferences:** Preferred body weight scalar (e.g. TBW, IBW, LBW), active reference set (International vs. Local protocol), last ventilation scenario, and creatinine unit (mg/dL or µmol/L).
* **Dose & Drug Selections:** Chosen concentration for each dose and recently used drugs.
* **Audio Preference:** Timer sound alert toggle (on/off).
* **Anonymous Checklist Status:** Routine workflow checklist tick marks (cleared by tapping **New case**).

You can erase all locally stored preferences at any time by navigating to **Settings (gear icon) → Erase saved settings and reload**.

### Optional Anesthesia Record (`anesthassist-record`)

The **Anesthesia record** panels (Pre-op Note step, Intra-op Lists, and Post-op) store only what you type—each entry's section, timestamp, and free text—on this device only under a separate `localStorage` key (`anesthassist-record`).

* **Never Sent Anywhere:** Entries stay on this physical device, and leave it only when you copy them with **Copy full record** and paste them yourself. Copying does not remove them. There is no cloud backup or sync.
* **Automatic & On-Demand Wipe:** Tapping **New case** clears both stored entries and any unsaved draft text/times; stored records are also wiped automatically the next time the app is opened or brought to the front more than **24 hours** after the first entry was added (until then the text stays in browser storage). Clearing browser site data also deletes the record.
* **No Encryption & No Identifier Filter:** The record is stored unencrypted in this version—a lost or shared device exposes typed text until it is wiped, which is at least 24 hours if the app is not reopened. Because the app cannot detect names, hospital numbers, or dates of birth in free text, keeping identifiers out of the record is the user's responsibility.
* **Reload Limit:** Patient numbers in the patient bar are never saved, so after a reload the pre-op and local anesthetic lines in **Copy full record** remain blank until you re-enter the patient bar (typed record entries survive).

---

## 3. Telemetry, Tracking, and Analytics

* **No Analytics:** AnesthAssist contains no third-party tracking software, Google Analytics, telemetry SDKs, or session replay tools.
* **No Advertising:** The application contains zero advertisements or marketing trackers.
* **No Cookies:** No tracking, session, or advertising cookies are utilized.

---

## 4. Service Worker & Offline Operations

AnesthAssist uses a standard PWA Service Worker (`vite-plugin-pwa`) to cache application code, stylesheets, and clinical datasets for reliable offline use in shielded operating rooms. 

* The only periodic background request made by the service worker is an anonymous HTTP `GET` to check whether an updated application version is available on the hosting CDN.
* Live cases are never reloaded automatically during an update.

---

## 5. Data Responsibility & Regulatory Posture

AnesthAssist stores no patient numbers and never transmits user inputs over the network. Because the optional **Anesthesia record** stores free text you type on this device until it is wiped (at least 24 hours if the app is not reopened) without encryption, clinicians must not enter names, hospital numbers, dates of birth, or other identifiers if institutional policy prohibits storing Protected Health Information (PHI) or personal data on local browser storage.

---

## 6. Questions & Contact

For questions regarding this privacy policy or the application's clinical architecture, please open an issue on GitHub or reach out to:

* **Dr. Mohamed Abdelwahab**  
  GitHub: [@drabdo1990](https://github.com/drabdo1990)  
  Repository: [https://github.com/drabdo1990/anesth-helper](https://github.com/drabdo1990/anesth-helper)

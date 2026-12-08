# MindBridge Counselling Lab (v4.1)

An offline-capable (after initial load), facilitator-led **Tier-1 school wellbeing, psychoeducation, and guidance platform** for Indian classrooms (Classes 6–12) across **EMRS, AP Residential Schools, KVS, and State Government / ZPHS** campuses.

**Live Platform:** https://balisetty-bhuvan.github.io/mindbridge-counselling-lab/  
**Author:** Balachetti Bhuvan, School Counsellor (EMRS Gangaraju Madugula | NCERT DCGC, RIE Mysuru)  
**Licence:** CC BY-NC-SA 4.0 (Free for non-commercial school and educational use with attribution)

---

## Scope of Practice
MindBridge Counselling Lab is a **Tier-1 universal classroom psychoeducation and life-skills toolkit**—it is **not** a clinical diagnostic system, psychometric screening battery, or individual therapy substitute. Students showing acute distress, self-harm risk, or abuse disclosure require private 1-on-1 follow-up and escalation per school safeguarding and statutory legal protocols.

## Active Modules (01–09)
| # | Module | Recommended Grades | Duration | Core Frameworks & Sources |
| :- | :--- | :--- | :--- | :--- |
| 01 | Stress Lab | Classes 6–12 | 35–40 min | Locus-of-control sorting, optional 4–4–6 breathing & 5–4–3–2–1 sensory grounding |
| 02 | POCSO & Personal Safety Shield | Classes 6–12 | 40 min | POCSO Act 2012 (Sec. 19, 21, 23, 24), Zero-Blame protective options |
| 03 | Rooted & Ready (Hostel Adjustment) | Classes 6–10 (Hostel) | 35–40 min | Behavioural activation anchors, belonging & 3-facet hostel check |
| 04 | Focus, Self-Control & Friendship Boundaries | Classes 8–12 | 40 min | Cognitive attention anchors & DBT-informed psychoeducation |
| 05 | Peer Pressure & Substance Refusal | Classes 7–12 | 40 min | GYTS-4 India (2019), AIIMS NDDTC (2019), R.E.A.L. refusal scripts, COTPA/PECA/JJ Act |
| 06 | Digital Wellbeing & Screen Habits | Classes 6–12 | 40 min | AASM age-specific sleep (6–12: 9–12h; 13–18: 8–10h), IAP (2022), NCERT CIET cyber safety |
| 07 | Exam Readiness & Memory Skills | Classes 8–12 | 40 min | Testing effect illustration (Roediger & Karpicke 2006), Dunlosky (2013), arousal reappraisal |
| 08 | Strengths & Career Exploration | Classes 8–12 | 40–45 min | Holland RIASEC exploration, Savickas 4Cs, Arulmani Jiva, NCERT Tamanna (Classes 9–10) & NCS |
| 09 | Anti-Bullying, Empathy & Upstander Action | Classes 6–12 | 40 min | KiVa bystander roles, 4D non-violent options, CBSE Circular Acad.-17/2015 |

## Statistical & Measurement Methodology (v4.1)
1. **Anonymous Group Pulse (Default):** Unmatched classroom check-ins (0–10) report descriptive summaries only—`n`, Mean, Median, SD, IQR, and Low (0–3) / Moderate (4–6) / High (7–10) score-band shifts. Neither independent *t*-tests (invalid on correlated repeated ratings) nor fabricated `student_index` rows are generated.
2. **Matched Anonymous Code Mode (Research / Pilot Use):** Facilitators print random 4-character slips (zero names/roll numbers). When genuine matched pairs reach `n >= 10`, MindBridge computes both **Paired-Samples *t*-test** (with 95% CI and Cohen's *d_z*) and **Wilcoxon Signed-Rank Test** (non-parametric).
3. **Exploratory Polls:** Body maps and campus hotspots display descriptive percentage distributions (uniform Chi-Square goodness-of-fit `E = N/k` is intentionally omitted). Cohort cross-tabs use Welch's *t*-test (`n >= 5` per cohort) and Chi-Square of Independence with Cochran expected-frequency checks.

## Privacy, Data Flow & Shared Smartboard Controls
- **No student names, admission numbers, or disclosures** are collected.
- **Structured Cloud Sync (`cloud-sync.js`):** Uses a strict allowlist under `users/{uid}/sessions/{sessionId}`. Only school/batch metadata, aggregate counts, optional 4-char anonymous codes, and structured checkboxes sync to Firebase Firestore.
- **Device-Only Reflections:** Optional free-text facilitator notes are stripped automatically before cloud upload, remain strictly in local browser storage, and include a live PII pattern detector.
- **Shared Smartboard Protection:** Includes a **4-Digit Counsellor PIN lock** for `dashboard.html`, Privacy Curtain (`B` key) with auto-idle lock, 30-minute idle auto-sign-out, and 1-click local cache wipe. Institutional deployments should review local retention policies and applicable Indian DPDP Rules.

## Safeguarding & Verified Indian Reporting Routes
- **Sexual Offences Against Children (<18 yrs) — POCSO Act, 2012 (Sec. 19):** Mandatory statutory reporting to **Special Juvenile Police Unit (SJPU) or Local Police**, alongside parallel school Principal/POCSO Committee escalation and **Childline 1098**.
- **Immediate Emergency / Acute Risk:** Call **112**.
- **Cyberbullying / Online Harassment:** Preserve screenshots, inform Trusted Adult & School Safeguarding Lead, and report at **cybercrime.gov.in**.
- **Financial Cyber Fraud (UPI / OTP / Bank Scams):** Call **1930** promptly and report at **cybercrime.gov.in**.
- **Mental Health Support:** **Tele-MANAS 14416** • **NCERT Manodarpan 8448440632**.

## Offline Use & Deployment
1. Serve via GitHub Pages (HTTPS) or a local web server.
2. Open the homepage once while online until the top bar displays **`● Offline Ready (18/18)`**.
3. After caching completes, all 9 modules, trilingual packs (`EN | తెలుగు | हिन्दी`), and `dashboard.html` operate offline.

## Version History
- **v4.1 (Dec 2026):** Unified release across engine, cloud-sync, service worker, UI & module patch layer; fixed unmatched statistics, added Matched Anonymous Codes + Wilcoxon test, strict non-PII cloud allowlist, Smartboard PIN lock, unified POCSO Sec. 19 workflow, accurate `1930`/`cybercrime.gov.in` split, AASM age-banded sleep guidance, and WCAG 2.2 keyboard/reduced-motion upgrades.
- **v3.x:** Trilingual Hindi pack, Firebase Auth/Firestore sync, Crisis SOP modal, High-Contrast mode, Privacy Curtain, and B&W takeaway posters.
- **v2.0:** Complete 9-module interactive smartboard suite and local Session Vault.

/**
 * MindBridge Counselling Lab — Step 2 Module & Dashboard Scientific/Safeguarding Patch Layer (v4.1)
 * Auto-loaded by mindbridge-engine.js across dashboard.html and Modules 01–09.
 *
 * Applies every Step 2 audit correction cleanly across all 9 modules & dashboard:
 *  - Global (01–09): Non-diagnostic scope badges, cohort-default safeguard, Pre+Post threshold warning
 *  - Mod 01 (Stress Lab): Optional 5-4-3-2-1 Sensory Grounding widget + non-diagnostic Body Map note
 *  - Mod 02 (POCSO Shield): Unified POCSO Act Sec. 19 (SJPU/Local Police) wording + Zero-Blame callout
 *  - Mod 03 (Hostel): 3-Facet Separation Check (Homesickness vs. Belonging vs. Safety with Adults)
 *  - Mod 04 (Focus/Boundaries): "DBT-informed psychoeducation" precision + non-clinical rating note
 *  - Mod 05 (Peer Pressure): National survey context (GYTS-4 2019, ages 13–15) vs local class notice
 *  - Mod 06 (Digital Wellbeing): AASM age-banded sleep (6–12: 9–12h; 13–18: 8–10h), accurate 1930
 *    (financial fraud ONLY) vs cybercrime.gov.in (cyberbullying) & illustrative 24-Hr wheel label
 *  - Mod 07 (Exam Readiness): Clarifies 61% vs 40% as published lab illustration (Roediger & Karpicke 2006)
 *  - Mod 08 (Career): Class-poll ≠ individual profile notice + conditional Classes 9–10 NCERT Tamanna note
 *  - Mod 09 (Anti-Bullying): Illustrative crowd model label + Safety-First / Whole-School responsibility note
 *  - Dashboard: Shared Smartboard Security Strip (PIN, Wipe, Retention) + Structured Log visibility
 */
(function (global) {
  "use strict";

  const PATCH_VERSION = "4.1";

  function detectMod() {
    const p = (window.location && window.location.pathname) ? window.location.pathname.toLowerCase() : "";
    if (p.includes("01_stress")) return "01";
    if (p.includes("02_pocso")) return "02";
    if (p.includes("03_hostel")) return "03";
    if (p.includes("04_focus")) return "04";
    if (p.includes("05_peer")) return "05";
    if (p.includes("06_digital")) return "06";
    if (p.includes("07_exam")) return "07";
    if (p.includes("08_strengths")) return "08";
    if (p.includes("09_antibullying")) return "09";
    if (p.includes("dashboard")) return "dashboard";
    return "index";
  }

  // Safely replace text across text nodes AND [data-en] attributes so EN/TE/HI switches stay accurate
  function replaceDOMText(rules) {
    if (!rules || !rules.length) return;
    document.querySelectorAll("[data-en]").forEach(el => {
      let en = el.getAttribute("data-en") || "";
      let changed = false;
      rules.forEach(([pattern, replacement]) => {
        if (pattern.test(en)) {
          en = en.replace(pattern, replacement);
          changed = true;
        }
      });
      if (changed) {
        el.setAttribute("data-en", en);
        if (!global.MindBridgeEngine || global.MindBridgeEngine.getLanguage() === "en") {
          el.textContent = en;
        }
      }
    });

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        const tag = p.tagName;
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" || tag === "TEXTAREA") {
          return NodeFilter.FILTER_REJECT;
        }
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let node;
    while ((node = walker.nextNode())) {
      let txt = node.nodeValue;
      let changed = false;
      rules.forEach(([pattern, replacement]) => {
        if (pattern.test(txt)) {
          txt = txt.replace(pattern, replacement);
          changed = true;
        }
      });
      if (changed) node.nodeValue = txt;
    }
  }

  function insertBannerOnce(targetEl, id, html, position) {
    if (!targetEl || document.getElementById(id)) return null;
    const div = document.createElement("div");
    div.id = id;
    div.innerHTML = html;
    const node = div.firstElementChild || div;
    node.id = id;
    if (position === "before") targetEl.parentNode.insertBefore(node, targetEl);
    else if (position === "after") targetEl.parentNode.insertBefore(node, targetEl.nextSibling);
    else if (position === "prepend") targetEl.insertBefore(node, targetEl.firstChild);
    else targetEl.appendChild(node);
    return node;
  }

  // ---------------------------------------------------------------------------
  // 1. GLOBAL MODULE PATCHES (Modules 01–09)
  // ---------------------------------------------------------------------------
  function patchGlobalModuleGuards() {
    // A. Non-diagnostic check-in badge on Stage 2 & Stage 5
    ["stage-2", "stage-5"].forEach(stId => {
      const panel = document.querySelector(`#${stId} .glass-panel`);
      if (panel) {
        insertBannerOnce(
          panel,
          `mbNonDiag-${stId}`,
          `<div class="mb-v4-scope-chip" role="note">ℹ️ <strong>Non-Diagnostic Classroom Check-In:</strong> Single-item 0–10 ratings capture an immediate group pulse for discussion—never a clinical diagnosis or psychological test. Students retain the right to pass.</div>`,
          "prepend"
        );
      }
    });

    // B. Cohort confirmation notice in Stage 1 (prevents silent "Boys" mislabelling)
    const setupGrid = document.querySelector("#stage-1 .setup-grid");
    if (setupGrid) {
      insertBannerOnce(
        setupGrid,
        "mbStage1CheckNote",
        `<div class="mb-v4-stage1-note mb-no-print">✅ <strong>Before Launching:</strong> Confirm your <b>School Name</b>, <b>Class / Grade</b>, <b>Student Cohort (Boys / Girls / Mixed)</b>, and <b>Facilitator Name</b> above so reports are accurately labelled for your campus.</div>`,
        "after"
      );
    }

    // C. Enforce honest Pre + Post response check before opening Stage 6 report
    if (typeof global.declareAndOpenReport === "function" && !global._mbV4DeclareWrapped) {
      const origDeclare = global.declareAndOpenReport;
      global._mbV4DeclareWrapped = true;
      global.declareAndOpenReport = function () {
        const preBox = document.getElementById("preThermo");
        const postBox = document.getElementById("postThermo");
        const countFromMetrics = (stageId) => {
          const m = document.querySelector(`#${stageId} .live-metrics`);
          if (!m) return null;
          const match = (m.textContent || "").match(/(?:Recorded|Responses|Students)[^0-9]*(\d+)/i);
          return match ? Number(match[1]) : null;
        };
        const preN = countFromMetrics("stage-2");
        const postN = countFromMetrics("stage-5");

        if (preBox && postBox && postN !== null && postN < 2) {
          const proceed = confirm(
            `Post-Session Check-Out currently has only ${postN} response(s).\n\n` +
            `• Click OK to view an informal partial summary (inferential claims will be withheld).\n` +
            `• Click Cancel to record Post-Session responses first.`
          );
          if (!proceed) return;
        }
        return origDeclare.apply(this, arguments);
      };
    }
  }

  // ---------------------------------------------------------------------------
  // 2. MODULE-SPECIFIC PATCHES (01 through 09)
  // ---------------------------------------------------------------------------
  function patchModule01() {
    // Non-diagnostic Body Map reminder in Stage 3
    const st3 = document.querySelector("#stage-3 .glass-panel");
    if (st3) {
      insertBannerOnce(
        st3,
        "mbMod01BodyNote",
        `<div class="mb-v4-callout info">🧠 <strong>Awareness Map (Non-Diagnostic):</strong> Body-zone taps help students notice everyday physical stress cues. Physical symptoms that persist or feel severe should be checked by the school nurse or a medical officer.</div>`,
        "prepend"
      );
    }

    // Interactive Optional 5-4-3-2-1 Sensory Grounding Alternative beside Breathing in Stage 5
    const st5 = document.querySelector("#stage-5 .glass-panel");
    if (st5 && !document.getElementById("mbMod01Grounding")) {
      const card = document.createElement("div");
      card.id = "mbMod01Grounding";
      card.className = "mb-v4-grounding-card";
      card.innerHTML = `
        <div class="mb-v4-g-head">
          <div>
            <strong>🌿 Optional Alternative: 5–4–3–2–1 Sensory Grounding (No Breath-Holding)</strong>
            <p>Guided breathing is always optional—students with asthma, panic, or discomfort holding their breath can tap through these 5 quiet grounding steps instead:</p>
          </div>
          <button type="button" class="mb-step-btn" id="mbGroundReset">↻ Reset</button>
        </div>
        <div class="mb-v4-g-steps" role="group" aria-label="5 4 3 2 1 Sensory Grounding Steps">
          <button type="button" class="mb-v4-g-step" data-g="5"><b>5</b><span>Things I can SEE around the classroom</span></button>
          <button type="button" class="mb-v4-g-step" data-g="4"><b>4</b><span>Things I can FEEL (feet on floor, desk, uniform)</span></button>
          <button type="button" class="mb-v4-g-step" data-g="3"><b>3</b><span>Sounds I can HEAR right now</span></button>
          <button type="button" class="mb-v4-g-step" data-g="2"><b>2</b><span>Calm words or strengths I remind myself of</span></button>
          <button type="button" class="mb-v4-g-step" data-g="1"><b>1</b><span>Easy next action I can take today</span></button>
        </div>
      `;
      const postThermo = document.getElementById("postThermo");
      if (postThermo && postThermo.parentNode) {
        postThermo.parentNode.insertBefore(card, postThermo.parentNode.firstChild);
      } else {
        st5.appendChild(card);
      }
      card.querySelectorAll(".mb-v4-g-step").forEach(btn => {
        btn.addEventListener("click", () => btn.classList.toggle("done"));
      });
      document.getElementById("mbGroundReset").addEventListener("click", () => {
        card.querySelectorAll(".mb-v4-g-step").forEach(btn => btn.classList.remove("done"));
      });
    }
  }

  function patchModule02() {
    // 1. Unify Section 19 statutory mandatory reporting text everywhere in Module 02
    replaceDOMText([
      [
        /Private disclosures trigger Section 19 mandatory reporting via Principal\s*\/\s*Childline 1098\.?/gi,
        "Private disclosures trigger statutory Section 19 mandatory reporting to the Special Juvenile Police Unit (SJPU) or local police—alongside parallel escalation to the Principal / School POCSO Committee and Childline 1098 for child support."
      ],
      [
        /Section 19 mandatory reporting via Principal\s*\/\s*Childline 1098/gi,
        "Section 19 statutory mandatory reporting to SJPU / Local Police (with parallel Principal & Childline 1098 support)"
      ],
      [
        /mandatory reporting via Principal/gi,
        "mandatory reporting to SJPU / local police (alongside informing the Principal)"
      ]
    ]);

    // 2. Inject prominent Zero-Blame Child Protection Callout in Stage 3 & Stage 5
    const zeroBlameHtml = `
      <div class="mb-v4-callout safeguard" role="note">
        <strong>🛡️ Essential Child-Protection Principle (Zero-Blame Rule):</strong>
        No child is ever responsible for preventing abuse by saying "No", leaving, or reporting immediately. <strong>No–Go–Tell</strong> are protective options when safe and possible. If a child froze, felt scared, complied out of fear, or could not tell right away, <strong>responsibility rests 100% with the perpetrator—never with the child.</strong><br/>
        <small><strong>Facilitator Legal Alignment (POCSO Act, 2012 Sec. 19):</strong> Statutory reporting of any known or apprehended sexual offence goes to the <b>Special Juvenile Police Unit (SJPU) or local police</b>. School Principal/Committee escalation and <b>Childline 1098</b> provide essential parallel support, not a substitute for SJPU/police reporting. Tap <b>🚨 Crisis SOP</b> anytime.</small>
      </div>
    `;
    const st3 = document.querySelector("#stage-3 .glass-panel");
    const st5 = document.querySelector("#stage-5 .glass-panel");
    if (st3) insertBannerOnce(st3, "mbMod02ZeroBlame3", zeroBlameHtml, "prepend");
    if (st5) insertBannerOnce(st5, "mbMod02ZeroBlame5", zeroBlameHtml, "prepend");
  }

  function patchModule03() {
    // Separate Homesickness, Peer Belonging & Campus Safety so one number doesn't blur distinct concerns
    const st3 = document.querySelector("#stage-3 .glass-panel");
    if (st3 && !document.getElementById("mbMod03SubPulse")) {
      const box = document.createElement("div");
      box.id = "mbMod03SubPulse";
      box.className = "mb-v4-callout info";
      box.innerHTML = `
        <strong>🏡 Facilitator Measurement Note — Separate 3 Distinct Hostel Experiences:</strong>
        <p style="margin:4px 0 8px;">General "hostel comfort" combines different needs. During discussion or private paper slips, check these three areas separately (never treat homesickness and safety/bullying as the same issue):</p>
        <div class="mb-v4-facet-grid">
          <div class="mb-v4-facet"><b>1. Homesickness &amp; Family Bridge</b><span>Missing parents, phone-day connection, evening mood</span></div>
          <div class="mb-v4-facet"><b>2. Daily Routine &amp; Belonging</b><span>Dorm harmony, evening play, study-hour focus, mess health</span></div>
          <div class="mb-v4-facet"><b>3. Campus Safety &amp; Trusted Adults</b><span>Freedom from senior pressure/teasing + knowing which adult to approach safely</span></div>
        </div>
      `;
      st3.insertBefore(box, st3.firstChild);
    }
  }

  function patchModule04() {
    replaceDOMText([
      [/DBT Circles of Trust/gi, "DBT-informed Psychoeducation: Circles of Trust (non-clinical)"],
      [/Dialectical Behaviour Therapy \(DBT\) skill/gi, "DBT-informed classroom psychoeducation skill (not clinical DBT therapy)"]
    ]);
    const st1 = document.querySelector("#stage-1 .glass-panel");
    if (st1) {
      insertBannerOnce(
        st1,
        "mbMod04Scope",
        `<div class="mb-v4-callout info">📘 <strong>Scope Clarification:</strong> This module uses <em>DBT-informed</em> interpersonal psychoeducation and cognitive focus anchors for Classes 8–12. It is not clinical DBT therapy, and a low 0–10 rating is a classroom reflection—not a clinical risk score.</div>`,
        "prepend"
      );
    }
  }

  function patchModule05() {
    const st2 = document.querySelector("#stage-2 .glass-panel");
    if (st2) {
      insertBannerOnce(
        st2,
        "mbMod05Context",
        `<div class="mb-v4-callout info">📊 <strong>National Survey Context vs. Local Class:</strong> Figures cited here come from national Indian surveys—<em>MoHFW Global Youth Tobacco Survey (GYTS-4, 2019; ages 13–15; N = 80,772 across 987 schools)</em> and <em>AIIMS NDDTC / MoSJE (2019)</em>. They provide national context and must not be mistaken for local prevalence in this specific classroom. Always collect substance-related ratings privately via folded slips or anonymous codes.</div>`,
        "prepend"
      );
    }
  }

  function patchModule06() {
    // 1. Correct 1930 cyberbullying conflation & flat 8–9 hour sleep target across all DOM & [data-en] text
    replaceDOMText([
      [
        /Protect 8–9 hours of sleep & ≥1 hour of outdoor play/gi,
        "Protect age-specific sleep (AASM: Ages 6–12 need 9–12 hrs; Ages 13–18 need 8–10 hrs) & ≥1 hr outdoor play"
      ],
      [
        /protecting 8–9 hrs of sleep/gi,
        "protecting full age-appropriate sleep (9–12 hrs for ages 6–12; 8–10 hrs for ages 13–18)"
      ],
      [
        /show a trusted adult \/ 1930\./gi,
        "show a trusted adult & school safeguarding lead, and report at cybercrime.gov.in (Note: 1930 is specifically for financial cyber fraud)."
      ],
      [
        /Tell a Trusted Adult or 1930\./gi,
        "Tell a Trusted Adult & School Lead, and report via cybercrime.gov.in."
      ],
      [
        /reporting via Principal\/Parents\/1930\./gi,
        "reporting via Principal/Parents and the National Cyber Crime Reporting Portal (cybercrime.gov.in). Use 1930 specifically for financial cyber fraud."
      ],
      [
        /Learned Cyber Safety & 1930/gi,
        "Learned Cyber Safety & cybercrime.gov.in"
      ],
      [
        /National Cyber Crime:\s*1930/gi,
        "Financial Cyber Fraud ONLY: 1930 • Cyberbullying & Online Crime: cybercrime.gov.in"
      ]
    ]);

    // 2. Label 24-Hr Brain Budget Wheel explicitly as an illustrative educational model + AASM Sleep table
    const st2 = document.querySelector("#stage-2 .glass-panel");
    if (st2) {
      insertBannerOnce(
        st2,
        "mbMod06SleepModel",
        `<div class="mb-v4-callout info">🌙 <strong>Illustrative Time-Budget Model &amp; Age-Specific Sleep Guidance (AASM Consensus):</strong> The 24-hour wheel below is an <em>illustrative educational visual</em> (not a validated individual sleep calculator). Recommended nightly sleep varies by age: <strong>Ages 6–12 (Classes 6–7): 9–12 hours</strong> • <strong>Ages 13–18 (Classes 8–12): 8–10 hours</strong>.</div>`,
        "prepend"
      );
    }

    // 3. Verified Cyber Reporting Distinction Card in Stage 5
    const st5 = document.querySelector("#stage-5 .glass-panel");
    if (st5) {
      insertBannerOnce(
        st5,
        "mbMod06CyberTable",
        `<div class="mb-v4-callout safeguard">
          <strong>🔐 Verified Indian Cyber-Reporting Distinction (MHA &amp; Child Protection):</strong>
          <ul style="margin:6px 0 0 18px; line-height:1.55;">
            <li><strong>Financial Cyber Fraud (UPI / OTP / Bank Scams):</strong> Call <b>1930</b> immediately &amp; report on <b>cybercrime.gov.in</b>.</li>
            <li><strong>Cyberbullying / Online Harassment:</strong> Do not retaliate or delete — save screenshots, inform a Trusted Adult &amp; School Safeguarding Lead, and report via <b>cybercrime.gov.in</b> / local police.</li>
            <li><strong>Online Child Sexual Exploitation / Grooming / CSAM:</strong> Follow <b>POCSO Sec. 19</b> reporting to <b>SJPU / Local Police</b> + <b>cybercrime.gov.in</b> + <b>Childline 1098</b>.</li>
          </ul>
        </div>`,
        "prepend"
      );
    }
  }

  function patchModule07() {
    const st2 = document.querySelector("#stage-2 .glass-panel");
    if (st2) {
      insertBannerOnce(
        st2,
        "mbMod07LabNote",
        `<div class="mb-v4-callout info">🧪 <strong>Published Research Illustration:</strong> The 1-week retention comparison (61% vs. 40%) illustrates a published laboratory experiment (<em>Roediger &amp; Karpicke, 2006, Psychological Science</em>)—it is an educational demonstration of the testing effect, not a guaranteed classroom score or a 1-week trial conducted with this batch.</div>`,
        "prepend"
      );
    }
  }

  function patchModule08() {
    // 1. Class-level RIASEC poll vs individual career assessment clarification
    const st3 = document.querySelector("#stage-3 .glass-panel");
    if (st3) {
      insertBannerOnce(
        st3,
        "mbMod08ExploreNote",
        `<div class="mb-v4-callout info">🧭 <strong>Exploration vs. Assessment:</strong> This live RIASEC hexagon is a <em>group discussion visual</em>—not an individual student's validated Holland interest or aptitude profile. Real career planning combines individual interests, abilities, values, subject performance, family context, and scholarship options.</div>`,
        "prepend"
      );
    }

    // 2. Conditional NCERT Tamanna Classes 9–10 Scope Banner (reacts to Stage 1 Class/Grade selector!)
    const updateTamannaNotice = () => {
      const gradeEl = document.getElementById("classGrade");
      const gradeVal = gradeEl ? String(gradeEl.value || "") : "";
      const is910 = /9|10|ix\b|x\b/i.test(gradeVal) && !/11|12|xi|xii/i.test(gradeVal);
      const st5 = document.querySelector("#stage-5 .glass-panel");
      if (!st5) return;
      let el = document.getElementById("mbMod08TamannaScope");
      if (!el) {
        el = document.createElement("div");
        el.id = "mbMod08TamannaScope";
        el.className = "mb-v4-callout info";
        st5.insertBefore(el, st5.firstChild);
      }
      if (gradeVal && !is910) {
        el.innerHTML = `📋 <strong>NCERT Tamanna Grade Scope (Selected: ${gradeVal}):</strong> The official NCERT <em>Tamanna</em> e-Aptitude test is specifically designed for <strong>Classes 9 and 10</strong>. For ${gradeVal}, focus on the <strong>National Career Service (ncs.gov.in)</strong>, <strong>NCERT Career Cards</strong>, and <strong>National Scholarship Portal (scholarships.gov.in)</strong>.`;
      } else {
        el.innerHTML = `📋 <strong>NCERT Tamanna Grade Scope:</strong> Official NCERT <em>Tamanna</em> e-Aptitude (<code>tamanna.ncert.gov.in</code>) is designed specifically for <strong>Classes 9 &amp; 10</strong> as a suggestive exploration guide (no pass/fail; never used to force streams).`;
      }
    };

    updateTamannaNotice();
    const gradeEl = document.getElementById("classGrade");
    if (gradeEl) gradeEl.addEventListener("change", updateTamannaNotice);
  }

  function patchModule09() {
    // 1. Clarify illustrative crowd numbers in Stage 2
    replaceDOMText([
      [
        /In a typical classroom incident, 1–2 students tease, 2 laugh along \(Reinforcers\), and 7 stay silent \(Outsiders\)/gi,
        "In this illustrative classroom example (1–2 teasers, 2 reinforcers, 7 silent onlookers — not a fixed class ratio)"
      ]
    ]);

    // 2. Safety-First & Whole-School Responsibility Notice in Stage 4 & Stage 5
    const safetyHtml = `
      <div class="mb-v4-callout safeguard" role="note">
        <strong>🤝 Safety-First &amp; Whole-School Responsibility:</strong>
        No student is ever expected to confront an aggressor physically or put themselves in danger. In the <strong>4D approach</strong>, seeking adult support (<em>Delegate</em>), smoothly redirecting (<em>Distract</em>), or comforting a classmate privately afterward (<em>Delay</em>) are equally valid and brave. <strong>The school retains full institutional responsibility for investigating and stopping bullying</strong> under CBSE Circular Acad.-17/2015.
      </div>
    `;
    const st4 = document.querySelector("#stage-4 .glass-panel");
    const st5 = document.querySelector("#stage-5 .glass-panel");
    if (st4) insertBannerOnce(st4, "mbMod09Safety4", safetyHtml, "prepend");
    if (st5) insertBannerOnce(st5, "mbMod09Safety5", safetyHtml, "prepend");
  }

  // ---------------------------------------------------------------------------
  // 3. DASHBOARD PATCHES (dashboard.html)
  // ---------------------------------------------------------------------------
  function patchDashboard() {
    // A. Shared Smartboard Security, Retention & PIN Controls Banner
    const main = document.querySelector("main, .container");
    if (main) {
      insertBannerOnce(
        main,
        "mbDashSecurityBar",
        `<div class="mb-v4-dash-security mb-no-print" role="region" aria-label="Shared Smartboard Privacy Controls">
          <div>
            <strong>🔒 Shared Smartboard Privacy &amp; Data Governance (v${PATCH_VERSION})</strong>
            <p>Local records live in this browser's storage. On shared school computers, enable a <b>4-Digit Counsellor PIN</b>, export or sync to Firebase, and wipe local cache when finished. Follow your institution's retention schedule and never record student names or disclosures here.</p>
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:8px;">
            <button type="button" class="mb-cloud-soft" id="mbDashPinBtn">🔒 PIN &amp; Auto-Lock</button>
            <button type="button" class="mb-cloud-soft" id="mbDashCurtainBtn">🕶️ Privacy Curtain (B)</button>
            <button type="button" class="mb-cloud-danger" id="mbDashWipeBtn">🧹 Wipe Local Vault</button>
          </div>
        </div>`,
        "prepend"
      );

      document.getElementById("mbDashPinBtn").addEventListener("click", () => {
        if (global.MindBridgeEngine) global.MindBridgeEngine.openPinModal("settings");
      });
      document.getElementById("mbDashCurtainBtn").addEventListener("click", () => {
        if (global.MindBridgeEngine) global.MindBridgeEngine.togglePrivacyCurtain();
      });
      document.getElementById("mbDashWipeBtn").addEventListener("click", () => {
        if (!confirm("Clear ALL local session records from this browser? (If you use Firebase Cloud Sync, click Sync Now first so your cloud backup is up to date.)")) return;
        if (global.MindBridgeEngine) {
          global.MindBridgeEngine.replaceSessionsFromCloud([]);
          alert("Local browser session storage cleared.");
        }
      });
    }

    // B. Clarify honest cohort analytics notice inside combinedReportSection
    const combSec = document.getElementById("combinedReportSection");
    if (combSec) {
      insertBannerOnce(
        combSec,
        "mbDashStatNote",
        `<div class="mb-v4-callout info">📐 <strong>Multi-Batch Statistical Scope (v${PATCH_VERSION}):</strong> Cohort comparisons (e.g., separate Boys vs. Girls classrooms) legitimately use Welch's independent-samples <i>t</i>-test (requiring <i>n</i> ≥ 5 per cohort). Within-batch Pre/Post inference is computed only for sessions collected with <b>Matched Anonymous Codes</b> (<i>n</i> ≥ 10); unmatched group pulses display descriptive shifts only.</div>`,
        "prepend"
      );
    }
  }

  // ---------------------------------------------------------------------------
  // 4. BOOTSTRAP
  // ---------------------------------------------------------------------------
  function applyStep2Patches() {
    const mod = detectMod();
    if (mod === "index") return;
    if (mod === "dashboard") {
      patchDashboard();
      return;
    }

    patchGlobalModuleGuards();
    if (mod === "01") patchModule01();
    else if (mod === "02") patchModule02();
    else if (mod === "03") patchModule03();
    else if (mod === "04") patchModule04();
    else if (mod === "05") patchModule05();
    else if (mod === "06") patchModule06();
    else if (mod === "07") patchModule07();
    else if (mod === "08") patchModule08();
    else if (mod === "09") patchModule09();

    // Re-apply Hindi translation if Hindi is already active
    if (global.MindBridgeEngine && global.MindBridgeEngine.getLanguage && global.MindBridgeEngine.getLanguage() === "hi") {
      setTimeout(() => global.MindBridgeEngine.applyHindiTranslation(), 60);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(applyStep2Patches, 80));
  } else {
    setTimeout(applyStep2Patches, 80);
  }

  global.MindBridgeModulePatches = {
    version: PATCH_VERSION,
    apply: applyStep2Patches
  };
})(window);

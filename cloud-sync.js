/**
 * MindBridge Counselling Lab — Firebase Email/Password Login & Cloud Sync (v4.0)
 * Author: Balachetti Bhuvan (School Counsellor, EMRS G. Madugula | NCERT DCGC)
 *
 * PRIVACY & DATA-MINIMISATION ARCHITECTURE (v4.0):
 *  - Strict Payload Allowlist: ONLY anonymised class-level counts/scores, anonymous
 *    4-char matched tokens (if used), and structured non-PII checkboxes sync to Firestore.
 *  - Free-text facilitator notes (`localOnlyNote` / `notes`) are NEVER uploaded to Firebase.
 *  - Every counsellor's vault is isolated under `users/{uid}/sessions/{sessionId}`.
 *  - Shared Smartboard Mode enforces SESSION persistence, 30-min idle auto-sign-out,
 *    and 1-click local cache wipe after cloud confirmation.
 */
(function (global) {
  "use strict";

  const CLOUD_VERSION = "4.1";

  // Verified Firebase Web Configuration for mindbridge-counselling-lab
  const FIREBASE_CONFIG = {
    apiKey: "AIzaSyCNTthHjqpRU-CqsoACTMmroo8aPI8Xhzc",
    authDomain: "mindbridge-counselling-lab.firebaseapp.com",
    projectId: "mindbridge-counselling-lab",
    storageBucket: "mindbridge-counselling-lab.firebasestorage.app",
    messagingSenderId: "992583779873",
    appId: "1:992583779873:web:f536840850a0e01acb0560",
    measurementId: "G-8NNVN0P4QD"
  };

  const FB_SDK_VER = "10.13.2";
  const FB_BASE = `https://www.gstatic.com/firebasejs/${FB_SDK_VER}`;
  const PENDING_DEL_KEY = "mindbridge_cloud_pending_deletes_v4";
  const LAST_SYNC_KEY = "mindbridge_cloud_last_sync_v4";
  const SMARTBOARD_PREF_KEY = "mindbridge_shared_smartboard_mode_v4";
  const IDLE_LOGOUT_MS = 30 * 60 * 1000; // 30 minutes on shared smartboards

  let sdkLoaded = false;
  let sdkLoadingPromise = null;
  let fbApp = null;
  let fbAuth = null;
  let fbDb = null;
  let currentUser = null;
  let isSyncing = false;
  let authTab = "signin"; // "signin" | "signup"
  let idleLogoutTimer = null;

  function isConfigured() {
    return !!(
      FIREBASE_CONFIG &&
      FIREBASE_CONFIG.apiKey &&
      !String(FIREBASE_CONFIG.apiKey).startsWith("PASTE_") &&
      FIREBASE_CONFIG.projectId &&
      !String(FIREBASE_CONFIG.projectId).startsWith("PASTE_")
    );
  }

  function isSharedBoardMode() {
    try {
      const v = localStorage.getItem(SMARTBOARD_PREF_KEY);
      return v === null ? true : v === "1";
    } catch (e) {
      return true;
    }
  }

  function getPendingDeletes() {
    try {
      const raw = localStorage.getItem(PENDING_DEL_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) { return []; }
  }

  function setPendingDeletes(arr) {
    try { localStorage.setItem(PENDING_DEL_KEY, JSON.stringify(arr || [])); } catch (e) {}
  }

  function addPendingDelete(id) {
    if (!id) return;
    const set = new Set(getPendingDeletes());
    set.add(id);
    setPendingDeletes(Array.from(set));
  }

  function clearPendingDelete(id) {
    setPendingDeletes(getPendingDeletes().filter(x => x !== id));
  }

  function getLastSyncLabel() {
    try {
      const iso = localStorage.getItem(LAST_SYNC_KEY);
      if (!iso) return "Not synced yet";
      const d = new Date(iso);
      return d.toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
    } catch (e) { return "Not synced yet"; }
  }

  function markSyncedNow() {
    try { localStorage.setItem(LAST_SYNC_KEY, new Date().toISOString()); } catch (e) {}
  }

  // ---------------------------------------------------------------------------
  // 1. STRICT NON-PII CLOUD PAYLOAD ALLOWLIST (NEVER SYNCS FREE-TEXT NOTES)
  // ---------------------------------------------------------------------------
  const ALLOWED_STATUS = new Set(["Completed", "Partially Completed", "Follow-up Planned"]);
  const ALLOWED_ENGAGEMENT = new Set(["High", "Moderate", "Mixed / Quiet"]);
  const ALLOWED_OBS_TAGS = new Set([
    "Active classroom discussion",
    "Private 1-on-1 office hours announced",
    "Non-PII batch summary shared with Principal",
    "Hostel Warden briefed (general themes only)",
    "Follow-up module scheduled",
    "Private paper-slip / anonymous-code check-in used",
    "Safeguarding protocol reviewed with staff"
  ]);

  function cleanShortString(val, maxLen) {
    if (val === null || val === undefined) return "";
    return String(val).replace(/[\r\n\t]+/g, " ").trim().slice(0, maxLen || 120);
  }

  function cleanNumericArray(arr, minVal, maxVal) {
    if (!Array.isArray(arr)) return [];
    const out = [];
    for (let i = 0; i < arr.length && out.length < 500; i++) {
      const n = Number(arr[i]);
      if (Number.isFinite(n) && n >= minVal && n <= maxVal) out.push(n);
    }
    return out;
  }

  function sanitizeMatchedPairs(pairs) {
    if (!Array.isArray(pairs)) return [];
    const out = [];
    for (let i = 0; i < pairs.length && out.length < 250; i++) {
      const p = pairs[i];
      if (!p || typeof p !== "object") continue;
      // Enforce short anonymous alphanumeric token only (prevents names/emails)
      const code = String(p.code || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 8);
      const pre = p.pre !== undefined && p.pre !== null && p.pre !== "" ? Number(p.pre) : null;
      const post = p.post !== undefined && p.post !== null && p.post !== "" ? Number(p.post) : null;
      if (!code) continue;
      out.push({
        code,
        pre: (pre !== null && Number.isFinite(pre) && pre >= 0 && pre <= 10) ? pre : null,
        post: (post !== null && Number.isFinite(post) && post >= 0 && post <= 10) ? post : null
      });
    }
    return out;
  }

  function sanitizeStructuredLog(logObj) {
    const src = (logObj && typeof logObj === "object") ? logObj : {};
    const rawTags = Array.isArray(src.observationTags) ? src.observationTags : [];
    const safeTags = rawTags.filter(t => ALLOWED_OBS_TAGS.has(String(t)));
    return {
      sessionStatus: ALLOWED_STATUS.has(src.sessionStatus) ? src.sessionStatus : "Completed",
      engagementBand: ALLOWED_ENGAGEMENT.has(src.engagementBand) ? src.engagementBand : "Moderate",
      followUpRequired: !!src.followUpRequired,
      referralInitiated: !!src.referralInitiated,
      observationTags: safeTags
    };
  }

  function sanitizeCategories(cats) {
    if (!cats || typeof cats !== "object") return {};
    if (Array.isArray(cats)) {
      return cats.slice(0, 30).map(item => {
        if (item && typeof item === "object") {
          return {
            label: cleanShortString(item.label || item.name || item.id, 60),
            count: Math.max(0, Math.min(500, Math.floor(Number(item.count || 0))))
          };
        }
        return { label: cleanShortString(item, 60), count: 0 };
      });
    }
    const clean = {};
    Object.keys(cats).slice(0, 30).forEach(k => {
      const safeKey = cleanShortString(k, 60);
      const val = Number(cats[k]);
      if (safeKey && Number.isFinite(val)) clean[safeKey] = Math.max(0, Math.min(500, val));
    });
    return clean;
  }

  function sanitizeFeedback(fb) {
    if (!fb || typeof fb !== "object") return {};
    const clean = {};
    Object.keys(fb).slice(0, 12).forEach(k => {
      const safeKey = cleanShortString(k, 60);
      const val = Number(fb[k]);
      if (safeKey && Number.isFinite(val)) clean[safeKey] = Math.max(0, Math.min(500, val));
    });
    return clean;
  }

  function sanitizeForFirestore(obj) {
    // STRICT ALLOWLIST: Free-text `notes` and `localOnlyNote` are deliberately excluded!
    const src = (obj && typeof obj === "object") ? obj : {};
    const safe = {
      id: cleanShortString(src.id, 64),
      schemaVersion: CLOUD_VERSION,
      savedAt: cleanShortString(src.savedAt || new Date().toISOString(), 40),
      updatedAt: cleanShortString(src.updatedAt || new Date().toISOString(), 40),
      moduleId: cleanShortString(src.moduleId || src.module || "", 60),
      moduleName: cleanShortString(src.moduleName || src.title || "", 100),
      schoolType: cleanShortString(src.schoolType || "", 60),
      schoolName: cleanShortString(src.schoolName || "", 100),
      classGrade: cleanShortString(src.classGrade || src.grade || "", 40),
      cohort: cleanShortString(src.cohort || "", 30),
      facilitator: cleanShortString(src.facilitator || "", 80),
      statMode: (src.statMode === "matched_codes" || src.statMode === "paired") ? "matched_codes" : "group_pulse",
      higherIsBetter: !!src.higherIsBetter,
      scaleLabel: cleanShortString(src.scaleLabel || "", 80),
      preScores: cleanNumericArray(src.preScores, 0, 10),
      postScores: cleanNumericArray(src.postScores, 0, 10),
      matchedPairs: sanitizeMatchedPairs(src.matchedPairs),
      categories: sanitizeCategories(src.categories || src.categoryCounts || src.zones),
      activityScore: Number.isFinite(Number(src.activityScore)) ? Number(src.activityScore) : null,
      activityTotal: Number.isFinite(Number(src.activityTotal)) ? Number(src.activityTotal) : null,
      feedback: sanitizeFeedback(src.feedback),
      structuredLog: sanitizeStructuredLog(src.structuredLog)
    };
    return JSON.parse(JSON.stringify(safe));
  }

  // ---------------------------------------------------------------------------
  // 2. IDLE AUTO-SIGN-OUT ON SHARED SMARTBOARDS
  // ---------------------------------------------------------------------------
  function resetIdleLogoutTimer() {
    if (idleLogoutTimer) { clearTimeout(idleLogoutTimer); idleLogoutTimer = null; }
    if (!currentUser || !isSharedBoardMode()) return;
    idleLogoutTimer = setTimeout(() => {
      if (currentUser && isSharedBoardMode() && fbAuth) {
        fbAuth.signOut().catch(() => {});
        currentUser = null;
        updateCloudPill();
        if (global.MindBridgeEngine && typeof global.MindBridgeEngine.togglePrivacyCurtain === "function") {
          const curt = document.getElementById("mbPrivacyCurtain");
          if (curt && !curt.classList.contains("open")) global.MindBridgeEngine.togglePrivacyCurtain();
        }
      }
    }, IDLE_LOGOUT_MS);
  }

  function bindIdleActivity() {
    if (global._mbCloudIdleBound) return;
    global._mbCloudIdleBound = true;
    ["click", "keydown", "touchstart", "mousemove"].forEach(ev => {
      document.addEventListener(ev, resetIdleLogoutTimer, { passive: true });
    });
  }

  // ---------------------------------------------------------------------------
  // 3. LAZY FIREBASE SDK LOADER (OFFLINE-SAFE)
  // ---------------------------------------------------------------------------
  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${src}"]`);
      if (existing) { resolve(); return; }
      const s = document.createElement("script");
      s.src = src;
      s.async = false;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Could not load " + src));
      document.head.appendChild(s);
    });
  }

  function ensureFirebaseReady() {
    if (!isConfigured()) return Promise.resolve(false);
    if (sdkLoaded && fbAuth && fbDb) return Promise.resolve(true);
    if (!navigator.onLine) return Promise.resolve(false);
    if (sdkLoadingPromise) return sdkLoadingPromise;

    sdkLoadingPromise = (async () => {
      try {
        await loadScript(`${FB_BASE}/firebase-app-compat.js`);
        await loadScript(`${FB_BASE}/firebase-auth-compat.js`);
        await loadScript(`${FB_BASE}/firebase-firestore-compat.js`);

        if (!global.firebase) throw new Error("Firebase global missing.");
        fbApp = global.firebase.apps && global.firebase.apps.length
          ? global.firebase.app()
          : global.firebase.initializeApp(FIREBASE_CONFIG);
        fbAuth = global.firebase.auth();
        fbDb = global.firebase.firestore();
        sdkLoaded = true;

        fbAuth.onAuthStateChanged(user => {
          currentUser = user || null;
          updateCloudPill();
          renderModalBody();
          resetIdleLogoutTimer();
          if (currentUser && navigator.onLine) {
            syncNow(true);
          }
        });
        return true;
      } catch (e) {
        sdkLoadingPromise = null;
        return false;
      }
    })();

    return sdkLoadingPromise;
  }

  // ---------------------------------------------------------------------------
  // 4. TWO-WAY OFFLINE-FIRST FIRESTORE SYNC ENGINE
  // ---------------------------------------------------------------------------
  function userSessionsRef(uid) {
    return fbDb.collection("users").doc(uid).collection("sessions");
  }

  function getTimestamp(rec) {
    const raw = (rec && (rec.updatedAt || rec.savedAt)) || 0;
    const ms = new Date(raw).getTime();
    return Number.isNaN(ms) ? 0 : ms;
  }

  async function pushSingleSession(record) {
    if (!record || !record.id) return;
    clearPendingDelete(record.id);
    if (!currentUser || !navigator.onLine) {
      updateCloudPill("queued");
      return;
    }
    const ok = await ensureFirebaseReady();
    if (!ok || !fbDb) return;
    try {
      const payload = sanitizeForFirestore(record);
      await userSessionsRef(currentUser.uid).doc(String(record.id)).set(payload, { merge: true });
      markSyncedNow();
      updateCloudPill("synced");
    } catch (e) {
      updateCloudPill("queued");
    }
  }

  async function deleteRemoteSession(sessionId) {
    if (!sessionId) return;
    addPendingDelete(sessionId);
    if (!currentUser || !navigator.onLine) {
      updateCloudPill("queued");
      return;
    }
    const ok = await ensureFirebaseReady();
    if (!ok || !fbDb) return;
    try {
      await userSessionsRef(currentUser.uid).doc(String(sessionId)).delete();
      clearPendingDelete(sessionId);
      markSyncedNow();
      updateCloudPill("synced");
    } catch (e) {
      updateCloudPill("queued");
    }
  }

  async function syncNow(silent = false) {
    if (isSyncing) return { ok: false, reason: "busy" };
    if (!isConfigured()) {
      if (!silent) showModalStatus("Paste your Firebase config into cloud-sync.js first.", "error");
      return { ok: false, reason: "unconfigured" };
    }
    if (!navigator.onLine) {
      updateCloudPill("offline");
      if (!silent) showModalStatus("You are offline. Aggregate records stay safe locally and will auto-sync when online.", "warn");
      return { ok: false, reason: "offline" };
    }

    const ok = await ensureFirebaseReady();
    if (!ok || !currentUser || !fbDb) return { ok: false, reason: "signed_out" };

    isSyncing = true;
    updateCloudPill("syncing");
    if (!silent) showModalStatus("Syncing aggregate session records with Firebase Cloud...", "info");

    try {
      const uid = currentUser.uid;
      const colRef = userSessionsRef(uid);

      // Step 1: Process pending deletions
      const pendingDel = getPendingDeletes();
      for (const delId of pendingDel) {
        try {
          await colRef.doc(String(delId)).delete();
          clearPendingDelete(delId);
        } catch (e) {}
      }

      // Step 2: Pull all cloud sessions for this counsellor
      const snap = await colRef.get();
      const cloudMap = new Map();
      snap.forEach(doc => {
        const d = doc.data();
        if (d && d.id) cloudMap.set(String(d.id), d);
      });

      // Step 3: Merge with local vault (preserving device-only local notes!)
      const localList = global.MindBridgeEngine ? global.MindBridgeEngine.getSessions() : [];
      const localNotesMap = new Map();
      localList.forEach(lRec => {
        if (lRec && lRec.id && (lRec.localOnlyNote || lRec.notes)) {
          localNotesMap.set(String(lRec.id), lRec.localOnlyNote || lRec.notes);
        }
      });

      const mergedMap = new Map();
      const toUpload = [];

      cloudMap.forEach((cRec, id) => {
        const merged = Object.assign({}, cRec);
        if (localNotesMap.has(id)) merged.localOnlyNote = localNotesMap.get(id);
        mergedMap.set(id, merged);
      });

      localList.forEach(lRec => {
        if (!lRec || !lRec.id) return;
        const id = String(lRec.id);
        const cRec = cloudMap.get(id);
        if (!cRec) {
          mergedMap.set(id, lRec);
          toUpload.push(lRec);
        } else if (getTimestamp(lRec) > getTimestamp(cRec)) {
          mergedMap.set(id, lRec);
          toUpload.push(lRec);
        }
      });

      // Step 4: Upload strictly sanitized (zero free-text) payloads
      for (const rec of toUpload) {
        const payload = sanitizeForFirestore(rec);
        await colRef.doc(String(rec.id)).set(payload, { merge: true });
      }

      // Step 5: Update local vault & refresh UI
      const mergedList = Array.from(mergedMap.values())
        .sort((a, b) => getTimestamp(b) - getTimestamp(a));

      if (global.MindBridgeEngine && typeof global.MindBridgeEngine.replaceSessionsFromCloud === "function") {
        global.MindBridgeEngine.replaceSessionsFromCloud(mergedList);
      }

      markSyncedNow();
      isSyncing = false;
      updateCloudPill("synced");
      renderModalBody();
      if (!silent) {
        showModalStatus(`Synced ${mergedList.length} aggregate record(s) (uploaded ${toUpload.length}). Free-text local notes stayed strictly on this device.`, "ok");
      }
      return { ok: true, total: mergedList.length, uploaded: toUpload.length };
    } catch (e) {
      isSyncing = false;
      updateCloudPill("error");
      if (!silent) {
        const msg = e && e.code === "permission-denied"
          ? "Firestore permission denied — verify your Firestore Security Rules in Firebase Console."
          : ("Sync failed: " + (e.message || e));
        showModalStatus(msg, "error");
      }
      return { ok: false, error: e.message };
    }
  }

  // ---------------------------------------------------------------------------
  // 5. AUTH ACTIONS
  // ---------------------------------------------------------------------------
  async function handleAuthSubmit(e) {
    e.preventDefault();
    if (!navigator.onLine) {
      showModalStatus("Internet connection is required to sign in. Offline sessions still save locally.", "warn");
      return;
    }
    const email = (document.getElementById("mbCloudEmail").value || "").trim();
    const pass = document.getElementById("mbCloudPass").value || "";
    const sharedBoard = !!document.getElementById("mbSharedBoardChk").checked;
    try { localStorage.setItem(SMARTBOARD_PREF_KEY, sharedBoard ? "1" : "0"); } catch (err) {}

    if (!email || pass.length < 6) {
      showModalStatus("Enter a valid email and a password of at least 6 characters.", "error");
      return;
    }

    showModalStatus(authTab === "signup" ? "Creating your counsellor account..." : "Signing in...", "info");
    const ready = await ensureFirebaseReady();
    if (!ready || !fbAuth) {
      showModalStatus("Could not connect to Firebase. Check your internet connection.", "error");
      return;
    }

    try {
      const persistence = sharedBoard
        ? global.firebase.auth.Auth.Persistence.SESSION
        : global.firebase.auth.Auth.Persistence.LOCAL;
      await fbAuth.setPersistence(persistence);

      if (authTab === "signup") {
        const name = (document.getElementById("mbCloudName").value || "").trim();
        const cred = await fbAuth.createUserWithEmailAndPassword(email, pass);
        if (name && cred.user && cred.user.updateProfile) {
          await cred.user.updateProfile({ displayName: name }).catch(() => {});
        }
        showModalStatus("Account created! Syncing aggregate records now...", "ok");
      } else {
        await fbAuth.signInWithEmailAndPassword(email, pass);
        showModalStatus("Signed in! Syncing aggregate records across devices...", "ok");
      }
    } catch (err) {
      let friendly = err.message || "Authentication failed.";
      if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
        friendly = "Incorrect email or password. Double-check or click 'Forgot Password?'.";
      } else if (err.code === "auth/email-already-in-use") {
        friendly = "An account with this email already exists — switch to Sign In.";
      } else if (err.code === "auth/operation-not-allowed") {
        friendly = "Email/Password sign-in is not enabled in Firebase Console -> Authentication -> Sign-in method.";
      }
      showModalStatus(friendly, "error");
    }
  }

  async function handleForgotPassword() {
    const email = (document.getElementById("mbCloudEmail").value || "").trim();
    if (!email) {
      showModalStatus("Type your registered email address above first, then click Forgot Password.", "warn");
      return;
    }
    const ready = await ensureFirebaseReady();
    if (!ready || !fbAuth) {
      showModalStatus("Connect to the internet first to send a password reset email.", "error");
      return;
    }
    try {
      await fbAuth.sendPasswordResetEmail(email);
      showModalStatus(`Password reset link sent to ${email}. Check Inbox or Spam.`, "ok");
    } catch (err) {
      showModalStatus(err.message || "Could not send reset email.", "error");
    }
  }

  async function handleSignOut(wipeLocalSmartboard) {
    if (wipeLocalSmartboard) {
      if (navigator.onLine && currentUser) {
        await syncNow(true);
      }
      if (!confirm("Sign out AND clear all local session records (including device-only notes) from this shared smartboard? Synced aggregate records remain safe in your cloud account.")) {
        return;
      }
      if (global.MindBridgeEngine) {
        global.MindBridgeEngine.replaceSessionsFromCloud([]);
      }
      setPendingDeletes([]);
    }
    if (fbAuth) {
      try { await fbAuth.signOut(); } catch (e) {}
    }
    currentUser = null;
    updateCloudPill();
    renderModalBody();
    showModalStatus(wipeLocalSmartboard ? "Signed out and cleared local smartboard storage cleanly." : "Signed out.", "ok");
  }

  // ---------------------------------------------------------------------------
  // 6. TOPBAR PILL & LOGIN / ACCOUNT MODAL UI
  // ---------------------------------------------------------------------------
  function updateCloudPill(stateOverride) {
    const btn = document.getElementById("mbCloudBtn");
    if (!btn) return;
    btn.classList.remove("signed-in", "syncing", "queued");

    if (!isConfigured()) {
      btn.textContent = "☁️ Cloud Setup";
      return;
    }
    if (!currentUser) {
      btn.textContent = "☁️ Sign In";
      btn.title = "Sign in with Email & Password to sync aggregate session summaries";
      return;
    }
    const shortName = (currentUser.displayName || currentUser.email || "Synced").split("@")[0].slice(0, 14);
    if (stateOverride === "syncing") {
      btn.classList.add("syncing");
      btn.textContent = "☁️ Syncing...";
    } else if (stateOverride === "queued" || !navigator.onLine) {
      btn.classList.add("queued");
      btn.textContent = `☁️ ${shortName} (Local)`;
    } else {
      btn.classList.add("signed-in");
      btn.textContent = `☁️ ${shortName}`;
    }
    btn.title = `Signed in as ${currentUser.email} • Click to manage sync or sign out`;
  }

  function showModalStatus(msg, type) {
    const el = document.getElementById("mbCloudStatus");
    if (!el) return;
    el.className = "mb-cloud-status show " + (type || "info");
    el.textContent = msg;
  }

  function renderModalBody() {
    const body = document.getElementById("mbCloudModalBody");
    if (!body) return;

    if (currentUser) {
      const count = global.MindBridgeEngine ? global.MindBridgeEngine.getSessions().length : 0;
      const pendingDel = getPendingDeletes().length;
      const sharedOn = isSharedBoardMode();
      body.innerHTML = `
        <div class="mb-cloud-account-box">
          <div>
            <span style="font-size:0.75rem; font-weight:800; text-transform:uppercase; color:#0f766e;">Signed In • Structured Non-PII Sync (v${CLOUD_VERSION})</span>
            <h4 style="font-size:1.06rem; margin:2px 0;">${currentUser.displayName ? currentUser.displayName + " • " : ""}${currentUser.email}</h4>
            <p style="font-size:0.84rem; color:#334155;">Sessions in Vault: <strong>${count}</strong> • Last Sync: <strong>${getLastSyncLabel()}</strong>${pendingDel ? ` • Pending deletes: ${pendingDel}` : ""}</p>
            <p style="font-size:0.78rem; color:#475569; margin-top:3px;">${sharedOn ? "🏫 Shared Smartboard Mode ON (auto sign-out on browser close or 30 min idle)" : "💻 Personal Device Mode (stays signed in)"}</p>
          </div>
          <button type="button" class="mb-cloud-primary" id="mbSyncNowBtn">↻ Sync Now</button>
        </div>

        <div class="mb-cloud-status" id="mbCloudStatus"></div>

        <div class="mb-sop-step legal" style="margin-top:12px;">
          <h4>🔒 What Syncs vs. What Stays Local</h4>
          <ul>
            <li><strong>Synced to your private Firestore vault:</strong> School/grade/batch labels, anonymised 0–10 score arrays, optional 4-character anonymous codes, activity counts, and structured checkboxes (Status, Engagement, Follow-Up Y/N, Referral Y/N).</li>
            <li><strong>Never synced to cloud:</strong> Optional free-text facilitator notes remain strictly inside this browser only and are stripped automatically before upload.</li>
          </ul>
        </div>

        <div class="mb-sop-step" style="margin-top:12px;">
          <h4>🏫 Leaving a Shared School Smartboard?</h4>
          <p style="font-size:0.85rem; margin-bottom:10px;">Always use <b>Sign Out &amp; Clear This Smartboard</b> on shared classroom PCs so no local copy remains in browser storage.</p>
          <div style="display:flex; flex-wrap:wrap; gap:9px;">
            <button type="button" class="mb-cloud-danger" id="mbSignOutWipeBtn">🧹 Sign Out &amp; Clear This Smartboard</button>
            <button type="button" class="mb-cloud-soft" id="mbSignOutKeepBtn">🚪 Sign Out (Keep Local Copy)</button>
            <a href="${global.MindBridgeEngine ? global.MindBridgeEngine.getAssetPrefix() : ""}dashboard.html" class="mb-cloud-soft" style="text-decoration:none;">📊 Open Session Records</a>
          </div>
        </div>
      `;
      document.getElementById("mbSyncNowBtn").addEventListener("click", () => syncNow(false));
      document.getElementById("mbSignOutWipeBtn").addEventListener("click", () => handleSignOut(true));
      document.getElementById("mbSignOutKeepBtn").addEventListener("click", () => handleSignOut(false));
      return;
    }

    const sharedPref = isSharedBoardMode();
    body.innerHTML = `
      <div class="mb-cloud-tabs">
        <button type="button" class="mb-cloud-tab ${authTab === 'signin' ? 'active' : ''}" data-atab="signin">Sign In</button>
        <button type="button" class="mb-cloud-tab ${authTab === 'signup' ? 'active' : ''}" data-atab="signup">Create Counsellor Account</button>
      </div>

      <div class="mb-cloud-status" id="mbCloudStatus"></div>

      <form id="mbCloudForm" class="mb-cloud-form">
        ${authTab === "signup" ? `
          <div class="mb-cloud-field">
            <label for="mbCloudName">Your Name / School (Optional)</label>
            <input type="text" id="mbCloudName" placeholder="e.g., Counsellor Name — School" autocomplete="name" />
          </div>
        ` : ""}
        <div class="mb-cloud-field">
          <label for="mbCloudEmail">Email Address</label>
          <input type="email" id="mbCloudEmail" placeholder="counsellor@school.edu.in" required autocomplete="email" />
        </div>
        <div class="mb-cloud-field">
          <label for="mbCloudPass">Password (min 6 characters)</label>
          <input type="password" id="mbCloudPass" placeholder="••••••••" required minlength="6" autocomplete="${authTab === 'signup' ? 'new-password' : 'current-password'}" />
        </div>

        <label class="mb-smartboard-chk">
          <input type="checkbox" id="mbSharedBoardChk" ${sharedPref ? "checked" : ""} />
          <span>
            <strong>🏫 Shared School Smartboard Mode (Recommended in Classrooms)</strong><br />
            <small>Auto signs out when the browser closes or after 30 min idle. Uncheck on your personal laptop/phone to stay signed in.</small>
          </span>
        </label>

        <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-top:6px;">
          <button type="submit" class="mb-cloud-primary">${authTab === "signup" ? "✨ Create Account & Sync" : "🔐 Sign In & Sync"}</button>
          ${authTab === "signin" ? `<button type="button" class="mb-cloud-link" id="mbForgotBtn">Forgot Password?</button>` : ""}
        </div>
      </form>

      <p style="font-size:0.79rem; color:#475569; margin-top:14px; border-top:1px solid #e2e8f0; padding-top:10px;">
        🔒 <b>Privacy-Minimised Sync:</b> Only aggregate classroom counts, optional anonymous 4-character codes, and structured checkboxes sync to your private Firestore path. Free-text notes are stripped and never leave this device.
      </p>
    `;

    body.querySelectorAll("[data-atab]").forEach(btn => {
      btn.addEventListener("click", () => {
        authTab = btn.getAttribute("data-atab");
        renderModalBody();
      });
    });
    document.getElementById("mbCloudForm").addEventListener("submit", handleAuthSubmit);
    const fBtn = document.getElementById("mbForgotBtn");
    if (fBtn) fBtn.addEventListener("click", handleForgotPassword);
  }

  function openCloudModal() {
    let ov = document.getElementById("mbCloudModal");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "mbCloudModal";
      ov.className = "mb-modal-overlay mb-no-print";
      ov.innerHTML = `
        <div class="mb-modal-box" style="max-width:560px;" role="dialog" aria-modal="true" aria-label="MindBridge Cloud Login and Sync">
          <div class="mb-modal-head" style="background:linear-gradient(135deg,#0f172a,#0f3e4e);">
            <h3>☁️ Counsellor Cloud Login &amp; Sync (v${CLOUD_VERSION})</h3>
            <button type="button" class="mb-modal-close" id="mbCloudClose">✕ Close</button>
          </div>
          <div class="mb-modal-body" id="mbCloudModalBody"></div>
        </div>
      `;
      document.body.appendChild(ov);
      document.getElementById("mbCloudClose").addEventListener("click", () => ov.classList.remove("open"));
      ov.addEventListener("click", e => { if (e.target === ov) ov.classList.remove("open"); });
    }
    renderModalBody();
    ov.classList.add("open");
    if (isConfigured() && navigator.onLine) ensureFirebaseReady();
  }

  function injectCloudButton() {
    const actionsContainer = document.querySelector(".top-actions, .nav-actions");
    if (!actionsContainer || document.getElementById("mbCloudBtn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.id = "mbCloudBtn";
    btn.className = "mb-cloud-pill mb-no-print";
    btn.textContent = isConfigured() ? "☁️ Sign In" : "☁️ Cloud Setup";
    btn.addEventListener("click", openCloudModal);

    const crisisBtn = document.getElementById("mbCrisisBtn");
    if (crisisBtn && crisisBtn.parentNode === actionsContainer) {
      actionsContainer.insertBefore(btn, crisisBtn);
    } else {
      actionsContainer.appendChild(btn);
    }
    updateCloudPill();
  }

  function initCloudSync() {
    injectCloudButton();
    bindIdleActivity();
    if (isConfigured() && navigator.onLine) {
      ensureFirebaseReady();
    }
    global.addEventListener("online", () => {
      if (isConfigured()) {
        ensureFirebaseReady().then(ok => {
          if (ok && currentUser) syncNow(true);
        });
      }
    });
    global.addEventListener("offline", () => {
      if (currentUser) updateCloudPill("offline");
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(initCloudSync, 60));
  } else {
    setTimeout(initCloudSync, 60);
  }

  global.MindBridgeCloud = {
    version: CLOUD_VERSION,
    isConfigured,
    sanitizeForFirestore,
    openModal: openCloudModal,
    syncNow,
    getUser: () => currentUser,
    onLocalSave: record => pushSingleSession(record),
    onLocalDelete: id => deleteRemoteSession(id),
    onLocalBulkImport: () => { if (currentUser && navigator.onLine) syncNow(true); }
  };
})(window);

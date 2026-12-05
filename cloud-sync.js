/**
 * MindBridge Counselling Lab — Firebase Email/Password Login & Cloud Sync (v3.2)
 * Author: Balachetti Bhuvan (School Counsellor, EMRS G. Madugula | NCERT DCGC)
 *
 * HOW TO ACTIVATE (Takes 2 Minutes):
 *  1. Open Firebase Console (console.firebase.google.com) -> Project Settings -> Your Apps -> Web App
 *  2. Replace the 6 placeholder values in FIREBASE_CONFIG below with your own firebaseConfig
 *  3. Save/Commit this file in the root folder of mindbridge-counselling-lab
 *
 * SECURITY & PRIVACY:
 *  - Zero student PII is ever uploaded (only aggregate 0-10 counts, module metadata, and non-PII notes).
 *  - Every counsellor's sessions are stored strictly under users/{uid}/sessions/{sessionId}.
 *  - Shared Smartboard Mode uses SESSION persistence (auto sign-out on browser close) + 1-click local wipe.
 */
(function (global) {
  "use strict";

  // ===========================================================================
  // STEP 1: PASTE YOUR FIREBASE WEB CONFIG BELOW (Replace the "PASTE_..." lines)
  // ===========================================================================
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
  const PENDING_DEL_KEY = "mindbridge_cloud_pending_deletes_v3";
  const LAST_SYNC_KEY = "mindbridge_cloud_last_sync_v3";
  const SMARTBOARD_PREF_KEY = "mindbridge_shared_smartboard_mode_v3";

  let sdkLoaded = false;
  let sdkLoadingPromise = null;
  let fbApp = null;
  let fbAuth = null;
  let fbDb = null;
  let currentUser = null;
  let isSyncing = false;
  let authTab = "signin"; // "signin" | "signup"

  function isConfigured() {
    return !!(
      FIREBASE_CONFIG &&
      FIREBASE_CONFIG.apiKey &&
      !String(FIREBASE_CONFIG.apiKey).startsWith("PASTE_") &&
      FIREBASE_CONFIG.projectId &&
      !String(FIREBASE_CONFIG.projectId).startsWith("PASTE_")
    );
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
    const arr = getPendingDeletes().filter(x => x !== id);
    setPendingDeletes(arr);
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
  // 1. LAZY FIREBASE SDK LOADER (OFFLINE-SAFE)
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
  // 2. TWO-WAY OFFLINE-FIRST FIRESTORE SYNC ENGINE
  // ---------------------------------------------------------------------------
  function userSessionsRef(uid) {
    return fbDb.collection("users").doc(uid).collection("sessions");
  }

  function sanitizeForFirestore(obj) {
    // Strip undefined fields cleanly so Firestore never rejects a document
    return JSON.parse(JSON.stringify(obj));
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
      const payload = sanitizeForFirestore(Object.assign({}, record, {
        updatedAt: record.updatedAt || new Date().toISOString()
      }));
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
      if (!silent) showModalStatus("You are currently offline. Sessions are safe on this device and will auto-sync when online.", "warn");
      return { ok: false, reason: "offline" };
    }

    const ok = await ensureFirebaseReady();
    if (!ok || !currentUser || !fbDb) return { ok: false, reason: "signed_out" };

    isSyncing = true;
    updateCloudPill("syncing");
    if (!silent) showModalStatus("Syncing your sessions with Firebase Cloud...", "info");

    try {
      const uid = currentUser.uid;
      const colRef = userSessionsRef(uid);

      // Step 1: Process any pending offline deletions first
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

      // Step 3: Merge with local vault (newest timestamp wins)
      const localList = global.MindBridgeEngine ? global.MindBridgeEngine.getSessions() : [];
      const mergedMap = new Map();
      const toUpload = [];

      cloudMap.forEach((cRec, id) => mergedMap.set(id, cRec));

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

      // Step 4: Upload any newer or local-only sessions to Firestore
      for (const rec of toUpload) {
        const payload = sanitizeForFirestore(Object.assign({}, rec, {
          updatedAt: rec.updatedAt || rec.savedAt || new Date().toISOString()
        }));
        await colRef.doc(String(rec.id)).set(payload, { merge: true });
      }

      // Step 5: Write merged list back to local vault & refresh page UI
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
        showModalStatus(`Synced ${mergedList.length} session(s) cleanly (uploaded ${toUpload.length}, cloud total ${mergedList.length}).`, "ok");
      }
      return { ok: true, total: mergedList.length, uploaded: toUpload.length };
    } catch (e) {
      isSyncing = false;
      updateCloudPill("error");
      if (!silent) {
        const msg = e && e.code === "permission-denied"
          ? "Firestore permission denied — make sure you published the Firestore Security Rules in Firebase Console."
          : ("Sync failed: " + (e.message || e));
        showModalStatus(msg, "error");
      }
      return { ok: false, error: e.message };
    }
  }

  // ---------------------------------------------------------------------------
  // 3. AUTH ACTIONS (SIGN IN, SIGN UP, RESET PASSWORD, SIGN OUT)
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
      showModalStatus("Could not connect to Firebase. Check your internet and FIREBASE_CONFIG in cloud-sync.js.", "error");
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
        showModalStatus("Account created! Syncing your sessions now...", "ok");
      } else {
        await fbAuth.signInWithEmailAndPassword(email, pass);
        showModalStatus("Signed in! Syncing your sessions across devices...", "ok");
      }
    } catch (err) {
      let friendly = err.message || "Authentication failed.";
      if (err.code === "auth/invalid-credential" || err.code === "auth/wrong-password" || err.code === "auth/user-not-found") {
        friendly = "Incorrect email or password. Double-check or click 'Forgot Password?'.";
      } else if (err.code === "auth/email-already-in-use") {
        friendly = "An account with this email already exists — switch to Sign In.";
      } else if (err.code === "auth/operation-not-allowed") {
        friendly = "Email/Password sign-in is not enabled yet in Firebase Console -> Authentication -> Sign-in method.";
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
      showModalStatus(`Password reset link sent to ${email}. Check your Inbox or Spam folder.`, "ok");
    } catch (err) {
      showModalStatus(err.message || "Could not send reset email.", "error");
    }
  }

  async function handleSignOut(wipeLocalSmartboard) {
    if (wipeLocalSmartboard) {
      // Sync once before wiping local device so zero data is lost
      if (navigator.onLine && currentUser) {
        await syncNow(true);
      }
      if (!confirm("Sign out AND clear local sessions from this shared smartboard? (Your synced sessions stay safe in your cloud account!)")) {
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
    showModalStatus(wipeLocalSmartboard ? "Signed out and cleared local smartboard cache safely." : "Signed out.", "ok");
  }

  // ---------------------------------------------------------------------------
  // 4. TOPBAR PILL & LOGIN / ACCOUNT MODAL UI
  // ---------------------------------------------------------------------------
  function updateCloudPill(stateOverride) {
    const btn = document.getElementById("mbCloudBtn");
    if (!btn) return;
    btn.classList.remove("signed-in", "syncing", "queued");

    if (!isConfigured()) {
      btn.textContent = "☁️ Cloud Setup";
      btn.title = "Connect Firebase Email & Password Login for Cross-Device Sync";
      return;
    }
    if (!currentUser) {
      btn.textContent = "☁️ Sign In";
      btn.title = "Sign in with Email & Password to sync sessions across smartboard, laptop & phone";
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

    // Case A: Firebase Config not pasted yet -> Friendly guided setup checklist
    if (!isConfigured()) {
      body.innerHTML = `
        <div class="mb-sop-step legal">
          <h4>☁️ Connect Your Free Firebase Account (One-Time Setup)</h4>
          <p style="margin-bottom:8px;">Your <b>cloud-sync.js</b> file is installed and ready! To activate Email &amp; Password login across your school smartboard, laptop, and phone:</p>
          <ol style="padding-left:20px; line-height:1.65;">
            <li>Open <b>console.firebase.google.com</b> → Create a free Spark project → Enable <b>Authentication (Email/Password)</b> and <b>Firestore Database (Mumbai / asia-south1)</b>.</li>
            <li>Copy your 6-line <b>firebaseConfig</b> from <b>Project Settings → Your Apps → Web (&lt;/&gt;)</b>.</li>
            <li>Open <b>cloud-sync.js</b> in your GitHub repository (click the pencil Edit icon) and paste your 6 lines inside <code>FIREBASE_CONFIG</code> at the top of the file.</li>
            <li>Publish the private Firestore Security Rules so only your login can read/write your sessions.</li>
          </ol>
        </div>
        <p style="font-size:0.84rem; color:#475569;">Until then, MindBridge continues saving 100% offline in your browser and supports instant JSON Backup/Restore in <b>Session Records</b>.</p>
      `;
      return;
    }

    // Case B: Signed In -> Account & Sync Control Panel
    if (currentUser) {
      const count = global.MindBridgeEngine ? global.MindBridgeEngine.getSessions().length : 0;
      const pendingDel = getPendingDeletes().length;
      body.innerHTML = `
        <div class="mb-cloud-account-box">
          <div>
            <span style="font-size:0.75rem; font-weight:800; text-transform:uppercase; color:#0f766e;">Signed In &amp; Protected (Zero PII)</span>
            <h4 style="font-size:1.08rem; margin:2px 0;">${currentUser.displayName ? currentUser.displayName + " • " : ""}${currentUser.email}</h4>
            <p style="font-size:0.84rem; color:#334155;">Sessions in Vault: <strong>${count}</strong> • Last Cloud Sync: <strong>${getLastSyncLabel()}</strong>${pendingDel ? ` • Pending deletes: ${pendingDel}` : ""}</p>
          </div>
          <button type="button" class="mb-cloud-primary" id="mbSyncNowBtn">↻ Sync Now</button>
        </div>

        <div class="mb-cloud-status" id="mbCloudStatus"></div>

        <div class="mb-sop-step" style="margin-top:14px;">
          <h4>🏫 Leaving a Shared School Smartboard?</h4>
          <p style="font-size:0.86rem; margin-bottom:10px;">Use <b>Sign Out &amp; Clear This Smartboard</b> when finishing class on a shared room computer. Your records stay safely backed up in your Firebase Cloud account and reload automatically the next time you sign in anywhere.</p>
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

    // Case C: Signed Out -> Email & Password Login / Create Account Form
    const sharedPref = (() => {
      try {
        const v = localStorage.getItem(SMARTBOARD_PREF_KEY);
        return v === null ? true : v === "1";
      } catch (e) { return true; }
    })();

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
            <input type="text" id="mbCloudName" placeholder="e.g., B. Bhuvan — EMRS G. Madugula" autocomplete="name" />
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
            <small>Automatically signs you out when this classroom browser closes. Uncheck on your personal laptop or phone to stay signed in.</small>
          </span>
        </label>

        <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:10px; margin-top:6px;">
          <button type="submit" class="mb-cloud-primary">${authTab === "signup" ? "✨ Create Account & Sync" : "🔐 Sign In & Sync Sessions"}</button>
          ${authTab === "signin" ? `<button type="button" class="mb-cloud-link" id="mbForgotBtn">Forgot Password?</button>` : ""}
        </div>
      </form>

      <p style="font-size:0.79rem; color:#64748b; margin-top:14px; border-top:1px solid #e2e8f0; padding-top:10px;">
        🔒 <b>Zero-PII Cloud Sync:</b> Only anonymised classroom counts, scores, and non-PII notes sync to your private counsellor vault—never student names or admission numbers.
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
        <div class="mb-modal-box" style="max-width:540px;" role="dialog" aria-modal="true" aria-label="MindBridge Cloud Login and Sync">
          <div class="mb-modal-head" style="background:linear-gradient(135deg,#0f172a,#0f3e4e);">
            <h3>☁️ Counsellor Cloud Login &amp; Multi-Device Sync</h3>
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

    // Place right before Crisis SOP button if present, else append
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

  // Public API hooked automatically by mindbridge-engine.js
  global.MindBridgeCloud = {
    isConfigured,
    openModal: openCloudModal,
    syncNow,
    getUser: () => currentUser,
    onLocalSave: record => pushSingleSession(record),
    onLocalDelete: id => deleteRemoteSession(id),
    onLocalBulkImport: () => { if (currentUser && navigator.onLine) syncNow(true); }
  };
})(window);

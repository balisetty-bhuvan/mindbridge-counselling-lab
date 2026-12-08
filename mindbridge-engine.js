/**
 * MindBridge Counselling Lab — Core Statistical, Safeguarding, Privacy & Smartboard Engine (v4.0)
 * Author: Balachetti Bhuvan (School Counsellor, EMRS G. Madugula | NCERT DCGC)
 * Offline-Capable After Initial Load | Privacy-Minimised Architecture | Tier-1 School Psychoeducation
 *
 * v4.0 Scientific, Safeguarding & Privacy Rebuild:
 *  - Honest Dual Statistical Design:
 *      (A) Anonymous Group Pulse (default): descriptive group summaries & score-band shifts only
 *          (no invalid Welch independent t-test on correlated repeated ratings; no fabricated student_index).
 *      (B) Matched Anonymous Code Mode: random 4-char student codes (zero names/roll numbers) enabling
 *          valid Paired-Samples t-test + Wilcoxon Signed-Rank Test when matched n >= 10.
 *  - Exploratory Chi-Square Goodness-of-Fit (E = N/k) removed from body maps & campus polls;
 *    Chi-Square of Independence includes Cochran expected-frequency assumption checks.
 *  - Structured Non-PII Session Log (cloud-synced) separated from Device-Only Local Notes (never synced)
 *    with real-time PII pattern warning.
 *  - Unified POCSO Act 2012 (Sec. 19 SJPU/Local Police) Crisis SOP + zero-blame child-protection messaging
 *    + accurate 1930 (financial cyber fraud) vs cybercrime.gov.in (cyberbullying) routing.
 *  - Shared Smartboard 4-Digit PIN Lock, Auto-Idle Privacy Curtain, WCAG 2.2 keyboard upgrades & SVG favicon.
 */
(function (global) {
  "use strict";

  const ENGINE_VERSION = "4.1";
  const VAULT_KEY = "mindbridge_session_vault_v2"; // Preserves existing saved sessions seamlessly
  const LANG_KEY = "mindbridge_lang_v3";
  const STAT_MODE_KEY = "mindbridge_stat_mode_v4";
  const CONTRAST_KEY = "mindbridge_high_contrast_v3";
  const FONT_SCALE_KEY = "mindbridge_font_scale_v3";
  const PROFILE_KEY = "mindbridge_facilitator_profile_v4";
  const PIN_HASH_KEY = "mindbridge_smartboard_pin_v4";
  const IDLE_CURTAIN_KEY = "mindbridge_idle_curtain_min_v4";
  const MIN_INFERENTIAL_N = 10;

  function getAssetPrefix() {
    const p = (window.location && window.location.pathname) ? window.location.pathname.replace(/\\/g, "/") : "";
    return p.includes("/worksheets/") ? "../" : "";
  }

  function detectModuleId() {
    const p = (window.location && window.location.pathname) ? window.location.pathname.toLowerCase() : "";
    if (p.includes("01_stress")) return "01_stress_lab";
    if (p.includes("02_pocso")) return "02_pocso_shield";
    if (p.includes("03_hostel")) return "03_hostel_resilience";
    if (p.includes("04_focus")) return "04_focus_boundaries_trust";
    if (p.includes("05_peer")) return "05_peer_pressure_refusal";
    if (p.includes("06_digital")) return "06_digital_wellbeing";
    if (p.includes("07_exam")) return "07_exam_readiness_memory";
    if (p.includes("08_strengths")) return "08_strengths_career_exploration";
    if (p.includes("09_antibullying")) return "09_antibullying_upstander";
    if (p.includes("dashboard")) return "dashboard";
    return "index";
  }

  // ---------------------------------------------------------------------------
  // 1. DESCRIPTIVE STATISTICS & SCORE-BAND SUMMARIES
  // ---------------------------------------------------------------------------
  function cleanNumbers(arr) {
    return (arr || []).map(Number).filter(v => !Number.isNaN(v) && Number.isFinite(v));
  }

  function mean(arr) {
    const a = cleanNumbers(arr);
    if (!a.length) return NaN;
    return a.reduce((s, v) => s + v, 0) / a.length;
  }

  function variance(arr) {
    const a = cleanNumbers(arr);
    if (a.length < 2) return 0;
    const m = mean(a);
    return a.reduce((s, v) => s + Math.pow(v - m, 2), 0) / (a.length - 1);
  }

  function sd(arr) {
    return Math.sqrt(variance(arr));
  }

  function quantile(sorted, q) {
    if (!sorted.length) return NaN;
    const pos = (sorted.length - 1) * q;
    const base = Math.floor(pos);
    const rest = pos - base;
    if (sorted[base + 1] !== undefined) {
      return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
    }
    return sorted[base];
  }

  function median(arr) {
    const a = cleanNumbers(arr).sort((x, y) => x - y);
    return quantile(a, 0.5);
  }

  function mode(arr) {
    const a = cleanNumbers(arr);
    if (!a.length) return { values: [], freq: 0, label: "—" };
    const freqMap = {};
    let maxF = 0;
    a.forEach(v => {
      freqMap[v] = (freqMap[v] || 0) + 1;
      if (freqMap[v] > maxF) maxF = freqMap[v];
    });
    const modes = Object.keys(freqMap)
      .filter(k => freqMap[k] === maxF)
      .map(Number)
      .sort((x, y) => x - y);
    if (maxF === 1 && a.length > 1) {
      return { values: [], freq: 1, label: "No mode" };
    }
    const label = modes.length <= 3 ? modes.join(", ") : `${modes.slice(0, 2).join(", ")} (+${modes.length - 2})`;
    return { values: modes, freq: maxF, label };
  }

  function bandBreakdown(arr) {
    const a = cleanNumbers(arr);
    const n = a.length;
    if (!n) return { n: 0, low: 0, mod: 0, high: 0, lowPct: 0, modPct: 0, highPct: 0 };
    let low = 0, mod = 0, high = 0;
    a.forEach(v => {
      if (v <= 3) low++;
      else if (v <= 6) mod++;
      else high++;
    });
    return {
      n, low, mod, high,
      lowPct: (low / n) * 100,
      modPct: (mod / n) * 100,
      highPct: (high / n) * 100
    };
  }

  function descriptives(arr) {
    const a = cleanNumbers(arr).sort((x, y) => x - y);
    const n = a.length;
    if (!n) {
      return {
        n: 0, mean: NaN, median: NaN, mode: { values: [], freq: 0, label: "—" },
        sd: NaN, variance: NaN, min: NaN, max: NaN, range: NaN, q1: NaN, q3: NaN, iqr: NaN,
        bands: bandBreakdown([])
      };
    }
    const m = mean(a);
    const v = variance(a);
    const q1 = quantile(a, 0.25);
    const med = quantile(a, 0.5);
    const q3 = quantile(a, 0.75);
    return {
      n, mean: m, median: med, mode: mode(a), sd: Math.sqrt(v), variance: v,
      min: a[0], max: a[n - 1], range: a[n - 1] - a[0], q1, q3, iqr: q3 - q1,
      bands: bandBreakdown(a)
    };
  }

  // ---------------------------------------------------------------------------
  // 2. SPECIAL MATHEMATICAL FUNCTIONS (GAMMA, BETA, NORMAL, T-DIST, CHI-SQUARE)
  // ---------------------------------------------------------------------------
  function logGamma(z) {
    const c = [
      76.18009172947146, -86.50532032941677, 24.01409824083091,
      -1.231739572450155, 0.001208650973866179, -0.000005395239384953
    ];
    let x = z, y = z;
    let tmp = x + 5.5;
    tmp -= (x + 0.5) * Math.log(tmp);
    let ser = 1.000000000190015;
    for (let j = 0; j < 6; j++) ser += c[j] / ++y;
    return -tmp + Math.log(2.5066282746310005 * ser / x);
  }

  function betacf(a, b, x) {
    const MAXIT = 120, EPS = 3e-7, FPMIN = 1e-30;
    let qab = a + b, qap = a + 1, qam = a - 1;
    let c = 1, d = 1 - qab * x / qap;
    if (Math.abs(d) < FPMIN) d = FPMIN;
    d = 1 / d;
    let h = d;
    for (let m = 1; m <= MAXIT; m++) {
      let m2 = 2 * m;
      let aa = m * (b - m) * x / ((qam + m2) * (a + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d; h *= d * c;
      aa = -(a + m) * (qab + m) * x / ((a + m2) * (qap + m2));
      d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      let del = d * c;
      h *= del;
      if (Math.abs(del - 1.0) < EPS) break;
    }
    return h;
  }

  function betai(a, b, x) {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
    if (x < (a + 1) / (a + b + 2)) return bt * betacf(a, b, x) / a;
    return 1 - bt * betacf(b, a, 1 - x) / b;
  }

  function gammaP(a, x) {
    if (x <= 0) return 0;
    if (x < a + 1) {
      let ap = a, sum = 1 / a, del = sum;
      for (let n = 1; n <= 120; n++) {
        ap += 1;
        del *= x / ap;
        sum += del;
        if (Math.abs(del) < Math.abs(sum) * 3e-7) break;
      }
      return sum * Math.exp(-x + a * Math.log(x) - logGamma(a));
    }
    return 1 - gammaQ(a, x);
  }

  function gammaQ(a, x) {
    if (x <= 0) return 1;
    if (x < a + 1) return 1 - gammaP(a, x);
    const FPMIN = 1e-30;
    let b = x + 1 - a, c = 1 / FPMIN, d = 1 / b, h = d;
    for (let i = 1; i <= 120; i++) {
      let an = -i * (i - a);
      b += 2;
      d = an * d + b; if (Math.abs(d) < FPMIN) d = FPMIN;
      c = b + an / c; if (Math.abs(c) < FPMIN) c = FPMIN;
      d = 1 / d;
      let del = d * c;
      h *= del;
      if (Math.abs(del - 1.0) < 3e-7) break;
    }
    return Math.exp(-x + a * Math.log(x) - logGamma(a)) * h;
  }

  function erfApprox(x) {
    const sign = x >= 0 ? 1 : -1;
    const ax = Math.abs(x);
    const t = 1 / (1 + 0.3275911 * ax);
    const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
    return sign * y;
  }

  function normalTwoTailedP(z) {
    if (!Number.isFinite(z)) return 0;
    return Math.min(1, Math.max(0, 1 - erfApprox(Math.abs(z) / Math.SQRT2)));
  }

  function tTestTwoTailedP(t, df) {
    if (df <= 0 || Number.isNaN(t)) return 1;
    if (!Number.isFinite(t)) return 0;
    const x = df / (df + t * t);
    return Math.min(1, Math.max(0, betai(df / 2, 0.5, x)));
  }

  function tCritical(df, alpha = 0.05) {
    if (df <= 0) return 1.96;
    let lo = 0, hi = 100;
    for (let i = 0; i < 45; i++) {
      const mid = (lo + hi) / 2;
      if (tTestTwoTailedP(mid, df) > alpha) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  function chiSquareP(chi2, df) {
    if (df <= 0 || chi2 < 0 || Number.isNaN(chi2)) return 1;
    if (chi2 === 0) return 1;
    return Math.min(1, Math.max(0, gammaQ(df / 2, chi2 / 2)));
  }

  // ---------------------------------------------------------------------------
  // 3. v4.0 HONEST STATISTICAL ENGINE (GROUP PULSE vs MATCHED ANONYMOUS CODES)
  // ---------------------------------------------------------------------------
  // In-memory store of genuine anonymous code pairs for the active session
  const sessionCodeMap = new Map(); // code -> { code, pre: number|null, post: number|null }

  function getMatchedPairsList() {
    const out = [];
    sessionCodeMap.forEach(entry => {
      out.push({ code: entry.code, pre: entry.pre, post: entry.post });
    });
    return out;
  }

  function getCompleteMatchedPairs(pairsOverride) {
    const src = Array.isArray(pairsOverride) ? pairsOverride : getMatchedPairsList();
    return src.filter(p => p && p.code && Number.isFinite(Number(p.pre)) && Number.isFinite(Number(p.post)));
  }

  function getStatMode() {
    try {
      const m = localStorage.getItem(STAT_MODE_KEY);
      return (m === "matched_codes" || m === "group_pulse") ? m : "group_pulse";
    } catch (e) {
      return "group_pulse";
    }
  }

  function setStatMode(modeVal, shouldRefresh) {
    const clean = (modeVal === "matched_codes" || modeVal === "paired") ? "matched_codes" : "group_pulse";
    try { localStorage.setItem(STAT_MODE_KEY, clean); } catch (e) {}
    syncStatModePills();
    if (shouldRefresh) {
      const st6 = document.getElementById("stage-6");
      if (st6 && st6.classList.contains("active") && typeof global.declareAndOpenReport === "function") {
        global.declareAndOpenReport();
      } else if (typeof global.runCombinedAnalysis === "function") {
        const combSec = document.getElementById("combinedReportSection");
        if (combSec && combSec.style.display !== "none") global.runCombinedAnalysis();
      }
    }
  }

  function wilcoxonSignedRank(preArr, postArr, higherIsBetter = false) {
    const pre = cleanNumbers(preArr);
    const post = cleanNumbers(postArr);
    const nTotal = Math.min(pre.length, post.length);
    if (nTotal < 5) return null;

    const nonZero = [];
    for (let i = 0; i < nTotal; i++) {
      const diff = higherIsBetter ? (post[i] - pre[i]) : (pre[i] - post[i]);
      if (diff !== 0) nonZero.push({ abs: Math.abs(diff), sign: diff > 0 ? 1 : -1 });
    }
    const n = nonZero.length;
    if (n < 5) return { nTotal, nEffective: n, wPlus: 0, wMinus: 0, w: 0, z: 0, p: 1, r: 0, note: "Too few non-zero differences" };

    nonZero.sort((a, b) => a.abs - b.abs);

    // Assign average ranks for ties and compute tie correction sum(t^3 - t)
    let tieCorrection = 0;
    let i = 0;
    while (i < n) {
      let j = i;
      while (j + 1 < n && nonZero[j + 1].abs === nonZero[i].abs) j++;
      const avgRank = (i + 1 + j + 1) / 2;
      const tCount = j - i + 1;
      if (tCount > 1) tieCorrection += (Math.pow(tCount, 3) - tCount);
      for (let k = i; k <= j; k++) nonZero[k].rank = avgRank;
      i = j + 1;
    }

    let wPlus = 0, wMinus = 0;
    nonZero.forEach(item => {
      if (item.sign > 0) wPlus += item.rank;
      else wMinus += item.rank;
    });

    const w = Math.min(wPlus, wMinus);
    const meanW = (n * (n + 1)) / 4;
    const varW = (n * (n + 1) * (2 * n + 1) - tieCorrection / 2) / 24;
    if (varW <= 0) return { nTotal, nEffective: n, wPlus, wMinus, w, z: 0, p: 1, r: 0 };

    // Continuity-corrected Z
    const signedDiff = wPlus - meanW;
    const z = (Math.abs(signedDiff) - 0.5) > 0
      ? (Math.sign(signedDiff) * (Math.abs(signedDiff) - 0.5) / Math.sqrt(varW))
      : 0;
    const p = normalTwoTailedP(z);
    // Rank-biserial correlation r = (W+ - W-) / (n*(n+1)/2)
    const totalRankSum = (n * (n + 1)) / 2;
    const r = totalRankSum > 0 ? (wPlus - wMinus) / totalRankSum : 0;

    return { nTotal, nEffective: n, wPlus, wMinus, w, z, p, r };
  }

  function groupPulseSummary(preArr, postArr, higherIsBetter = false) {
    const preDesc = descriptives(preArr);
    const postDesc = descriptives(postArr);
    const hasPre = preDesc.n > 0;
    const hasPost = postDesc.n > 0;
    const meanShift = (hasPre && hasPost) ? (postDesc.mean - preDesc.mean) : NaN;
    const favorableShift = (hasPre && hasPost) ? (higherIsBetter ? (postDesc.mean - preDesc.mean) : (preDesc.mean - postDesc.mean)) : NaN;
    const medianShift = (hasPre && hasPost) ? (postDesc.median - preDesc.median) : NaN;
    const pctChange = (hasPre && hasPost && preDesc.mean !== 0) ? ((postDesc.mean - preDesc.mean) / preDesc.mean) * 100 : NaN;
    const thresholdMet = preDesc.n >= MIN_INFERENTIAL_N && postDesc.n >= MIN_INFERENTIAL_N;
    return {
      mode: "group_pulse",
      preDesc,
      postDesc,
      meanShift,
      favorableShift,
      medianShift,
      pctChange,
      thresholdMet,
      minN: MIN_INFERENTIAL_N
    };
  }

  function pairedTTest(preArr, postArr, higherIsBetter = false, forceMode = null, matchedPairsOverride = null) {
    const activeMode = forceMode || getStatMode();

    // MODE A: Anonymous Group Pulse (DEFAULT)
    // Repeated unmatched classroom taps are NOT independent and NOT paired by array index.
    // Refuse inferential t-testing so modules never display invalid p-values or fabricated % improved!
    if (activeMode === "group_pulse") {
      return null;
    }

    // MODE B: Matched Anonymous Code Mode
    // Require genuine anonymous code pairs (never blindly pair preArr[i] with postArr[i]!)
    const pairs = getCompleteMatchedPairs(matchedPairsOverride);
    let mPreArr = [];
    let mPostArr = [];

    if (pairs.length > 0) {
      mPreArr = pairs.map(p => Number(p.pre));
      mPostArr = pairs.map(p => Number(p.post));
    } else if (forceMode === "matched_verified_arrays") {
      // Explicit verified matched arrays (e.g., unit tests or dashboard verified matched dataset)
      const a = cleanNumbers(preArr);
      const b = cleanNumbers(postArr);
      const len = Math.min(a.length, b.length);
      mPreArr = a.slice(0, len);
      mPostArr = b.slice(0, len);
    } else {
      // No genuine anonymous code pairs present -> do NOT fabricate pairing by array order!
      return null;
    }

    const n = mPreArr.length;
    if (n < MIN_INFERENTIAL_N) {
      // Suppress inferential claims below minimum threshold (n < 10)
      return null;
    }

    const diffs = [];
    let improved = 0;
    for (let i = 0; i < n; i++) {
      const d = higherIsBetter ? (mPostArr[i] - mPreArr[i]) : (mPreArr[i] - mPostArr[i]);
      diffs.push(d);
      if (d > 0) improved++;
    }

    const mDiff = mean(diffs);
    const sdDiff = sd(diffs);
    const seDiff = sdDiff / Math.sqrt(n);
    const df = n - 1;
    const t = seDiff > 0 ? mDiff / seDiff : (mDiff === 0 ? 0 : Infinity);
    const p = tTestTwoTailedP(Math.abs(t), df);
    const tCrit = tCritical(df, 0.05);
    const ciLow = mDiff - tCrit * seDiff;
    const ciHigh = mDiff + tCrit * seDiff;
    const cohenD = sdDiff > 0 ? mDiff / sdDiff : 0;
    const mPre = mean(mPreArr);
    const mPost = mean(mPostArr);
    const pctChange = mPre !== 0 ? ((mPost - mPre) / mPre) * 100 : 0;
    const wilcoxon = wilcoxonSignedRank(mPreArr, mPostArr, higherIsBetter);

    return {
      mode: "matched_codes",
      n, df, meanPre: mPre, meanPost: mPost, meanDiff: mDiff, sdDiff, seDiff,
      t, p, ciLow, ciHigh, cohenD, effectLabel: effectSizeLabel(cohenD),
      improvedCount: improved, improvedPct: (improved / n) * 100, pctChange,
      wilcoxon,
      thresholdMet: true
    };
  }

  function welchTTest(groupA, groupB) {
    // Valid ONLY for genuinely distinct independent cohorts (e.g., separate Boys vs Girls classes on dashboard)
    const a = cleanNumbers(groupA);
    const b = cleanNumbers(groupB);
    if (a.length < 5 || b.length < 5) return null;
    const mA = mean(a), mB = mean(b);
    const vA = variance(a), vB = variance(b);
    const nA = a.length, nB = b.length;
    const se = Math.sqrt(vA / nA + vB / nB);
    if (se === 0) return { nA, nB, mA, mB, sdA: 0, sdB: 0, diff: mA - mB, t: 0, df: nA + nB - 2, p: 1, cohenD: 0, effectLabel: "Negligible" };
    const t = (mA - mB) / se;
    const num = Math.pow(vA / nA + vB / nB, 2);
    const den = (Math.pow(vA / nA, 2) / (nA - 1)) + (Math.pow(vB / nB, 2) / (nB - 1));
    const df = num / den;
    const p = tTestTwoTailedP(Math.abs(t), df);
    const pooledSD = Math.sqrt(((nA - 1) * vA + (nB - 1) * vB) / (nA + nB - 2));
    const cohenD = pooledSD > 0 ? (mA - mB) / pooledSD : 0;
    return { nA, nB, mA, mB, sdA: Math.sqrt(vA), sdB: Math.sqrt(vB), diff: mA - mB, t, df, p, cohenD, effectLabel: effectSizeLabel(cohenD) };
  }

  function chiSquareGoodnessOfFit(counts, expectedProbs = null) {
    // v4.0 FIX: Do NOT run an arbitrary equal-frequency (E = N/k) test on exploratory polls/body maps!
    // Only compute goodness-of-fit when an explicit theoretical expectedProbs vector is supplied.
    if (!Array.isArray(expectedProbs) || !expectedProbs.length) return null;

    const obs = (counts || []).map(Number).filter(v => !Number.isNaN(v) && v >= 0);
    const k = obs.length;
    const total = obs.reduce((s, v) => s + v, 0);
    if (k < 2 || total === 0 || expectedProbs.length !== k) return null;

    const probSum = expectedProbs.reduce((s, p) => s + Number(p || 0), 0);
    if (probSum <= 0) return null;

    let chi2 = 0;
    let minExpected = Infinity;
    let belowFive = 0;
    for (let i = 0; i < k; i++) {
      const exp = total * (Number(expectedProbs[i]) / probSum);
      if (exp < minExpected) minExpected = exp;
      if (exp < 5) belowFive++;
      if (exp > 0) chi2 += Math.pow(obs[i] - exp, 2) / exp;
    }
    const assumptionsMet = minExpected >= 1 && (belowFive / k) <= 0.2;
    const df = k - 1;
    const p = chiSquareP(chi2, df);
    return { total, k, chi2, df, p, significant: assumptionsMet && p < 0.05, minExpected, belowFive, assumptionsMet };
  }

  function chiSquareIndependence(matrix) {
    if (!matrix || matrix.length < 2 || matrix[0].length < 2) return null;
    const rows = matrix.length, cols = matrix[0].length;
    const rowSums = matrix.map(r => r.reduce((s, v) => s + Number(v || 0), 0));
    const colSums = Array.from({ length: cols }, (_, j) => matrix.reduce((s, r) => s + Number(r[j] || 0), 0));
    const total = rowSums.reduce((s, v) => s + v, 0);
    if (total === 0) return null;

    let chi2 = 0;
    let minExpected = Infinity;
    let belowFive = 0;
    const totalCells = rows * cols;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const exp = (rowSums[i] * colSums[j]) / total;
        if (exp < minExpected) minExpected = exp;
        if (exp < 5) belowFive++;
        if (exp > 0) chi2 += Math.pow(Number(matrix[i][j] || 0) - exp, 2) / exp;
      }
    }
    const assumptionsMet = minExpected >= 1 && (belowFive / totalCells) <= 0.2;
    const df = (rows - 1) * (cols - 1);
    const p = chiSquareP(chi2, df);
    const minDim = Math.min(rows - 1, cols - 1);
    const cramersV = minDim > 0 ? Math.sqrt(chi2 / (total * minDim)) : 0;
    return { total, rows, cols, chi2, df, p, cramersV, significant: assumptionsMet && p < 0.05, minExpected, belowFive, assumptionsMet };
  }

  function effectSizeLabel(d) {
    const ad = Math.abs(d);
    if (ad >= 0.8) return "Large Effect";
    if (ad >= 0.5) return "Medium Effect";
    if (ad >= 0.2) return "Small Effect";
    return "Negligible";
  }

  function formatP(p) {
    if (p === null || p === undefined || Number.isNaN(p)) return "—";
    if (p < 0.001) return "< .001";
    return "= " + p.toFixed(3);
  }

  // ---------------------------------------------------------------------------
  // 4. OFFLINE SVG VISUALIZATIONS (DESCRIPTIVE & HONEST)
  // ---------------------------------------------------------------------------
  function drawPrePostErrorBarChart(el, preDesc, postDesc, opts = {}) {
    if (!el) return;
    const maxVal = opts.maxVal || 10;
    const preLabel = opts.preLabel || "Pre-Session";
    const postLabel = opts.postLabel || "Post-Session";
    const preColor = opts.preColor || "#dc2626";
    const postColor = opts.postColor || "#15803d";

    const yBase = 175, yTop = 25, chartH = yBase - yTop;
    const toY = v => yBase - (Math.max(0, Math.min(maxVal, v)) / maxVal) * chartH;

    const mPre = Number.isFinite(preDesc.mean) ? preDesc.mean : 0;
    const sdPre = Number.isFinite(preDesc.sd) ? preDesc.sd : 0;
    const hasPost = postDesc && postDesc.n > 0 && Number.isFinite(postDesc.mean);
    const mPost = hasPost ? postDesc.mean : 0;
    const sdPost = hasPost ? postDesc.sd : 0;

    const preTop = toY(mPre), preH = yBase - preTop;
    const preErrHi = toY(mPre + sdPre), preErrLo = toY(mPre - sdPre);
    const postTop = toY(mPost), postH = yBase - postTop;
    const postErrHi = toY(mPost + sdPost), postErrLo = toY(mPost - sdPost);

    el.innerHTML = `
      <svg viewBox="0 0 320 215" width="100%" height="210" role="img" aria-label="Group Pre Mean ${mPre.toFixed(2)} vs Post Mean ${hasPost ? mPost.toFixed(2) : 'pending'}">
        <line x1="42" y1="${yBase}" x2="295" y2="${yBase}" stroke="#94a3b8" stroke-width="1.5"/>
        <line x1="42" y1="${yTop}" x2="42" y2="${yBase}" stroke="#94a3b8" stroke-width="1.5"/>
        <line x1="42" y1="${toY(maxVal / 2)}" x2="295" y2="${toY(maxVal / 2)}" stroke="#e2e8f0" stroke-dasharray="4 3"/>
        <text x="14" y="${yTop + 4}" font-size="10" fill="#64748b">${maxVal}</text>
        <text x="18" y="${toY(maxVal / 2) + 4}" font-size="10" fill="#64748b">${maxVal / 2}</text>
        <text x="18" y="${yBase + 4}" font-size="10" fill="#64748b">0</text>

        <rect x="82" y="${preTop}" width="58" height="${preH}" rx="6" fill="${preColor}" opacity="0.9"/>
        <line x1="111" y1="${preErrHi}" x2="111" y2="${preErrLo}" stroke="#0f172a" stroke-width="2"/>
        <line x1="101" y1="${preErrHi}" x2="121" y2="${preErrHi}" stroke="#0f172a" stroke-width="2"/>
        <line x1="101" y1="${preErrLo}" x2="121" y2="${preErrLo}" stroke="#0f172a" stroke-width="2"/>
        <text x="111" y="${Math.max(14, preErrHi - 6)}" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">${mPre.toFixed(2)} ± ${sdPre.toFixed(1)}</text>
        <text x="111" y="194" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">${preLabel} (n=${preDesc.n || 0})</text>

        ${hasPost ? `
          <rect x="190" y="${postTop}" width="58" height="${postH}" rx="6" fill="${postColor}" opacity="0.9"/>
          <line x1="219" y1="${postErrHi}" x2="219" y2="${postErrLo}" stroke="#0f172a" stroke-width="2"/>
          <line x1="209" y1="${postErrHi}" x2="229" y2="${postErrHi}" stroke="#0f172a" stroke-width="2"/>
          <line x1="209" y1="${postErrLo}" x2="229" y2="${postErrLo}" stroke="#0f172a" stroke-width="2"/>
          <text x="219" y="${Math.max(14, postErrHi - 6)}" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">${mPost.toFixed(2)} ± ${sdPost.toFixed(1)}</text>
        ` : `<text x="219" y="120" text-anchor="middle" font-size="11" fill="#94a3b8">Pending</text>`}
        <text x="219" y="194" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">${postLabel} (n=${postDesc ? postDesc.n : 0})</text>
        <text x="168" y="210" text-anchor="middle" font-size="9.5" fill="#64748b">Group Mean ± 1 SD (Non-diagnostic classroom check-in)</text>
      </svg>
    `;
  }

  function drawDistributionHistogram(el, preScores, postScores, opts = {}) {
    if (!el) return;
    const pre = cleanNumbers(preScores);
    const post = cleanNumbers(postScores);
    const preCounts = Array(11).fill(0);
    const postCounts = Array(11).fill(0);
    pre.forEach(v => { const i = Math.round(v); if (i >= 0 && i <= 10) preCounts[i]++; });
    post.forEach(v => { const i = Math.round(v); if (i >= 0 && i <= 10) postCounts[i]++; });
    const maxCnt = Math.max(1, ...preCounts, ...postCounts);
    const yBase = 165, chartH = 125;

    let bars = "";
    for (let i = 0; i <= 10; i++) {
      const x = 32 + i * 25;
      const h1 = (preCounts[i] / maxCnt) * chartH;
      const h2 = (postCounts[i] / maxCnt) * chartH;
      bars += `
        <rect x="${x}" y="${yBase - h1}" width="9" height="${h1}" rx="2" fill="${opts.preColor || '#dc2626'}" opacity="0.85"/>
        <rect x="${x + 10}" y="${yBase - h2}" width="9" height="${h2}" rx="2" fill="${opts.postColor || '#15803d'}" opacity="0.85"/>
        <text x="${x + 9}" y="180" text-anchor="middle" font-size="9.5" font-weight="700" fill="#475569">${i}</text>
      `;
    }
    el.innerHTML = `
      <svg viewBox="0 0 320 205" width="100%" height="205" role="img" aria-label="Score distribution 0 to 10">
        <line x1="26" y1="${yBase}" x2="310" y2="${yBase}" stroke="#94a3b8" stroke-width="1.2"/>
        ${bars}
        <rect x="65" y="190" width="10" height="10" rx="2" fill="${opts.preColor || '#dc2626'}"/>
        <text x="80" y="199" font-size="10" font-weight="700" fill="#334155">Pre-Session (n=${pre.length})</text>
        <rect x="180" y="190" width="10" height="10" rx="2" fill="${opts.postColor || '#15803d'}"/>
        <text x="195" y="199" font-size="10" font-weight="700" fill="#334155">Post-Session (n=${post.length})</text>
      </svg>
    `;
  }

  function drawChiSquareBarChart(el, items, chiRes) {
    // v4.0: Renders clean descriptive category distribution (no arbitrary E = N/k line for exploratory polls)
    if (!el) return;
    const total = items.reduce((s, x) => s + Number(x.count || 0), 0);
    if (!total) {
      el.innerHTML = `<p style="color:#64748b; font-size:0.88rem; padding:34px 0; text-align:center;">No category responses recorded yet.</p>`;
      return;
    }
    const maxVal = Math.max(1, ...items.map(i => Number(i.count || 0)));
    const barMaxW = 148;
    const svgH = Math.max(160, items.length * 34 + 28);

    let rows = "";
    items.forEach((z, idx) => {
      const y = 14 + idx * 32;
      const cnt = Number(z.count || 0);
      const pct = Math.round((cnt / total) * 100);
      const w = Math.max(3, Math.round((cnt / maxVal) * barMaxW));
      rows += `
        <text x="4" y="${y + 13}" font-size="10.2" font-weight="700" fill="#334155">${String(z.label || "").slice(0, 17)}</text>
        <rect x="118" y="${y}" width="${w}" height="18" rx="4" fill="${z.color || '#0d9488'}"/>
        <text x="${123 + w}" y="${y + 13}" font-size="10" font-weight="700" fill="#0f172a">${cnt} (${pct}%)</text>
      `;
    });

    const footerNote = `<text x="162" y="${svgH - 6}" text-anchor="middle" font-size="9.5" fill="#64748b">Descriptive classroom distribution (n=${total}; non-diagnostic)</text>`;
    el.innerHTML = `<svg viewBox="0 0 325 ${svgH}" width="100%" height="${svgH}" role="img" aria-label="Descriptive category distribution">${rows}${footerNote}</svg>`;
  }

  function drawDonutChart(el, pct, labelA, labelB, cntA, cntB) {
    if (!el) return;
    if (cntA + cntB === 0) {
      el.innerHTML = `<p style="color:#64748b; font-size:0.88rem; padding:34px 0; text-align:center;">No responses recorded yet.</p>`;
      return;
    }
    const circ = 2 * Math.PI * 52;
    const dash = (Math.max(0, Math.min(100, pct)) / 100) * circ;
    el.innerHTML = `
      <svg viewBox="0 0 280 190" width="100%" height="190" role="img" aria-label="${labelA} ${Math.round(pct)} percent">
        <circle cx="82" cy="95" r="52" fill="none" stroke="#e2e8f0" stroke-width="18"/>
        <circle cx="82" cy="95" r="52" fill="none" stroke="#15803d" stroke-width="18"
          stroke-dasharray="${dash} ${circ}" transform="rotate(-90 82 95)"/>
        <text x="82" y="101" text-anchor="middle" font-size="19" font-weight="800" fill="#1b4965">${Math.round(pct)}%</text>
        <rect x="155" y="68" width="12" height="12" rx="2" fill="#15803d"/>
        <text x="173" y="78" font-size="11" font-weight="700" fill="#334155">${labelA} (${cntA})</text>
        <rect x="155" y="96" width="12" height="12" rx="2" fill="#94a3b8"/>
        <text x="173" y="106" font-size="11" font-weight="700" fill="#334155">${labelB} (${cntB})</text>
      </svg>
    `;
  }

  // ---------------------------------------------------------------------------
  // 5. LOCAL SESSION VAULT + STRUCTURED LOG + HONEST CSV INTERCEPTOR
  // ---------------------------------------------------------------------------
  let lastSavedSessionId = null;
  let lastSavedRecord = null;

  function defaultStructuredLog() {
    return {
      sessionStatus: "Completed",
      engagementBand: "Moderate",
      followUpRequired: false,
      referralInitiated: false,
      observationTags: []
    };
  }

  function getSessions() {
    try {
      const raw = localStorage.getItem(VAULT_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveSession(sessionObj) {
    const list = getSessions();
    const existingRec = sessionObj && sessionObj.id ? list.find(x => x.id === sessionObj.id) : null;
    const nowIso = new Date().toISOString();
    const activeMatched = getMatchedPairsList();

    const record = Object.assign({
      id: "MB-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      schemaVersion: ENGINE_VERSION,
      savedAt: (existingRec && existingRec.savedAt) || nowIso,
      statMode: getStatMode(),
      structuredLog: (existingRec && existingRec.structuredLog) ? existingRec.structuredLog : defaultStructuredLog(),
      localOnlyNote: (existingRec && (existingRec.localOnlyNote || existingRec.notes)) || ""
    }, sessionObj, {
      updatedAt: nowIso,
      statMode: getStatMode(),
      matchedPairs: activeMatched.length > 0 ? activeMatched : (sessionObj.matchedPairs || (existingRec && existingRec.matchedPairs) || [])
    });

    // Migrate legacy `notes` key cleanly into `localOnlyNote`
    if (record.notes && !record.localOnlyNote) record.localOnlyNote = record.notes;
    delete record.notes;

    const idx = list.findIndex(x => x.id === record.id);
    if (idx >= 0) list[idx] = record;
    else list.unshift(record);
    lastSavedSessionId = record.id;
    lastSavedRecord = record;

    try {
      localStorage.setItem(VAULT_KEY, JSON.stringify(list));
      setTimeout(() => enhanceStage6Report(record), 25);
      if (global.MindBridgeCloud && typeof global.MindBridgeCloud.onLocalSave === "function") {
        global.MindBridgeCloud.onLocalSave(record);
      }
      return { ok: true, id: record.id, total: list.length };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  function updateSessionStructuredLog(sessionId, structuredLog) {
    if (!sessionId) return;
    const list = getSessions();
    const rec = list.find(x => x.id === sessionId);
    if (!rec) return;
    rec.structuredLog = Object.assign(defaultStructuredLog(), structuredLog || {});
    rec.updatedAt = new Date().toISOString();
    lastSavedRecord = rec;
    try { localStorage.setItem(VAULT_KEY, JSON.stringify(list)); } catch (e) {}
    if (global.MindBridgeCloud && typeof global.MindBridgeCloud.onLocalSave === "function") {
      clearTimeout(global._mbCloudStructTimer);
      global._mbCloudStructTimer = setTimeout(() => global.MindBridgeCloud.onLocalSave(rec), 700);
    }
  }

  function updateSessionNotes(sessionId, notesText) {
    // v4.0 PRIVACY RULE: Device-only local note — deliberately does NOT trigger cloud sync!
    if (!sessionId) return;
    const list = getSessions();
    const rec = list.find(x => x.id === sessionId);
    if (!rec) return;
    rec.localOnlyNote = notesText;
    delete rec.notes;
    lastSavedRecord = rec;
    try { localStorage.setItem(VAULT_KEY, JSON.stringify(list)); } catch (e) {}
  }

  function deleteSession(id) {
    const list = getSessions().filter(x => x.id !== id);
    localStorage.setItem(VAULT_KEY, JSON.stringify(list));
    if (global.MindBridgeCloud && typeof global.MindBridgeCloud.onLocalDelete === "function") {
      global.MindBridgeCloud.onLocalDelete(id);
    }
    return list.length;
  }

  function replaceSessionsFromCloud(mergedList) {
    try {
      localStorage.setItem(VAULT_KEY, JSON.stringify(mergedList || []));
    } catch (e) {}
    const badge = document.getElementById("vaultCountBadge");
    if (badge) badge.textContent = String((mergedList || []).length);
    if (typeof global.renderVaultTable === "function") {
      try { global.renderVaultTable(); } catch (e) {}
    }
  }

  function clearVault() {
    localStorage.removeItem(VAULT_KEY);
  }

  function exportVaultJSON() {
    // Strip local-only notes if user prefers clean shareable aggregate backup
    const sessions = getSessions().map(s => {
      const copy = Object.assign({}, s);
      delete copy.notes;
      return copy;
    });
    const data = {
      platform: "MindBridge Counselling Lab",
      exportedAt: new Date().toISOString(),
      version: ENGINE_VERSION,
      sessions
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    doRawDownload(blob, `MindBridge_Session_Vault_v${ENGINE_VERSION}_${new Date().toISOString().slice(0, 10)}.json`);
  }

  function importVaultJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    const incoming = Array.isArray(parsed) ? parsed : (parsed.sessions || []);
    if (!Array.isArray(incoming)) throw new Error("Invalid backup format.");
    const existing = getSessions();
    const existingIds = new Set(existing.map(s => s.id));
    let added = 0;
    incoming.forEach(s => {
      if (s && s.id && !existingIds.has(s.id)) {
        existing.push(s);
        existingIds.add(s.id);
        added++;
      }
    });
    existing.sort((a, b) => new Date(b.savedAt || 0) - new Date(a.savedAt || 0));
    localStorage.setItem(VAULT_KEY, JSON.stringify(existing));
    if (added > 0 && global.MindBridgeCloud && typeof global.MindBridgeCloud.onLocalBulkImport === "function") {
      global.MindBridgeCloud.onLocalBulkImport();
    }
    return { added, total: existing.length };
  }

  function doRawDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function csvEscape(v) {
    const s = String(v === null || v === undefined ? "" : v);
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }

  function buildHonestSessionCSV(rec) {
    if (!rec) return null;
    const mode = rec.statMode || getStatMode();
    const pre = cleanNumbers(rec.preScores);
    const post = cleanNumbers(rec.postScores);
    const preD = descriptives(pre);
    const postD = descriptives(post);
    const log = rec.structuredLog || defaultStructuredLog();

    const lines = [];
    lines.push(["field", "value"].join(","));
    lines.push(["platform_version", "MindBridge v" + ENGINE_VERSION].map(csvEscape).join(","));
    lines.push(["session_id", rec.id || ""].map(csvEscape).join(","));
    lines.push(["saved_at", rec.savedAt || ""].map(csvEscape).join(","));
    lines.push(["module", rec.moduleName || rec.moduleId || detectModuleId()].map(csvEscape).join(","));
    lines.push(["school_name", rec.schoolName || ""].map(csvEscape).join(","));
    lines.push(["class_grade", rec.classGrade || ""].map(csvEscape).join(","));
    lines.push(["cohort", rec.cohort || ""].map(csvEscape).join(","));
    lines.push(["facilitator", rec.facilitator || ""].map(csvEscape).join(","));
    lines.push(["data_collection_mode", mode === "matched_codes" ? "Matched Anonymous Codes" : "Anonymous Group Pulse (Unmatched Descriptive Only)"].map(csvEscape).join(","));
    lines.push(["pre_n", preD.n].join(","));
    lines.push(["pre_mean", Number.isFinite(preD.mean) ? preD.mean.toFixed(2) : ""].join(","));
    lines.push(["pre_median", Number.isFinite(preD.median) ? preD.median.toFixed(2) : ""].join(","));
    lines.push(["pre_sd", Number.isFinite(preD.sd) ? preD.sd.toFixed(2) : ""].join(","));
    lines.push(["pre_iqr", Number.isFinite(preD.iqr) ? preD.iqr.toFixed(2) : ""].join(","));
    lines.push(["post_n", postD.n].join(","));
    lines.push(["post_mean", Number.isFinite(postD.mean) ? postD.mean.toFixed(2) : ""].join(","));
    lines.push(["post_median", Number.isFinite(postD.median) ? postD.median.toFixed(2) : ""].join(","));
    lines.push(["post_sd", Number.isFinite(postD.sd) ? postD.sd.toFixed(2) : ""].join(","));
    lines.push(["post_iqr", Number.isFinite(postD.iqr) ? postD.iqr.toFixed(2) : ""].join(","));
    lines.push(["session_status", log.sessionStatus].map(csvEscape).join(","));
    lines.push(["engagement_band", log.engagementBand].map(csvEscape).join(","));
    lines.push(["batch_follow_up_required", log.followUpRequired ? "Yes" : "No"].join(","));
    lines.push(["offline_referral_protocol_used", log.referralInitiated ? "Yes" : "No"].join(","));
    lines.push(["observation_tags", (log.observationTags || []).join(" | ")].map(csvEscape).join(","));
    lines.push("");

    // Score 0-10 Aggregate Distribution Table (always valid & non-PII)
    const preCnt = Array(11).fill(0), postCnt = Array(11).fill(0);
    pre.forEach(v => { const i = Math.round(v); if (i >= 0 && i <= 10) preCnt[i]++; });
    post.forEach(v => { const i = Math.round(v); if (i >= 0 && i <= 10) postCnt[i]++; });
    lines.push("score_0_to_10,pre_count,post_count");
    for (let s = 0; s <= 10; s++) {
      lines.push(`${s},${preCnt[s]},${postCnt[s]}`);
    }

    // Only export individual matched rows if genuine anonymous codes were recorded!
    const pairs = getCompleteMatchedPairs(rec.matchedPairs);
    if (mode === "matched_codes" && pairs.length > 0) {
      lines.push("");
      lines.push("anonymous_code,pre_score,post_score,change_post_minus_pre");
      pairs.forEach(p => {
        lines.push(`${csvEscape(p.code)},${p.pre},${p.post},${(Number(p.post) - Number(p.pre)).toFixed(2)}`);
      });
    }

    return lines.join("\n");
  }

  function triggerDownload(blob, filename) {
    // v4.0 FIX: Intercept legacy module CSV exports that fabricate student_index pairing!
    const isCsv = /\.csv$/i.test(String(filename || "")) && blob && typeof blob.text === "function";
    if (isCsv && lastSavedRecord && detectModuleId() !== "dashboard") {
      blob.text().then(txt => {
        if (/student_index/i.test(txt)) {
          const honestCsv = buildHonestSessionCSV(lastSavedRecord);
          if (honestCsv) {
            doRawDownload(new Blob([honestCsv], { type: "text/csv;charset=utf-8;" }), filename);
            return;
          }
        }
        doRawDownload(blob, filename);
      }).catch(() => doRawDownload(blob, filename));
      return;
    }
    doRawDownload(blob, filename);
  }

  function toggleFullscreen() {
    const doc = document, el = doc.documentElement;
    const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement;
    if (!fsEl) {
      const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (req) Promise.resolve(req.call(el)).catch(() => alert("Tip: Press F11 on your keyboard to toggle Full Screen mode."));
      else alert("Tip: Press F11 on your keyboard to toggle Full Screen mode.");
    } else {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen || doc.msExitFullscreen;
      if (exit) Promise.resolve(exit.call(doc)).catch(() => {});
    }
  }

  // ---------------------------------------------------------------------------
  // 6. TRILINGUAL ENGINE (EN | తెలుగు | हिन्दी)
  // ---------------------------------------------------------------------------
  let activeLang = "en";
  let nativePageLang = "en";
  const origNodeText = new WeakMap();
  let hiObserver = null;
  let hiDebounce = null;
  let normDictCache = null;

  function normKey(str) {
    return String(str || "")
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/\s+/g, " ")
      .trim();
  }

  function getNormDict() {
    if (!global.MINDBRIDGE_HI) return null;
    if (normDictCache && normDictCache._src === global.MINDBRIDGE_HI) return normDictCache.map;
    const m = new Map();
    Object.keys(global.MINDBRIDGE_HI).forEach(k => m.set(normKey(k), global.MINDBRIDGE_HI[k]));
    normDictCache = { _src: global.MINDBRIDGE_HI, map: m };
    return m;
  }

  function lookupHindi(raw) {
    const dict = getNormDict();
    if (!dict || !raw) return null;
    const trimmed = normKey(raw);
    if (!trimmed) return null;
    if (dict.has(trimmed)) return dict.get(trimmed);
    const iconMatch = trimmed.match(/^([^\w"'(\[]+\s+)(.+)$/);
    if (iconMatch && dict.has(iconMatch[2])) return iconMatch[1] + dict.get(iconMatch[2]);
    return null;
  }

  function restoreEnglishNodes() {
    if (hiObserver) { hiObserver.disconnect(); hiObserver = null; }
    document.querySelectorAll("[data-en]").forEach(el => {
      const enVal = el.getAttribute("data-en");
      if (enVal !== null) el.textContent = enVal;
    });
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    let node;
    while ((node = walker.nextNode())) {
      if (origNodeText.has(node)) {
        node.nodeValue = origNodeText.get(node);
        origNodeText.delete(node);
      }
    }
  }

  function applyHindiTranslation() {
    const dict = getNormDict();
    if (!dict) return;
    if (hiObserver) hiObserver.disconnect();

    document.querySelectorAll("[data-en]").forEach(el => {
      if (el.closest("#stage-6") || el.closest("#mbPosterOverlay")) return;
      const enVal = el.getAttribute("data-en");
      const hi = lookupHindi(enVal);
      if (hi && el.textContent !== hi) el.textContent = hi;
    });

    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        const tag = p.tagName;
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT" || tag === "TEXTAREA" || tag === "OPTION") {
          return NodeFilter.FILTER_REJECT;
        }
        if (p.closest("#stage-6") || p.closest("#mbPosterOverlay") || p.closest(".mb-lang-seg") || p.closest(".mb-timer-pill")) {
          return NodeFilter.FILTER_REJECT;
        }
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    let node;
    while ((node = walker.nextNode())) {
      const current = node.nodeValue;
      const hi = lookupHindi(current);
      if (hi) {
        if (!origNodeText.has(node)) origNodeText.set(node, current);
        const lead = current.match(/^\s*/)[0];
        const trail = current.match(/\s*$/)[0];
        const nextVal = lead + hi + trail;
        if (node.nodeValue !== nextVal) node.nodeValue = nextVal;
      }
    }

    if (activeLang === "hi") {
      hiObserver = new MutationObserver(() => {
        if (activeLang !== "hi") return;
        clearTimeout(hiDebounce);
        hiDebounce = setTimeout(applyHindiTranslation, 45);
      });
      hiObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
    }
  }

  function syncLangUI() {
    document.querySelectorAll(".mb-lang-opt").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-lang") === activeLang);
    });
    document.documentElement.lang = activeLang;
  }

  function setLanguage(targetLang) {
    if (!["en", "te", "hi"].includes(targetLang)) return;
    if (targetLang === "hi" && !global.MINDBRIDGE_HI) {
      alert("Hindi Pack (hindi-pack.js) is not loaded yet.");
      return;
    }
    const prevLang = activeLang;
    activeLang = targetLang;
    try { localStorage.setItem(LANG_KEY, activeLang); } catch (e) {}
    if (prevLang === "hi" && targetLang !== "hi") restoreEnglishNodes();

    if (targetLang === "te") {
      if (nativePageLang !== "te" && typeof global.toggleLanguage === "function") {
        global.toggleLanguage();
        nativePageLang = "te";
      }
    } else {
      if (nativePageLang === "te" && typeof global.toggleLanguage === "function") {
        global.toggleLanguage();
        nativePageLang = "en";
      }
    }
    if (targetLang === "hi") applyHindiTranslation();
    syncLangUI();
  }

  function getLanguage() { return activeLang; }

  // ---------------------------------------------------------------------------
  // 7. 40-MINUTE SMARTBOARD PERIOD TIMER & READ-ALOUD ACCESSIBILITY
  // ---------------------------------------------------------------------------
  let timerSec = 40 * 60;
  let timerInterval = null;

  function formatTimer(s) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function updateTimerDisplay() {
    const pill = document.getElementById("mbTimerPill");
    const txt = document.getElementById("mbTimerText");
    const btn = document.getElementById("mbTimerPlay");
    if (!pill || !txt) return;
    txt.textContent = formatTimer(timerSec);
    if (btn) btn.textContent = timerInterval ? "⏸" : "▶";
    pill.classList.toggle("running", !!timerInterval && timerSec > 600);
    pill.classList.toggle("warn", timerSec <= 600 && timerSec > 180);
    pill.classList.toggle("urgent", timerSec <= 180);
  }

  function togglePeriodTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    } else {
      if (timerSec <= 0) timerSec = 40 * 60;
      timerInterval = setInterval(() => {
        if (timerSec > 0) { timerSec--; updateTimerDisplay(); }
        else { clearInterval(timerInterval); timerInterval = null; updateTimerDisplay(); }
      }, 1000);
    }
    updateTimerDisplay();
  }

  function resetPeriodTimer() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    timerSec = 40 * 60;
    updateTimerDisplay();
  }

  let isSpeaking = false;

  function stopSpeaking() {
    if ("speechSynthesis" in global) {
      try { global.speechSynthesis.cancel(); } catch (e) {}
    }
    isSpeaking = false;
    const btn = document.getElementById("mbSpeakBtn");
    if (btn) { btn.classList.remove("speaking"); btn.textContent = "🔊 Read"; }
  }

  function collectReadableText() {
    const activeStage = document.querySelector(".stage.active");
    if (activeStage) {
      const parts = [];
      const title = activeStage.querySelector(".stage-title");
      const prompt = activeStage.querySelector(".stage-prompt");
      const activeQuote = activeStage.querySelector(".pressure-quote, .dilemma-text, .card-text, .case-prompt");
      if (title && title.innerText) parts.push(title.innerText.trim());
      if (prompt && prompt.innerText) parts.push(prompt.innerText.trim());
      if (activeQuote && activeQuote.innerText) parts.push(activeQuote.innerText.trim());
      if (parts.length) return parts.join(". ");
    }
    const heroH1 = document.querySelector("header h1");
    const heroP = document.querySelector("header p");
    return [heroH1 ? heroH1.innerText : "", heroP ? heroP.innerText : ""].filter(Boolean).join(". ");
  }

  function speakActiveStage() {
    if (!("speechSynthesis" in global)) { alert("Read Aloud is not supported by this browser."); return; }
    if (isSpeaking) { stopSpeaking(); return; }
    const text = collectReadableText();
    if (!text) return;

    try { global.speechSynthesis.cancel(); } catch (e) {}
    const utt = new SpeechSynthesisUtterance(text);
    const voiceLang = activeLang === "hi" ? "hi-IN" : (activeLang === "te" ? "te-IN" : "en-IN");
    utt.lang = voiceLang;
    utt.rate = 0.94;
    const voices = global.speechSynthesis.getVoices() || [];
    const match = voices.find(v => v.lang && v.lang.toLowerCase().startsWith(voiceLang.slice(0, 2)));
    if (match) utt.voice = match;
    utt.onend = stopSpeaking;
    utt.onerror = stopSpeaking;
    isSpeaking = true;
    const btn = document.getElementById("mbSpeakBtn");
    if (btn) { btn.classList.add("speaking"); btn.textContent = "⏹ Stop"; }
    global.speechSynthesis.speak(utt);
  }

  // ---------------------------------------------------------------------------
  // 8. PRIVATE SLIP TALLY + MATCHED ANONYMOUS CODE COLLECTOR (PRE & POST)
  // ---------------------------------------------------------------------------
  const tapSteps = { pre: 1, post: 1 };
  let isBulkDispatching = false;

  function generateAnonymousCodes(count) {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // Ambiguity-free (no 0/O/1/I)
    const set = new Set();
    const target = Math.max(5, Math.min(80, Math.floor(Number(count) || 30)));
    while (set.size < target) {
      let c = "";
      for (let i = 0; i < 4; i++) c += chars[Math.floor(Math.random() * chars.length)];
      set.add(c);
    }
    return Array.from(set);
  }

  function printAnonymousCodeSlips(codes) {
    const w = window.open("", "_blank", "width=760,height=640");
    if (!w) { alert("Please allow pop-ups to print anonymous code slips."); return; }
    w.document.write(`
      <!DOCTYPE html><html><head><title>MindBridge Anonymous Code Slips</title>
      <style>
        body{font-family:Inter,Arial,sans-serif;padding:16px;color:#000;}
        h2{margin:0 0 6px;font-size:1.1rem;}
        p{margin:0 0 12px;font-size:0.84rem;}
        .grid{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;}
        .slip{border:1.5px dashed #000;padding:10px;text-align:center;border-radius:6px;}
        .code{font-size:1.3rem;font-weight:900;letter-spacing:2px;margin:4px 0;}
        .sub{font-size:0.7rem;}
      </style></head><body>
      <h2>MindBridge Anonymous Matched-Response Code Slips (Zero Names / Zero Roll Numbers)</h2>
      <p>Cut along dashed lines. Each student keeps 1 private slip and writes their Pre (0–10) and Post (0–10) score beside their code without writing their name.</p>
      <div class="grid">${codes.map(c => `<div class="slip"><div class="sub">PRIVATE CODE</div><div class="code">${c}</div><div class="sub">Pre: ___ /10 • Post: ___ /10</div></div>`).join("")}</div>
      <script>window.print();</script></body></html>
    `);
    w.document.close();
  }

  function recordMatchedCodeScore(phase, rawCode, rawScore) {
    const code = String(rawCode || "").toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 8);
    const score = Math.round(Number(rawScore));
    if (!code || !Number.isFinite(score) || score < 0 || score > 10) return { ok: false, msg: "Enter a 2–8 char anonymous code and a 0–10 score." };

    const existing = sessionCodeMap.get(code) || { code, pre: null, post: null };
    const alreadyRecordedPhase = existing[phase] !== null;
    existing[phase] = score;
    sessionCodeMap.set(code, existing);

    // Feed score into the module's native thermometer (only on first entry for this phase to avoid double-counting)
    if (!alreadyRecordedPhase) {
      const container = document.getElementById(phase === "pre" ? "preThermo" : "postThermo");
      if (container && container.children[score]) {
        isBulkDispatching = true;
        try { container.children[score].click(); } finally { isBulkDispatching = false; }
      }
    }

    // Switch mode automatically to matched_codes when facilitator uses anonymous codes
    if (getStatMode() !== "matched_codes") setStatMode("matched_codes", false);
    refreshMatchedCodeBadges();
    return { ok: true, code, score };
  }

  function refreshMatchedCodeBadges() {
    const all = getMatchedPairsList();
    const complete = getCompleteMatchedPairs(all).length;
    ["pre", "post"].forEach(phase => {
      const el = document.getElementById(`mbCodeSummary-${phase}`);
      if (!el) return;
      const phaseCount = all.filter(x => x[phase] !== null).length;
      el.textContent = `Logged ${phase.toUpperCase()} codes: ${phaseCount} • Complete Pre+Post pairs: ${complete} (need ≥${MIN_INFERENTIAL_N} for paired inference)`;
    });
  }

  function applyBulkCounts(phase) {
    const container = document.getElementById(phase === "pre" ? "preThermo" : "postThermo");
    const grid = document.getElementById(`mbBulkGrid-${phase}`);
    if (!container || !grid) return;

    const inputs = grid.querySelectorAll("input[data-score]");
    let totalAdded = 0;
    isBulkDispatching = true;
    try {
      inputs.forEach(inp => {
        const score = Number(inp.getAttribute("data-score"));
        const count = Math.max(0, Math.min(200, Math.floor(Number(inp.value) || 0)));
        for (let k = 0; k < count; k++) {
          const col = container.children[score];
          if (col) col.click();
        }
        totalAdded += count;
        inp.value = "";
      });
    } finally {
      isBulkDispatching = false;
    }
    if (totalAdded > 0) {
      const wrap = document.getElementById(`mbBulkWrap-${phase}`);
      if (wrap) wrap.classList.remove("open");
    }
  }

  function injectBulkTally(phase) {
    const container = document.getElementById(phase === "pre" ? "preThermo" : "postThermo");
    if (!container || document.getElementById(`mbBulkBar-${phase}`)) return;

    const bar = document.createElement("div");
    bar.className = "mb-bulk-bar mb-no-print";
    bar.id = `mbBulkBar-${phase}`;

    let cellsHtml = "";
    for (let i = 0; i <= 10; i++) {
      cellsHtml += `<div class="mb-bulk-cell"><span>${i}</span><input type="number" min="0" max="200" placeholder="0" data-score="${i}" aria-label="Count for score ${i}" /></div>`;
    }

    bar.innerHTML = `
      <div class="mb-bulk-group">
        <span class="mb-bulk-label">✋ Quick Tally:</span>
        <button type="button" class="mb-step-btn active" data-step="1">+1 Tap</button>
        <button type="button" class="mb-step-btn" data-step="5">+5 Tap</button>
        <button type="button" class="mb-step-btn" data-step="10">+10 Tap</button>
      </div>
      <div class="mb-bulk-group">
        <button type="button" class="mb-step-btn" id="mbBulkToggle-${phase}">📋 Private Slip Counts</button>
        <button type="button" class="mb-step-btn" id="mbCodeToggle-${phase}">🔑 Matched Anonymous Codes</button>
      </div>
      <div class="mb-privacy-tip-line">
        🔒 <strong>Sensitive-Topic Privacy Note:</strong> For stress, POCSO, substance, or bullying ratings, avoid public hand-raising—collect folded anonymous paper slips (or private 4-char codes) and enter totals privately. Ratings are non-diagnostic classroom pulses.
      </div>
      <div class="mb-bulk-grid-wrap" id="mbBulkWrap-${phase}">
        <div class="mb-bulk-inputs" id="mbBulkGrid-${phase}">${cellsHtml}</div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <span style="font-size:0.78rem; color:#cbd5e1;">Enter total anonymous paper-slip counts for each score (0–10), then tap Apply.</span>
          <button type="button" class="mb-bulk-apply" id="mbBulkApply-${phase}">✓ Apply Anonymous Counts</button>
        </div>
      </div>
      <div class="mb-bulk-grid-wrap" id="mbCodeWrap-${phase}">
        <div class="mb-code-drawer">
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px;">
            <span style="font-size:0.8rem; color:#fde68a; font-weight:800;">🔑 Research-Grade Matched Anonymous Codes (Zero Names / Zero Roll Numbers)</span>
            <button type="button" class="mb-step-btn" id="mbPrintSlips-${phase}">🖨️ Print 30 Random Code Slips</button>
          </div>
          <div class="mb-code-row">
            <input type="text" id="mbCodeInput-${phase}" maxlength="8" placeholder="Code e.g. K4M7" aria-label="Anonymous student code" />
            <input type="number" id="mbCodeScore-${phase}" min="0" max="10" placeholder="Score (0–10)" aria-label="Score 0 to 10" />
            <button type="button" class="mb-bulk-apply" id="mbCodeAdd-${phase}">+ Add ${phase.toUpperCase()} Pair</button>
          </div>
          <div style="margin-top:7px; font-size:0.77rem; color:#cbd5e1;" id="mbCodeSummary-${phase}">
            Logged ${phase.toUpperCase()} codes: 0 • Complete Pre+Post pairs: 0 (need ≥${MIN_INFERENTIAL_N} for paired inference)
          </div>
        </div>
      </div>
    `;

    container.parentNode.insertBefore(bar, container);

    bar.querySelectorAll(".mb-step-btn[data-step]").forEach(btn => {
      btn.addEventListener("click", () => {
        tapSteps[phase] = Number(btn.getAttribute("data-step"));
        bar.querySelectorAll(".mb-step-btn[data-step]").forEach(b => b.classList.toggle("active", b === btn));
      });
    });

    document.getElementById(`mbBulkToggle-${phase}`).addEventListener("click", () => {
      document.getElementById(`mbBulkWrap-${phase}`).classList.toggle("open");
      document.getElementById(`mbCodeWrap-${phase}`).classList.remove("open");
    });

    document.getElementById(`mbCodeToggle-${phase}`).addEventListener("click", () => {
      document.getElementById(`mbCodeWrap-${phase}`).classList.toggle("open");
      document.getElementById(`mbBulkWrap-${phase}`).classList.remove("open");
    });

    document.getElementById(`mbBulkApply-${phase}`).addEventListener("click", () => applyBulkCounts(phase));
    document.getElementById(`mbPrintSlips-${phase}`).addEventListener("click", () => printAnonymousCodeSlips(generateAnonymousCodes(30)));

    const addHandler = () => {
      const cInp = document.getElementById(`mbCodeInput-${phase}`);
      const sInp = document.getElementById(`mbCodeScore-${phase}`);
      const res = recordMatchedCodeScore(phase, cInp.value, sInp.value);
      if (!res.ok) { alert(res.msg); return; }
      cInp.value = "";
      sInp.value = "";
      cInp.focus();
    };
    document.getElementById(`mbCodeAdd-${phase}`).addEventListener("click", addHandler);
    document.getElementById(`mbCodeScore-${phase}`).addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); addHandler(); } });

    container.addEventListener("click", e => {
      if (isBulkDispatching || tapSteps[phase] <= 1) return;
      const col = e.target.closest(".thermo-col");
      if (!col) return;
      const idx = Array.prototype.indexOf.call(container.children, col);
      if (idx < 0 || idx > 10) return;
      const extra = tapSteps[phase] - 1;
      setTimeout(() => {
        isBulkDispatching = true;
        try {
          for (let k = 0; k < extra; k++) {
            const c = container.children[idx];
            if (c) c.click();
          }
        } finally {
          isBulkDispatching = false;
        }
      }, 0);
    }, true);
  }

  // ---------------------------------------------------------------------------
  // 9. STATISTICAL MODE UI + STRUCTURED NON-PII LOG + LOCAL-ONLY NOTE GUARD
  // ---------------------------------------------------------------------------
  function buildStatModeBox(isLight) {
    const mode = getStatMode();
    const box = document.createElement("div");
    box.className = "mb-stat-mode-box mb-no-print" + (isLight ? " light" : "");
    box.innerHTML = `
      <div class="mb-stat-mode-info">
        <strong>📐 Data Collection &amp; Statistical Design (v${ENGINE_VERSION} Scientific Standard)</strong>
        <span>Unmatched class pulses report descriptive summaries &amp; band shifts only. Use <b>Matched Anonymous Codes</b> (n ≥ ${MIN_INFERENTIAL_N}) for paired t-test &amp; Wilcoxon inference.</span>
      </div>
      <div class="mb-stat-pills">
        <button type="button" class="mb-stat-pill ${mode === 'group_pulse' ? 'active' : ''}" data-stat-mode="group_pulse">Anonymous Group Pulse (Descriptive)</button>
        <button type="button" class="mb-stat-pill ${mode === 'matched_codes' ? 'active' : ''}" data-stat-mode="matched_codes">Matched Anonymous Codes (Paired t + Wilcoxon)</button>
      </div>
    `;
    box.querySelectorAll(".mb-stat-pill").forEach(btn => {
      btn.addEventListener("click", () => setStatMode(btn.getAttribute("data-stat-mode"), true));
    });
    return box;
  }

  function syncStatModePills() {
    const mode = getStatMode();
    document.querySelectorAll(".mb-stat-pill[data-stat-mode]").forEach(btn => {
      btn.classList.toggle("active", btn.getAttribute("data-stat-mode") === mode);
    });
  }

  function detectPotentialPII(text) {
    const s = String(text || "");
    if (!s.trim()) return [];
    const warnings = [];
    if (/(?:\+91[\s-]?)?[6-9]\d{9}\b/.test(s)) warnings.push("phone number");
    if (/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/.test(s)) warnings.push("email address");
    if (/\b(roll\s*(no|number|#)|admission\s*(no|number)|student\s*name|aadhaar|aadhar|father'?s?\s*name|mother'?s?\s*name)\b/i.test(s)) {
      warnings.push("student/family identifier keyword");
    }
    if (/\b(abused\s*by|assaulted\s*by|disclosed\s*that\s+[A-Z][a-z]+)\b/i.test(s)) {
      warnings.push("sensitive disclosure narrative — record strictly in locked physical POCSO register");
    }
    return warnings;
  }

  function renderHonestGroupPulseBanner(record) {
    const pre = cleanNumbers(record.preScores);
    const post = cleanNumbers(record.postScores);
    const gp = groupPulseSummary(pre, post, !!record.higherIsBetter);
    const mode = record.statMode || getStatMode();
    const matchedComplete = getCompleteMatchedPairs(record.matchedPairs);

    let box = document.getElementById("mbV4StatBanner");
    const kpiGrid = document.getElementById("kpiGrid");
    if (!kpiGrid) return;
    if (!box) {
      box = document.createElement("div");
      box.id = "mbV4StatBanner";
      box.className = "mb-v4-stat-banner";
      kpiGrid.parentNode.insertBefore(box, kpiGrid.nextSibling);
    }

    const lowSampleWarn = (!gp.thresholdMet)
      ? `<div class="mb-v4-warn">⚠️ <strong>Small / Incomplete Sample Notice:</strong> Pre n = ${gp.preDesc.n}, Post n = ${gp.postDesc.n}. Summaries with fewer than ${MIN_INFERENTIAL_N} pre and ${MIN_INFERENTIAL_N} post responses are informal classroom check-ins only—not school-level outcome evidence.</div>`
      : "";

    const preB = gp.preDesc.bands;
    const postB = gp.postDesc.bands;
    const bandsHtml = (gp.preDesc.n > 0) ? `
      <div class="mb-band-grid">
        <div class="mb-band-card">
          <strong>Pre-Session Distribution (n = ${gp.preDesc.n})</strong>
          <span>Mean: <b>${gp.preDesc.mean.toFixed(2)}</b> • Median: <b>${gp.preDesc.median.toFixed(1)}</b> • SD: <b>${gp.preDesc.sd.toFixed(2)}</b> • IQR: <b>${gp.preDesc.iqr.toFixed(1)}</b></span>
          <div class="mb-band-pills">
            <span>Low (0–3): ${preB.low} (${preB.lowPct.toFixed(0)}%)</span>
            <span>Moderate (4–6): ${preB.mod} (${preB.modPct.toFixed(0)}%)</span>
            <span>High (7–10): ${preB.high} (${preB.highPct.toFixed(0)}%)</span>
          </div>
        </div>
        <div class="mb-band-card">
          <strong>Post-Session Distribution (n = ${gp.postDesc.n})</strong>
          ${gp.postDesc.n > 0 ? `
            <span>Mean: <b>${gp.postDesc.mean.toFixed(2)}</b> • Median: <b>${gp.postDesc.median.toFixed(1)}</b> • SD: <b>${gp.postDesc.sd.toFixed(2)}</b> • IQR: <b>${gp.postDesc.iqr.toFixed(1)}</b></span>
            <div class="mb-band-pills">
              <span>Low (0–3): ${postB.low} (${postB.lowPct.toFixed(0)}%)</span>
              <span>Moderate (4–6): ${postB.mod} (${postB.modPct.toFixed(0)}%)</span>
              <span>High (7–10): ${postB.high} (${postB.highPct.toFixed(0)}%)</span>
            </div>
          ` : `<span>No post-session ratings recorded yet.</span>`}
        </div>
      </div>
    ` : "";

    let methodHtml = "";
    if (mode === "group_pulse") {
      const shiftTxt = Number.isFinite(gp.meanShift)
        ? `Group Mean Shift (Post − Pre): <b>${gp.meanShift >= 0 ? "+" : ""}${gp.meanShift.toFixed(2)}</b> • Group Median Shift: <b>${gp.medianShift >= 0 ? "+" : ""}${gp.medianShift.toFixed(1)}</b>`
        : "Complete both Pre and Post check-ins to view group shift.";
      methodHtml = `
        <div class="mb-v4-method-note">
          <strong>📊 Anonymous Group Pulse (Descriptive Summary Only):</strong> ${shiftTxt}.<br/>
          <em>Methodological safeguard:</em> Because individual students are not linked across Pre and Post, repeated ratings from the same batch remain correlated—so neither an independent-samples <i>t</i>-test nor individual "students improved %" is claimed. Switch to <b>Matched Anonymous Codes</b> (n ≥ ${MIN_INFERENTIAL_N}) for formal paired pre/post evaluation.
        </div>
      `;
    } else {
      const res = pairedTTest(pre, post, !!record.higherIsBetter, "matched_codes", matchedComplete);
      if (res && res.wilcoxon) {
        methodHtml = `
          <div class="mb-v4-method-note matched">
            <strong>✅ Verified Matched Anonymous Code Analysis (n = ${res.n} matched pairs):</strong><br/>
            • <strong>Paired-Samples <i>t</i>-Test:</strong> <i>t</i>(${res.df}) = ${res.t.toFixed(2)}, <i>p</i> ${formatP(res.p)}, 95% CI [${res.ciLow.toFixed(2)}, ${res.ciHigh.toFixed(2)}], Cohen's <i>d<sub>z</sub></i> = ${res.cohenD.toFixed(2)} (${res.effectLabel}).<br/>
            • <strong>Wilcoxon Signed-Rank Test (Non-Parametric):</strong> <i>W</i> = ${res.wilcoxon.w.toFixed(1)}, <i>Z</i> = ${res.wilcoxon.z.toFixed(2)}, <i>p</i> ${formatP(res.wilcoxon.p)}, Rank-Biserial <i>r</i> = ${res.wilcoxon.r.toFixed(2)} (n<sub>eff</sub> = ${res.wilcoxon.nEffective}).<br/>
            • <strong>Individual Change:</strong> ${res.improvedCount}/${res.n} (${res.improvedPct.toFixed(0)}%) matched codes shifted in the favourable direction immediately post-session. <em>Note: Reflects immediate classroom check-in only; follow-up at 2–4 weeks is required to assess lasting change.</em>
          </div>
        `;
      } else {
        methodHtml = `
          <div class="mb-v4-warn">
            🔑 <strong>Matched Anonymous Code Mode Active — Paired Inference Withheld:</strong> Found <b>${matchedComplete.length}</b> complete anonymous code pair(s) (minimum required: <b>${MIN_INFERENTIAL_N}</b>). MindBridge will never pair scores by array position. Enter matching 4-character codes in Pre &amp; Post, or switch to <b>Anonymous Group Pulse</b> for descriptive reporting.
          </div>
        `;
      }
    }

    box.innerHTML = lowSampleWarn + methodHtml + bandsHtml;
  }

  function enhanceStage6Report(record) {
    const stage6 = document.getElementById("stage-6");
    if (!stage6) return;
    const reportPaper = stage6.querySelector(".report-paper");
    if (!reportPaper) return;

    // 1. Statistical Mode Switcher right above #kpiGrid
    const kpiGrid = document.getElementById("kpiGrid");
    if (kpiGrid && !document.getElementById("mbStage6StatBox")) {
      const box = buildStatModeBox(true);
      box.id = "mbStage6StatBox";
      kpiGrid.parentNode.insertBefore(box, kpiGrid);
    }
    syncStatModePills();

    // 2. Render v4.0 Honest Group Pulse / Verified Matched Code Banner
    renderHonestGroupPulseBanner(record);

    // 3. Clean up any legacy exploratory Chi-Square text in #infTableBody
    const infBody = document.getElementById("infTableBody");
    if (infBody) {
      infBody.querySelectorAll("tr").forEach(tr => {
        const txt = tr.textContent || "";
        if (/chi-square|goodness-of-fit/i.test(txt) && /pending|not enough|—/i.test(txt)) {
          const tds = tr.querySelectorAll("td");
          if (tds.length >= 2) {
            tds[0].innerHTML = "<strong>Exploratory Category Poll</strong>";
            tds[1].textContent = "Descriptive % distribution only";
            if (tds[2]) tds[2].textContent = "—";
            if (tds[3]) tds[3].textContent = "Equal-frequency χ² intentionally omitted (no uniform baseline assumed).";
          }
        }
      });
    }

    // 4. Inject 1-Page Takeaway Poster button next to Print
    const printBtn = reportPaper.querySelector("button[onclick*='window.print']");
    if (printBtn && !document.getElementById("mbStage6PosterBtn")) {
      const pBtn = document.createElement("button");
      pBtn.type = "button";
      pBtn.id = "mbStage6PosterBtn";
      pBtn.className = "report-btn";
      pBtn.textContent = "📄 1-Page Poster";
      pBtn.addEventListener("click", () => openTakeawayPoster());
      printBtn.parentNode.appendChild(pBtn);
    }

    // 5. Structured Non-PII Session Log (Synced) + Device-Only Local Reflection (Never Synced)
    const narBox = document.getElementById("narrativeBox");
    if (narBox) {
      let notesCard = document.getElementById("mbNotesCard");
      const presetTags = [
        "Active classroom discussion",
        "Private 1-on-1 office hours announced",
        "Non-PII batch summary shared with Principal",
        "Hostel Warden briefed (general themes only)",
        "Follow-up module scheduled",
        "Private paper-slip / anonymous-code check-in used",
        "Safeguarding protocol reviewed with staff"
      ];

      if (!notesCard) {
        notesCard = document.createElement("div");
        notesCard.id = "mbNotesCard";
        notesCard.className = "mb-notes-card";
        notesCard.innerHTML = `
          <div class="mb-notes-head">
            <h4>📋 Structured Session Documentation (Non-PII • Cloud-Sync Safe)</h4>
            <span class="mb-notes-saved" id="mbNotesSaved">Auto-saved</span>
          </div>
          <div class="mb-struct-grid mb-no-print">
            <label>Session Status
              <select id="mbStructStatus">
                <option value="Completed">Completed</option>
                <option value="Partially Completed">Partially Completed</option>
                <option value="Follow-up Planned">Follow-up Planned</option>
              </select>
            </label>
            <label>Classroom Engagement
              <select id="mbStructEngage">
                <option value="High">High</option>
                <option value="Moderate" selected>Moderate</option>
                <option value="Mixed / Quiet">Mixed / Quiet</option>
              </select>
            </label>
            <label class="mb-struct-chk"><input type="checkbox" id="mbStructFollowUp" /> Batch Follow-Up Required (Yes)</label>
            <label class="mb-struct-chk"><input type="checkbox" id="mbStructReferral" /> Individual Referral Protocol Used Offline (Yes — zero details here)</label>
          </div>
          <div class="mb-tag-row mb-no-print" id="mbStructTags">
            ${presetTags.map(t => `<label class="mb-obs-chip"><input type="checkbox" value="${t}" /> <span>${t}</span></label>`).join("")}
          </div>
          <div class="mb-struct-print-summary" id="mbStructPrintView"></div>

          <div class="mb-local-note-box mb-no-print">
            <div class="mb-notes-head" style="margin-bottom:5px;">
              <strong>📝 Optional General Facilitator Reflection <span class="mb-local-only-badge">🔒 Device-Only • Never Uploaded to Cloud</span></strong>
            </div>
            <p style="font-size:0.78rem; color:#475569; margin-bottom:6px;">
              Never type student names, roll numbers, phone numbers, or safeguarding disclosures here. Record any child-protection disclosure strictly in your school's locked physical register.
            </p>
            <div class="mb-pii-warn" id="mbPiiWarn" style="display:none;"></div>
            <textarea class="mb-notes-textarea" id="mbNotesInput" placeholder="General batch reflection only (e.g., pacing notes, vocabulary adjustments for Class 6)..."></textarea>
          </div>
          <div class="mb-notes-print-view" id="mbNotesPrintView"></div>
        `;
        narBox.parentNode.insertBefore(notesCard, narBox.nextSibling);

        const readAndSaveStruct = () => {
          const tags = Array.from(notesCard.querySelectorAll("#mbStructTags input:checked")).map(i => i.value);
          const logObj = {
            sessionStatus: document.getElementById("mbStructStatus").value,
            engagementBand: document.getElementById("mbStructEngage").value,
            followUpRequired: document.getElementById("mbStructFollowUp").checked,
            referralInitiated: document.getElementById("mbStructReferral").checked,
            observationTags: tags
          };
          renderStructPrintView(logObj);
          if (lastSavedSessionId) updateSessionStructuredLog(lastSavedSessionId, logObj);
          flashSavedBadge("✓ Structured log saved");
        };

        ["mbStructStatus", "mbStructEngage", "mbStructFollowUp", "mbStructReferral"].forEach(id => {
          document.getElementById(id).addEventListener("change", readAndSaveStruct);
        });
        notesCard.querySelectorAll("#mbStructTags input").forEach(chk => {
          chk.addEventListener("change", readAndSaveStruct);
        });

        const ta = notesCard.querySelector("#mbNotesInput");
        const pv = notesCard.querySelector("#mbNotesPrintView");
        const piiBox = notesCard.querySelector("#mbPiiWarn");
        ta.addEventListener("input", () => {
          const val = ta.value;
          const warns = detectPotentialPII(val);
          if (warns.length) {
            piiBox.style.display = "block";
            piiBox.innerHTML = `⚠️ <strong>Privacy Warning:</strong> Possible ${warns.join(", ")} detected. Remove personal identifiers immediately — never store student disclosures in a browser.`;
          } else {
            piiBox.style.display = "none";
          }
          pv.textContent = val.trim();
          if (lastSavedSessionId) updateSessionNotes(lastSavedSessionId, val);
          flashSavedBadge("✓ Saved locally only");
        });
      }

      const log = (record && record.structuredLog) ? record.structuredLog : defaultStructuredLog();
      document.getElementById("mbStructStatus").value = log.sessionStatus || "Completed";
      document.getElementById("mbStructEngage").value = log.engagementBand || "Moderate";
      document.getElementById("mbStructFollowUp").checked = !!log.followUpRequired;
      document.getElementById("mbStructReferral").checked = !!log.referralInitiated;
      const tagSet = new Set(log.observationTags || []);
      notesCard.querySelectorAll("#mbStructTags input").forEach(chk => { chk.checked = tagSet.has(chk.value); });
      renderStructPrintView(log);

      const ta = notesCard.querySelector("#mbNotesInput");
      const pv = notesCard.querySelector("#mbNotesPrintView");
      const localTxt = (record && (record.localOnlyNote || record.notes)) || "";
      ta.value = localTxt;
      pv.textContent = localTxt.trim();
    }
  }

  function renderStructPrintView(log) {
    const el = document.getElementById("mbStructPrintView");
    if (!el || !log) return;
    el.innerHTML = `<strong>Status:</strong> ${log.sessionStatus} • <strong>Engagement:</strong> ${log.engagementBand} • <strong>Batch Follow-Up:</strong> ${log.followUpRequired ? "Yes" : "No"} • <strong>Offline Referral Protocol Used:</strong> ${log.referralInitiated ? "Yes" : "No"}${log.observationTags && log.observationTags.length ? `<br/><strong>Observations:</strong> ${log.observationTags.join(" • ")}` : ""}`;
  }

  function flashSavedBadge(txt) {
    const sv = document.getElementById("mbNotesSaved");
    if (!sv) return;
    sv.textContent = txt;
    setTimeout(() => { sv.textContent = "Auto-saved"; }, 1600);
  }

  // ---------------------------------------------------------------------------
  // 10. PRINTABLE 1-PAGE B&W A4 STUDENT TAKEAWAY POSTERS (SAFEGUARDING VERIFIED)
  // ---------------------------------------------------------------------------
  const DEFAULT_POSTERS = {
    "01_stress_lab": {
      title_en: "STRESS & ANGER RESET — STUDENT TAKEAWAY CARD",
      title_hi: "तनाव और गुस्सा नियंत्रण — छात्र मार्गदर्शिका",
      title_te: "ఒత్తిడి & కోపం నియంత్రణ — విద్యార్థి మార్గదర్శిని",
      sec1_title: "1. Spot Body Warning Signals & Pick Your Reset Tool",
      points_en: [
        "Notice tight shoulders, fast heartbeat, racing thoughts, or clenched fists early before reacting.",
        "Sort worries calmly: invest effort in 'In My Control' (study plan, sleep, asking help); release 'Out of My Control' (rumours, paper difficulty).",
        "Two Optional Calm Tools: (A) 4–4–6 Slow Breathing, OR (B) 5–4–3–2–1 Sensory Grounding (name 5 things you see, 4 you feel, 3 you hear) if breath-holding feels uncomfortable."
      ],
      points_hi: [
        "प्रतिक्रिया देने से पहले कंधों की जकड़न, तेज़ धड़कन या बेचैनी के संकेत पहचानें।",
        "अपनी ऊर्जा केवल 'मेरे नियंत्रण में' (पढ़ाई, नींद, मदद माँगना) पर लगाएँ।",
        "दो वैकल्पिक शांत उपाय: (A) 4–4–6 धीमी साँस, या (B) 5–4–3–2–1 ग्राउंडिंग (यदि साँस रोकना असहज लगे)।"
      ],
      points_te: [
        "కోపం లేదా ఒత్తిడి పెరిగే ముందే గుండె వేగం, భుజాల బిగుతును గుర్తించండి.",
        "మీ నియంత్రణలో ఉన్న చదువు, నిద్ర, సహాయం అడగడంపైనే దృష్టి పెట్టండి.",
        "రెండు ప్రశాంత మార్గాలు: (A) 4–4–6 నెమ్మది శ్వాస, లేదా (B) 5–4–3–2–1 గ్రౌండింగ్ (శ్వాస ఆపడం అసౌకర్యంగా ఉంటే)."
      ],
      tool_en: "10-Second Pause Rule: Drop your shoulders, unclench your jaw, drink water, and choose your response calmly.",
      helplines: "School Counsellor • Tele-MANAS: 14416 (24×7 Free) • Childline India: 1098"
    },
    "02_pocso_shield": {
      title_en: "PERSONAL SAFETY SHIELD (POCSO ACT 2012) — STUDENT POSTER",
      title_hi: "व्यक्तिगत सुरक्षा कवच (POCSO 2012) — छात्र पोस्टर",
      title_te: "వ్యక్తిగత భద్రతా కవచం (POCSO 2012) — విద్యార్థి పోస్టర్",
      sec1_title: "Protective Options (NO – GO – TELL) & Zero-Blame Rule",
      points_en: [
        "NO: Your body belongs to you. You have the right to say a firm 'NO' to anyone—stranger, senior, or known adult—when safe to do so.",
        "GO: Leave closed rooms, isolated spaces, or unsafe chats whenever possible and move near trusted adults or peers.",
        "TELL: Unsafe secrets make you feel scared or pressured. Tell your Counsellor, Principal, Warden, Parent, Police/SJPU, or call Childline 1098.",
        "ZERO-BLAME RULE: No child is ever responsible for preventing abuse. If you froze, felt scared, complied, or could not tell right away, it is STILL 100% NEVER your fault."
      ],
      points_hi: [
        "NO / GO / TELL: सुरक्षित होने पर दृढ़ता से 'नहीं' कहें, सुरक्षित जगह जाएँ और विश्वसनीय बड़े, पुलिस/SJPU या 1098 को बताएँ।",
        "शून्य-दोष नियम: किसी भी बच्चे की जिम्मेदारी दुर्व्यवहार रोकना नहीं है। यदि आप डर के कारण कुछ कह या भाग नहीं पाए, तब भी आपकी कभी कोई गलती नहीं होती।"
      ],
      points_te: [
        "NO / GO / TELL: సాధ్యమైనప్పుడు గట్టిగా 'వద్దు' చెప్పండి, సురక్షిత ప్రదేశానికి వెళ్లండి, పెద్దలకు / SJPU పోలీసులకు / 1098 కు చెప్పండి.",
        "నిర్దోషిత్వ నియమం: భయం వల్ల మీరు 'వద్దు' చెప్పలేకపోయినా లేదా అక్కడి నుండి వెళ్లలేకపోయినా, అది ఎప్పుడూ మీ తప్పు కాదు."
      ],
      tool_en: "Legal Note (POCSO Act, 2012 Sec. 19): Statutory mandatory reporting goes to the Special Juvenile Police Unit (SJPU) or local police, alongside school child-protection support and Childline 1098.",
      helplines: "Police / Emergency: 112 • Childline India: 1098 (24×7 Free) • Online CSAM/Exploitation: SJPU/Police & cybercrime.gov.in • School Counsellor"
    },
    "03_hostel_resilience": {
      title_en: "ROOTED & READY — HOSTEL COMFORT & BELONGING GUIDE",
      title_hi: "हॉस्टल जीवन और आत्मविश्वास — छात्र मार्गदर्शिका",
      title_te: "హాస్టల్ జీవితం & ఆత్మవిశ్వాసం — విద్యార్థి మార్గదర్శిని",
      sec1_title: "3 Daily Anchors & Campus Support Channels",
      points_en: [
        "1. Connection Anchor: Join evening play or walk with at least 1 supportive buddy daily—isolation makes homesickness heavier.",
        "2. Rhythm Anchor (5-Min Night Prep): Set uniform, books, and bottle before sleep for a calm morning.",
        "3. Trusted-Adult & Home-Bridge Anchor: Note weekly wins for parent phone day, and tell the Warden, Nurse, or Counsellor early if you feel unsafe, lonely, or unwell."
      ],
      points_hi: [
        "1. जुड़ाव आधार: रोज़ शाम किसी मित्र के साथ खेलें या बात करें—अकेले न बैठें।",
        "2. दिनचर्या आधार: सोने से पहले यूनिफ़ॉर्म और किताबें तैयार रखें।",
        "3. सुरक्षित सहायता: अस्वस्थ, उदास या असुरक्षित महसूस करने पर तुरंत वार्डन, नर्स या काउंसलर को बताएँ।"
      ],
      points_te: [
        "1. స్నేహ ఆధారం: రోజూ సాయంత్రం ఆటల్లో పాల్గొని మంచి స్నేహితులతో మాట్లాడండి.",
        "2. రాత్రి సన్నద్ధత: యూనిఫాం, పుస్తకాలు రాత్రే సిద్ధం చేసుకుంటే ఉదయం ప్రశాంతంగా ఉంటుంది.",
        "3. సురక్షిత మద్దతు: ఒంటరిగా, అనారోగ్యంగా లేదా అసౌకర్యంగా అనిపిస్తే వెంటనే వార్డెన్ లేదా కౌన్సెలర్‌కు చెప్పండి."
      ],
      tool_en: "Homesickness, loneliness, and safety concerns are different—asking an adult for support early is a strength.",
      helplines: "Hostel Warden • School Counsellor • Tele-MANAS: 14416 • Childline: 1098"
    },
    "04_focus_boundaries_trust": {
      title_en: "FOCUS, SELF-CONTROL & FRIENDSHIP BOUNDARIES — STUDENT CARD",
      title_hi: "एकाग्रता, आत्म-नियंत्रण और दोस्ती की सीमाएँ — छात्र कार्ड",
      title_te: "ఏకాగ్రత, ఆత్మ నియంత్రణ & స్నేహ హద్దులు — విద్యార్థి కార్డ్",
      sec1_title: "3 DBT-Informed Practical Tools for Classroom & Hostel Life",
      points_en: [
        "Thought Parking Lot (Focus): Keep a small box in your rough copy—park stray thoughts in 2 words and return immediately to the lesson.",
        "Zoom Out 2 Years (Attraction): Attraction is a normal feeling; action is your choice. Protect your goals and dignity with calm boundaries.",
        "Circles of Trust (Friendship Conflict): Wait 24 hours before reacting—reset trust boundaries calmly without revenge or rumours."
      ],
      points_hi: [
        "थॉट पार्किंग लॉट: भटकाने वाले विचार को रफ़ कॉपी के कोने में 2 शब्दों में लिखकर तुरंत पाठ पर लौटें।",
        "2 साल आगे सोचें: आकर्षण सामान्य है, पर निर्णय आपका है—अपने लक्ष्य और आत्म-सम्मान की रक्षा करें।",
        "विश्वास के घेरे: दोस्ती में ठेस लगे तो 24 घंटे रुककर शांति से सीमा तय करें।"
      ],
      points_te: [
        "థాట్ పార్కింగ్ లాట్: దృష్టి మళ్లించే ఆలోచనను రఫ్ బుక్ మూలలో రాసి వెంటనే పాఠంపై దృష్టి పెట్టండి.",
        "2 ఏళ్ల ముందు చూపు: ఆకర్షణ సహజం, కానీ నిర్ణయం మీ చేతిలో ఉంది.",
        "నమ్మక వలయాలు: స్నేహితులతో మనస్పర్థ వస్తే 24 గంటలు ఆగి ప్రశాంతంగా సరిహద్దు ఏర్పరచుకోండి."
      ],
      tool_en: "Active Micro-Anchor: Underline 1 keyword every 10 minutes in class to keep attention active.",
      helplines: "School Counsellor • Tele-MANAS: 14416 (24×7 Free) • Childline: 1098"
    },
    "05_peer_pressure_refusal": {
      title_en: "PEER PRESSURE & SUBSTANCE REFUSAL — R.E.A.L. POSTER",
      title_hi: "साथियों का दबाव और नशा निषेध — R.E.A.L. पोस्टर",
      title_te: "స్నేహితుల ఒత్తిడి & వ్యసనాల నివారణ — R.E.A.L. పోస్టర్",
      sec1_title: "National Survey Context (GYTS-4 India, 2019, Ages 13–15) & R.E.A.L. Skills",
      points_en: [
        "R — Refuse: Calm, direct 'No thanks, I don't use tobacco/substances.'",
        "E — Explain: Brief personal reason — 'I protect my sports stamina and focus.'",
        "A — Avoid: Skip risky stalls/hangouts before pressure begins.",
        "L — Leave: Walk away immediately toward class, playground, or home."
      ],
      points_hi: [
        "R — Refuse: सीधा और शांत 'नहीं धन्यवाद, मैं यह नहीं लेता।'",
        "E — Explain: छोटा कारण — 'मैं अपनी सेहत और पढ़ाई पर ध्यान दे रहा हूँ।'",
        "A — Avoid / L — Leave: जोखिम वाली जगहों से पहले ही दूर रहें या तुरंत सुरक्षित जगह निकल जाएँ।"
      ],
      points_te: [
        "R — Refuse: ప్రశాంతంగా 'వద్దు, నేను ఇవి ముట్టుకోను' అని చెప్పండి.",
        "E — Explain: 'నేను ఆటలు & పరీక్షల కోసం ఆరోగ్యం కాపాడుకుంటున్నాను' అని చెప్పండి.",
        "A — Avoid / L — Leave: ప్రమాదకర దుకాణాలు/గుంపులకు దూరంగా ఉండి వెంటనే వెళ్లిపోండి."
      ],
      tool_en: "Indian Laws: COTPA Sec. 6 (100-yard school ban) • PECA 2019 (E-cigarette ban) • JJ Act Sec. 77 (strict penalty for supplying minors).",
      helplines: "NMBA De-addiction: 14446 • Tobacco Quitline: 1800-11-2356 • NCB MANAS: 1933 • Tele-MANAS: 14416"
    },
    "06_digital_wellbeing": {
      title_en: "DIGITAL WELLBEING, SLEEP & CYBER SAFETY — GOLDEN RULES",
      title_hi: "डिजिटल संतुलन, नींद और साइबर सुरक्षा — सुनहरे नियम",
      title_te: "డిజిటల్ శ్రేయస్సు, నిద్ర & సైబర్ భద్రత — బంగారు నియమాలు",
      sec1_title: "Age-Specific Sleep (AASM), Phone Nudges & Accurate Cyber Reporting",
      points_en: [
        "Protect Age-Specific Sleep (AASM Consensus): Ages 6–12 need 9–12 hours/night; Ages 13–18 need 8–10 hours/night. Charge phones away from the bed.",
        "Smart Phone Nudges: Mute non-essential alerts, move social/game apps off home screen, try Grayscale (B&W), and follow 20–20–20 eye breaks.",
        "Cyberbullying / Online Harassment: Do NOT retaliate or delete — preserve screenshots, block, tell a Trusted Adult & School Safeguarding Lead, and report at cybercrime.gov.in.",
        "Financial Cyber Fraud (UPI / OTP / Scams): Call 1930 immediately and report at cybercrime.gov.in. For online child exploitation/grooming, report to SJPU/Local Police + Childline 1098."
      ],
      points_hi: [
        "उम्र के अनुसार नींद (AASM): 6–12 वर्ष के लिए 9–12 घंटे; 13–18 वर्ष के लिए 8–10 घंटे। रात में फ़ोन बिस्तर से दूर चार्ज करें।",
        "साइबर बुलिंग / उत्पीड़न: बदला न लें—स्क्रीनशॉट सुरक्षित रखें, ब्लॉक करें, बड़ों/विद्यालय को बताएँ और cybercrime.gov.in पर रिपोर्ट करें।",
        "वित्तीय साइबर ठगी (UPI/OTP): तुरंत 1930 पर कॉल करें। ऑनलाइन बाल शोषण के लिए SJPU/पुलिस व 1098 पर रिपोर्ट करें।"
      ],
      points_te: [
        "వయస్సు ప్రకారం నిద్ర (AASM): 6–12 ఏళ్లకు 9–12 గంటలు; 13–18 ఏళ్లకు 8–10 గంటలు. రాత్రి ఫోన్ మంచానికి దూరంగా ఛార్జ్ చేయండి.",
        "సైబర్ వేధింపులు: స్క్రీన్‌షాట్ భద్రపరిచి, పెద్దలకు/పాఠశాలకు చెప్పి cybercrime.gov.in లో ఫిర్యాదు చేయండి.",
        "ఆర్థిక సైబర్ మోసం (UPI/OTP): వెంటనే 1930 కు కాల్ చేయండి. ఆన్‌లైన్ పిల్లల భద్రతా ఉల్లంఘనలకు SJPU/పోలీస్ & 1098 కు చెప్పండి."
      ],
      tool_en: "Study Rule: Keep phones silent & out of sight during study hour; write doubts on rough paper to look up afterward.",
      helplines: "Cybercrime Portal: cybercrime.gov.in • Financial Fraud ONLY: 1930 • Childline: 1098 • Emergency: 112 • Tele-MANAS: 14416"
    },
    "07_exam_readiness_memory": {
      title_en: "EXAM READINESS & MEMORY SKILLS — BOARD EXAM TOOLKIT",
      title_hi: "परीक्षा की तैयारी और स्मरण कौशल — बोर्ड परीक्षा टूलकिट",
      title_te: "పరీక్షల సన్నద్ధత & జ్ఞాపకశక్తి — బోర్డు పరీక్షా మార్గదర్శిని",
      sec1_title: "3 Research-Backed Memory & Exam-Hall Tools",
      points_en: [
        "1. Blank-Sheet Active Recall: Read 2 pages, close the book, and recall 3 key points from memory — then check only what you missed.",
        "2. 1–3–7 Spaced Revision: Revisit tough chapters across Days 1, 3, and 7 and mix 2 subjects per evening instead of all-night cramming.",
        "3. Pre-Exam Worry Dump + Arousal Reframe: Write fears on rough paper for 10 mins before the exam; view a fast heartbeat as alert focus fuel."
      ],
      points_hi: [
        "1. ब्लैंक-शीट एक्टिव रिकॉल: 2 पेज पढ़कर किताब बंद करें और याद से 3 मुख्य बिंदु लिखें।",
        "2. 1–3–7 स्पेस्ड रिवीजन: दिन 1, 3 और 7 पर दोहराएँ; परीक्षा से पहले पूरी नींद लें।",
        "3. 10-मिनट वरी डंप: चिंताएँ रफ़ कागज़ पर लिखकर अलग रखें और तेज़ धड़कन को सतर्क ऊर्जा मानें।"
      ],
      points_te: [
        "1. బ్లాంక్-షీట్ రీకాల్: 2 పేజీలు చదివాక పుస్తకం మూసి 3 ముఖ్య పాయింట్లు రాయండి.",
        "2. 1–3–7 స్పేస్డ్ రివిజన్: 1, 3, 7 రోజుల్లో రివిజన్ చేసి పరీక్ష ముందు రాత్రి తగినంత నిద్రపోండి.",
        "3. 10 నిమిషాల వరీ డంప్: భయాలను పేపర్‌పై రాసి పక్కన పెట్టండి."
      ],
      tool_en: "Exam-Hall Rule: If you blank out on Q1, circle it, answer 2 familiar questions first, and write Given + Formula for step marks.",
      helplines: "NCERT Manodarpan: 8448440632 • CBSE Exam Helpline: 1800-11-8004 • Tele-MANAS: 14416"
    },
    "08_strengths_career_exploration": {
      title_en: "STRENGTHS & CAREER EXPLORATION — STUDENT ROADMAP",
      title_hi: "प्रतिभा पहचान और करियर मार्गदर्शन — छात्र रोडमैप",
      title_te: "ప్రతిభ గుర్తింపు & కెరీర్ మార్గదర్శనం — విద్యార్థి మార్గదర్శిని",
      sec1_title: "Exploration Guide (Not a Diagnostic Aptitude Verdict)",
      points_en: [
        "Explore wide pathways: academic, technical (Polytechnic/ITI), creative, defence, civil services, healthcare, and entrepreneurship.",
        "Combine 4 inputs: Interests (RIASEC), Work Values, Subject Strengths, and Real Family/Scholarship Context (never a single classroom poll alone).",
        "NCERT Tamanna (tamanna.ncert.gov.in): Free Govt. e-Aptitude test specifically designed for Classes 9–10 as an exploratory guide (no pass/fail)."
      ],
      points_hi: [
        "केवल 2 डिग्रियों से आगे बढ़कर पॉलिटेक्निक, ITI, CUET, NDA, नर्सिंग, डिज़ाइन, कानून व सिविल सेवा जैसे अवसर देखें।",
        "रुचि (RIASEC), मूल्य, विषय क्षमता और परिवार/छात्रवृत्ति की वास्तविक जानकारी मिलाकर प्लान A + प्लान B बनाएँ।",
        "NCERT तमन्ना (tamanna.ncert.gov.in): विशेष रूप से कक्षा 9–10 के लिए मुफ़्त मार्गदर्शक टेस्ट (कोई पास/फेल नहीं)।"
      ],
      points_te: [
        "పాలిటెక్నిక్, ITI, CUET, NDA, నర్సింగ్, డిజైన్, లా & సివిల్స్ వంటి అనేక మార్గాలను అన్వేషించండి.",
        "ఆసక్తులు (RIASEC), విలువలు, సబ్జెక్ట్ బలాలు & కుటుంబ పరిస్థితులను కలిపి ప్లాన్ A + ప్లాన్ B సిద్ధం చేసుకోండి.",
        "NCERT Tamanna (tamanna.ncert.gov.in): 9–10 తరగతుల విద్యార్థుల కోసం ప్రత్యేక ఉచిత మార్గదర్శక పరీక్ష."
      ],
      tool_en: "Official Free Portals: tamanna.ncert.gov.in (Classes 9–10) • ncs.gov.in • scholarships.gov.in (NSP).",
      helplines: "School Counsellor • NCERT Tamanna (Classes 9–10) • National Career Service: ncs.gov.in"
    },
    "09_antibullying_upstander": {
      title_en: "SAFE CAMPUS & NON-VIOLENT 4D UPSTANDER — STUDENT POSTER",
      title_hi: "सुरक्षित विद्यालय और अहिंसक 4D अपस्टैंडर — छात्र पोस्टर",
      title_te: "సురక్షిత పాఠశాల & అహింసాయుత 4D Upstander — విద్యార్థి పోస్టర్",
      sec1_title: "Safe Upstander Options & School Responsibility (CBSE Acad.-17/2015)",
      points_en: [
        "3 Signals of Bullying: Intentional Hurt + Repeated Pattern + Power Imbalance (never 'just joking').",
        "4 Safe Non-Violent Options: (1) Direct ONLY if safe, (2) Distract, (3) Delegate privately to Teacher/Counsellor/Warden, (4) Delay & Comfort afterward.",
        "SAFETY FIRST: No student is ever expected to confront an aggressor or risk physical harm. Seeking adult help is equally brave, and the school retains full responsibility for stopping bullying."
      ],
      points_hi: [
        "बुलिंग के 3 संकेत: जानबूझकर दुख देना + बार-बार होना + शक्ति असंतुलन।",
        "4 अहिंसक विकल्प: सुरक्षित होने पर Direct, Distract, बड़ों को गोपनीय सूचना (Delegate), या बाद में साथी को सहारा (Delay)।",
        "सुरक्षा सर्वोपरि: किसी छात्र से खुद को खतरे में डालकर भिड़ने की अपेक्षा नहीं है—बुलिंग रोकना विद्यालय की पूरी जिम्मेदारी है।"
      ],
      points_te: [
        "వేధింపు 3 సంకేతాలు: ఉద్దేశపూర్వక బాధ + పదేపదే చేయడం + బలప్రదర్శన.",
        "4 అహింసాయుత మార్గాలు: సురక్షితమైతే Direct, Distract, పెద్దలకు గోప్యంగా చెప్పడం (Delegate), లేదా స్నేహితుడికి తోడుగా నిలబడటం (Delay).",
        "భద్రత ముఖ్యం: ఏ విద్యార్థి తనను తాను ప్రమాదంలో పెట్టుకుని ఎవరితోనూ గొడవపడకూడదు—వేధింపులు ఆపడం పాఠశాల బాధ్యత."
      ],
      tool_en: "Reporting protects classmates from harm (it is NOT snitching). For cyberbullying, preserve screenshots and report to a trusted adult & cybercrime.gov.in.",
      helplines: "School Anti-Bullying Committee / Counsellor • Childline: 1098 • Cybercrime Portal: cybercrime.gov.in • Tele-MANAS: 14416"
    }
  };

  let posterLangMode = "en_hi";

  function renderPosterSheet() {
    const modId = detectModuleId();
    const custom = (global.MINDBRIDGE_POSTERS && global.MINDBRIDGE_POSTERS[modId]) || null;
    const p = custom || DEFAULT_POSTERS[modId] || DEFAULT_POSTERS["01_stress_lab"];

    const schoolEl = document.getElementById("schoolName");
    const gradeEl = document.getElementById("classGrade");
    const facEl = document.getElementById("facilitatorName");
    const school = (schoolEl && schoolEl.value.trim()) ? schoolEl.value.trim() : "School Wellbeing Session";
    const grade = gradeEl ? gradeEl.value : "Classes 6–12";
    const fac = (facEl && facEl.value.trim()) ? facEl.value.trim() : "School Counsellor / Facilitator";
    const dateStr = new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

    const subTitle = posterLangMode === "en_hi" ? p.title_hi : (posterLangMode === "en_te" ? p.title_te : "");
    const secondPoints = posterLangMode === "en_hi" ? p.points_hi : (posterLangMode === "en_te" ? p.points_te : null);
    const secondHeading = posterLangMode === "en_hi" ? "मुख्य बिंदु (हिन्दी सारांश)" : "ముఖ్య అంశాలు (తెలుగు సారాంశం)";

    const sheet = document.getElementById("mbPosterSheet");
    if (!sheet) return;
    sheet.innerHTML = `
      <div class="mb-poster-border">
        <div class="mb-poster-top">
          <div>
            <h2>${p.title_en}</h2>
            ${subTitle ? `<p style="font-weight:800; font-size:0.96rem;">${subTitle}</p>` : ""}
            <p>${school} • ${grade} • Date: ${dateStr}</p>
          </div>
          <div class="mb-poster-badge">Notice Board Copy</div>
        </div>
        <div class="mb-poster-section">
          <h3>${p.sec1_title}</h3>
          <ul class="mb-poster-list">${p.points_en.map(x => `<li>${x}</li>`).join("")}</ul>
        </div>
        ${secondPoints ? `
          <div class="mb-poster-section">
            <h3>${secondHeading}</h3>
            <ul class="mb-poster-list">${secondPoints.map(x => `<li>${x}</li>`).join("")}</ul>
          </div>
        ` : ""}
        <div class="mb-poster-section">
          <h3>Key Action / Safeguarding Note</h3>
          <p style="font-size:0.92rem; font-weight:700;">${p.tool_en}</p>
        </div>
        <div class="mb-poster-helplines">SUPPORT &amp; REPORTING: ${p.helplines}</div>
        <div class="mb-poster-foot">
          <span><strong>Facilitator:</strong> ${fac}</span>
          <span><strong>MindBridge Lab v${ENGINE_VERSION}</strong> • Tier-1 School Psychoeducation</span>
        </div>
      </div>
    `;
  }

  function ensurePosterModal() {
    if (document.getElementById("mbPosterOverlay")) return;
    const ov = document.createElement("div");
    ov.id = "mbPosterOverlay";
    ov.className = "mb-poster-overlay";
    ov.innerHTML = `
      <div class="mb-poster-dialog" role="dialog" aria-modal="true" aria-label="1-Page Student Takeaway Poster">
        <div class="mb-poster-controls mb-no-print">
          <strong style="font-size:0.94rem;">🖨️ 1-Page B&amp;W Student Takeaway Poster (A4 Ready)</strong>
          <div style="display:flex; gap:7px; flex-wrap:wrap; align-items:center;">
            <button type="button" class="mb-step-btn active" data-plang="en_hi">EN + हिन्दी</button>
            <button type="button" class="mb-step-btn" data-plang="en_te">EN + తెలుగు</button>
            <button type="button" class="mb-step-btn" data-plang="en">EN Only</button>
            <button type="button" class="mb-poster-btn" id="mbPosterPrintNow">🖨️ Print B&amp;W Poster</button>
            <button type="button" class="mb-step-btn" id="mbPosterClose">✕ Close</button>
          </div>
        </div>
        <div class="mb-poster-sheet" id="mbPosterSheet"></div>
      </div>
    `;
    document.body.appendChild(ov);

    ov.querySelectorAll("[data-plang]").forEach(btn => {
      btn.addEventListener("click", () => {
        posterLangMode = btn.getAttribute("data-plang");
        ov.querySelectorAll("[data-plang]").forEach(b => b.classList.toggle("active", b === btn));
        renderPosterSheet();
      });
    });
    document.getElementById("mbPosterClose").addEventListener("click", () => ov.classList.remove("open"));
    ov.addEventListener("click", e => { if (e.target === ov) ov.classList.remove("open"); });
    document.getElementById("mbPosterPrintNow").addEventListener("click", printTakeawayPoster);
  }

  function openTakeawayPoster() {
    ensurePosterModal();
    posterLangMode = activeLang === "te" ? "en_te" : "en_hi";
    document.querySelectorAll("#mbPosterOverlay [data-plang]").forEach(b => {
      b.classList.toggle("active", b.getAttribute("data-plang") === posterLangMode);
    });
    renderPosterSheet();
    document.getElementById("mbPosterOverlay").classList.add("open");
  }

  function printTakeawayPoster() {
    document.body.classList.add("mb-printing-poster");
    const cleanup = () => {
      document.body.classList.remove("mb-printing-poster");
      global.removeEventListener("afterprint", cleanup);
    };
    global.addEventListener("afterprint", cleanup);
    setTimeout(() => { global.print(); setTimeout(cleanup, 1200); }, 80);
  }

  // ---------------------------------------------------------------------------
  // 11. UNIFIED CRISIS & POCSO SOP + SMARTBOARD PIN LOCK + ACCESSIBILITY
  // ---------------------------------------------------------------------------
  let fontScalePct = 100;
  let idleCurtainTimer = null;

  function applyFontScale(pct) {
    fontScalePct = Math.max(90, Math.min(125, Math.round(pct)));
    document.documentElement.style.fontSize = fontScalePct + "%";
    try { localStorage.setItem(FONT_SCALE_KEY, String(fontScalePct)); } catch (e) {}
  }

  function stepFontScale(delta) { applyFontScale(fontScalePct + delta); }

  function setHighContrast(on) {
    document.documentElement.classList.toggle("mb-high-contrast", !!on);
    const btn = document.getElementById("mbContrastBtn");
    if (btn) btn.classList.toggle("active", !!on);
    try { localStorage.setItem(CONTRAST_KEY, on ? "1" : "0"); } catch (e) {}
  }

  function toggleHighContrast() {
    setHighContrast(!document.documentElement.classList.contains("mb-high-contrast"));
  }

  function ensurePrivacyCurtain() {
    if (document.getElementById("mbPrivacyCurtain")) return;
    const ov = document.createElement("div");
    ov.id = "mbPrivacyCurtain";
    ov.className = "mb-curtain-overlay mb-no-print";
    ov.setAttribute("role", "dialog");
    ov.setAttribute("aria-modal", "true");
    ov.setAttribute("aria-label", "Privacy Curtain Active");
    ov.innerHTML = `
      <div class="mb-curtain-card">
        <div class="mb-curtain-orb">M</div>
        <h2>MindBridge Counselling Lab</h2>
        <p>Screen paused to protect classroom and batch privacy. Take one slow, steady breath together.</p>
        <span class="mb-curtain-hint">Tap anywhere or press Esc / B to resume</span>
      </div>
    `;
    ov.addEventListener("click", () => ov.classList.remove("open"));
    document.body.appendChild(ov);
  }

  function togglePrivacyCurtain() {
    ensurePrivacyCurtain();
    const ov = document.getElementById("mbPrivacyCurtain");
    if (ov) ov.classList.toggle("open");
  }

  // Lightweight 4-Digit Shared Smartboard PIN Lock (protects dashboard.html & Stage 6)
  function hashPinSync(pinStr) {
    // Simple salted FNV-1a 64-bit hex digest (offline & instant even on file://)
    const s = "MBv4::" + String(pinStr || "");
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    for (let i = 0; i < s.length; i++) {
      const c = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 0x01000193);
      h2 = Math.imul(h2 ^ (c + i), 0x85ebca6b);
    }
    return ((h1 >>> 0).toString(16).padStart(8, "0")) + ((h2 >>> 0).toString(16).padStart(8, "0"));
  }

  function hasSmartboardPin() {
    try { return !!localStorage.getItem(PIN_HASH_KEY); } catch (e) { return false; }
  }

  function isPinUnlockedThisSession() {
    try { return sessionStorage.getItem("mb_pin_unlocked_v4") === "1"; } catch (e) { return false; }
  }

  function openPinModal(mode) {
    let ov = document.getElementById("mbPinModal");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "mbPinModal";
      ov.className = "mb-modal-overlay mb-no-print";
      ov.innerHTML = `
        <div class="mb-modal-box" style="max-width:420px;" role="dialog" aria-modal="true" aria-label="Counsellor Smartboard PIN">
          <div class="mb-modal-head">
            <h3 id="mbPinTitle">🔒 Counsellor Smartboard PIN</h3>
            <button type="button" class="mb-modal-close" id="mbPinClose">✕</button>
          </div>
          <div class="mb-modal-body" id="mbPinBody"></div>
        </div>
      `;
      document.body.appendChild(ov);
    }

    const title = document.getElementById("mbPinTitle");
    const closeBtn = document.getElementById("mbPinClose");
    const body = document.getElementById("mbPinBody");
    const lockedGate = mode === "unlock";
    closeBtn.style.display = lockedGate ? "none" : "inline-block";
    closeBtn.onclick = () => ov.classList.remove("open");

    if (lockedGate) {
      title.textContent = "🔒 Enter 4-Digit Counsellor PIN";
      body.innerHTML = `
        <p style="font-size:0.86rem; margin-bottom:10px;">Session Records are protected by a shared-smartboard PIN so students or unauthorised users cannot open saved batch data.</p>
        <div class="mb-cloud-status" id="mbPinErr"></div>
        <form id="mbPinUnlockForm" style="display:flex; gap:8px;">
          <input type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" id="mbPinInput" placeholder="4-digit PIN" required style="flex:1; padding:10px 12px; border:1.5px solid #cbd5e1; border-radius:10px; font-size:1.1rem; letter-spacing:4px; text-align:center;" />
          <button type="submit" class="mb-cloud-primary">Unlock</button>
        </form>
        <div style="margin-top:12px; display:flex; justify-content:space-between; align-items:center;">
          <a href="${getAssetPrefix()}index.html" style="font-size:0.82rem; color:#0284c7; font-weight:700;">← Back to Modules</a>
          <button type="button" class="mb-cloud-link" id="mbPinResetWipe">Forgot PIN? Wipe Local Vault</button>
        </div>
      `;
      document.getElementById("mbPinUnlockForm").addEventListener("submit", e => {
        e.preventDefault();
        const val = (document.getElementById("mbPinInput").value || "").trim();
        if (hashPinSync(val) === localStorage.getItem(PIN_HASH_KEY)) {
          try { sessionStorage.setItem("mb_pin_unlocked_v4", "1"); } catch (err) {}
          ov.classList.remove("open");
        } else {
          const err = document.getElementById("mbPinErr");
          err.className = "mb-cloud-status show error";
          err.textContent = "Incorrect 4-digit PIN.";
        }
      });
      document.getElementById("mbPinResetWipe").addEventListener("click", () => {
        if (confirm("Resetting a forgotten PIN wipes local browser sessions on this device (your cloud-synced sessions stay safe in Firebase). Continue?")) {
          localStorage.removeItem(PIN_HASH_KEY);
          clearVault();
          location.reload();
        }
      });
    } else {
      const enabled = hasSmartboardPin();
      const idleMin = Number(localStorage.getItem(IDLE_CURTAIN_KEY) || "10");
      title.textContent = "🔒 Smartboard PIN & Auto-Lock Settings";
      body.innerHTML = `
        <p style="font-size:0.86rem; margin-bottom:10px;">Protect <b>Session Records (dashboard.html)</b> on shared school computers with a 4-digit Counsellor PIN and automatic idle Privacy Curtain.</p>
        <div class="mb-cloud-status" id="mbPinMsg"></div>
        <form id="mbPinSetForm" style="display:flex; flex-direction:column; gap:10px;">
          <div style="display:flex; gap:8px;">
            <input type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" id="mbPinNew" placeholder="${enabled ? 'New 4-digit PIN' : 'Set 4-digit PIN'}" style="flex:1; padding:9px 12px; border:1.5px solid #cbd5e1; border-radius:10px; font-size:1rem; letter-spacing:3px; text-align:center;" />
            <button type="submit" class="mb-cloud-primary">${enabled ? "Update PIN" : "Enable PIN Lock"}</button>
          </div>
          <label style="font-size:0.84rem; font-weight:700; display:flex; align-items:center; justify-content:space-between; background:#f8fafc; padding:9px 12px; border-radius:10px; border:1px solid #cbd5e1;">
            <span>Auto-Idle Privacy Curtain (Records/Reports)</span>
            <select id="mbIdleSelect" style="padding:4px 8px; border-radius:8px; border:1px solid #cbd5e1; font-weight:700;">
              <option value="5" ${idleMin === 5 ? "selected" : ""}>5 mins</option>
              <option value="10" ${idleMin === 10 ? "selected" : ""}>10 mins</option>
              <option value="0" ${idleMin === 0 ? "selected" : ""}>Off</option>
            </select>
          </label>
        </form>
        ${enabled ? `<button type="button" class="mb-cloud-danger" id="mbPinDisable" style="margin-top:12px;">🔓 Remove PIN Lock</button>` : ""}
      `;
      document.getElementById("mbPinSetForm").addEventListener("submit", e => {
        e.preventDefault();
        const pin = (document.getElementById("mbPinNew").value || "").trim();
        const idle = document.getElementById("mbIdleSelect").value;
        try { localStorage.setItem(IDLE_CURTAIN_KEY, idle); } catch (err) {}
        if (/^\d{4}$/.test(pin)) {
          try {
            localStorage.setItem(PIN_HASH_KEY, hashPinSync(pin));
            sessionStorage.setItem("mb_pin_unlocked_v4", "1");
          } catch (err) {}
          const msg = document.getElementById("mbPinMsg");
          msg.className = "mb-cloud-status show ok";
          msg.textContent = "4-digit Counsellor PIN saved. Session Records will require this PIN whenever a new browser session opens.";
        } else if (!pin) {
          const msg = document.getElementById("mbPinMsg");
          msg.className = "mb-cloud-status show ok";
          msg.textContent = "Auto-idle Privacy Curtain preference saved.";
        } else {
          const msg = document.getElementById("mbPinMsg");
          msg.className = "mb-cloud-status show error";
          msg.textContent = "Enter exactly 4 numeric digits (0–9).";
        }
      });
      const dis = document.getElementById("mbPinDisable");
      if (dis) dis.addEventListener("click", () => {
        localStorage.removeItem(PIN_HASH_KEY);
        ov.classList.remove("open");
      });
    }
    ov.classList.add("open");
  }

  function setupIdleCurtainGuard() {
    const mod = detectModuleId();
    if (mod !== "dashboard") return;
    const reset = () => {
      if (idleCurtainTimer) { clearTimeout(idleCurtainTimer); idleCurtainTimer = null; }
      const mins = Number(localStorage.getItem(IDLE_CURTAIN_KEY) || "10");
      if (mins <= 0) return;
      idleCurtainTimer = setTimeout(() => {
        ensurePrivacyCurtain();
        const ov = document.getElementById("mbPrivacyCurtain");
        if (ov) ov.classList.add("open");
      }, mins * 60 * 1000);
    };
    ["click", "keydown", "touchstart", "mousemove"].forEach(ev => document.addEventListener(ev, reset, { passive: true }));
    reset();
  }

  function openCrisisSOP() {
    let ov = document.getElementById("mbCrisisModal");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "mbCrisisModal";
      ov.className = "mb-modal-overlay mb-no-print";
      ov.innerHTML = `
        <div class="mb-modal-box" role="dialog" aria-modal="true" aria-label="Unified Crisis and Disclosure Standard Operating Procedure">
          <div class="mb-modal-head crisis">
            <h3>🚨 Unified Crisis &amp; Disclosure SOP (Indian Schools • v${ENGINE_VERSION})</h3>
            <button type="button" class="mb-modal-close" id="mbCrisisClose">✕ Close</button>
          </div>
          <div class="mb-modal-body">
            <div class="mb-sop-step urgent">
              <h4>Step 1: Immediate 60-Second Classroom Containment &amp; Zero-Blame Reassurance</h4>
              <ul>
                <li><strong>Pause calmly:</strong> Press <b>B</b> or tap <b>🕶️</b> to activate the Privacy Curtain if sensitive information is on screen.</li>
                <li><strong>Never interrogate in public:</strong> Do not ask detailed questions about abuse, trauma, or self-harm in front of classmates.</li>
                <li><strong>Zero-Blame Child Protection Principle:</strong> Reassure the child briefly: <em>"Thank you for trusting me. You are safe and it is never your fault."</em> <b>No child is ever responsible</b> for preventing abuse by saying "No", escaping, or reporting immediately—freezing or complying out of fear is a normal survival response.</li>
                <li><strong>Safe transition:</strong> Ensure a trusted teacher supervises the class while you accompany the student to a private, safe space.</li>
              </ul>
            </div>

            <div class="mb-sop-step legal">
              <h4>Step 2: Statutory Mandatory Reporting — POCSO Act, 2012 (Sections 19, 21, 23 &amp; 24)</h4>
              <ul>
                <li><strong>Statutory Reporting Route (Section 19):</strong> Any school staff member or counsellor with knowledge or apprehension of a sexual offence against a child (&lt;18 years) MUST report it to the <strong>Special Juvenile Police Unit (SJPU) or local police</strong>. Never conduct an informal internal compromise.</li>
                <li><strong>Legal Accountability (Section 21):</strong> Failure to report a known or apprehended offence under Section 19 is punishable by law.</li>
                <li><strong>School Escalation &amp; Support (Parallel — Not a Substitute):</strong> Simultaneously inform the <strong>Principal / Head of Institution</strong> and <strong>School POCSO / Child Protection Committee</strong>, and coordinate with <strong>Childline 1098</strong>, the <strong>Child Welfare Committee (CWC)</strong>, and <strong>DCPU</strong> for child support. Neither Principal notification nor calling 1098 replaces statutory SJPU/police reporting under Section 19.</li>
                <li><strong>Confidential Documentation (Section 23):</strong> Protect the child's identity strictly—never share names or details on WhatsApp, in MindBridge notes, or in browser storage. Record factual dates/actions solely in a physically locked institutional register using an anonymised case code.</li>
              </ul>
            </div>

            <div class="mb-sop-step">
              <h4>Step 3: Accurate Incident Routing (Cyber, Self-Harm &amp; Emergencies)</h4>
              <table class="mb-sop-table">
                <thead><tr><th>Situation</th><th>Verified Action &amp; Official Route</th></tr></thead>
                <tbody>
                  <tr><td><strong>Immediate Physical Danger / Acute Suicide Risk</strong></td><td>Never leave the student alone; call <b>112</b> (National Emergency / Police) and arrange immediate medical / guardian / emergency mental-health handover.</td></tr>
                  <tr><td><strong>Online Child Sexual Exploitation / Grooming / CSAM</strong></td><td>Follow <b>POCSO Section 19</b> statutory reporting to <b>SJPU / Local Police</b> + <b>cybercrime.gov.in</b> + <b>Childline 1098</b>.</td></tr>
                  <tr><td><strong>Cyberbullying / Online Harassment (Non-Financial)</strong></td><td>Do not retaliate or delete; preserve screenshots; inform Trusted Adult &amp; School Safeguarding Lead; report via <b>cybercrime.gov.in</b> (National Cyber Crime Reporting Portal) / local police.</td></tr>
                  <tr><td><strong>Financial Cyber Fraud (UPI / OTP / Bank Scam)</strong></td><td>Call <b>1930</b> (MHA Citizen Financial Cyber Fraud Reporting System) promptly and file on <b>cybercrime.gov.in</b>.</td></tr>
                </tbody>
              </table>
              <p style="font-size:0.8rem; color:#475569; margin-top:8px;">
                <strong>Scope Boundary:</strong> MindBridge is a <b>Tier-1 universal school psychoeducation toolkit</b>—not a clinical diagnostic or individual therapy platform. Escalate Tier-2/Tier-3 needs to qualified mental health professionals. Have local school safeguarding contacts verified by your Principal and District Child Protection Unit (DCPU).
              </p>
            </div>

            <div class="mb-helpline-grid">
              <div class="mb-hl-card"><strong>112</strong><span>National Emergency / Police</span></div>
              <div class="mb-hl-card"><strong>1098</strong><span>Childline India (24×7 Free)</span></div>
              <div class="mb-hl-card"><strong>14416</strong><span>Tele-MANAS Mental Health</span></div>
              <div class="mb-hl-card"><strong>cybercrime.gov.in</strong><span>Cyberbullying &amp; Online Crime</span></div>
              <div class="mb-hl-card"><strong>1930</strong><span>Financial Cyber Fraud ONLY</span></div>
              <div class="mb-hl-card"><strong>8448440632</strong><span>NCERT Manodarpan</span></div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(ov);
      document.getElementById("mbCrisisClose").addEventListener("click", () => ov.classList.remove("open"));
      ov.addEventListener("click", e => { if (e.target === ov) ov.classList.remove("open"); });
    }
    ov.classList.add("open");
  }

  function updateOfflineStatusBadge() {
    const pill = document.getElementById("mbOfflinePill");
    const txt = document.getElementById("mbOfflineText");
    if (!pill || !txt) return;

    const mark = (ready, label) => {
      pill.classList.toggle("pending", !ready);
      txt.textContent = label;
    };

    if (global.location.protocol === "file:") {
      mark(true, "Offline Local");
      return;
    }

    // Check genuine v4.0 cache completeness metadata written by sw.js
    const prefix = getAssetPrefix();
    fetch(prefix + "__mb_cache_status.json", { cache: "no-store" })
      .then(r => r.ok ? r.json() : null)
      .then(meta => {
        if (meta && meta.total > 0) {
          if (meta.cached >= meta.total) {
            mark(true, navigator.onLine ? `Offline Ready (${meta.cached}/${meta.total})` : "Offline Active");
          } else if (meta.cached > 0) {
            mark(false, `Partial Cache (${meta.cached}/${meta.total})`);
          } else {
            mark(false, navigator.onLine ? "Caching..." : "Offline");
          }
        } else {
          mark(false, navigator.onLine ? "Caching..." : "Offline");
        }
      })
      .catch(() => {
        if ("caches" in global) {
          global.caches.keys().then(keys => {
            const hasMB = keys.some(k => k.indexOf("mindbridge-lab-v4") === 0);
            mark(hasMB, hasMB ? (navigator.onLine ? "Offline Ready" : "Offline Active") : (navigator.onLine ? "Caching..." : "Offline"));
          }).catch(() => mark(false, navigator.onLine ? "Online" : "Offline"));
        } else {
          mark(false, navigator.onLine ? "Online" : "Offline");
        }
      });
  }

  // Neutralise hardcoded developer school/facilitator defaults in Stage 1 across all 9 modules
  function normalizeFacilitatorProfileDefaults() {
    const schoolEl = document.getElementById("schoolName");
    const facEl = document.getElementById("facilitatorName");
    if (!schoolEl && !facEl) return;

    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || "null"); } catch (e) {}

    if (schoolEl) {
      schoolEl.placeholder = "Enter your school name (e.g., EMRS / KVS / ZPHS)";
      if (saved && saved.schoolName) {
        schoolEl.value = saved.schoolName;
      } else if (/Gangaraju\s*Madugula|G\.?\s*Madugula/i.test(schoolEl.value || "")) {
        schoolEl.value = "";
      }
      schoolEl.addEventListener("change", persistFacilitatorProfile);
    }
    if (facEl) {
      facEl.placeholder = "Enter facilitator / counsellor name";
      if (saved && saved.facilitatorName) {
        facEl.value = saved.facilitatorName;
      } else if (/Balachetti\s*Bhuvan/i.test(facEl.value || "")) {
        facEl.value = "";
      }
      facEl.addEventListener("change", persistFacilitatorProfile);
    }
  }

  function persistFacilitatorProfile() {
    const schoolEl = document.getElementById("schoolName");
    const facEl = document.getElementById("facilitatorName");
    const data = {
      schoolName: schoolEl ? schoolEl.value.trim() : "",
      facilitatorName: facEl ? facEl.value.trim() : ""
    };
    if (data.schoolName || data.facilitatorName) {
      try { localStorage.setItem(PROFILE_KEY, JSON.stringify(data)); } catch (e) {}
    }
  }

  // WCAG 2.2 Keyboard Operability & Screen-Reader Live Regions across all modules
  function enhanceKeyboardAccessibility() {
    document.querySelectorAll(".thermo-col, .body-zone, [data-zone], .race-card[onclick], .myth-card[onclick], .reframe-card[onclick], .utility-card[onclick]").forEach(el => {
      if (el.tagName === "BUTTON" || el.tagName === "A") return;
      if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "0");
      if (!el.hasAttribute("role")) el.setAttribute("role", "button");
      if (!el._mbKeyBound) {
        el._mbKeyBound = true;
        el.addEventListener("keydown", e => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            el.click();
          }
        });
      }
    });

    document.querySelectorAll(".live-metrics, #moodResult").forEach(el => {
      if (!el.hasAttribute("aria-live")) el.setAttribute("aria-live", "polite");
    });
  }

  // ---------------------------------------------------------------------------
  // 12. PWA, FAVICON, TOPBAR & BOOTSTRAP
  // ---------------------------------------------------------------------------
  let deferredInstallPrompt = null;

  function loadSharedAssets() {
    const prefix = getAssetPrefix();
    const head = document.head || document.getElementsByTagName("head")[0];
    if (!head) return;

    // 0. Inline SVG Favicon (eliminates harmless /favicon.ico 404 console warning)
    if (!document.querySelector('link[rel="icon"]')) {
      const fav = document.createElement("link");
      fav.rel = "icon";
      fav.type = "image/svg+xml";
      fav.href = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2dd4bf"/><stop offset="100%" stop-color="#38bdf8"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="#091830"/><circle cx="32" cy="32" r="22" fill="url(#g)"/><text x="32" y="42" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="900" fill="#082f49">M</text></svg>');
      head.appendChild(fav);
    }

    // 1. Shared UI CSS
    if (!document.querySelector('link[href*="mindbridge-ui.css"]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = prefix + "mindbridge-ui.css";
      head.appendChild(link);
    }

    // 2. PWA Manifest + Theme Color
    if (!document.querySelector('link[rel="manifest"]')) {
      const man = document.createElement("link");
      man.rel = "manifest";
      man.href = prefix + "manifest.json";
      head.appendChild(man);
    }
    if (!document.querySelector('meta[name="theme-color"]')) {
      const meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.content = "#0a192f";
      head.appendChild(meta);
    }

    // 3. Drop-In Hindi Language Pack
    if (!global.MINDBRIDGE_HI && !document.querySelector('script[src*="hindi-pack.js"]')) {
      const sc = document.createElement("script");
      sc.src = prefix + "hindi-pack.js";
      sc.async = true;
      sc.onload = () => { if (activeLang === "hi") applyHindiTranslation(); };
      head.appendChild(sc);
    }

    // 4. Drop-In Firebase Cloud Sync Pack
    if (!global.MindBridgeCloud && !document.querySelector('script[src*="cloud-sync.js"]')) {
      const cs = document.createElement("script");
      cs.src = prefix + "cloud-sync.js";
      cs.async = true;
      head.appendChild(cs);
    }

    // 4b. Drop-In Step 2 Module & Dashboard Scientific/Safeguarding Patch Layer
    if (!global.MindBridgeModulePatches && !document.querySelector('script[src*="module-patches-v4.js"]')) {
      const mp = document.createElement("script");
      mp.src = prefix + "module-patches-v4.js";
      mp.async = true;
      head.appendChild(mp);
    }

    // 5. Register Offline Service Worker
    if ("serviceWorker" in navigator && (global.location.protocol === "https:" || global.location.hostname === "localhost" || global.location.hostname === "127.0.0.1")) {
      navigator.serviceWorker.register(prefix + "sw.js").catch(() => {});
    }
  }

  function injectTopbarControls() {
    const isModule = !!document.getElementById("stage-1");

    const oldLangBtn = document.getElementById("langBtn");
    if (oldLangBtn && !document.getElementById("mbLangSeg")) {
      const seg = document.createElement("div");
      seg.id = "mbLangSeg";
      seg.className = "mb-lang-seg mb-no-print";
      seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", "Language Switcher");
      seg.innerHTML = `
        <button type="button" class="mb-lang-opt active" data-lang="en">EN</button>
        <button type="button" class="mb-lang-opt" data-lang="te">తెలుగు</button>
        <button type="button" class="mb-lang-opt" data-lang="hi">हिन्दी</button>
      `;
      seg.querySelectorAll(".mb-lang-opt").forEach(btn => {
        btn.addEventListener("click", () => setLanguage(btn.getAttribute("data-lang")));
      });
      oldLangBtn.style.display = "none";
      oldLangBtn.parentNode.insertBefore(seg, oldLangBtn);
    }

    const actionsContainer = document.querySelector(".top-actions, .nav-actions");
    if (!actionsContainer) return;

    if (isModule && !document.getElementById("mbTimerPill")) {
      const pill = document.createElement("div");
      pill.id = "mbTimerPill";
      pill.className = "mb-timer-pill mb-no-print";
      pill.title = "40-Minute Class Period Pacer";
      pill.innerHTML = `
        <span>⏱</span>
        <span id="mbTimerText">40:00</span>
        <button type="button" class="mb-timer-btn" id="mbTimerPlay" aria-label="Start or pause period timer">▶</button>
        <button type="button" class="mb-timer-btn" id="mbTimerReset" aria-label="Reset timer to 40 minutes">↻</button>
      `;
      actionsContainer.insertBefore(pill, actionsContainer.firstChild);
      document.getElementById("mbTimerPlay").addEventListener("click", togglePeriodTimer);
      document.getElementById("mbTimerReset").addEventListener("click", resetPeriodTimer);
    }

    if (!document.getElementById("mbSpeakBtn") && "speechSynthesis" in global) {
      const spk = document.createElement("button");
      spk.type = "button";
      spk.id = "mbSpeakBtn";
      spk.className = "mb-tool-pill mb-no-print";
      spk.title = "Read Active Screen Aloud (EN / TE / HI)";
      spk.textContent = "🔊 Read";
      spk.addEventListener("click", speakActiveStage);
      actionsContainer.appendChild(spk);
    }

    if (!document.getElementById("mbInstallBtn")) {
      const ib = document.createElement("button");
      ib.type = "button";
      ib.id = "mbInstallBtn";
      ib.className = "mb-install-pill mb-no-print";
      ib.style.display = "none";
      ib.textContent = "📲 Install Offline App";
      ib.addEventListener("click", async () => {
        if (!deferredInstallPrompt) return;
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice.catch(() => {});
        deferredInstallPrompt = null;
        ib.style.display = "none";
      });
      actionsContainer.appendChild(ib);
    }
  }

  function injectV4TopbarControls() {
    const actionsContainer = document.querySelector(".top-actions, .nav-actions");
    if (!actionsContainer) return;

    if (!document.getElementById("mbOfflinePill")) {
      const off = document.createElement("span");
      off.id = "mbOfflinePill";
      off.className = "mb-offline-pill pending mb-no-print";
      off.title = "Verifies whether core pages and modules are cached for offline use";
      off.innerHTML = `<span class="mb-offline-dot"></span><span id="mbOfflineText">Checking...</span>`;
      actionsContainer.appendChild(off);
      updateOfflineStatusBadge();
      global.addEventListener("online", updateOfflineStatusBadge);
      global.addEventListener("offline", updateOfflineStatusBadge);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.ready.then(() => setTimeout(updateOfflineStatusBadge, 600)).catch(() => {});
      }
    }

    if (!document.getElementById("mbDisplaySeg")) {
      const seg = document.createElement("div");
      seg.id = "mbDisplaySeg";
      seg.className = "mb-display-seg mb-no-print";
      seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", "Smartboard Display and Privacy Controls");
      seg.innerHTML = `
        <button type="button" class="mb-disp-btn" id="mbFontDown" aria-label="Decrease text size" title="Decrease Text Size">A−</button>
        <button type="button" class="mb-disp-btn" id="mbFontUp" aria-label="Increase text size" title="Increase Text Size">A+</button>
        <button type="button" class="mb-disp-btn" id="mbContrastBtn" aria-label="Toggle high contrast mode" title="Projector-Safe High Contrast">◐</button>
        <button type="button" class="mb-disp-btn" id="mbCurtainBtn" aria-label="Toggle privacy curtain" title="Privacy Curtain (Shortcut: B)">🕶️</button>
        <button type="button" class="mb-disp-btn" id="mbPinBtn" aria-label="Configure smartboard PIN lock" title="Shared Smartboard PIN & Auto-Lock">🔒</button>
      `;
      actionsContainer.appendChild(seg);
      document.getElementById("mbFontDown").addEventListener("click", () => stepFontScale(-8));
      document.getElementById("mbFontUp").addEventListener("click", () => stepFontScale(8));
      document.getElementById("mbContrastBtn").addEventListener("click", toggleHighContrast);
      document.getElementById("mbCurtainBtn").addEventListener("click", togglePrivacyCurtain);
      document.getElementById("mbPinBtn").addEventListener("click", () => openPinModal("settings"));
    }

    if (!document.getElementById("mbCrisisBtn")) {
      const cb = document.createElement("button");
      cb.type = "button";
      cb.id = "mbCrisisBtn";
      cb.className = "mb-crisis-pill mb-no-print";
      cb.title = "Unified Crisis Grounding, POCSO Sec. 19 SJPU Reporting & Verified Helplines";
      cb.textContent = "🚨 Crisis SOP";
      cb.addEventListener("click", openCrisisSOP);
      actionsContainer.appendChild(cb);
    }

    try {
      if (localStorage.getItem(CONTRAST_KEY) === "1") setHighContrast(true);
      const savedFs = Number(localStorage.getItem(FONT_SCALE_KEY));
      if (savedFs >= 90 && savedFs <= 125) applyFontScale(savedFs);
    } catch (e) {}

    if (!global._mbV4KeysBound) {
      global._mbV4KeysBound = true;
      document.addEventListener("keydown", e => {
        const tag = document.activeElement ? document.activeElement.tagName : "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (e.key === "b" || e.key === "B") {
          togglePrivacyCurtain();
        } else if (e.key === "Escape") {
          const curt = document.getElementById("mbPrivacyCurtain");
          if (curt) curt.classList.remove("open");
          document.querySelectorAll(".mb-modal-overlay.open").forEach(m => {
            if (m.id === "mbPinModal" && hasSmartboardPin() && !isPinUnlockedThisSession()) return;
            m.classList.remove("open");
          });
        }
      });
    }
  }

  function injectModuleEnhancements() {
    normalizeFacilitatorProfileDefaults();
    injectBulkTally("pre");
    injectBulkTally("post");
    enhanceKeyboardAccessibility();

    const setupGrid = document.querySelector("#stage-1 .setup-grid");
    if (setupGrid && !document.getElementById("mbStage1StatBox")) {
      const box = buildStatModeBox(false);
      box.id = "mbStage1StatBox";
      setupGrid.parentNode.insertBefore(box, setupGrid.nextSibling);
    }

    const combKpis = document.getElementById("combKpis");
    if (combKpis && !document.getElementById("mbDashStatBox")) {
      const box = buildStatModeBox(true);
      box.id = "mbDashStatBox";
      combKpis.parentNode.insertBefore(box, combKpis);
    }

    const stage5Panel = document.querySelector("#stage-5 .glass-panel");
    if (stage5Panel && !document.getElementById("mbStage5PosterBar")) {
      const pBar = document.createElement("div");
      pBar.id = "mbStage5PosterBar";
      pBar.className = "mb-poster-cta-bar mb-no-print";
      pBar.innerHTML = `
        <div>
          <strong style="display:block; font-size:0.95rem; color:#ecfdf5;">📄 Hostel &amp; Classroom Notice Board Takeaway</strong>
          <span style="font-size:0.82rem; color:#cbd5e1;">Print an ink-saving 1-page B&amp;W A4 summary poster (English + हिन्दी / తెలుగు) with verified helplines.</span>
        </div>
        <button type="button" class="mb-poster-btn" id="mbStage5PosterBtn">🖨️ Print 1-Page Student Poster</button>
      `;
      stage5Panel.appendChild(pBar);
      document.getElementById("mbStage5PosterBtn").addEventListener("click", openTakeawayPoster);
    }

    if (typeof global.stepStage === "function") {
      document.addEventListener("keydown", e => {
        const tag = document.activeElement ? document.activeElement.tagName : "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        const posterOv = document.getElementById("mbPosterOverlay");
        if (posterOv && posterOv.classList.contains("open")) {
          if (e.key === "Escape") posterOv.classList.remove("open");
          return;
        }
        if (e.key === "ArrowRight" || e.key === "PageDown") {
          const st6 = document.getElementById("stage-6");
          if (st6 && st6.classList.contains("active")) return;
          stopSpeaking();
          global.stepStage(1);
        } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
          const st1 = document.getElementById("stage-1");
          if (st1 && st1.classList.contains("active")) return;
          stopSpeaking();
          global.stepStage(-1);
        }
      });
    }
  }

  global.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const ib = document.getElementById("mbInstallBtn");
    if (ib) ib.style.display = "inline-flex";
  });

  function bootstrapV4() {
    loadSharedAssets();
    injectTopbarControls();
    injectV4TopbarControls();
    injectModuleEnhancements();
    setupIdleCurtainGuard();

    // Enforce 4-digit PIN gate on Session Records (dashboard.html) if enabled
    if (detectModuleId() === "dashboard" && hasSmartboardPin() && !isPinUnlockedThisSession()) {
      openPinModal("unlock");
    }

    try {
      const savedLang = localStorage.getItem(LANG_KEY);
      if (savedLang === "te") {
        setLanguage("te");
      } else if (savedLang === "hi") {
        activeLang = "hi";
        syncLangUI();
        if (global.MINDBRIDGE_HI) applyHindiTranslation();
      }
    } catch (e) {}
  }

  loadSharedAssets();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrapV4);
  } else {
    setTimeout(bootstrapV4, 0);
  }

  global.MindBridgeEngine = {
    version: ENGINE_VERSION,
    MIN_INFERENTIAL_N,
    mean,
    variance,
    sd,
    median,
    mode,
    bandBreakdown,
    descriptives,
    groupPulseSummary,
    pairedTTest,
    wilcoxonSignedRank,
    welchTTest,
    chiSquareGoodnessOfFit,
    chiSquareIndependence,
    effectSizeLabel,
    formatP,
    drawPrePostErrorBarChart,
    drawDistributionHistogram,
    drawChiSquareBarChart,
    drawDonutChart,
    getSessions,
    saveSession,
    updateSessionStructuredLog,
    updateSessionNotes,
    deleteSession,
    replaceSessionsFromCloud,
    clearVault,
    exportVaultJSON,
    importVaultJSON,
    buildHonestSessionCSV,
    triggerDownload,
    toggleFullscreen,
    getAssetPrefix,
    getLanguage,
    setLanguage,
    applyHindiTranslation,
    getStatMode,
    setStatMode,
    getMatchedPairsList,
    recordMatchedCodeScore,
    generateAnonymousCodes,
    togglePeriodTimer,
    resetPeriodTimer,
    speakActiveStage,
    stopSpeaking,
    openTakeawayPoster,
    printTakeawayPoster,
    openCrisisSOP,
    togglePrivacyCurtain,
    toggleHighContrast,
    stepFontScale,
    openPinModal
  };
})(window);

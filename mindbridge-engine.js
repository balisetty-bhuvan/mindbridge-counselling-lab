/**
 * MindBridge Counselling Lab — Core Statistical, Visualization, Vault & Smartboard Engine (v3.0)
 * Author: Balachetti Bhuvan (School Counsellor, EMRS G. Madugula | NCERT DCGC)
 * 100% Client-Side & Offline-Capable | Zero PII Stored | DPDP Act 2023 Compliant
 *
 * v3.0 Root-Folder Upgrade Pack (Zero HTML Edits Required):
 *  - Trilingual Switch (EN | తెలుగు | हिन्दी) via drop-in hindi-pack.js
 *  - Statistical Rigour Toggle: Anonymous Group Mode (Welch's Independent t) vs Matched Roll-Order (Paired t)
 *  - Show-of-Hands Bulk Tally (+1 / +5 / +10 & Type Exact Class Counts)
 *  - Zero-PII Counsellor Session Notes saved locally & printed on PDF reports
 *  - Printable 1-Page B&W A4 Student Takeaway Poster for all 9 modules
 *  - 40-Min Smartboard Period Timer + Offline Read Aloud (en-IN / te-IN / hi-IN) + Presenter Arrows
 *  - Shared mindbridge-ui.css + Offline Installable PWA (manifest.json + sw.js)
 */
(function (global) {
  "use strict";

  const VAULT_KEY = "mindbridge_session_vault_v2";
  const LANG_KEY = "mindbridge_lang_v3";
  const STAT_MODE_KEY = "mindbridge_stat_mode_v3";
  const CONTRAST_KEY = "mindbridge_high_contrast_v3";
  const FONT_SCALE_KEY = "mindbridge_font_scale_v3";

  // Resolve root path cleanly whether opened from root or /worksheets/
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
  // 1. DESCRIPTIVE STATISTICS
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

  function descriptives(arr) {
    const a = cleanNumbers(arr).sort((x, y) => x - y);
    const n = a.length;
    if (!n) {
      return { n: 0, mean: NaN, median: NaN, mode: { values: [], freq: 0, label: "—" }, sd: NaN, variance: NaN, min: NaN, max: NaN, range: NaN, q1: NaN, q3: NaN, iqr: NaN };
    }
    const m = mean(a);
    const v = variance(a);
    const q1 = quantile(a, 0.25);
    const med = quantile(a, 0.5);
    const q3 = quantile(a, 0.75);
    return {
      n, mean: m, median: med, mode: mode(a), sd: Math.sqrt(v), variance: v,
      min: a[0], max: a[n - 1], range: a[n - 1] - a[0], q1, q3, iqr: q3 - q1
    };
  }

  // ---------------------------------------------------------------------------
  // 2. SPECIAL MATHEMATICAL FUNCTIONS (GAMMA, BETA, T-DIST, CHI-SQUARE)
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
  // 3. INFERENTIAL TESTS + STATISTICAL RIGOUR MODE (INDEPENDENT VS PAIRED)
  // ---------------------------------------------------------------------------
  function getStatMode() {
    try {
      const m = localStorage.getItem(STAT_MODE_KEY);
      return (m === "paired" || m === "independent") ? m : "independent";
    } catch (e) {
      return "independent";
    }
  }

  function setStatMode(modeVal, shouldRefresh) {
    const clean = modeVal === "paired" ? "paired" : "independent";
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

  function pairedTTest(preArr, postArr, higherIsBetter = false, forceMode = null) {
    const pre = cleanNumbers(preArr);
    const post = cleanNumbers(postArr);
    if (pre.length < 2 || post.length < 2) return null;

    const activeMode = forceMode || getStatMode();

    // ANONYMOUS GROUP MODE — Welch's Independent-Samples t-Test
    // Psychometrically accurate when students tap anonymously in different order Pre vs Post!
    if (activeMode === "independent") {
      const nPre = pre.length, nPost = post.length;
      const mPre = mean(pre), mPost = mean(post);
      const vPre = variance(pre), vPost = variance(post);
      const mDiff = higherIsBetter ? (mPost - mPre) : (mPre - mPost);
      const seDiff = Math.sqrt(vPre / nPre + vPost / nPost);

      const num = Math.pow(vPre / nPre + vPost / nPost, 2);
      const den = (Math.pow(vPre / nPre, 2) / (nPre - 1)) + (Math.pow(vPost / nPost, 2) / (nPost - 1));
      const dfRaw = den > 0 ? (num / den) : (nPre + nPost - 2);
      const df = Number(dfRaw.toFixed(1));
      const t = seDiff > 0 ? (mDiff / seDiff) : (mDiff === 0 ? 0 : Infinity);
      const p = tTestTwoTailedP(Math.abs(t), dfRaw);
      const tCrit = tCritical(dfRaw, 0.05);
      const ciLow = mDiff - tCrit * seDiff;
      const ciHigh = mDiff + tCrit * seDiff;
      const pooledSD = Math.sqrt(((nPre - 1) * vPre + (nPost - 1) * vPost) / (nPre + nPost - 2));
      const cohenD = pooledSD > 0 ? (mDiff / pooledSD) : 0;

      // Group shift indicator: % of post-session responses scoring better than baseline mean
      const betterThanBaseline = post.filter(v => higherIsBetter ? (v > mPre) : (v < mPre)).length;
      const pctChange = mPre !== 0 ? ((mPost - mPre) / mPre) * 100 : 0;

      return {
        mode: "independent",
        n: nPre,
        nPost,
        df,
        meanPre: mPre,
        meanPost: mPost,
        meanDiff: mDiff,
        sdDiff: pooledSD,
        seDiff,
        t,
        p,
        ciLow,
        ciHigh,
        cohenD,
        effectLabel: effectSizeLabel(cohenD),
        improvedCount: betterThanBaseline,
        improvedPct: (betterThanBaseline / nPost) * 100,
        pctChange
      };
    }

    // MATCHED ROLL-ORDER MODE — Exact Paired-Samples t-Test
    const n = Math.min(pre.length, post.length);
    if (n < 2) return null;

    const diffs = [];
    let improved = 0;
    for (let i = 0; i < n; i++) {
      const d = higherIsBetter ? (post[i] - pre[i]) : (pre[i] - post[i]);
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
    const mPre = mean(pre.slice(0, n));
    const mPost = mean(post.slice(0, n));
    const pctChange = mPre !== 0 ? ((mPost - mPre) / mPre) * 100 : 0;

    return {
      mode: "paired",
      n, df, meanPre: mPre, meanPost: mPost, meanDiff: mDiff, sdDiff, seDiff,
      t, p, ciLow, ciHigh, cohenD, effectLabel: effectSizeLabel(cohenD),
      improvedCount: improved, improvedPct: (improved / n) * 100, pctChange
    };
  }

  function welchTTest(groupA, groupB) {
    const a = cleanNumbers(groupA);
    const b = cleanNumbers(groupB);
    if (a.length < 2 || b.length < 2) return null;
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

  function chiSquareGoodnessOfFit(counts) {
    const obs = (counts || []).map(Number).filter(v => !Number.isNaN(v) && v >= 0);
    const k = obs.length;
    const total = obs.reduce((s, v) => s + v, 0);
    if (k < 2 || total === 0) return null;
    const expected = total / k;
    const chi2 = obs.reduce((s, o) => s + Math.pow(o - expected, 2) / expected, 0);
    const df = k - 1;
    const p = chiSquareP(chi2, df);
    return { total, k, expected, chi2, df, p, significant: p < 0.05 };
  }

  function chiSquareIndependence(matrix) {
    if (!matrix || matrix.length < 2 || matrix[0].length < 2) return null;
    const rows = matrix.length, cols = matrix[0].length;
    const rowSums = matrix.map(r => r.reduce((s, v) => s + Number(v || 0), 0));
    const colSums = Array.from({ length: cols }, (_, j) => matrix.reduce((s, r) => s + Number(r[j] || 0), 0));
    const total = rowSums.reduce((s, v) => s + v, 0);
    if (total === 0) return null;

    let chi2 = 0;
    for (let i = 0; i < rows; i++) {
      for (let j = 0; j < cols; j++) {
        const exp = (rowSums[i] * colSums[j]) / total;
        if (exp > 0) chi2 += Math.pow(Number(matrix[i][j] || 0) - exp, 2) / exp;
      }
    }
    const df = (rows - 1) * (cols - 1);
    const p = chiSquareP(chi2, df);
    const minDim = Math.min(rows - 1, cols - 1);
    const cramersV = minDim > 0 ? Math.sqrt(chi2 / (total * minDim)) : 0;
    return { total, rows, cols, chi2, df, p, cramersV, significant: p < 0.05 };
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
  // 4. OFFLINE SVG VISUALIZATIONS (ZERO CDN DEPENDENCIES)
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
      <svg viewBox="0 0 320 215" width="100%" height="210" role="img" aria-label="Pre vs Post Mean with SD Error Bars">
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
        <text x="111" y="194" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">${preLabel}</text>

        ${hasPost ? `
          <rect x="190" y="${postTop}" width="58" height="${postH}" rx="6" fill="${postColor}" opacity="0.9"/>
          <line x1="219" y1="${postErrHi}" x2="219" y2="${postErrLo}" stroke="#0f172a" stroke-width="2"/>
          <line x1="209" y1="${postErrHi}" x2="229" y2="${postErrHi}" stroke="#0f172a" stroke-width="2"/>
          <line x1="209" y1="${postErrLo}" x2="229" y2="${postErrLo}" stroke="#0f172a" stroke-width="2"/>
          <text x="219" y="${Math.max(14, postErrHi - 6)}" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">${mPost.toFixed(2)} ± ${sdPost.toFixed(1)}</text>
        ` : `<text x="219" y="120" text-anchor="middle" font-size="11" fill="#94a3b8">Pending</text>`}
        <text x="219" y="194" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">${postLabel}</text>
        <text x="168" y="210" text-anchor="middle" font-size="9.5" fill="#64748b">Error bars represent ± 1 Standard Deviation (SD)</text>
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
      <svg viewBox="0 0 320 205" width="100%" height="205">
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
    if (!el) return;
    const total = items.reduce((s, x) => s + x.count, 0);
    if (!total) {
      el.innerHTML = `<p style="color:#64748b; font-size:0.88rem; padding:34px 0; text-align:center;">No category taps recorded yet.</p>`;
      return;
    }
    const maxVal = Math.max(1, ...items.map(i => i.count), chiRes ? chiRes.expected : 0);
    const barMaxW = 145;
    const expX = chiRes ? 118 + Math.round((chiRes.expected / maxVal) * barMaxW) : null;
    const svgH = Math.max(160, items.length * 34 + 34);

    let rows = "";
    items.forEach((z, idx) => {
      const y = 16 + idx * 32;
      const pct = Math.round((z.count / total) * 100);
      const w = Math.max(3, Math.round((z.count / maxVal) * barMaxW));
      rows += `
        <text x="4" y="${y + 13}" font-size="10.2" font-weight="700" fill="#334155">${z.label.slice(0, 17)}</text>
        <rect x="118" y="${y}" width="${w}" height="18" rx="4" fill="${z.color || '#008080'}"/>
        <text x="${123 + w}" y="${y + 13}" font-size="10" font-weight="700" fill="#0f172a">${z.count} (${pct}%)</text>
      `;
    });

    const expLine = expX ? `
      <line x1="${expX}" y1="10" x2="${expX}" y2="${items.length * 32 + 12}" stroke="#b91c1c" stroke-width="1.5" stroke-dasharray="4 3"/>
      <text x="${Math.min(250, expX + 4)}" y="${items.length * 32 + 26}" font-size="9.5" font-weight="700" fill="#b91c1c">Expected (${chiRes.expected.toFixed(1)})</text>
    ` : "";

    el.innerHTML = `<svg viewBox="0 0 325 ${svgH}" width="100%" height="${svgH}">${rows}${expLine}</svg>`;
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
      <svg viewBox="0 0 280 190" width="100%" height="190">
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
  // 5. LOCAL SESSION VAULT (SAVE, LOAD, NOTES, BACKUP & RESTORE)
  // ---------------------------------------------------------------------------
  let lastSavedSessionId = null;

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
    const record = Object.assign({
      id: "MB-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      savedAt: (existingRec && existingRec.savedAt) || nowIso,
      statMode: getStatMode(),
      notes: existingRec && existingRec.notes ? existingRec.notes : ""
    }, sessionObj, { updatedAt: nowIso });

    const idx = list.findIndex(x => x.id === record.id);
    if (idx >= 0) list[idx] = record;
    else list.unshift(record);
    lastSavedSessionId = record.id;

    try {
      localStorage.setItem(VAULT_KEY, JSON.stringify(list));
      // Post-enhance Stage 6 report asynchronously right after module renders it
      setTimeout(() => enhanceStage6Report(record), 20);
      if (global.MindBridgeCloud && typeof global.MindBridgeCloud.onLocalSave === "function") {
        global.MindBridgeCloud.onLocalSave(record);
      }
      return { ok: true, id: record.id, total: list.length };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  function updateSessionNotes(sessionId, notesText) {
    if (!sessionId) return;
    const list = getSessions();
    const rec = list.find(x => x.id === sessionId);
    if (!rec) return;
    rec.notes = notesText;
    rec.updatedAt = new Date().toISOString();
    try { localStorage.setItem(VAULT_KEY, JSON.stringify(list)); } catch (e) {}
    if (global.MindBridgeCloud && typeof global.MindBridgeCloud.onLocalSave === "function") {
      clearTimeout(global._mbCloudNoteTimer);
      global._mbCloudNoteTimer = setTimeout(() => global.MindBridgeCloud.onLocalSave(rec), 900);
    }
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
    const data = {
      platform: "MindBridge Counselling Lab",
      exportedAt: new Date().toISOString(),
      version: "3.2",
      sessions: getSessions()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    triggerDownload(blob, `MindBridge_Session_Vault_Backup_${new Date().toISOString().slice(0, 10)}.json`);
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

  function triggerDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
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
  // 6. TRILINGUAL ENGINE (EN | తెలుగు | हिन्दी) — ZERO HTML EDITS NEEDED
  // ---------------------------------------------------------------------------
  let activeLang = "en";
  let nativePageLang = "en"; // Tracks the page's own internal EN/TE toggle state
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
    Object.keys(global.MINDBRIDGE_HI).forEach(k => {
      m.set(normKey(k), global.MINDBRIDGE_HI[k]);
    });
    normDictCache = { _src: global.MINDBRIDGE_HI, map: m };
    return m;
  }

  function lookupHindi(raw) {
    const dict = getNormDict();
    if (!dict || !raw) return null;
    const trimmed = normKey(raw);
    if (!trimmed) return null;
    if (dict.has(trimmed)) return dict.get(trimmed);
    // Strip leading emoji/icon prefix if present and retry
    const iconMatch = trimmed.match(/^([^\w"'(\[]+\s+)(.+)$/);
    if (iconMatch && dict.has(iconMatch[2])) {
      return iconMatch[1] + dict.get(iconMatch[2]);
    }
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

    // Disconnect observer while we mutate DOM to avoid feedback loop
    if (hiObserver) hiObserver.disconnect();

    // 1. Direct pass on [data-en] elements (skip Stage 6 report-paper so official English print report remains intact)
    document.querySelectorAll("[data-en]").forEach(el => {
      if (el.closest("#stage-6") || el.closest("#mbPosterOverlay")) return;
      const enVal = el.getAttribute("data-en");
      const hi = lookupHindi(enVal);
      if (hi && el.textContent !== hi) el.textContent = hi;
    });

    // 2. Walk visible text nodes for dynamic cards, simulators, modals & schedule tabs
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

    // Re-attach observer for dynamic stage transitions & simulator clicks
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
      alert("Hindi Pack (hindi-pack.js) is not in the root folder yet. Upload hindi-pack.js beside mindbridge-engine.js to enable full Hindi translation!");
      return;
    }

    const prevLang = activeLang;
    activeLang = targetLang;
    try { localStorage.setItem(LANG_KEY, activeLang); } catch (e) {}

    // If leaving Hindi, restore canonical English nodes first
    if (prevLang === "hi" && targetLang !== "hi") {
      restoreEnglishNodes();
    }

    // Sync underlying native page state (en vs te) via page's own toggleLanguage()
    if (targetLang === "te") {
      if (nativePageLang !== "te" && typeof global.toggleLanguage === "function") {
        global.toggleLanguage();
        nativePageLang = "te";
      }
    } else {
      // For both "en" and "hi", underlying page state must be canonical English
      if (nativePageLang === "te" && typeof global.toggleLanguage === "function") {
        global.toggleLanguage();
        nativePageLang = "en";
      }
    }

    if (targetLang === "hi") {
      applyHindiTranslation();
    }

    syncLangUI();
  }

  function getLanguage() {
    return activeLang;
  }

  // ---------------------------------------------------------------------------
  // 7. 40-MINUTE SMARTBOARD PERIOD TIMER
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
        if (timerSec > 0) {
          timerSec--;
          updateTimerDisplay();
        } else {
          clearInterval(timerInterval);
          timerInterval = null;
          updateTimerDisplay();
        }
      }, 1000);
    }
    updateTimerDisplay();
  }

  function resetPeriodTimer() {
    if (timerInterval) { clearInterval(timerInterval); timerInterval = null; }
    timerSec = 40 * 60;
    updateTimerDisplay();
  }

  // ---------------------------------------------------------------------------
  // 8. OFFLINE READ-ALOUD ACCESSIBILITY (en-IN / te-IN / hi-IN)
  // ---------------------------------------------------------------------------
  let isSpeaking = false;

  function stopSpeaking() {
    if ("speechSynthesis" in global) {
      try { global.speechSynthesis.cancel(); } catch (e) {}
    }
    isSpeaking = false;
    const btn = document.getElementById("mbSpeakBtn");
    if (btn) {
      btn.classList.remove("speaking");
      btn.textContent = "🔊 Read";
    }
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
    if (!("speechSynthesis" in global)) {
      alert("Read Aloud is not supported by this browser.");
      return;
    }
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
    if (btn) {
      btn.classList.add("speaking");
      btn.textContent = "⏹ Stop";
    }
    global.speechSynthesis.speak(utt);
  }

  // ---------------------------------------------------------------------------
  // 9. SHOW-OF-HANDS BULK TALLY (+1 / +5 / +10 & EXACT COUNTS GRID)
  // ---------------------------------------------------------------------------
  const tapSteps = { pre: 1, post: 1 };
  let isBulkDispatching = false;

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
        <button type="button" class="mb-step-btn" id="mbBulkToggle-${phase}">📋 Enter Show-of-Hands Counts</button>
      </div>
      <div class="mb-bulk-grid-wrap" id="mbBulkWrap-${phase}">
        <div class="mb-bulk-inputs" id="mbBulkGrid-${phase}">${cellsHtml}</div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <span style="font-size:0.78rem; color:#cbd5e1;">Type how many hands went up for each score (0–10), then tap Apply.</span>
          <button type="button" class="mb-bulk-apply" id="mbBulkApply-${phase}">✓ Apply Class Counts</button>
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
    });

    document.getElementById(`mbBulkApply-${phase}`).addEventListener("click", () => applyBulkCounts(phase));

    // Intercept clicks on thermometer columns when +5 or +10 step is active
    container.addEventListener("click", e => {
      if (isBulkDispatching || tapSteps[phase] <= 1) return;
      const col = e.target.closest(".thermo-col");
      if (!col) return;
      const idx = Array.prototype.indexOf.call(container.children, col);
      if (idx < 0 || idx > 10) return;
      const extra = tapSteps[phase] - 1;
      // Native onclick on col fires on this click (adds 1); defer extra clicks right after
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
  // 10. STATISTICAL RIGOUR MODE UI + ZERO-PII SESSION NOTES (STAGE 1, 6 & DASHBOARD)
  // ---------------------------------------------------------------------------
  function buildStatModeBox(isLight) {
    const mode = getStatMode();
    const box = document.createElement("div");
    box.className = "mb-stat-mode-box mb-no-print" + (isLight ? " light" : "");
    box.innerHTML = `
      <div class="mb-stat-mode-info">
        <strong>📐 Statistical Method (Psychometric Safeguard)</strong>
        <span>Anonymous classroom taps aren't linked by roll number — Anonymous Group Mode uses Welch's Independent <i>t</i>-test.</span>
      </div>
      <div class="mb-stat-pills">
        <button type="button" class="mb-stat-pill ${mode === 'independent' ? 'active' : ''}" data-stat-mode="independent">Anonymous Group (Welch's t)</button>
        <button type="button" class="mb-stat-pill ${mode === 'paired' ? 'active' : ''}" data-stat-mode="paired">Matched Roll-Order (Paired t)</button>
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

  function enhanceStage6Report(record) {
    const stage6 = document.getElementById("stage-6");
    if (!stage6) return;
    const reportPaper = stage6.querySelector(".report-paper");
    if (!reportPaper) return;

    // 1. Insert Statistical Mode Switcher right above #kpiGrid (once)
    const kpiGrid = document.getElementById("kpiGrid");
    if (kpiGrid && !document.getElementById("mbStage6StatBox")) {
      const box = buildStatModeBox(true);
      box.id = "mbStage6StatBox";
      kpiGrid.parentNode.insertBefore(box, kpiGrid);
    }
    syncStatModePills();

    // 2. Accurately label Welch's Independent t-Test vs Paired-Samples t-Test in Stage 6 DOM
    const mode = getStatMode();
    if (mode === "independent") {
      if (kpiGrid) {
        kpiGrid.querySelectorAll(".kpi-label").forEach(lbl => {
          if (/paired/i.test(lbl.textContent)) lbl.textContent = "Welch's Indep. t-Test";
        });
        kpiGrid.querySelectorAll(".kpi-sub").forEach(sub => {
          if (/students improved/i.test(sub.textContent)) {
            sub.textContent = sub.textContent.replace(/students improved/i, "above baseline M");
          }
        });
      }
      const infBody = document.getElementById("infTableBody");
      if (infBody) {
        infBody.querySelectorAll("td strong").forEach(st => {
          if (/paired-samples t-test/i.test(st.textContent)) {
            st.textContent = st.textContent.replace(/Paired-Samples t-Test/i, "Welch's Independent t-Test (Anonymous Group)");
          }
        });
      }
      const nar = document.getElementById("narrativeBox");
      if (nar && nar.innerHTML && !nar.innerHTML.includes("Welch's independent-samples")) {
        nar.innerHTML = nar.innerHTML
          .replace(/of students showing measurable improvement/gi, "of post-session responses scoring better than baseline mean (Welch's independent-samples comparison for anonymous group taps)")
          .replace(/of students improving/gi, "of post-session responses scoring better than baseline mean (Welch's independent-samples comparison for anonymous group taps)")
          .replace(/of students reporting (higher confidence|greater clarity)/gi, "of post-session responses scoring above baseline mean (Welch's independent-samples comparison)");
      }
    }

    // 3. Inject 🖨️ Takeaway Poster button next to Print / CSV in Stage 6 header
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

    // 4. Inject Zero-PII Counsellor Session Notes card below #narrativeBox
    const narBox = document.getElementById("narrativeBox");
    if (narBox) {
      let notesCard = document.getElementById("mbNotesCard");
      if (!notesCard) {
        notesCard = document.createElement("div");
        notesCard.id = "mbNotesCard";
        notesCard.className = "mb-notes-card";
        const quickTags = [
          "High student participation",
          "Quiet 1-on-1 check-in offered after class",
          "Summary shared with Principal",
          "Hostel Warden briefed (non-PII)",
          "Follow-up module scheduled"
        ];
        notesCard.innerHTML = `
          <div class="mb-notes-head">
            <h4>📝 Facilitator Reflections &amp; Follow-Up Plan (Zero Student Names / PII)</h4>
            <span class="mb-notes-saved" id="mbNotesSaved">Auto-saved locally</span>
          </div>
          <div class="mb-tag-row mb-no-print">
            ${quickTags.map(t => `<button type="button" class="mb-note-tag" data-tag="${t}">+ ${t}</button>`).join("")}
          </div>
          <textarea class="mb-notes-textarea mb-no-print" id="mbNotesInput" placeholder="Record classroom mood, key themes discussed, or institutional follow-up actions (never enter student names or admission numbers)..."></textarea>
          <div class="mb-notes-print-view" id="mbNotesPrintView"></div>
        `;
        narBox.parentNode.insertBefore(notesCard, narBox.nextSibling);

        const ta = notesCard.querySelector("#mbNotesInput");
        const pv = notesCard.querySelector("#mbNotesPrintView");
        const syncNotes = () => {
          const val = ta.value.trim();
          pv.textContent = val;
          notesCard.classList.toggle("empty-notes", !val);
          if (lastSavedSessionId) updateSessionNotes(lastSavedSessionId, ta.value);
          const sv = document.getElementById("mbNotesSaved");
          if (sv) { sv.textContent = "✓ Saved"; setTimeout(() => { sv.textContent = "Auto-saved locally"; }, 1400); }
        };
        ta.addEventListener("input", syncNotes);
        notesCard.querySelectorAll(".mb-note-tag").forEach(btn => {
          btn.addEventListener("click", () => {
            const tag = btn.getAttribute("data-tag");
            ta.value = ta.value.trim() ? (ta.value.trim() + " • " + tag) : tag;
            syncNotes();
          });
        });
      }
      const ta = notesCard.querySelector("#mbNotesInput");
      const pv = notesCard.querySelector("#mbNotesPrintView");
      if (record && typeof record.notes === "string") {
        ta.value = record.notes;
        pv.textContent = record.notes.trim();
        notesCard.classList.toggle("empty-notes", !record.notes.trim());
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 11. PRINTABLE 1-PAGE B&W A4 STUDENT TAKEAWAY POSTER (ALL 9 MODULES)
  // ---------------------------------------------------------------------------
  const DEFAULT_POSTERS = {
    "01_stress_lab": {
      title_en: "STRESS & ANGER RESET — STUDENT TAKEAWAY CARD",
      title_hi: "तनाव और गुस्सा नियंत्रण — छात्र मार्गदर्शिका",
      title_te: "ఒత్తిడి & కోపం నియంత్రణ — విద్యార్థి మార్గదర్శిని",
      sec1_title: "1. Spot Your Body Warning Signals Early",
      points_en: [
        "Notice tight shoulders, fast heartbeat, racing thoughts, or clenched fists before reacting.",
        "Pause for 10 seconds — the body's initial anger surge fades if you don't feed it.",
        "Sort your worries: put energy into 'In My Control' (study plan, sleep, asking help); release 'Out of My Control' (rumours, question paper difficulty)."
      ],
      points_hi: [
        "प्रतिक्रिया देने से पहले कंधों की जकड़न, तेज़ धड़कन या गुस्से के संकेत पहचानें।",
        "10 सेकंड रुकें — गहरी साँस लेने से गुस्से का पहला उफान शांत हो जाता है।",
        "अपनी ऊर्जा केवल 'मेरे नियंत्रण में' (पढ़ाई, नींद, मदद माँगना) पर लगाएँ।"
      ],
      points_te: [
        "కోపం లేదా ఒత్తిడి పెరిగే ముందే గుండె వేగం, భుజాల బిగుతును గుర్తించండి.",
        "10 సెకన్లు ఆగి 4–4–6 ప్రశాంత శ్వాస తీసుకోండి — కోపం వెంటనే తగ్గుతుంది.",
        "మీ నియంత్రణలో ఉన్న చదువు, నిద్ర, సహాయం అడగడంపైనే దృష్టి పెట్టండి."
      ],
      tool_en: "4–4–6 Calm Breath: Inhale slowly for 4s → Hold gently for 4s → Exhale slowly for 6s (repeat 3 times).",
      helplines: "School Counsellor • Tele-MANAS: 14416 (24×7 Free) • Childline India: 1098"
    },
    "02_pocso_shield": {
      title_en: "PERSONAL SAFETY SHIELD (POCSO ACT 2012) — STUDENT POSTER",
      title_hi: "व्यक्तिगत सुरक्षा कवच (POCSO 2012) — छात्र पोस्टर",
      title_te: "వ్యక్తిగత భద్రతా కవచం (POCSO 2012) — విద్యార్థి పోస్టర్",
      sec1_title: "Remember Your 3-Step NO – GO – TELL Rule",
      points_en: [
        "NO: Your body belongs to you. You have every right to say a loud, firm 'NO' to anyone—stranger, senior, or known adult.",
        "GO: Leave closed rooms, isolated spaces, or uncomfortable online chats immediately and move where trusted people are present.",
        "TELL: Unsafe secrets make you feel scared or pressured. Tell your Counsellor, Principal, Warden, Parent, or call 1098. It is NEVER your fault."
      ],
      points_hi: [
        "NO (नहीं): आपका शरीर आपका है। किसी भी असुरक्षित स्पर्श या बात पर ज़ोर से 'नहीं' कहें।",
        "GO (जाएँ): बंद कमरे, सुनसान जगह या असहज चैट से तुरंत सुरक्षित लोगों के पास चले जाएँ।",
        "TELL (बताएँ): असुरक्षित राज़ कभी न छिपाएँ। काउंसलर, प्राचार्य, वार्डन या 1098 को बताएँ। आपकी कभी कोई गलती नहीं होती।"
      ],
      points_te: [
        "NO: మీ శరీరం మీ హక్కు. ఎవరైనా అసౌకర్యంగా ప్రవర్తిస్తే గట్టిగా 'వద్దు' చెప్పండి.",
        "GO: ఒంటరి గదులు లేదా సురక్షితం కాని చోటు నుండి వెంటనే పెద్దల వద్దకు వెళ్లండి.",
        "TELL: భయపెట్టే రహస్యాలు దాచకండి. కౌన్సెలర్, ప్రిన్సిపాల్ లేదా 1098 కు చెప్పండి. అది ఎప్పుడూ మీ తప్పు కాదు."
      ],
      tool_en: "Online Safety: Never share private body photos. Block, save screenshot proof, and inform a trusted adult immediately.",
      helplines: "Childline India: 1098 (24×7 Free) • POCSO e-Box (NCPCR) • Cyber Crime: 1930 • School Counsellor"
    },
    "03_hostel_resilience": {
      title_en: "ROOTED & READY — HOSTEL COMFORT & BELONGING GUIDE",
      title_hi: "हॉस्टल जीवन और आत्मविश्वास — छात्र मार्गदर्शिका",
      title_te: "హాస్టల్ జీవితం & ఆత్మవిశ్వాసం — విద్యార్థి మార్గదర్శిని",
      sec1_title: "3 Daily Anchors That Shrink Homesickness Fast",
      points_en: [
        "1. Connection Anchor: Walk, play evening games, or eat dinner with at least 1 supportive buddy daily—never isolate in the dorm corner.",
        "2. Rhythm Anchor (5-Min Night Prep): Set uniform, books, and water bottle before sleep for a stress-free morning.",
        "3. Home-Bridge Anchor: Write 2 weekly wins in your diary to share proudly with parents on phone day."
      ],
      points_hi: [
        "1. जुड़ाव आधार: रोज़ कम से कम 1 अच्छे दोस्त के साथ खेलें या खाना खाएँ—अकेले न बैठें।",
        "2. दिनचर्या आधार: सोने से पहले यूनिफ़ॉर्म और किताबें तैयार रखें ताकि सुबह तनाव न हो।",
        "3. घर से जुड़ाव: हर सप्ताह 2 छोटी उपलब्धियाँ लिखें और फ़ोन-डे पर माता-पिता को सुनाएँ।"
      ],
      points_te: [
        "1. స్నేహ ఆధారం: రోజూ సాయంత్రం ఆటల్లో పాల్గొని కనీసం ఒక్క మంచి స్నేహితుడితో మాట్లాడండి.",
        "2. రాత్రి 5 నిమిషాల సన్నద్ధత: యూనిఫాం, పుస్తకాలు రాత్రే సిద్ధం చేసుకుంటే ఉదయం ప్రశాంతంగా ఉంటుంది.",
        "3. వారపు విజయాల డైరీ: ఫోన్ రోజు అమ్మానాన్నలకు చెప్పడానికి వారానికి 2 మంచి విషయాలు రాసుకోండి."
      ],
      tool_en: "Always inform the Hostel Warden, Nurse, or School Counsellor early if you feel unwell, lonely, or teased.",
      helplines: "Hostel Warden • School Counsellor • Tele-MANAS: 14416 • Childline: 1098"
    },
    "04_focus_boundaries_trust": {
      title_en: "FOCUS, SELF-CONTROL & FRIENDSHIP BOUNDARIES — STUDENT CARD",
      title_hi: "एकाग्रता, आत्म-नियंत्रण और दोस्ती की सीमाएँ — छात्र कार्ड",
      title_te: "ఏకాగ్రత, ఆత్మ నియంత్రణ & స్నేహ హద్దులు — విద్యార్థి కార్డ్",
      sec1_title: "3 Practical Tools for Classroom & Hostel Life",
      points_en: [
        "Thought Parking Lot (Focus): Keep a tiny corner box in your rough copy—park stray worries in 2 words ('after class') and return to the board.",
        "Zoom Out 2 Years (Attraction): Attraction is a normal feeling; action is your choice. Protect your studies and dignity with a calm boundary.",
        "Circles of Trust (Friend Betrayal): Wait 24 hours before reacting—never fight the same day. Reset your trust circle calmly without drama."
      ],
      points_hi: [
        "थॉट पार्किंग लॉट (एकाग्रता): रफ़ कॉपी के कोने में भटकाने वाला विचार 2 शब्दों में लिखें और तुरंत पाठ पर लौटें।",
        "2 साल आगे सोचें (आकर्षण): आकर्षण सामान्य है, पर निर्णय आपका है—अपनी पढ़ाई और आत्म-सम्मान की रक्षा करें।",
        "विश्वास के घेरे (दोस्ती में ठेस): प्रतिक्रिया से पहले 24 घंटे रुकें—बिना झगड़े के शांति से विनम्र दूरी बनाएँ।"
      ],
      points_te: [
        "థాట్ పార్కింగ్ లాట్: దృష్టి మళ్లించే ఆలోచనను రఫ్ బుక్ మూలలో 2 పదాల్లో రాసి వెంటనే పాఠంపై దృష్టి పెట్టండి.",
        "2 ఏళ్ల ముందు చూపు: ఆకర్షణ సహజం, కానీ నిర్ణయం మీ చేతిలో ఉంది—చదువు & ఆత్మగౌరవాన్ని కాపాడుకోండి.",
        "నమ్మక వలయాలు: స్నేహితులతో మనస్పర్థ వస్తే 24 గంటలు ఆగి ప్రశాంతంగా సరిహద్దు ఏర్పరచుకోండి."
      ],
      tool_en: "Active Micro-Anchor: Underline 1 key term every 10 minutes in class to keep working memory sharp.",
      helplines: "School Counsellor • Tele-MANAS: 14416 (24×7 Free) • Childline: 1098"
    },
    "05_peer_pressure_refusal": {
      title_en: "PEER PRESSURE & SUBSTANCE REFUSAL — R.E.A.L. POSTER",
      title_hi: "साथियों का दबाव और नशा निषेध — R.E.A.L. पोस्टर",
      title_te: "స్నేహితుల ఒత్తిడి & వ్యసనాల నివారణ — R.E.A.L. పోస్టర్",
      sec1_title: "Real India Fact: 91.5% of Indian Students (13–15 yrs) Are Tobacco-Free (GYTS-4)!",
      points_en: [
        "R — Refuse: Direct, calm 'No thanks, I don't use gutka/smoke/vape.'",
        "E — Explain: Brief goal reason — 'I protect my sports stamina and focus.'",
        "A — Avoid: Skip risky stalls/hangouts before pressure starts.",
        "L — Leave: Walk away immediately toward class, ground, or home."
      ],
      points_hi: [
        "R — Refuse: सीधा और शांत 'नहीं धन्यवाद, मैं यह नहीं लेता।' (91.5% छात्र तंबाकू-मुक्त हैं!)",
        "E — Explain: छोटा कारण — 'मैं अपनी सेहत और पढ़ाई पर ध्यान दे रहा हूँ।'",
        "A — Avoid: जोखिम वाली दुकानों या समूहों से पहले ही दूरी बनाएँ।",
        "L — Leave: दबाव बढ़ते ही तुरंत वहाँ से सुरक्षित जगह निकल जाएँ।"
      ],
      points_te: [
        "R — Refuse: స్పష్టంగా & ప్రశాంతంగా 'వద్దు, నేను ఇవి ముట్టుకోను' అని చెప్పండి (91.5% విద్యార్థులు పొగాకు రహితం!).",
        "E — Explain: 'నేను ఆటలు & పరీక్షల కోసం ఆరోగ్యం కాపాడుకుంటున్నాను' అని చిన్న కారణం చెప్పండి.",
        "A — Avoid / L — Leave: ప్రమాదకర దుకాణాలు/గుంపులకు దూరంగా ఉండి వెంటనే వెళ్లిపోండి."
      ],
      tool_en: "Indian Laws Protecting You: COTPA Sec. 6 (100-yard school ban) • PECA 2019 (E-cigarette ban) • JJ Act Sec. 77 (7 yrs jail for supplying minors).",
      helplines: "NMBA De-addiction: 14446 • Tobacco Quitline: 1800-11-2356 • NCB MANAS: 1933 • Tele-MANAS: 14416"
    },
    "06_digital_wellbeing": {
      title_en: "DIGITAL WELLBEING & CYBER SAFETY — STUDENT GOLDEN RULES",
      title_hi: "डिजिटल संतुलन और साइबर सुरक्षा — सुनहरे नियम",
      title_te: "డిజిటల్ శ్రేయస్సు & సైబర్ భద్రత — బంగారు నియమాలు",
      sec1_title: "5 Proven Phone Nudges & Cyber Safety Habits (IAP 2022 & NCERT)",
      points_en: [
        "Protect 8–9 hrs sleep & ≥1 hr outdoor play: Charge the phone across the room, never under the pillow.",
        "Hack back autoplay: Mute non-essential notifications, hide social/game apps off home screen, and try Grayscale (B&W).",
        "20–20–20 Eye Reset: Every 20 mins, look 20 feet away for 20 seconds.",
        "Cyber Safety: Never share OTPs, passwords, or private photos. For cyberbullying: Pause → Screenshot Evidence → Block → Tell Adult / 1930."
      ],
      points_hi: [
        "8–9 घंटे की नींद व 1 घंटा खेल बचाएँ: रात में फ़ोन बिस्तर से दूर चार्ज करें।",
        "फ़ोन सेटिंग्स बदलें: गैर-ज़रूरी नोटिफिकेशन बंद करें, सोशल ऐप्स हटाएँ और ग्रेस्केल (B&W) आज़माएँ।",
        "20–20–20 आँखों का आराम: हर 20 मिनट में 20 फीट दूर 20 सेकंड देखें।",
        "साइबर सुरक्षा: OTP, पासवर्ड या निजी फ़ोटो कभी न दें। परेशानी हो तो स्क्रीनशॉट लेकर बड़ों या 1930 को बताएँ।"
      ],
      points_te: [
        "రోజుకు 8–9 గంటల నిద్ర & 1 గంట ఆటలు ముఖ్యం: రాత్రి ఫోన్ తలగడ దగ్గర కాకుండా దూరంగా ఛార్జ్ చేయండి.",
        "అనవసర నోటిఫికేషన్లు ఆఫ్ చేసి, గ్రేస్కేల్ (B&W) వాడండి & ప్రతి 20 నిమిషాలకు 20 సెకన్లు కళ్లకు విశ్రాంతి ఇవ్వండి.",
        "OTP, పాస్‌వర్డ్, వ్యక్తిగత ఫోటోలు ఎవరికీ పంపకండి. సైబర్ వేధింపు జరిగితే స్క్రీన్‌షాట్ తీసి 1930 కు చెప్పండి."
      ],
      tool_en: "Study Rule: Keep phone silent & out of sight during study hour; write doubts on rough paper to check at the end.",
      helplines: "National Cyber Crime: 1930 (cybercrime.gov.in) • Tele-MANAS: 14416 • Childline: 1098"
    },
    "07_exam_readiness_memory": {
      title_en: "EXAM READINESS & MEMORY SKILLS — BOARD EXAM TOOLKIT",
      title_hi: "परीक्षा की तैयारी और स्मरण कौशल — बोर्ड परीक्षा टूलकिट",
      title_te: "పరీక్షల సన్నద్ధత & జ్ఞాపకశక్తి — బోర్డు పరీక్షా మార్గదర్శిని",
      sec1_title: "3 Proven Memory & Exam-Hall Tools (Roediger, Dunlosky & Science 2011)",
      points_en: [
        "1. Blank-Sheet Active Recall: Read 2 pages, close the book, write 3 key points from memory — cuts forgetting in half (61% vs 40% at 1 week)!",
        "2. 1–3–7 Spaced Revision: Revise on Day 1, Day 3, and Day 7; mix 2 subjects per evening instead of all-night cramming.",
        "3. Pre-Exam Worry Dump + Arousal Reframe: Write fears on rough paper for 10 mins before the exam; view a fast heartbeat as oxygen fuel for your brain!"
      ],
      points_hi: [
        "1. ब्लैंक-शीट एक्टिव रिकॉल: 2 पेज पढ़कर किताब बंद करें और याद आए 3 मुख्य बिंदु लिखें — याददाश्त दोगुनी पक्की होती है!",
        "2. 1–3–7 स्पेस्ड रिवीजन: दिन 1, 3 और 7 पर दोहराएँ; पूरी रात जागने के बजाय 7.5–8 घंटे की नींद लें।",
        "3. 10-मिनट वरी डंप: परीक्षा से पहले चिंताएँ रफ़ कागज़ पर लिखकर अलग रख दें और तेज़ धड़कन को मस्तिष्क की ऊर्जा मानें।"
      ],
      points_te: [
        "1. బ్లాంక్-షీట్ రీకాల్: 2 పేజీలు చదివాక పుస్తకం మూసి 3 ముఖ్య పాయింట్లు రఫ్ పేపర్‌పై రాయండి — మతిమరుపు సగానికి తగ్గుతుంది!",
        "2. 1–3–7 స్పేస్డ్ రివిజన్: 1, 3, 7 రోజుల్లో రివిజన్ చేసి, పరీక్ష ముందు రాత్రి 7.5–8 గంటలు హాయిగా నిద్రపోండి.",
        "3. 10 నిమిషాల వరీ డంప్: భయాలను పేపర్‌పై రాసి పక్కన పెట్టండి; గుండె వేగాన్ని మెదడుకు ఆక్సిజన్ శక్తిగా భావించండి!"
      ],
      tool_en: "Exam-Hall Rule: If you blank out on Q1, circle it, answer 2 easy questions first, and write Given + Formula for step marks!",
      helplines: "NCERT Manodarpan: 8448440632 • CBSE Exam Helpline: 1800-11-8004 • Tele-MANAS: 14416"
    },
    "08_strengths_career_exploration": {
      title_en: "STRENGTHS & CAREER EXPLORATION — OFFICIAL INDIAN ROADMAP",
      title_hi: "प्रतिभा पहचान और करियर मार्गदर्शन — भारतीय रोडमैप",
      title_te: "ప్రతిభ గుర్తింపు & కెరీర్ మార్గదర్శనం — భారతీయ మార్గాలు",
      sec1_title: "Match Your Strengths (RIASEC) + Values + Free Govt. Portals",
      points_en: [
        "Explore 3,000+ careers across 53 sectors — never limit yourself to just 2 degrees!",
        "Know your Holland Code: Realistic (Builder) • Investigative (Thinker) • Artistic (Creator) • Social (Helper) • Enterprising (Leader) • Conventional (Organiser).",
        "Use your 4Cs: Concern (plan calmly), Control (choose by fit, not peer pressure), Curiosity (check real data), Confidence (build Plan A + parallel Plan B)."
      ],
      points_hi: [
        "भारत में 53 क्षेत्रों में 3,000+ करियर विकल्प हैं — खुद को सिर्फ़ 2 डिग्रियों तक सीमित न रखें!",
        "अपनी RIASEC रुचियों और कार्य मूल्यों को पहचानें; दोस्तों की नकल के बजाय अपनी प्रतिभा से विषय चुनें।",
        "पॉलिटेक्निक, ITI, CUET, NDA, नर्सिंग, डिज़ाइन, कानून व सिविल सेवा — सभी रास्ते सम्मानजनक हैं। हमेशा प्लान A + प्लान B रखें।"
      ],
      points_te: [
        "భారతదేశంలో 53 రంగాల్లో 3,000+ కెరీర్ అవకాశాలు ఉన్నాయి — కేవలం 2 డిగ్రీలకే పరిమితం కాకండి!",
        "మీ RIASEC ఆసక్తులు & విలువల ఆధారంగా స్ట్రీమ్ ఎంచుకోండి; ఎప్పుడూ బలమైన ప్లాన్ A + ప్లాన్ B సిద్ధంగా ఉంచుకోండి.",
        "పాలిటెక్నిక్, ITI, CUET, NDA, నర్సింగ్, డిజైన్, లా & సివిల్స్ వంటి అనేక ప్రభుత్వ అవకాశాలను అన్వేషించండి."
      ],
      tool_en: "Free Official Portals: tamanna.ncert.gov.in (7 Aptitudes + 50 Career Cards) • ncs.gov.in (3,000+ Careers) • scholarships.gov.in (NSP).",
      helplines: "School Counsellor • NCERT Tamanna: tamanna.ncert.gov.in • National Career Service: ncs.gov.in"
    },
    "09_antibullying_upstander": {
      title_en: "SAFE CAMPUS & 4D UPSTANDER ACTION — STUDENT PLEDGE POSTER",
      title_hi: "सुरक्षित विद्यालय और 4D अपस्टैंडर — छात्र संकल्प पोस्टर",
      title_te: "సురక్షిత పాఠశాల & 4D Upstander — విద్యార్థి ప్రతిజ్ఞ పోస్టర్",
      sec1_title: "3 Signals of Bullying & 4 Safe Non-Violent Upstander Moves (CBSE Acad.-17/2015)",
      points_en: [
        "Spot Bullying (3 Signals): Intentional Hurt + Repeated Pattern + Power Imbalance (never 'just joking').",
        "1. Direct: Calm 'Not cool, stop.'  |  2. Distract: 'Hey, come sit with us!'",
        "3. Delegate: Privately inform Teacher, Counsellor, Warden, or Anti-Bullying Committee.",
        "4. Delay & Comfort: Check in with the classmate right after — one supportive friend cuts pain in half!"
      ],
      points_hi: [
        "बुलिंग के 3 संकेत: जानबूझकर दुख देना + बार-बार करना + ताकत/समूह का दबाव।",
        "1. Direct: शांत स्वर में 'यह ठीक नहीं है, बंद करो'  |  2. Distract: 'चलो हमारे साथ बैठो!'",
        "3. Delegate: चुपचाप शिक्षक, काउंसलर, वार्डन या एंटी-बुलिंग कमेटी को बताएँ।",
        "4. Delay/Comfort: बाद में साथी का हाल पूछें — एक भी सहयोगी मित्र बहुत बड़ा सहारा बनता है।"
      ],
      points_te: [
        "వేధింపు 3 సంకేతాలు: ఉద్దేశపూర్వక బాధ + పదేపదే చేయడం + బలప్రదర్శన.",
        "1. Direct: ప్రశాంతంగా 'ఇది తప్పు, ఆపండి'  |  2. Distract: 'పద మాతో కలిసి కూర్చుందాం!'",
        "3. Delegate: టీచర్, కౌన్సెలర్ లేదా వార్డెన్‌కు గోప్యంగా చెప్పండి  |  4. Delay: స్నేహితుడికి తోడుగా నిలబడండి."
      ],
      tool_en: "CBSE Zero-Branding Principle: Reporting keeps classmates safe (it is NOT snitching), and everyone gets guidance to grow.",
      helplines: "School Anti-Bullying Committee / Counsellor • Childline: 1098 • Cyber Helpline: 1930 • Tele-MANAS: 14416"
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
    const school = schoolEl ? schoolEl.value : "MindBridge Counselling Lab";
    const grade = gradeEl ? gradeEl.value : "Classes 6–12";
    const fac = facEl ? facEl.value : "School Counsellor";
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
          <ul class="mb-poster-list">
            ${p.points_en.map(x => `<li>${x}</li>`).join("")}
          </ul>
        </div>

        ${secondPoints ? `
          <div class="mb-poster-section">
            <h3>${secondHeading}</h3>
            <ul class="mb-poster-list">
              ${secondPoints.map(x => `<li>${x}</li>`).join("")}
            </ul>
          </div>
        ` : ""}

        <div class="mb-poster-section">
          <h3>Quick Daily Action / Key Rule</h3>
          <p style="font-size:0.94rem; font-weight:700;">${p.tool_en}</p>
        </div>

        <div class="mb-poster-helplines">
          24×7 FREE &amp; CONFIDENTIAL HELP: ${p.helplines}
        </div>

        <div class="mb-poster-foot">
          <span><strong>Facilitator:</strong> ${fac}</span>
          <span><strong>MindBridge Counselling Lab</strong> • Student Wellbeing &amp; Guidance</span>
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
      <div class="mb-poster-dialog">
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
    setTimeout(() => {
      global.print();
      setTimeout(cleanup, 1200);
    }, 80);
  }

  // ---------------------------------------------------------------------------
  // 12. PWA INSTALL + SERVICE WORKER + BOOTSTRAP AUTO-INJECTION
  // ---------------------------------------------------------------------------
  let deferredInstallPrompt = null;

  function loadSharedAssets() {
    const prefix = getAssetPrefix();
    const head = document.head || document.getElementsByTagName("head")[0];
    if (!head) return;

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
      sc.onload = () => {
        if (activeLang === "hi") applyHindiTranslation();
      };
      head.appendChild(sc);
    }

    // 3b. Drop-In Firebase Email/Password Cloud Sync Pack
    if (!global.MindBridgeCloud && !document.querySelector('script[src*="cloud-sync.js"]')) {
      const cs = document.createElement("script");
      cs.src = prefix + "cloud-sync.js";
      cs.async = true;
      head.appendChild(cs);
    }

    // 4. Register Offline Service Worker (https / localhost only)
    if ("serviceWorker" in navigator && (global.location.protocol === "https:" || global.location.hostname === "localhost" || global.location.hostname === "127.0.0.1")) {
      navigator.serviceWorker.register(prefix + "sw.js").catch(() => {});
    }
  }

  function injectTopbarControls() {
    const isModule = !!document.getElementById("stage-1");

    // 1. Replace #langBtn with sleek 3-way Trilingual Switch (EN | తెలుగు | हिन्दी)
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

    // 2. 40-Min Smartboard Period Timer (on all 9 module pages)
    if (isModule && !document.getElementById("mbTimerPill")) {
      const pill = document.createElement("div");
      pill.id = "mbTimerPill";
      pill.className = "mb-timer-pill mb-no-print";
      pill.title = "40-Minute Class Period Pacer";
      pill.innerHTML = `
        <span>⏱</span>
        <span id="mbTimerText">40:00</span>
        <button type="button" class="mb-timer-btn" id="mbTimerPlay" title="Start / Pause Timer">▶</button>
        <button type="button" class="mb-timer-btn" id="mbTimerReset" title="Reset to 40:00">↻</button>
      `;
      actionsContainer.insertBefore(pill, actionsContainer.firstChild);
      document.getElementById("mbTimerPlay").addEventListener("click", togglePeriodTimer);
      document.getElementById("mbTimerReset").addEventListener("click", resetPeriodTimer);
    }

    // 3. Offline Read Aloud Button (all pages)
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

    // 4. PWA Install Button (revealed automatically when beforeinstallprompt fires)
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

  function injectModuleEnhancements() {
    // 1. Bulk Tally Bars above Pre & Post Thermometers
    injectBulkTally("pre");
    injectBulkTally("post");

    // 2. Statistical Rigour Toggle in Stage 1
    const setupGrid = document.querySelector("#stage-1 .setup-grid");
    if (setupGrid && !document.getElementById("mbStage1StatBox")) {
      const box = buildStatModeBox(false);
      box.id = "mbStage1StatBox";
      setupGrid.parentNode.insertBefore(box, setupGrid.nextSibling);
    }

    // 3. Statistical Rigour Toggle on Dashboard (inside combinedReportSection)
    const combKpis = document.getElementById("combKpis");
    if (combKpis && !document.getElementById("mbDashStatBox")) {
      const box = buildStatModeBox(true);
      box.id = "mbDashStatBox";
      combKpis.parentNode.insertBefore(box, combKpis);
    }

    // 4. 1-Page Takeaway Poster CTA Bar in Stage 5
    const stage5Panel = document.querySelector("#stage-5 .glass-panel");
    if (stage5Panel && !document.getElementById("mbStage5PosterBar")) {
      const pBar = document.createElement("div");
      pBar.id = "mbStage5PosterBar";
      pBar.className = "mb-poster-cta-bar mb-no-print";
      pBar.innerHTML = `
        <div>
          <strong style="display:block; font-size:0.95rem; color:#ecfdf5;">📄 Hostel &amp; Classroom Notice Board Takeaway</strong>
          <span style="font-size:0.82rem; color:#cbd5e1;">Generate a crisp ink-saving 1-page B&amp;W A4 summary poster (English + हिन्दी / తెలుగు) with helplines.</span>
        </div>
        <button type="button" class="mb-poster-btn" id="mbStage5PosterBtn">🖨️ Print 1-Page Student Poster</button>
      `;
      stage5Panel.appendChild(pBar);
      document.getElementById("mbStage5PosterBtn").addEventListener("click", openTakeawayPoster);
    }

    // 5. Keyboard Presenter Controls (← / → / PageUp / PageDown) for Wireless Clickers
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


  // ---------------------------------------------------------------------------
  // 13. v3.1 CLINICAL CRISIS SOP, PRIVACY CURTAIN, HIGH-CONTRAST & OFFLINE BADGE
  // ---------------------------------------------------------------------------
  let fontScalePct = 100;

  function applyFontScale(pct) {
    fontScalePct = Math.max(90, Math.min(125, Math.round(pct)));
    document.documentElement.style.fontSize = fontScalePct + "%";
    try { localStorage.setItem(FONT_SCALE_KEY, String(fontScalePct)); } catch (e) {}
  }

  function stepFontScale(delta) {
    applyFontScale(fontScalePct + delta);
  }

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
    ov.innerHTML = `
      <div class="mb-curtain-card">
        <div class="mb-curtain-orb">M</div>
        <h2>MindBridge Counselling Lab</h2>
        <p>Pause &amp; take one slow breath together. Screen paused to protect classroom and batch privacy.</p>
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

  function openCrisisSOP() {
    let ov = document.getElementById("mbCrisisModal");
    if (!ov) {
      ov = document.createElement("div");
      ov.id = "mbCrisisModal";
      ov.className = "mb-modal-overlay mb-no-print";
      ov.innerHTML = `
        <div class="mb-modal-box" role="dialog" aria-modal="true" aria-label="Crisis and Disclosure Standard Operating Procedure">
          <div class="mb-modal-head crisis">
            <h3>🚨 Immediate Crisis &amp; Disclosure SOP (Indian Schools)</h3>
            <button type="button" class="mb-modal-close" id="mbCrisisClose">✕ Close</button>
          </div>
          <div class="mb-modal-body">
            <div class="mb-sop-step urgent">
              <h4>Step 1: Immediate 60-Second Classroom Containment (Never Interrogate in Public)</h4>
              <ul>
                <li><strong>Pause the activity calmly</strong> (press <b>B</b> or tap <b>🕶️</b> to put up the Privacy Curtain if needed).</li>
                <li><strong>Protect dignity:</strong> Never ask detailed questions about abuse, self-harm, or trauma in front of classmates.</li>
                <li><strong>Reassure briefly:</strong> <em>"Thank you for telling me. You are safe and it is not your fault. Let's talk privately right after class."</em></li>
                <li><strong>Ground the class:</strong> Lead 2 slow breaths, assign a calm reflection task, and ensure a trusted teacher stays with the group while you accompany the student privately.</li>
              </ul>
            </div>

            <div class="mb-sop-step legal">
              <h4>Step 2: Mandatory Reporting Workflow — POCSO Act, 2012 (Sections 19, 21, 23 &amp; 24)</h4>
              <ul>
                <li><strong>Section 19 (Mandatory Reporting):</strong> Any school staff member or counsellor with knowledge or apprehension of sexual offence against a child (&lt;18 yrs) MUST report it to the Special Juvenile Police Unit (SJPU) or local police—never conduct an informal internal compromise.</li>
                <li><strong>Section 21 (Accountability):</strong> Failure to report a known offence under Section 19 is punishable by law.</li>
                <li><strong>Section 23 (Strict Identity Protection):</strong> Never disclose the child's name, class, photo, or identifying details to peers, WhatsApp groups, or unauthorised staff.</li>
                <li><strong>School Escalation:</strong> Inform the <strong>Principal / Head of Institution</strong> and <strong>School POCSO / Child Protection Committee</strong> immediately, record using an anonymised internal case code in a locked register, and dial <strong>Childline 1098</strong> for immediate Child Welfare Committee (CWC) support.</li>
              </ul>
            </div>

            <div class="mb-sop-step">
              <h4>Step 3: Acute Emotional Distress, Self-Harm Risk or Bullying</h4>
              <ul>
                <li><strong>Never leave a distressed or suicidal student alone</strong>—maintain warm, calm supervision until safe handover to Parent/Guardian, Medical Officer, or Emergency Referral.</li>
                <li><strong>Hostel Safety:</strong> If home release poses an immediate physical abuse risk, coordinate safely with the Principal, CWC / Childline <b>1098</b>, and District Child Protection Unit (DCPU) before notifying an alleged abuser.</li>
                <li><strong>Scope Boundary:</strong> MindBridge is a <b>Tier-1 universal group psychoeducation tool</b>—not a diagnostic or clinical therapy substitute. Escalate Tier-2/Tier-3 needs to qualified mental health professionals.</li>
              </ul>
            </div>

            <div class="mb-helpline-grid">
              <div class="mb-hl-card"><strong>1098</strong><span>Childline India (24×7 Free)</span></div>
              <div class="mb-hl-card"><strong>14416</strong><span>Tele-MANAS Mental Health</span></div>
              <div class="mb-hl-card"><strong>112</strong><span>National Emergency / Police</span></div>
              <div class="mb-hl-card"><strong>1930</strong><span>National Cyber Crime</span></div>
              <div class="mb-hl-card"><strong>14446</strong><span>NMBA De-addiction Help</span></div>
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

    const markReady = label => {
      pill.classList.remove("pending");
      txt.textContent = label;
    };

    if (global.location.protocol === "file:") {
      markReady("Offline Local");
      return;
    }

    if ("caches" in global) {
      global.caches.keys().then(keys => {
        const hasMB = keys.some(k => k.indexOf("mindbridge") === 0);
        if (hasMB) {
          markReady(navigator.onLine ? "Offline Ready" : "Offline Active");
        } else if (navigator.serviceWorker && navigator.serviceWorker.controller) {
          markReady("Offline Ready");
        } else {
          pill.classList.add("pending");
          txt.textContent = navigator.onLine ? "Caching..." : "Offline";
        }
      }).catch(() => markReady("Offline Ready"));
    } else {
      markReady(navigator.onLine ? "Online" : "Offline");
    }
  }

  function injectV31TopbarControls() {
    const actionsContainer = document.querySelector(".top-actions, .nav-actions");
    if (!actionsContainer) return;

    // 1. Live Offline Ready Indicator
    if (!document.getElementById("mbOfflinePill")) {
      const off = document.createElement("span");
      off.id = "mbOfflinePill";
      off.className = "mb-offline-pill pending mb-no-print";
      off.title = "Shows whether pages & modules are cached for offline classroom use";
      off.innerHTML = `<span class="mb-offline-dot"></span><span id="mbOfflineText">Checking...</span>`;
      actionsContainer.appendChild(off);
      updateOfflineStatusBadge();
      global.addEventListener("online", updateOfflineStatusBadge);
      global.addEventListener("offline", updateOfflineStatusBadge);
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.ready.then(() => setTimeout(updateOfflineStatusBadge, 450)).catch(() => {});
      }
    }

    // 2. Smartboard Display & Privacy Controls (A− / A+ / High-Contrast ◐ / Privacy Curtain 🕶️)
    if (!document.getElementById("mbDisplaySeg")) {
      const seg = document.createElement("div");
      seg.id = "mbDisplaySeg";
      seg.className = "mb-display-seg mb-no-print";
      seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", "Smartboard Display and Privacy Controls");
      seg.innerHTML = `
        <button type="button" class="mb-disp-btn" id="mbFontDown" title="Decrease Text Size">A−</button>
        <button type="button" class="mb-disp-btn" id="mbFontUp" title="Increase Text Size for Back Benchers">A+</button>
        <button type="button" class="mb-disp-btn" id="mbContrastBtn" title="Projector-Safe High Contrast Mode">◐</button>
        <button type="button" class="mb-disp-btn" id="mbCurtainBtn" title="Privacy Curtain / Blank Screen (Shortcut: B)">🕶️</button>
      `;
      actionsContainer.appendChild(seg);
      document.getElementById("mbFontDown").addEventListener("click", () => stepFontScale(-8));
      document.getElementById("mbFontUp").addEventListener("click", () => stepFontScale(8));
      document.getElementById("mbContrastBtn").addEventListener("click", toggleHighContrast);
      document.getElementById("mbCurtainBtn").addEventListener("click", togglePrivacyCurtain);
    }

    // 3. One-Tap Crisis & Disclosure SOP Button (available on EVERY page!)
    if (!document.getElementById("mbCrisisBtn")) {
      const cb = document.createElement("button");
      cb.type = "button";
      cb.id = "mbCrisisBtn";
      cb.className = "mb-crisis-pill mb-no-print";
      cb.title = "Immediate Crisis Grounding & POCSO Sec. 19 Reporting Protocol";
      cb.textContent = "🚨 Crisis SOP";
      cb.addEventListener("click", openCrisisSOP);
      actionsContainer.appendChild(cb);
    }

    // Restore persisted High Contrast & Font Scale preferences
    try {
      if (localStorage.getItem(CONTRAST_KEY) === "1") setHighContrast(true);
      const savedFs = Number(localStorage.getItem(FONT_SCALE_KEY));
      if (savedFs >= 90 && savedFs <= 125) applyFontScale(savedFs);
    } catch (e) {}

    // Global keyboard shortcuts: B = Privacy Curtain, Esc = close curtain/modals
    if (!global._mbV31KeysBound) {
      global._mbV31KeysBound = true;
      document.addEventListener("keydown", e => {
        const tag = document.activeElement ? document.activeElement.tagName : "";
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        if (e.key === "b" || e.key === "B") {
          togglePrivacyCurtain();
        } else if (e.key === "Escape") {
          const curt = document.getElementById("mbPrivacyCurtain");
          if (curt) curt.classList.remove("open");
          document.querySelectorAll(".mb-modal-overlay.open").forEach(m => m.classList.remove("open"));
        }
      });
    }
  }

  function bootstrapV3() {
    loadSharedAssets();
    injectTopbarControls();
    injectV31TopbarControls();
    injectModuleEnhancements();

    // Restore saved language preference across pages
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

  // Load CSS/Manifest early to prevent layout shift, then run DOM bootstrap cleanly
  loadSharedAssets();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrapV3);
  } else {
    setTimeout(bootstrapV3, 0);
  }

  // Export Public API (100% backward-compatible with v2.0 + v3.0 additions)
  global.MindBridgeEngine = {
    version: "3.2",
    mean,
    variance,
    sd,
    median,
    mode,
    descriptives,
    pairedTTest,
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
    updateSessionNotes,
    deleteSession,
    replaceSessionsFromCloud,
    clearVault,
    exportVaultJSON,
    importVaultJSON,
    triggerDownload,
    toggleFullscreen,
    // v3.0 Public Helpers
    getAssetPrefix,
    getLanguage,
    setLanguage,
    applyHindiTranslation,
    getStatMode,
    setStatMode,
    togglePeriodTimer,
    resetPeriodTimer,
    speakActiveStage,
    stopSpeaking,
    openTakeawayPoster,
    printTakeawayPoster,
    // v3.1 Clinical & Smartboard Helpers
    openCrisisSOP,
    togglePrivacyCurtain,
    toggleHighContrast,
    stepFontScale
  };
})(window);

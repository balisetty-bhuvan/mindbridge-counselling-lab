/**
 * MindBridge Counselling Lab — Core Statistical, Visualization & Vault Engine (v2.0)
 * Author: Balachetti Bhuvan (School Counsellor, EMRS G. Madugula | NCERT DCGC)
 * 100% Client-Side & Offline-Capable | Zero PII Stored | DPDP Act 2023 Compliant
 */
(function (global) {
  "use strict";

  const VAULT_KEY = "mindbridge_session_vault_v2";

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
      n,
      mean: m,
      median: med,
      mode: mode(a),
      sd: Math.sqrt(v),
      variance: v,
      min: a[0],
      max: a[n - 1],
      range: a[n - 1] - a[0],
      q1,
      q3,
      iqr: q3 - q1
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

  // Regularized lower/upper incomplete gamma for Chi-Square p-value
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
    } else {
      return 1 - gammaQ(a, x);
    }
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

  // Exact two-tailed critical t value (alpha = 0.05 default) via binary search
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
  // 3. INFERENTIAL TESTS
  // ---------------------------------------------------------------------------
  function pairedTTest(preArr, postArr, higherIsBetter = false) {
    const pre = cleanNumbers(preArr);
    const post = cleanNumbers(postArr);
    const n = Math.min(pre.length, post.length);
    if (n < 2) return null;

    // If higherIsBetter is false (e.g., SUDS stress), positive change = Pre - Post (reduction)
    // If higherIsBetter is true (e.g., Focus/Confidence), positive change = Post - Pre (gain)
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
      n,
      df,
      meanPre: mPre,
      meanPost: mPost,
      meanDiff: mDiff,
      sdDiff,
      seDiff,
      t,
      p,
      ciLow,
      ciHigh,
      cohenD,
      effectLabel: effectSizeLabel(cohenD),
      improvedCount: improved,
      improvedPct: (improved / n) * 100,
      pctChange
    };
  }

  // Welch's Independent-Samples t-Test (e.g., Boys vs Girls cohort comparison)
  function welchTTest(groupA, groupB) {
    const a = cleanNumbers(groupA);
    const b = cleanNumbers(groupB);
    if (a.length < 2 || b.length < 2) return null;
    const mA = mean(a), mB = mean(b);
    const vA = variance(a), vB = variance(b);
    const nA = a.length, nB = b.length;
    const se = Math.sqrt(vA / nA + vB / nB);
    if (se === 0) return { nA, nB, mA, mB, diff: mA - mB, t: 0, df: nA + nB - 2, p: 1, cohenD: 0 };
    const t = (mA - mB) / se;
    const num = Math.pow(vA / nA + vB / nB, 2);
    const den = (Math.pow(vA / nA, 2) / (nA - 1)) + (Math.pow(vB / nB, 2) / (nB - 1));
    const df = num / den;
    const p = tTestTwoTailedP(Math.abs(t), df);
    const pooledSD = Math.sqrt(((nA - 1) * vA + (nB - 1) * vB) / (nA + nB - 2));
    const cohenD = pooledSD > 0 ? (mA - mB) / pooledSD : 0;
    return { nA, nB, mA, mB, sdA: Math.sqrt(vA), sdB: Math.sqrt(vB), diff: mA - mB, t, df, p, cohenD, effectLabel: effectSizeLabel(cohenD) };
  }

  // Chi-Square Goodness-of-Fit (tests if categorical taps are concentrated vs uniform)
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

  // Chi-Square Test of Independence (matrix: array of rows, each row is array of counts)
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
        if (exp > 0) {
          chi2 += Math.pow(Number(matrix[i][j] || 0) - exp, 2) / exp;
        }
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
        <line x1="42" y1="${toY(maxVal/2)}" x2="295" y2="${toY(maxVal/2)}" stroke="#e2e8f0" stroke-dasharray="4 3"/>
        <text x="14" y="${yTop + 4}" font-size="10" fill="#64748b">${maxVal}</text>
        <text x="18" y="${toY(maxVal/2) + 4}" font-size="10" fill="#64748b">${maxVal/2}</text>
        <text x="18" y="${yBase + 4}" font-size="10" fill="#64748b">0</text>

        <!-- Pre Bar + SD Whisker -->
        <rect x="82" y="${preTop}" width="58" height="${preH}" rx="6" fill="${preColor}" opacity="0.9"/>
        <line x1="111" y1="${preErrHi}" x2="111" y2="${preErrLo}" stroke="#0f172a" stroke-width="2"/>
        <line x1="101" y1="${preErrHi}" x2="121" y2="${preErrHi}" stroke="#0f172a" stroke-width="2"/>
        <line x1="101" y1="${preErrLo}" x2="121" y2="${preErrLo}" stroke="#0f172a" stroke-width="2"/>
        <text x="111" y="${Math.max(14, preErrHi - 6)}" text-anchor="middle" font-size="11" font-weight="800" fill="#0f172a">${mPre.toFixed(2)} ± ${sdPre.toFixed(1)}</text>
        <text x="111" y="194" text-anchor="middle" font-size="11" font-weight="700" fill="#334155">${preLabel}</text>

        <!-- Post Bar + SD Whisker -->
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
  // 5. LOCAL SESSION VAULT (SAVE, LOAD, BACKUP & RESTORE)
  // ---------------------------------------------------------------------------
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
    const record = Object.assign({
      id: "MB-" + Date.now() + "-" + Math.floor(Math.random() * 1000),
      savedAt: new Date().toISOString()
    }, sessionObj);
    // Replace if same ID exists, else prepend
    const idx = list.findIndex(x => x.id === record.id);
    if (idx >= 0) list[idx] = record;
    else list.unshift(record);
    try {
      localStorage.setItem(VAULT_KEY, JSON.stringify(list));
      return { ok: true, id: record.id, total: list.length };
    } catch (e) {
      return { ok: false, error: e.message };
    }
  }

  function deleteSession(id) {
    const list = getSessions().filter(x => x.id !== id);
    localStorage.setItem(VAULT_KEY, JSON.stringify(list));
    return list.length;
  }

  function clearVault() {
    localStorage.removeItem(VAULT_KEY);
  }

  function exportVaultJSON() {
    const data = {
      platform: "MindBridge Counselling Lab",
      exportedAt: new Date().toISOString(),
      version: "2.0",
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

  // ---------------------------------------------------------------------------
  // 6. SMARTBOARD FULLSCREEN HELPER
  // ---------------------------------------------------------------------------
  function toggleFullscreen() {
    const doc = document;
    const el = doc.documentElement;
    const fsEl = doc.fullscreenElement || doc.webkitFullscreenElement || doc.msFullscreenElement;
    if (!fsEl) {
      const req = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen;
      if (req) {
        Promise.resolve(req.call(el)).catch(() => {
          alert("Tip: Press F11 on your keyboard to toggle Full Screen mode.");
        });
      } else {
        alert("Tip: Press F11 on your keyboard to toggle Full Screen mode.");
      }
    } else {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen || doc.msExitFullscreen;
      if (exit) {
        Promise.resolve(exit.call(doc)).catch(() => {});
      }
    }
  }

  // Export Public API
  global.MindBridgeEngine = {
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
    deleteSession,
    clearVault,
    exportVaultJSON,
    importVaultJSON,
    triggerDownload,
    toggleFullscreen
  };
})(window);

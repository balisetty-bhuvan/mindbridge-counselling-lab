/**
 * MindBridge Counselling Lab — Offline-First Service Worker (v4.0)
 * Caches homepage, dashboard, all 9 modules, shared UI CSS, engine, Hindi pack & cloud-sync.
 * Offline use is supported after the initial successful loading and caching of assets.
 */
const SW_VERSION = "4.1";
const CACHE_NAME = "mindbridge-lab-v4.1";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./dashboard.html",
  "./mindbridge-engine.js",
  "./mindbridge-ui.css",
  "./hindi-pack.js",
  "./cloud-sync.js",
  "./module-patches-v4.js",
  "./manifest.json",
  "./worksheets/01_stress_lab.html",
  "./worksheets/02_pocso_shield.html",
  "./worksheets/03_hostel_resilience.html",
  "./worksheets/04_focus_boundaries_trust.html",
  "./worksheets/05_peer_pressure_refusal.html",
  "./worksheets/06_digital_wellbeing.html",
  "./worksheets/07_exam_readiness_memory.html",
  "./worksheets/08_strengths_career_exploration.html",
  "./worksheets/09_antibullying_upstander.html"
];

self.addEventListener("install", event => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async cache => {
      const results = await Promise.allSettled(
        CORE_ASSETS.map(url => cache.add(new Request(url, { cache: "reload" })))
      );
      const cachedCount = results.filter(r => r.status === "fulfilled").length;
      const meta = new Response(
        JSON.stringify({ version: SW_VERSION, total: CORE_ASSETS.length, cached: cachedCount, at: new Date().toISOString() }),
        { headers: { "Content-Type": "application/json" } }
      );
      await cache.put("./__mb_cache_status.json", meta);
    })
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  // Serve internal cache completeness status directly from cache
  if (reqUrl.pathname.endsWith("/__mb_cache_status.json")) {
    event.respondWith(
      caches.open(CACHE_NAME).then(c => c.match("./__mb_cache_status.json")).then(r =>
        r || new Response(JSON.stringify({ version: SW_VERSION, total: CORE_ASSETS.length, cached: 0 }), {
          headers: { "Content-Type": "application/json" }
        })
      )
    );
    return;
  }

  // Network-first when online (gets latest GitHub Pages updates), falling back to cache offline
  event.respondWith(
    fetch(event.request)
      .then(networkRes => {
        if (networkRes && networkRes.status === 200) {
          const clone = networkRes.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone)).catch(() => {});
        }
        return networkRes;
      })
      .catch(() =>
        caches.match(event.request).then(cached => cached || caches.match("./index.html"))
      )
  );
});

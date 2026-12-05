/**
 * MindBridge Counselling Lab — Offline-First Service Worker (v3.0)
 * Caches index, dashboard, all 9 counselling modules, shared UI CSS, engine & Hindi pack
 * so schools and smartboards work seamlessly with zero internet after first visit.
 */
const CACHE_NAME = "mindbridge-lab-v3.3";

const CORE_ASSETS = [
  "./",
  "./index.html",
  "./dashboard.html",
  "./mindbridge-engine.js",
  "./mindbridge-ui.css",
  "./hindi-pack.js",
  "./cloud-sync.js",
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
    caches.open(CACHE_NAME).then(cache =>
      Promise.allSettled(
        CORE_ASSETS.map(url =>
          cache.add(new Request(url, { cache: "reload" })).catch(() => null)
        )
      )
    )
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.origin !== self.location.origin) return;

  // Network-first for HTML/JS/CSS when online (always gets latest GitHub updates),
  // falling back instantly to offline cache when disconnected!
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

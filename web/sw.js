// Depot 79 service worker: app-schil offline, API network-first met cache als terugval (alleen lezen).
const CACHE = "depot79-v3";
const SCHIL = ["./", "index.html", "css/app.css", "js/app.js", "js/ui.js", "js/grafiek.js", "js/hangar.js", "js/garagestijlen.js", "js/views/garage.js", "js/views/voertuig.js",
  "js/views/storing.js", "js/views/log.js", "js/views/kosten.js", "js/views/export.js", "manifest.webmanifest", "icon.svg", "icon-180.png"];
self.addEventListener("install", (ev) => ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(SCHIL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (ev) => ev.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.startsWith("/api/bestand/") || url.pathname.startsWith("/api/export/")) return;
  ev.respondWith(fetch(req).then((r) => { if (r.ok) { const k = r.clone(); caches.open(CACHE).then((c) => c.put(req, k)); } return r; })
    .catch(() => caches.match(req).then((r) => r || caches.match("index.html"))));
});

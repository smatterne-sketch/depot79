// Depot 79 service worker: app-schil offline, API network-first met cache als terugval (alleen lezen).
const CACHE = "depot79-v8";
const BEHOUD = ["depot79-deel"];
const SCHIL = ["./", "index.html", "css/app.css", "js/app.js", "js/ui.js", "js/grafiek.js", "js/hangar.js", "js/film.js", "js/garagestijlen.js", "js/views/garage.js", "js/views/voertuig.js",
  "js/views/storing.js", "js/views/log.js", "js/views/kosten.js", "js/views/export.js", "js/views/verhaal.js", "js/media.js", "manifest.webmanifest", "icon.svg", "icon-180.png"];
self.addEventListener("install", (ev) => ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(SCHIL)).then(() => self.skipWaiting())));
self.addEventListener("activate", (ev) => ev.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && !BEHOUD.includes(k)).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (ev) => {
  const req = ev.request;
  // Android: Delen -> Depot 79 (share target). Bestanden tijdelijk in de cache, de app neemt ze over.
  if (req.method === "POST" && new URL(req.url).pathname === "/deel") {
    ev.respondWith((async () => {
      const fd = await req.formData(), c = await caches.open("depot79-deel");
      for (const k of await c.keys()) await c.delete(k);
      let i = 0;
      for (const f of fd.getAll("media")) if (f && f.size) await c.put(`/deel-bestand/${i++}`, new Response(f, { headers: { "Content-Type": f.type || "application/octet-stream", "X-Naam": encodeURIComponent(f.name || "gedeeld"), "X-Datum": String(f.lastModified || "") } }));
      return Response.redirect("/#/deel", 303);
    })());
    return;
  }
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin || url.pathname.startsWith("/api/bestand/") || url.pathname.startsWith("/api/export/")) return;
  ev.respondWith(fetch(req).then((r) => { if (r.ok) { const k = r.clone(); caches.open(CACHE).then((c) => c.put(req, k)); } return r; })
    .catch(() => caches.match(req).then((r) => r || caches.match("index.html"))));
});

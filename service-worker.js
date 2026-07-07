/* Understory service worker — offline-first app shell.
   Bump CACHE when you change app.jsx or index.html so devices pick it up. */
const CACHE = "understory-v2";

const SHELL = [
  "./",
  "./index.html",
  "./app.jsx",
  "./manifest.json",
  "./icon-192.png",
  "./icon-512.png",
  "./apple-touch-icon.png",
];

/* Cached if present; the install won't fail while you haven't uploaded them yet. */
const FONTS = [
  "./fraunces.ttf",
  "./hanken.ttf",
  "./dmmono-regular.ttf",
  "./dmmono-medium.ttf",
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then(async (c) => {
        await c.addAll(SHELL);
        await Promise.allSettled(FONTS.map((f) => c.add(f)));
      })
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const { request } = e;
  if (request.method !== "GET") return;
  const url = request.url;

  // Never cache live Firebase traffic: database sync + sign-in/token endpoints.
  if (
    url.includes("firebasedatabase.app") || url.includes("firebaseio.com") ||
    url.includes("gstatic.com/firebasejs") ||
    url.includes("identitytoolkit.googleapis.com") ||
    url.includes("securetoken.googleapis.com")
  ) return;

  // Cache-first for the app shell, fonts, and CDN modules (React, lucide, Babel).
  e.respondWith(
    caches.match(request).then((hit) => {
      if (hit) return hit;
      return fetch(request).then((res) => {
        if (res && res.status === 200 && (res.type === "basic" || res.type === "cors")) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(request, copy));
        }
        return res;
      }).catch(() => hit);
    })
  );
});

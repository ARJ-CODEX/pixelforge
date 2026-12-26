"use strict";
/* PixelForge offline app shell. Bump CACHE whenever shell assets change. */
const CACHE = "pixelforge-v18";
const CACHE_PREFIX = "pixelforge-";
const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./core.js",
  "./app.js",
  "./guide.js",
  "./locale-en.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png",
  "./favicon.ico",
  "./arj-home.webp",
  "./arj-donate.webp",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      // Tolerant precache: one missing or failed asset must not abort the
      // whole install and leave the app with no offline shell at all.
      // Failed assets are retried by the fetch handler on first use.
      .then((cache) => Promise.allSettled(APP_SHELL.map((asset) => cache.add(asset))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      // Only ever delete this app's own old caches. Other apps can share
      // this origin (for example other project sites), and their caches
      // are not PixelForge's to clear.
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Stay inside this app's scope: never serve or store another app's
  // same-origin assets in the PixelForge cache.
  const scopePath = new URL(self.registration.scope).pathname;
  if (!url.pathname.startsWith(scopePath)) return;

  if (request.mode === "navigate") {
    // Network first for fresh HTML, cached shell when offline.
    const isShellPage = url.pathname === scopePath || url.pathname === scopePath + "index.html";
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && isShellPage) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put("./index.html", copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.open(CACHE).then((cache) => cache.match("./index.html", { ignoreSearch: true })))
    );
    return;
  }

  // Stale-while-revalidate for shell assets; only cache complete 200s.
  event.respondWith(
    caches.open(CACHE)
      .then((cache) => cache.match(request, { ignoreSearch: true }))
      .then((cached) => {
        const network = fetch(request)
          .then((response) => {
            if (response.status === 200 && response.type === "basic") {
              const copy = response.clone();
              caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => {});
            }
            return response;
          })
          .catch(() => cached);
        return cached || network;
      })
  );
});

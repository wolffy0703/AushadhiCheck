"use strict";
const CACHE_NAME = "aushadhicheck-stage5-v1";
const BASE = self.registration.scope;
const ASSETS = [
  new URL("./index.html", BASE).href,
  new URL("./css/style.css", BASE).href,
  new URL("./js/app.js", BASE).href,
  new URL("./js/localState.js", BASE).href,
  new URL("./manifest.webmanifest", BASE).href,
  new URL("../src/lib/saltDatabase.js", BASE).href,
  new URL("../src/lib/saltGuard.js", BASE).href,
  new URL("../src/lib/doseScheduler.js", BASE).href,
  new URL("../src/lib/taperEngine.js", BASE).href,
  new URL("../src/lib/exportGenerators.js", BASE).href
];

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await cache.addAll(ASSETS);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("aushadhicheck-") && key !== CACHE_NAME).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cached = await caches.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === "basic") {
        const cache = await caches.open(CACHE_NAME);
        cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      if (request.mode === "navigate") {
        const fallback = await caches.match(new URL("./index.html", BASE).href);
        if (fallback) return fallback;
      }
      throw error;
    }
  })());
});

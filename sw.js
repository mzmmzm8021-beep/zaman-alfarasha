const params = new URL(self.location.href).searchParams;
const VERSION = "bfly-v1";
const PAGE = params.get("page") || "/";
const ASSETS = params.getAll("a");

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      const targets = ASSETS.length
        ? [PAGE, ...ASSETS]
        : [PAGE, "manifest.webmanifest", "icon-192.png", "icon-512.png", "apple-touch-icon.png"];
      await Promise.all(
        targets.map(async (target) => {
          try {
            const response = await fetch(new Request(target, { cache: "reload" }));
            if (response && (response.ok || response.type === "opaque")) await cache.put(target, response);
          } catch (error) {}
        })
      );
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((key) => key !== VERSION).map((key) => caches.delete(key)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(request);
          if (fresh && fresh.ok) {
            const cache = await caches.open(VERSION);
            await cache.put(request, fresh.clone());
          }
          return fresh;
        } catch (error) {
          const cache = await caches.open(VERSION);
          return (await cache.match(request)) || (await cache.match(PAGE)) || (await cache.match("/")) || Response.error();
        }
      })()
    );
    return;
  }

  event.respondWith(
    (async () => {
      const cache = await caches.open(VERSION);
      const hit = await cache.match(request);
      if (hit) return hit;
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) await cache.put(request, fresh.clone());
        return fresh;
      } catch (error) {
        return Response.error();
      }
    })()
  );
});

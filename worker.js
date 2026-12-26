// Atualização transacional do shell. Nunca guardar chamadas de autenticação ou dados.
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) =>
        c.addAll(files.map((path) => new Request(path, { cache: "reload" }))),
      ),
  ),
);
self.addEventListener("message", (e) => {
  if (e.data === "activate") e.waitUntil(self.skipWaiting());
});
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("habit-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== "GET") return;
  const path = e.request.mode === "navigate" ? "/index.html" : url.pathname;
  if (files.includes(path))
    e.respondWith(
      caches
        .open(version)
        .then(async (c) => (await c.match(path)) || fetch(e.request)),
    );
});

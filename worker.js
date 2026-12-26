// Atualização transacional do shell. Nunca guardar chamadas de autenticação ou dados.
// O Pages redireciona /index.html. Navegações exigem uma resposta direta.
const shell = files.map(path => path === "/index.html" ? "/" : path);
self.addEventListener("install", e => {
  e.waitUntil((async () => {
    const cache = await caches.open(version);
    await cache.addAll(shell.map(path => new Request(path, {cache:"reload", redirect:"error"})));
    const old = await caches.match("/index.html");
    if (old?.redirected) await self.skipWaiting();
  })());
});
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
  const path = e.request.mode === "navigate" ? "/" : url.pathname;
  if (shell.includes(path))
    e.respondWith(
      caches
        .open(version)
        .then(async (c) => (await c.match(path)) || fetch(e.request)),
    );
});

// Service worker do Treino do Tiago.
// Guarda os arquivos do app no celular para ele abrir mesmo sem internet.
// Quando mudar algum arquivo do app, troque o número da versão abaixo (v1 → v2…)
// para o celular baixar tudo de novo.
const VERSION = "treino-v2";
const FONTS = "treino-fontes";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png"
];

self.addEventListener("install", event => {
  // cache:"reload" garante que a versão nova venha do servidor, e não de uma cópia antiga do navegador.
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS.map(u => new Request(u, {cache:"reload"})))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== FONTS).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if(req.method !== "GET") return;
  const url = new URL(req.url);

  // Fontes do Google: depois de baixadas uma vez, usa sempre a cópia guardada.
  if(url.hostname === "fonts.googleapis.com" || url.hostname === "fonts.gstatic.com"){
    event.respondWith(caches.open(FONTS).then(async cache => {
      const hit = await cache.match(req);
      if(hit) return hit;
      const res = await fetch(req);
      if(res.ok || res.type === "opaque") cache.put(req, res.clone());
      return res;
    }));
    return;
  }

  if(url.origin !== self.location.origin) return;

  // Arquivos do app: responde na hora com a cópia guardada e,
  // em segundo plano, busca a versão nova para a próxima abertura.
  event.respondWith(caches.open(VERSION).then(async cache => {
    const key = req.mode === "navigate" ? "./index.html" : req;
    const hit = await cache.match(key, {ignoreSearch:true});
    const fresh = fetch(req).then(res => {
      if(res.ok) cache.put(key, res.clone());
      return res;
    }).catch(() => null);
    if(hit){ event.waitUntil(fresh); return hit; }
    return (await fresh) || new Response("Sem conexão.", {status:503, headers:{"Content-Type":"text/plain; charset=utf-8"}});
  }));
});

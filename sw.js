/* Service worker: deixa o jogo instalável e abrindo mesmo sem internet (modo de um celular só).
   Estratégia: tenta a rede primeiro (para sempre pegar a versão nova) e cai no cache se estiver offline. */
const CACHE = "impostor-v3";
const ARQUIVOS = [
  "./", "./index.html", "./css/estilo.css", "./js/palavras.js", "./js/nucleo.js", "./js/sons.js", "./js/jogo.js", "./js/instalar.js",
  "./manifest.webmanifest", "./icones/icone-192.png", "./icones/icone-512.png", "./icones/apple-touch-icon.png", "./icones/icone.svg"
];
const PEERJS = "https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js";

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const mesmoSite = url.origin === self.location.origin;
  if (!mesmoSite && req.url !== PEERJS) return; // servidor de vídeo etc.: direto na rede
  e.respondWith(
    fetch(req).then(resp => {
      if (resp && (resp.ok || resp.type === "opaque")) {
        const copia = resp.clone();
        caches.open(CACHE).then(c => c.put(req, copia));
      }
      return resp;
    }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === "navigate" ? caches.match("./index.html") : undefined)))
  );
});

// Service worker: deixa o app instalável, abre sem internet e recebe áudios compartilhados (Android)
const CACHE = 'transcritor-v1';
const SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k.startsWith('transcritor-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (u.origin !== location.origin) return;

  // Áudio compartilhado de outro app (ex.: WhatsApp) chega como POST
  if (e.request.method === 'POST') {
    e.respondWith((async () => {
      const fd = await e.request.formData();
      const f = fd.get('audio');
      if (f) {
        const c = await caches.open('transcritor-compartilhado');
        await c.put('audio', new Response(f, { headers: { 'content-type': f.type || 'audio/ogg', 'x-name': encodeURIComponent(f.name || 'audio') } }));
      }
      return Response.redirect(new URL('./?compartilhado=1', self.registration.scope).href, 303);
    })());
    return;
  }

  if (e.request.method !== 'GET') return;
  // Rede primeiro (sempre a versão mais nova); sem internet, usa a cópia guardada
  e.respondWith(
    fetch(e.request)
      .then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});

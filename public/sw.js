// Doodlio needs the network to play; this only shows a friendly page when offline.
const OFFLINE = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><body style="background:#0a0620;color:#fff;font-family:system-ui;text-align:center;padding-top:30vh" dir="rtl"><h1>Doodlio</h1><p>ما كاش أنترنت، تأكد من الاتصال وعاود.</p>';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.mode !== 'navigate') return;
  e.respondWith(fetch(e.request).catch(() => new Response(OFFLINE, { headers: { 'Content-Type': 'text/html; charset=utf-8' } })));
});

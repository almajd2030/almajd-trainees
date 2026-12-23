/* Service Worker — تخزين هيكل التطبيق للاستخدام السريع */
const CACHE = 'mjd-trainees-v58';
const ASSETS = [
  './',
  './index.html',
  './app.css',
  './fonts.css',
  './app.js',
  './views.js',
  './admin.js',
  './structure.js',
  './menoufia.js',
  './import.js',
  './console.css',
  './console.js',
  './boot.js',
  './vendor/supabase.js',
  './vendor/xlsx.mini.min.js',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png',
  './fonts/cairo-400-ar.woff2',
  './fonts/cairo-600-ar.woff2',
  './fonts/cairo-800-ar.woff2',
  './fonts/amiri-400-ar.woff2',
  './fonts/amiri-700-ar.woff2'
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // بيانات Supabase دايمًا من الشبكة
  // الشبكة الأول (علشان التحديثات توصل فورًا)، والكاش بديل وقت انقطاع النت
  e.respondWith(
    fetch(req).then(res => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(req, copy)).catch(() => {});
      }
      return res;
    }).catch(() => caches.match(req).then(hit => hit || caches.match('./index.html')))
  );
});

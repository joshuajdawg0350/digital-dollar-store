/* Hustle City Cosmic Bowling — 3D rebuild, offline cache */
const CACHE = 'cosmic-bowling-v20';
const ASSETS = ['./', 'index.html', 'game3d.js', 'logic3d.js', 'three.min.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'celeb-strike.mp4', 'celeb-spare.mp4', 'celeb-turkey.mp4', 'face-ace.jpg', 'face-duchess.jpg', 'face-rico.jpg', 'face-velvet.jpg', 'face-sparky.jpg', 'face-mama.jpg'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))); });

/* Hustle City Cosmic Bowling — 3D rebuild, offline cache */
const CACHE = 'cosmic-bowling-v29';
const ASSETS = ['./', 'index.html', 'game3d.js', 'logic3d.js', 'three.min.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'celeb-strike.mp4', 'celeb-spare.mp4', 'celeb-turkey.mp4', 'celeb-turkey-wall.webp', 'celeb-turkey-monitor.webp', 'ads/ad-farms.webp', 'ads/ad-drag-racing.webp', 'ads/ad-holdem.webp', 'ads/ad-slots.webp', 'ads/ad-arcade.webp', 'face-brad.webp', 'face-rocky.webp', 'face-luna.webp', 'face-kingpin.webp', 'face-rebel.webp', 'face-duke.webp', 'face-rosie.webp', 'face-axel.webp', 'face-vex.webp', 'face-rip.webp', 'sfx/roll.mp3', 'sfx/hit.mp3', 'sfx/scatter.mp3', 'sfx/ambience.mp3', 'sfx/cheer.mp3', 'sfx/click.mp3'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => { e.respondWith(caches.match(e.request).then(r => r || fetch(e.request))); });

/* Funny Maps — app-shell service worker.
   Scope: this folder only (/apps/funny-maps/).
   Job: cache the app shell (page, manifest, icons, character picker
   faces, and the VENDORED Leaflet library) so Funny Maps opens offline
   like an installed app, with no third-party CDN on its critical path.
   NOT its job: map tiles, routing, search, and the emergency state
   maps — the app runs all of that itself (its own fm-tiles-v1 /
   fm-emergency-v1 caches). This worker never touches those caches:
   every cross-origin request, and every same-origin request that is
   not a shell file, passes straight through.
   v2 (2026-11-18 repair): navigations are NETWORK-FIRST (fresh page
   when there's service, cached page only when there isn't) — a cached
   shell can never serve a stale or stalled page again — and Leaflet
   ships inside the shell instead of loading from unpkg, whose stall
   on second loads left the app dead with no error anywhere.
   v3 (2026-11-20): character picker faces swapped to Joshua's picks
   from the 2026-11-20 thumbnail board (all 8 characters).
   v4 (2026-11-20): the location-off card no longer covers the control
   panel (it floated over the sheet and froze every panel touch,
   Emergency Maps included); its dismissal is now remembered.
   v5 (2026-11-20): theme stings wired for the other six characters
   (Hurt, Doright, Steve, Nora, Smiri, Dislexa) — audio files ride
   along on demand like Bubba's and Jermaine's, not in the shell.
   v6 (2026-11-20): the characters speak their approved line books in
   Joshua's picked voices — recorded lines under audio/lines/ play on
   demand (never in the shell); the device synth is no longer any
   character's voice for those lines. */
/* v7 (2026-11-20): Emergency Maps rebuilt — all 50 state maps are now HD satellite imagery with real-elevation 3D terrain relief in one uniform system; the app fetches them under its fm-emergency-v2 cache. */
/* v8 (2026-11-20): DIRECTIONS-IN-VOICE ROLLOUT — turn-by-turn directions are
   spoken from pre-recorded fragments in each character's own picked voice
   (audio/frag/<char>/, 77 clips x 8 characters, transcription-verified);
   the fragment audio rides along on demand like the lines, not in the shell. */
/* v11 (2026-12-04): START TRIP reachability + character intros --
   a returning player's restored co-pilot counts as picked, so the
   view flips and START TRIP is on the map when the route lands
   (waiting state while it fetches); every character introduces
   themselves in their own recorded voice when picked, and at trip
   start a known destination-line cache miss falls back to that
   introduction instead of silence.
   v10 (2026-12-04): trip-controls fix -- the on-map start button is
   named START TRIP (Joshua's words), an on-map trip HUD shows the
   arrival clock, time left and distance left, computed live from the
   route's own step data, and the picked character speaks a recorded
   destination line ("Let's go to ...") at trip start. */
/* v12 (2026-12-04): LIVE-DRIVE FIXES from Joshua's real drive --
   (D1) depart heading derives from the route geometry, not OSRM
   bearing_after metadata; (D2) recorded-voice-only enforced at the
   speech choke points -- the device synth can no longer cut in
   mid-trip for a character; (D3) trips hold a Screen Wake Lock and
   reconcile from GPS on return to visible; (D4/D5) a character
   switch mid-trip exits the old map for good and kills all of its
   audio before the new voice starts; (D6) landmark announcements
   are recorded-only and latched once per trip; (D7) fresh open
   every time -- no restored co-pilot, no restored trip. */
const SHELL_CACHE = 'funny-maps-shell-v18';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
  './vendor/leaflet.js',
  './vendor/leaflet.css',
  './characters/thumbs/bubba-01.webp',
  './characters/thumbs/jermaine-04.webp',
  './characters/thumbs/major-hurt-05.webp',
  './characters/thumbs/officer-doright-02.webp',
  './characters/thumbs/stoner-steve-02.webp',
  './characters/thumbs/nagging-nora-02.webp',
  './characters/thumbs/smiri-05.webp',
  './characters/thumbs/dislexa-02.webp'
];
const SHELL_ABS = SHELL.map(p => new URL(p, self.registration.scope).href);
const INDEX_ABS = new URL('./index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(
        names
          .filter(n => n.startsWith('funny-maps-shell') && n !== SHELL_CACHE)
          .map(n => caches.delete(n))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; /* tiles & APIs: not ours */

  /* Navigations to this app: network first, cache as the offline
     fallback — the page a customer sees is always the current build
     when service exists. */
  if (req.mode === 'navigate') {
    const scope = self.registration.scope;
    if (url.href === scope || url.href === INDEX_ABS ||
        url.href.startsWith(scope + '?') || url.href.startsWith(INDEX_ABS + '?')) {
      event.respondWith(
        fetch(req)
          .then(r => {
            if (r && r.ok) {
              const copy = r.clone();
              caches.open(SHELL_CACHE).then(cache => cache.put(INDEX_ABS, copy));
            }
            return r;
          })
          .catch(() => caches.open(SHELL_CACHE).then(cache => cache.match(INDEX_ABS)))
      );
    }
    return;
  }

  /* Shell files: cache first, refresh in the background. */
  if (SHELL_ABS.includes(url.href)) {
    event.respondWith(
      caches.open(SHELL_CACHE).then(async cache => {
        const hit = await cache.match(url.href);
        const refresh = fetch(req)
          .then(r => { if (r && r.ok) cache.put(url.href, r.clone()); return r; })
          .catch(() => hit);
        return hit || refresh;
      })
    );
  }
  /* Everything else (emergency maps, tiles, routing, …): untouched. */
});

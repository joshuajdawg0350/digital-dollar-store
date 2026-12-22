/* J-Dawgs Arcade — minimal service worker (installability; network passthrough). */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("fetch", function () { /* passthrough: always the live site */ });

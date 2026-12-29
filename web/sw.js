/* SPDX-License-Identifier: GPL-3.0-only */
// Cache only public bundled app assets, never data/API/session responses.
const cacheName="jiggaplan-shell-v1.0.0";
const assets=["/","/index.html","/app.js","/alerts.js","/sync.js","/model.js","/styles.css","/manifest.webmanifest","/assets/yale-jiggawattz.png","/assets/icon-192.png","/assets/icon-512.png","/assets/icon-maskable-512.png","/license.txt","/notice.txt"];
self.addEventListener("install",e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(assets)).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith("jiggaplan-shell-")&&k!==cacheName).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(e.request.method!=="GET"||u.origin!==self.location.origin||!assets.includes(u.pathname))return;e.respondWith(fetch(e.request).catch(()=>caches.match(e.request).then(r=>r||caches.match("/index.html"))));});

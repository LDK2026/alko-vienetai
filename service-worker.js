const CACHE_NAME = "alko-vienetai-v13";

const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./data-safety.js",
  "./stats-calendar.js",
  "./stats-calendar.css",
  "./ui-v12.css",
  "./goals-reminder.js",
  "./goals-reminder.css",
  "./longterm.js",
  "./longterm.css",
  "./report-pdf.js",
  "./report-pdf.css",
  "./backup-tools.js",
  "./manifest.webmanifest",
  "./offline.html",
  "./assets/app-icon-192.png",
  "./assets/app-icon-512.png",
  "./beer.svg",
  "./wine.svg",
  "./vodka.svg",
  "./champagne.svg",
  "./cider.svg",
  "./whiskey.svg",
  "./liqueur.svg",
  "./other.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.map((key) => {
        if (key.startsWith("alko-vienetai-") && key !== CACHE_NAME) {
          return caches.delete(key);
        }
        return undefined;
      })))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin || !event.request.url.startsWith(self.registration.scope)) {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        return cached;
      }

      return fetch(event.request)
        .then((response) => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => event.request.mode === "navigate" ? caches.match("./offline.html") : Response.error())
    })
  );
});

const CACHE_NAME = 'music-gu-cache-v3';

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Add minimum viable requirements for PWA to pass validation
      return cache.addAll([
        '/',
        '/index.html',
        '/index.css',
        '/manifest.json'
      ]);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cache => {
          if (cache !== CACHE_NAME) {
            return caches.delete(cache);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  
  const url = new URL(event.request.url);
  // Don't intercept API calls from gemini/groq/discogs etc.
  if (url.origin !== location.origin && !url.origin.includes('cdnjs') && !url.origin.includes('fonts') && !url.origin.includes('tailwindcss')) {
      return;
  }

  // Network First strategy
  event.respondWith(
    fetch(event.request)
      .then(response => {
        if (response && response.status === 200 && (response.type === 'basic' || response.type === 'cors' || response.type === 'opaque')) {
            const responseClone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseClone));
        }
        return response;
      })
      .catch(() => {
        return caches.match(event.request).then(cachedResponse => {
            if (cachedResponse) {
                return cachedResponse;
            }
            // Fallback for navigation requests
            if (event.request.mode === 'navigate') {
                return caches.match('/index.html');
            }
        });
      })
  );
});

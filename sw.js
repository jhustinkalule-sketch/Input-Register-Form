const CACHE_NAME = "ncfg-farm-shell-v2";
const APP_SHELL = [
  "./",
  "./index.html",
  "./manifest.json",
  "./images/assetsncfg-logo.png",
  "./images/assetsncfg-bg.jpg"
];
const STATIC_DEPENDENCIES = [
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2",
  "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js"
];
const CACHE_FIRST_ASSETS = APP_SHELL.concat(STATIC_DEPENDENCIES);
const SUPABASE_HOST = "supabase.co";

function isSupabaseRequest(url) {
  return url.hostname === SUPABASE_HOST || url.hostname.endsWith(`.${SUPABASE_HOST}`);
}

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(async cache => {
    await cache.addAll(APP_SHELL);
    await Promise.all(STATIC_DEPENDENCIES.map(async url => {
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Static dependency returned ${response.status}.`);
        await cache.put(url, response);
      } catch (error) {
        console.error(`Could not cache offline dependency ${url}:`, error);
      }
    }));
  }));
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith("ncfg-farm-shell-") && key !== CACHE_NAME)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  if (isSupabaseRequest(url) || request.method !== "GET") return;

  const shellPath = CACHE_FIRST_ASSETS
    .map(path => new URL(path, self.registration.scope))
    .find(resource => resource.origin === url.origin && resource.pathname === url.pathname);
  if (!shellPath) return;

  event.respondWith(caches.open(CACHE_NAME).then(async cache => {
    const cachedResponse = await cache.match(shellPath.href);
    if (cachedResponse) return cachedResponse;

    const response = await fetch(request);
    if (response.ok) await cache.put(shellPath.href, response.clone());
    return response;
  }));
});

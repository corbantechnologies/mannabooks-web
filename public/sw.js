/*
 * MannaBooks service worker: makes the app installable and gives a friendly page when there's no connection.
 * Pages always come from the network first (money and clock data must be live); only the offline page (which can also keep a clock-in) and icons are cached.
 * API calls (/api/...) are never touched or cached.
 */
const CACHE = "mannabooks-shell-v3";
const SHELL = ["/offline.html", "/icon-192.png", "/icon-512.png", "/logo-mark.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;
  if (req.mode === "navigate") {
    event.respondWith(navigate(req));
    return;
  }
  if (SHELL.includes(url.pathname)) {
    event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
  }
});

// A page load that fails (no connection, the server restarting during a deploy, a slow start) is tried once more, then shows
// the friendly offline page. Never hand the browser nothing: that is what shows its own "This page couldn't load".
const FALLBACK = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>MannaBooks</title>'
  + '<body style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;background:#fafaf9;color:#1c1917">'
  + '<main style="max-width:360px;padding:24px;text-align:center"><h1 style="font-size:20px">MannaBooks can&#39;t be reached just now</h1>'
  + '<p style="color:#57534e">Check your connection. If you are online, MannaBooks may be updating: try again in a minute.</p>'
  + '<button onclick="location.reload()" style="padding:8px 16px;border-radius:6px;border:0;background:#065f46;color:#fff;font-size:14px">Try again</button></main>';

async function navigate(req) {
  try {
    return await fetch(req);
  } catch (first) {
    await new Promise((r) => setTimeout(r, 1500));
    try {
      return await fetch(req);
    } catch (second) {
      const cached = await caches.match("/offline.html");
      return cached || new Response(FALLBACK, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } });
    }
  }
}

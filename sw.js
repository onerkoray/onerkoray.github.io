"use strict";
importScripts("/offline-release.js");

const { version, pages, assets } = self.offlineRelease;
const prefix = "korayoner-offline-";
const cacheName = prefix + version;
const allowedPages = new Set(pages);
const allowedAssets = new Set(assets.filter((url) => !url.endsWith("/")));
const installedAt = "/__offline_saved_at__";
const fallbackCss = assets.find((url) => url.startsWith("/style.css?v=") || (url.startsWith("/paket/") && url.endsWith(".css"))) || "/style.css";

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(assets.map((url) =>
      new Request(new URL(url, self.location.origin), { cache: "reload", credentials: "omit", redirect: "error" })));
    await cache.put(installedAt, new Response(new Date().toISOString().slice(0, 10)));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

async function offlinePage(url) {
  const cache = await caches.open(cacheName);
  const saved = await cache.match(url.pathname);
  if (saved && !url.search && allowedPages.has(url.pathname)) {
    const savedAt = await cache.match(installedAt);
    const stamp = savedAt ? await savedAt.text() : "";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(stamp) ? " · Saklama tarihi: " + stamp : "";
    const note = '<p class="offline-notice" role="status"><strong>Çevrimdışı kopya</strong>' + date +
      '. Güncel tarife ve tavanları bağlantı sağlandığında doğrulayın.</p>';
    const html = (await saved.text()).replace("</header>", "</header>" + note);
    const headers = new Headers(saved.headers);
    for (const name of ["Content-Encoding", "Content-Length", "ETag", "Last-Modified"]) headers.delete(name);
    headers.set("Cache-Control", "no-store");
    return new Response(html, { headers });
  }
  const links = [
    ["/", "Ana sayfa"], ["/maas-hesaplama/", "Brüt–net maaş"], 
    ["/kidem-tazminati-hesaplama/", "Kıdem tazminatı"], ["/kredi-hesaplama/", "Kredi"]
  ];
  return new Response('<!doctype html><html lang="tr"><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">' +
    '<title>Çevrimdışı · Koray Öner</title><link rel="stylesheet" href="' + fallbackCss + '"><main class="wrap">' +
    '<h1>Bu sayfa çevrimdışı açılamıyor</h1><p>Cihazda saklanan hesaplama araçları:</p><ul>' +
    links.map(([path, name]) => '<li><a href="' + path + '">' + name + '</a></li>').join("") +
    '</ul></main></html>', { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => offlinePage(url)));
    return;
  }
  if (allowedAssets.has(url.pathname + url.search)) {
    event.respondWith((async () => {
      const cache = await caches.open(cacheName);
      if (url.search) {
        const savedVersion = await cache.match(req);
        if (savedVersion) return savedVersion;
      }
      try { return await fetch(req); }
      catch { return await cache.match(req) || Response.error(); }
    })());
  }
});

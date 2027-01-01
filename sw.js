"use strict";
/* The Scribe · sw.js: keeps the app itself on the device, so it opens with no network. the network always comes first: a
   new version is never hidden behind an old one. it only answers for the Scribe's own files; the other apps on this address
   are left alone. (α1.5) */
const V = "1.5";
const SHELF = "scribe-app-" + V;
const MINE = /^\/(?:index\.html|scribe\.webmanifest|icon-\d+\.png|(?:js|css|fonts)\/[\w.-]+)?$/;
/* is this one of the Scribe's own files? */
const mine = (u) => u.origin === location.origin && MINE.test(u.pathname);
/* everything the page names, fetched fresh and kept */
async function stock() {
  const box = await caches.open(SHELF),
    page = await fetch("index.html", { cache: "reload" }),
    text = await page.clone().text(),
    style = await (await fetch("css/base.css?v=" + V)).text();
  const named = [...text.matchAll(/(?:src|href)="((?:js|css)\/[^"]+|scribe\.webmanifest|icon-\d+\.png)"/g)].map(
      (m) => m[1],
    ),
    fonts = [...style.matchAll(/\.\.\/(fonts\/[\w.-]+)/g)].map((m) => m[1]);
  await box.put("index.html", page);
  await box.addAll([...new Set([...named, ...fonts])]);
}
const PATIENCE = 4000; /* a network that says nothing for this long counts as none */
/* the network first; the shelf when there is none, or when it hangs */
async function serve(req) {
  const name = req.mode === "navigate" ? "index.html" : req,
    box = await caches.open(SHELF),
    net = fetch(req).then((fresh) => {
      if (fresh.ok) box.put(name, fresh.clone());
      return fresh;
    }),
    wait = new Promise((ok) => setTimeout(ok, PATIENCE)).then(() => box.match(name));
  const first = await Promise.race([net.catch(() => null), wait]);
  return first || (await box.match(name)) || net.catch(() => Response.error());
}
self.addEventListener("install", (e) => e.waitUntil(stock().then(() => self.skipWaiting())));
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((all) =>
        Promise.all(all.filter((k) => k.startsWith("scribe-app-") && k !== SHELF).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method === "GET" && mine(u)) e.respondWith(serve(e.request));
});

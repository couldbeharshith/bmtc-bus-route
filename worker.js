const prefix = "bmtc-" + self.registration.scope + "-";
const hash = "{{version}}";
const version = prefix + hash;
const page = new URL("index.html", self.registration.scope).href;
async function install() {
  const cache = await caches.open(version);
  const integrity = "sha256-" + hash;
  let response;
  try {
    response = await fetch(self.registration.scope, {
      cache: "force-cache",
      integrity,
    });
  } catch {
    response = await fetch(page, { cache: "reload", integrity });
  }
  if (!response.ok) throw Error("Offline page unavailable");
  await cache.put(page, response);
  await self.skipWaiting();
}
self.oninstall = (event) => event.waitUntil(install());
self.onactivate = (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(prefix) && k !== version)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
async function latest(request) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(request, {
      cache: "no-cache",
      signal: controller.signal,
    });
    if (response.ok) return response;
    return (await caches.match(page, { cacheName: version })) || response;
  } catch (error) {
    const offline = await caches.match(page, { cacheName: version });
    if (!offline) throw error;
    return offline;
  } finally {
    clearTimeout(timeout);
  }
}
self.onfetch = (event) => {
  const url = new URL(event.request.url);
  url.search = "";
  if (
    event.request.method === "GET" &&
    [page, self.registration.scope].includes(url.href)
  ) {
    event.respondWith(latest(event.request));
  }
};

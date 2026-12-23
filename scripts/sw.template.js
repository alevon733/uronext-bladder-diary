/* Built by scripts/build-sw.mjs. Every file of the app is stored on the first visit. */
const VERSION = "__VERSION__";
const FILES = __FILES__;
const CACHE = `uronext-app-${VERSION}`;
const PUSH_CACHE = "uronext-push";
const PUSH_STATE = "/push-state.json";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => Promise.all(FILES.map((url) => store(cache, url))))
      // Take over at once. Without this the browser waits until every tab with the app is closed, and refreshing
      // the page keeps showing the old version. Open screens stay as they are until they are loaded again.
      .then(() => self.skipWaiting()),
  );
});

async function store(cache, url) {
  const response = await fetch(url, { cache: "reload" });
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  // Some hosts redirect /diary.html to /diary. Browsers refuse a redirected answer for a page, so store a plain copy.
  await cache.put(url, response.redirected ? new Response(await response.blob(), { headers: response.headers }) : response);
}

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => {
        const older = keys.filter((k) => k.startsWith("uronext-app-") && k !== CACHE);
        // The two versions before this one stay, because an open screen may still need their files.
        return Promise.all(older.slice(0, -2).map((k) => caches.delete(k)));
      })
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  event.respondWith(respond(request, url));
});

async function respond(request, url) {
  const cache = await caches.open(CACHE);
  const path = url.pathname.replace(/\/$/, "") || "/index";
  const find = (key) => cache.match(key, { ignoreVary: true });
  const stored = (await find(url.pathname)) ?? (request.mode === "navigate" ? await find(`${path}.html`) : undefined);
  return stored ?? (await caches.match(request, { ignoreVary: true })) ?? fetch(request);
}

async function pushState() {
  const response = await (await caches.open(PUSH_CACHE)).match(PUSH_STATE);
  return response ? response.json() : null;
}

const NOTIFICATION = {
  en: "Notification",
  de: "Mitteilung",
  es: "Notificación",
  fr: "Notification",
  ca: "Notificació",
  ru: "Уведомление",
};

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data?.json() ?? {};
  } catch {
    // Show a notification anyway: browsers withdraw the permission otherwise.
  }
  event.waitUntil(
    // iPhones add "from Bladder Diary" (the name under the icon) below the title.
    self.registration.showNotification(NOTIFICATION[data.lang] ?? NOTIFICATION.en, {
      body: data.title,
      lang: data.lang,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: `reminder-${data.time ?? ""}`,
      data: { time: data.time },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const page = (await pushState())?.pages?.[event.notification.data?.time] ?? "/";
      const windows = await self.clients.matchAll({ type: "window" });
      const open = windows[0];
      if (!open) return self.clients.openWindow(page);
      await open.focus();
      return open.navigate(page);
    })(),
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil(
    (async () => {
      const state = await pushState();
      if (!state) return;
      const subscription = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: state.publicKey,
      });
      await fetch(state.url, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...state.body, subscription: subscription.toJSON() }),
      });
    })(),
  );
});

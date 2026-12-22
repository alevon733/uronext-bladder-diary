"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Registers the service worker, which stores the app for offline use, and tells when a newer
 * version is stored and waiting. It takes over when the patient taps Update, or by itself the
 * next time the app starts.
 */
export function useUpdate() {
  const [ready, setReady] = useState(false);
  const registration = useRef<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const workers = navigator.serviceWorker;
    const cleanup = new AbortController();
    const { signal } = cleanup;
    // Without a controller this is the first visit: nothing older is running.
    const check = () => {
      if (registration.current?.waiting && workers.controller) setReady(true);
    };
    workers
      .register("/sw.js")
      .then((found) => {
        if (signal.aborted) return;
        registration.current = found;
        check();
        const follow = () => found.installing?.addEventListener("statechange", check, { signal });
        follow();
        found.addEventListener("updatefound", follow, { signal });
      })
      .catch(() => {});
    // Phones keep an app open for days, and browsers look for a new version only at the start.
    const look = () => {
      if (document.visibilityState === "visible") registration.current?.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", look, { signal });
    return () => cleanup.abort();
  }, []);

  const apply = useCallback(() => {
    const reload = () => location.reload();
    const waiting = registration.current?.waiting;
    // Another tab may have updated already. Then a reload is enough.
    if (!waiting) return reload();
    navigator.serviceWorker.addEventListener("controllerchange", reload, { once: true });
    waiting.postMessage("update");
    // Chrome sometimes keeps the old version while it still counts as busy. A reload ends that.
    setTimeout(reload, 1500);
  }, []);

  return { ready, apply };
}

"use client";

import { useEffect, useState } from "react";

const reload = () => location.reload();

/**
 * Registers the service worker, which stores the app for offline use, and tells when a newer version
 * has taken over. This screen still shows the old one then. It changes when the patient taps Update,
 * or the next time the page is loaded.
 */
export function useUpdate() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const workers = navigator.serviceWorker;
    const cleanup = new AbortController();
    const { signal } = cleanup;
    // On the first visit nothing older is running, and the first service worker brings no news.
    let first = !workers.controller;
    workers.addEventListener(
      "controllerchange",
      () => {
        if (!first) setReady(true);
        first = false;
      },
      { signal },
    );
    workers.register("/sw.js").catch(() => {});
    // Phones keep an app open for days, and browsers look for a new version only at the start.
    const look = async () => {
      if (document.visibilityState !== "visible") return;
      await (await workers.getRegistration())?.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", () => void look(), { signal });
    return () => cleanup.abort();
  }, []);

  return { ready, apply: reload };
}

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { sleepingSince } from "@/lib/days";
import { Icon, Logo, type IconName } from "./icons";
import { InstallProvider } from "./install";
import { StoreProvider, useStore } from "./store";

const NAV: { href: string; icon: IconName; label: "today" | "diary" | "share" | "settings" }[] = [
  { href: "/", icon: "today", label: "today" },
  { href: "/diary", icon: "diary", label: "diary" },
  { href: "/share", icon: "share", label: "share" },
  { href: "/settings", icon: "settings", label: "settings" },
];

export function App({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return (
    <StoreProvider>
      <InstallProvider>
        <Gate>{children}</Gate>
        <Toast />
      </InstallProvider>
    </StoreProvider>
  );
}

/** First start: language, then the welcome page, then the diary setup. */
function Gate({ children }: { children: React.ReactNode }) {
  const { status, settings, tr, entries, now } = useStore();
  const path = usePathname().replace(/\/$/, "") || "/";
  const router = useRouter();
  const { t } = tr;

  let next: string | null = null;
  if (status === "ready") {
    if (!settings.lang) next = "/language";
    else if (!settings.welcomed) next = path === "/language" ? null : "/welcome";
    else if (!settings.diary && !["/language", "/welcome", "/settings", "/plan"].includes(path)) next = "/setup";
  }
  const redirect = next !== null && next !== path ? next : null;

  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);

  useEffect(() => {
    document.documentElement.lang = tr.lang;
    document.title = `${t.appName} · UroNext`;
  }, [tr.lang, t.appName]);

  if (status === "blocked") {
    return (
      <main className="screen">
        <Logo />
        <p role="alert">{t.storageError}</p>
      </main>
    );
  }
  if (status === "loading" || redirect) {
    return (
      <main className="screen" aria-busy="true" style={{ justifyContent: "center", alignItems: "center" }}>
        <Logo />
        <span className="sr-only">{t.loading}</span>
      </main>
    );
  }
  const asleep = path === "/" && sleepingSince(entries, now) !== null;
  const showNav = !!settings.diary && !asleep && NAV.some((item) => item.href === path);
  return (
    <>
      {children}
      {showNav && (
        <nav className="nav" aria-label={t.nav.label}>
          <ul>
            {NAV.map((item) => (
              <li key={item.href}>
                <Link href={item.href} aria-current={item.href === path ? "page" : undefined}>
                  <Icon name={item.icon} />
                  {t.nav[item.label]}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </>
  );
}

function Toast() {
  const { toast, tr } = useStore();
  return (
    <div role="status">
      {toast && (
        <div className="toast" key={toast.id}>
          <span>{toast.text}</span>
          {toast.undo && <button onClick={() => void toast.undo?.()}>{tr.t.undo}</button>}
        </div>
      )}
    </div>
  );
}

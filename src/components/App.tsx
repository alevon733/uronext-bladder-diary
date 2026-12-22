"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { sleepingSince } from "@/lib/days";
import { Icon, Logo, type IconName } from "./icons";
import { InstallProvider } from "./install";
import { StoreProvider, useStore } from "./store";
import { useUpdate } from "./update";

const NAV: { href: string; icon: IconName; label: "today" | "diary" | "share" | "settings" }[] = [
  { href: "/", icon: "today", label: "today" },
  { href: "/diary", icon: "diary", label: "diary" },
  { href: "/share", icon: "share", label: "share" },
  { href: "/settings", icon: "settings", label: "settings" },
];

export function App({ children }: { children: React.ReactNode }) {
  return (
    <StoreProvider>
      <Names />
      <InstallProvider>
        <Gate>{children}</Gate>
        <Toast />
      </InstallProvider>
    </StoreProvider>
  );
}

/** What browsers and phones call the app, in the patient's language. React puts these into the page's head. */
function Names() {
  const { lang, t } = useStore().tr;
  return (
    <>
      <title>{`UroNext | ${t.appName}`}</title>
      <meta name="application-name" content={t.appName} />
      <meta name="apple-mobile-web-app-title" content={t.appName} />
      <link rel="manifest" href={`/manifest/${lang}.json`} />
    </>
  );
}

/** First start: language, then the welcome page, then the diary setup. */
function Gate({ children }: { children: React.ReactNode }) {
  const { status, settings, tr, entries, now } = useStore();
  const path = usePathname().replace(/\/$/, "") || "/";
  const router = useRouter();
  const { t } = tr;
  const update = useUpdate();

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
  }, [tr.lang]);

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
        <div className="bottom">
          {/* Only on the main screens, so that updating never interrupts an entry. */}
          <div role="status">
            {update.ready && (
              <div className="update">
                <span>{t.update.ready}</span>
                <button onClick={update.apply}>
                  <Icon name="refresh" size={20} />
                  {t.update.apply}
                </button>
              </div>
            )}
          </div>
          <nav aria-label={t.nav.label}>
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
        </div>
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

"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore } from "react";
import { isInstalled, isIos } from "@/lib/reminders";
import { useStore } from "./store";
import { Dialog } from "./ui";

/** Chrome's install event. It isn't in TypeScript's DOM types. */
interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

const Context = createContext<{ installed: boolean; ios: boolean; install: () => void }>({ installed: true, ios: false, install() {} });
export const useInstall = () => useContext(Context);

const never = () => () => {};

export function InstallProvider({ children }: { children: React.ReactNode }) {
  const { t } = useStore().tr;
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [justInstalled, setJustInstalled] = useState(false);
  const [help, setHelp] = useState(false);
  const standalone = useSyncExternalStore(never, isInstalled, () => true);
  const ios = useSyncExternalStore(never, isIos, () => false);

  useEffect(() => {
    const offer = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const done = () => setJustInstalled(true);
    addEventListener("beforeinstallprompt", offer);
    addEventListener("appinstalled", done);
    return () => {
      removeEventListener("beforeinstallprompt", offer);
      removeEventListener("appinstalled", done);
    };
  }, []);

  const install = () => {
    if (!event) return setHelp(true);
    void event.prompt();
    setEvent(null); // The browser lets each event be used once.
  };

  return (
    <Context value={{ installed: standalone || justInstalled, ios, install }}>
      {children}
      <Dialog open={help} onClose={() => setHelp(false)} title={t.settings.installTitle}>
        <ol className="steps stack">
          {(ios ? t.settings.installIos : t.settings.installOther).map((step) => (
            <li key={step}>
              <span>{step}</span>
            </li>
          ))}
        </ol>
        {ios && <p>{t.settings.installIosMove}</p>}
        <button className="button compact" onClick={() => setHelp(false)}>
          {t.close}
        </button>
      </Dialog>
    </Context>
  );
}

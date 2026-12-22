"use client";

import { createContext, Fragment, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { fill } from "@/i18n";
import { SITE_URL } from "@/lib/config";
import { canFindApp, findApp, iosBrowser, isAndroidBrowser } from "@/lib/install";
import { isInstalled, isIos } from "@/lib/reminders";
import { Icon, Logo, type IconName } from "./icons";
import { useStore } from "./store";
import { Dialog } from "./ui";

/** Chrome's install event. It isn't in TypeScript's DOM types. */
interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

interface Install {
  /** Installed, or still finding out. Then nothing suggests installing it. */
  installed: boolean;
  /** This is the browser, and the app is installed as well. */
  found: boolean;
  ios: boolean;
  android: boolean;
  /** Opens the instructions. `skip` runs when the patient chooses to go on in the browser. */
  install: (skip?: () => void) => void;
}

const Context = createContext<Install>({ installed: true, found: false, ios: false, android: false, install() {} });
export const useInstall = () => useContext(Context);

const never = () => () => {};
/** Remembers, until the tab is closed, that this tab has pointed to the installed app. */
const POINTED = "uronext-app-found";
const onAndroid = () => isAndroidBrowser(navigator.userAgent);

export function InstallProvider({ children }: { children: React.ReactNode }) {
  const { status, tr } = useStore();
  const { t } = tr;
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [justInstalled, setJustInstalled] = useState(false);
  /** null: not known yet. */
  const [inBrowserToo, setInBrowserToo] = useState<boolean | null>(null);
  const [sheet, setSheet] = useState<"install" | "done" | "found" | null>(null);
  const skip = useRef<(() => void) | undefined>(undefined);
  const standalone = useSyncExternalStore(never, isInstalled, () => true);
  const ios = useSyncExternalStore(never, isIos, () => false);
  const android = useSyncExternalStore(never, onAndroid, () => false);
  const canFind = useSyncExternalStore(never, canFindApp, () => true);
  const found = !standalone && (justInstalled || inBrowserToo === true);
  const installed = standalone || found || (canFind && inBrowserToo === null);

  useEffect(() => {
    const offer = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    const done = () => {
      setJustInstalled(true);
      setSheet("done");
      sessionStorage.setItem(POINTED, "yes");
    };
    addEventListener("beforeinstallprompt", offer);
    addEventListener("appinstalled", done);
    return () => {
      removeEventListener("beforeinstallprompt", offer);
      removeEventListener("appinstalled", done);
    };
  }, []);

  // Opened from a link, although the app is there: point to the app, once in each tab.
  const ready = status === "ready";
  useEffect(() => {
    if (standalone || !canFind || !ready) return;
    let current = true;
    void findApp().then((yes) => {
      if (!current) return;
      setInBrowserToo(yes);
      if (!yes || sessionStorage.getItem(POINTED)) return;
      sessionStorage.setItem(POINTED, "yes");
      setSheet((now) => now ?? "found");
    });
    return () => {
      current = false;
    };
  }, [standalone, canFind, ready]);

  const install = useCallback(
    (onSkip?: () => void) => {
      skip.current = onSkip;
      setSheet(found ? "found" : "install");
    },
    [found],
  );
  const close = () => setSheet(null);

  async function ask(offer: InstallEvent) {
    try {
      await offer.prompt();
      // Installing takes a few seconds. "App installed" opens when it is done, sometimes before this line.
      setSheet((now) => (now === "install" ? null : now));
    } catch {
      // The menu steps take the button's place.
    }
    // The browser lets each event be used once, and may have sent a new one by now.
    setEvent((now) => (now === offer ? null : now));
  }

  const value = useMemo(
    () => ({ installed, found, ios, android, install }),
    [installed, found, ios, android, install],
  );

  return (
    <Context value={value}>
      {children}
      <Dialog sheet open={sheet !== null} onClose={close} title={sheet === "done" ? t.install.done : sheet === "found" ? t.install.found : t.install.title}>
        {sheet === "done" ? (
          <Done />
        ) : sheet === "found" ? (
          <Found
            onSkip={() => {
              close();
              skip.current?.();
            }}
          />
        ) : ios ? (
          <IosSteps
            onSkip={() => {
              close();
              skip.current?.();
            }}
          />
        ) : (
          <>
            <AppCard />
            <p className="small muted">{t.install.androidWhy}</p>
            {event ? (
              <button className="install-tile" onClick={() => void ask(event)}>
                <Icon name="install" size={34} />
                {t.install.tap}
              </button>
            ) : (
              <Steps steps={[[t.install.openMenu], [t.install.chooseInstall], [t.install.openApp]]} />
            )}
          </>
        )}
      </Dialog>
    </Context>
  );
}

function IosSteps({ onSkip }: { onSkip: () => void }) {
  const { t } = useStore().tr;
  const [browser] = useState(() => iosBrowser(navigator.userAgent));
  const [copied, setCopied] = useState(false);
  const address = useRef<HTMLSpanElement>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(SITE_URL);
      setCopied(true);
    } catch {
      // Not allowed here: select the address, so the patient can copy it by hand.
      if (address.current) getSelection()?.selectAllChildren(address.current);
    }
  }

  const { install } = t;
  return (
    <>
      <AppCard address={address} />
      <p className="small muted">{browser === "inApp" ? install.inAppWhy : install.iosWhy}</p>
      <AlreadyAdded />
      {browser === "inApp" ? (
        <>
          <Steps steps={[[install.copyStep], [install.pasteStep]]} />
          <button className="button compact" onClick={() => void copy()}>
            <Icon name={copied ? "check" : "copy"} size={22} />
            <span role="status">{copied ? install.copied : install.copy}</span>
          </button>
        </>
      ) : (
        <Steps
          menu={browser === "safari26" ? "dots" : "page"}
          steps={[
            browser === "chrome" ? [install.tapShareChrome] : browser === "safari18" ? [install.tapShare] : [install.tapShare, install.shareHint],
            [install.chooseAdd, install.addHint],
            [install.confirm],
          ]}
        />
      )}
      <button className="link center" onClick={onSkip}>
        {install.skip}
      </button>
    </>
  );
}

function Done() {
  const { entries, tr } = useStore();
  const { install } = tr.t;
  return (
    <div className="stack install-done">
      <AppCard done />
      <p>
        <Pictured text={install.look} />
      </p>
      {entries.length > 0 && <p className="small muted">{install.kept}</p>}
    </div>
  );
}

/** In the browser, although the app is installed. A page can't open the app, so this says where it is. */
function Found({ onSkip }: { onSkip: () => void }) {
  const { entries, tr } = useStore();
  const { t } = tr;
  return (
    <div className="stack install-done">
      <AppCard done />
      <OpenApp />
      {entries.length > 0 && <p className="small muted">{t.install.kept}</p>}
      <button className="link center" onClick={onSkip}>
        {t.install.skip}
      </button>
    </div>
  );
}

/** Where to find the installed app. */
export function OpenApp() {
  const { t } = useStore().tr;
  const { android } = useInstall();
  return (
    <>
      <p className="pictured">
        <Pictured text={android ? t.install.foundOpen : t.install.foundOpenComputer} />
      </p>
      {android && (
        <p className="small pictured">
          <Pictured text={fill(t.install.foundMenu, { name: t.appName })} />
        </p>
      )}
    </>
  );
}

/** Safari can't tell whether the app is on the Home Screen, so everyone who uses the browser on an iPhone sees this. */
export function AlreadyAdded({ onDark = false }: { onDark?: boolean }) {
  const { t } = useStore().tr;
  const { ios, installed } = useInstall();
  if (!ios || installed) return null;
  return (
    <p className="small pictured">
      <Pictured text={t.install.already} onDark={onDark} />
    </p>
  );
}

function AppCard({ done = false, address }: { done?: boolean; address?: React.Ref<HTMLSpanElement> }) {
  const { t } = useStore().tr;
  return (
    <div className="app-card">
      {done ? (
        <span className="tick">
          <Icon name="check" size={28} />
        </span>
      ) : (
        <Logo size={48} />
      )}
      <div>
        <strong>{t.appName}</strong>
        <span className="small muted" ref={address}>
          {new URL(SITE_URL).host}
        </span>
      </div>
    </div>
  );
}

/** Numbered steps, each with an optional hint below it. */
function Steps({ steps, menu }: { steps: [step: string, hint?: string][]; menu?: IconName }) {
  return (
    <ol className="steps install-steps">
      {steps.map(([step, hint]) => (
        <li key={step}>
          <div>
            <Pictured text={step} />
            {hint && (
              <small>
                <Pictured text={hint} menu={menu} />
              </small>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** A text whose {placeholders} are drawn like the buttons the patient has to find. */
function Pictured({ text, menu = "page", onDark = false }: { text: string; menu?: IconName; onDark?: boolean }) {
  const { install } = useStore().tr.t;
  const pictures: Record<string, React.ReactNode> = {
    "{share}": <Chip icon="shareIos" label={install.share} />,
    "{add}": <Chip icon="add" label={install.add} />,
    "{ok}": <Chip label={install.ok} />,
    "{menu}": <Chip icon={menu} size={15} />,
    "{more}": <Chip icon="down" size={15} />,
    "{dots}": <Chip icon="menu" />,
    "{icon}": <Logo size={28} onGold={onDark} />,
  };
  return text.split(/(\{\w+\})/).map((part, i) => <Fragment key={i}>{pictures[part] ?? part}</Fragment>);
}

function Chip({ icon, label, size = 18 }: { icon?: IconName; label?: string; size?: number }) {
  return (
    <span className={label ? "chip" : "chip bare"}>
      {icon && <Icon name={icon} size={size} />}
      {label}
    </span>
  );
}

"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { deviceLang, translator, type Translator } from "@/i18n";
import { API_URL } from "@/lib/config";
import { buildDays, type DiaryDay } from "@/lib/days";
import * as db from "@/lib/db";
import { reminderList, syncReminders } from "@/lib/reminders";
import { dateOf, MINUTE, timeOf } from "@/lib/time";
import { DEFAULT_SETTINGS, type Doctor, type Entry, type EntryDraft, type Settings } from "@/lib/types";

interface Toast {
  id: number;
  text: string;
  undo?: () => Promise<void>;
}

interface Store {
  status: "loading" | "ready" | "blocked";
  entries: Entry[];
  settings: Settings;
  doctor: Doctor | null;
  days: DiaryDay[];
  /** Updated every half minute and when the app comes back to the front. */
  now: number;
  today: string;
  tr: Translator;
  toast: Toast | null;
  /** Saves an entry and offers Undo. Resolves to null when saving failed. */
  add: (draft: EntryDraft, options?: { quiet?: boolean }) => Promise<Entry | null>;
  update: (entry: Entry) => Promise<boolean>;
  remove: (entry: Entry, options?: { quiet?: boolean }) => Promise<boolean>;
  change: (patch: Partial<Settings>) => Promise<boolean>;
  startOver: () => Promise<boolean>;
  wipe: () => Promise<void>;
  say: (text: string) => void;
}

const Context = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(Context);
  if (!store) throw new Error("useStore needs StoreProvider");
  return store;
}

const TOAST_MS = 7000;

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [status, setStatus] = useState<Store["status"]>("loading");
  const [entries, setEntries] = useState<Entry[]>([]);
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [now, setNow] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const settingsRef = useRef(settings);
  const channel = useRef<BroadcastChannel | null>(null);

  const applySettings = useCallback((next: Settings) => {
    settingsRef.current = next;
    setSettings(next);
  }, []);

  const reload = useCallback(async () => {
    try {
      const data = await db.load();
      setEntries(data.entries);
      applySettings(data.settings);
      setDoctor(data.doctor);
      setNow(Date.now());
      setStatus("ready");
    } catch {
      setStatus("blocked");
    }
  }, [applySettings]);

  useEffect(() => {
    void (async () => reload())();
    // Keeps a second tab of the diary up to date.
    const bc = new BroadcastChannel("uronext-bladder-diary");
    bc.onmessage = () => void reload();
    channel.current = bc;
    const tick = () => {
      if (document.visibilityState === "visible") setNow(Date.now());
    };
    const timer = setInterval(tick, MINUTE / 2);
    document.addEventListener("visibilitychange", tick);
    return () => {
      bc.close();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [reload]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const lang = settings.lang;
  const tr = useMemo(() => translator(lang ?? (status === "loading" ? "en" : deviceLang())), [lang, status]);

  // Reminders and the doctor's details need the backend. Both are retried on the next start.
  const ready = status === "ready";
  useEffect(() => {
    if (!ready || !lang || !API_URL) return;
    const sync = () => {
      if (settingsRef.current.reminderId) syncReminders(settingsRef.current, lang, dateOf(Date.now())).catch(() => {});
    };
    // The server sends a reminder within seconds of its time. A new list just before that would cancel it.
    const start = Date.now();
    const due = reminderList(settingsRef.current, dateOf(start)).some((r) => r.time === timeOf(start));
    const timer = setTimeout(sync, due ? MINUTE / 2 : 0);
    return () => clearTimeout(timer);
  }, [ready, lang]);

  // Also before a language is chosen, because the first screen shows the doctor's name. Deleting everything
  // clears `lang`, and then the profile is needed again.
  const shownLang = tr.lang;
  useEffect(() => {
    if (!ready || !API_URL) return;
    const controller = new AbortController();
    fetch(`${API_URL}/v1/doctor?lang=${shownLang}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok && response.status !== 404) return;
        const profile = response.ok ? ((await response.json()) as Doctor) : null;
        await db.putDoctor(profile);
        setDoctor(profile);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [ready, lang, shownLang]);

  const store = useMemo<Store>(() => {
    const { t } = tr;
    const say = (text: string, undo?: Toast["undo"]) => setToast({ id: Date.now(), text, undo });
    /** Writes to the device first, so the screen never shows something that wasn't saved. */
    const save = async (write: () => Promise<void>, show: () => void) => {
      try {
        await write();
      } catch {
        say(t.saveError);
        return false;
      }
      show();
      setNow(Date.now());
      channel.current?.postMessage("changed");
      return true;
    };
    const put = (entry: Entry) =>
      save(() => db.putEntry(entry), () => setEntries((all) => [...all.filter((e) => e.id !== entry.id), entry]));
    const drop = (id: string) =>
      save(() => db.deleteEntry(id), () => setEntries((all) => all.filter((e) => e.id !== id)));
    const undoWith = (action: () => Promise<boolean>) => async () => {
      if (await action()) say(t.saved.undone);
    };

    return {
      status,
      entries,
      settings,
      doctor,
      now,
      today: dateOf(now),
      days: settings.diary ? buildDays(entries, settings.diary, now) : [],
      tr,
      toast,
      say,
      async add(draft, options) {
        const at = Date.now();
        const entry = { ...draft, id: crypto.randomUUID(), createdAt: at, updatedAt: at } as Entry;
        if (!(await put(entry))) return null;
        // Asks the browser not to clear the diary when space runs low.
        void navigator.storage?.persist?.().catch(() => {});
        if (!options?.quiet) say(t.saved[entry.type], undoWith(() => drop(entry.id)));
        return entry;
      },
      async update(entry) {
        const before = entries.find((e) => e.id === entry.id);
        if (!(await put({ ...entry, updatedAt: Date.now() }))) return false;
        say(t.saved[entry.type], before && undoWith(() => put(before)));
        return true;
      },
      async remove(entry, options) {
        if (!(await drop(entry.id))) return false;
        if (!options?.quiet) say(t.saved.deleted, undoWith(() => put(entry)));
        return true;
      },
      change(patch) {
        const next = { ...settingsRef.current, ...patch };
        return save(() => db.putSettings(next), () => applySettings(next));
      },
      startOver() {
        const next: Settings = { ...settingsRef.current, diary: null, planDismissed: false, installDismissed: false };
        return save(
          async () => {
            await db.clearEntries();
            await db.putSettings(next);
          },
          () => {
            setEntries([]);
            applySettings(next);
          },
        );
      },
      async wipe() {
        await db.wipe();
        setEntries([]);
        setDoctor(null);
        applySettings(DEFAULT_SETTINGS);
        setToast(null);
        channel.current?.postMessage("changed");
      },
    };
  }, [status, entries, settings, doctor, now, tr, toast, applySettings]);

  return <Context value={store}>{children}</Context>;
}

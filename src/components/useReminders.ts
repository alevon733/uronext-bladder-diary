"use client";

import { askPermission, pushSupport, reminderList, syncReminders } from "@/lib/reminders";
import type { Settings } from "@/lib/types";
import { useStore } from "./store";

type Patch = Partial<Pick<Settings, "reminders" | "plan" | "testReminder">>;

/**
 * Changes reminders on the server first and on the device after that, so a switch only shows
 * "on" when reminders will really arrive. Resolves to an error text, or null when it worked.
 */
export function useReminders() {
  const { settings, change, tr, today } = useStore();
  const { t, lang } = tr;
  return async (patch: Patch): Promise<string | null> => {
    const next: Settings = { ...settings, ...patch, reminderId: settings.reminderId ?? crypto.randomUUID() };
    const active = reminderList(next, today).length > 0;
    try {
      if (active) {
        const support = pushSupport();
        if (support !== "ok") return t.settings[support];
        if (!(await askPermission())) return t.settings.denied;
      }
      // Kept before the request: if the answer gets lost, the device can still delete its reminders.
      if (!(await change({ reminderId: next.reminderId }))) return t.saveError;
      await syncReminders(next, lang, today);
    } catch {
      return active ? t.settings.failed : t.settings.turnOffFailed;
    }
    return (await change({ ...patch, reminderId: active ? next.reminderId : null })) ? null : t.saveError;
  };
}

import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import { DEFAULT_SETTINGS, type Doctor, type Entry, type Settings } from "./types";

interface Schema extends DBSchema {
  entries: { key: string; value: Entry };
  meta: { key: "settings"; value: Settings } | { key: "doctor"; value: Doctor };
}

let connection: Promise<IDBPDatabase<Schema>> | null = null;

const db = () =>
  (connection ??= openDB<Schema>("uronext-bladder-diary", 1, {
    upgrade(database) {
      database.createObjectStore("entries", { keyPath: "id" });
      database.createObjectStore("meta");
    },
    // Lets a newer version of the app in another tab upgrade the database.
    blocking() {
      void connection?.then((c) => c.close());
      connection = null;
    },
    terminated() {
      connection = null;
    },
  }));

export async function load(): Promise<{ entries: Entry[]; settings: Settings; doctor: Doctor | null }> {
  const c = await db();
  const [entries, settings, doctor] = await Promise.all([c.getAll("entries"), c.get("meta", "settings"), c.get("meta", "doctor")]);
  return {
    entries,
    settings: { ...DEFAULT_SETTINGS, ...(settings as Settings | undefined) },
    doctor: (doctor as Doctor | undefined) ?? null,
  };
}

export const putEntry = async (entry: Entry) => void (await (await db()).put("entries", entry));
export const deleteEntry = async (id: string) => void (await (await db()).delete("entries", id));
export const clearEntries = async () => void (await (await db()).clear("entries"));
export const putSettings = async (settings: Settings) => void (await (await db()).put("meta", settings, "settings"));
export const putDoctor = async (doctor: Doctor | null) => {
  const c = await db();
  await (doctor ? c.put("meta", doctor, "doctor") : c.delete("meta", "doctor"));
};

export async function wipe() {
  const tx = (await db()).transaction(["entries", "meta"], "readwrite");
  await Promise.all([tx.objectStore("entries").clear(), tx.objectStore("meta").clear(), tx.done]);
}

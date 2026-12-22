"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useId, useState } from "react";
import { fill } from "@/i18n";
import { addDays, dateOf, floorMinute, minutesOf, timeOf, toMoment, toMomentLike } from "@/lib/time";
import type { Entry, EntryDraft, EntryType } from "@/lib/types";
import { colors } from "@/theme";
import { useStore } from "./store";
import { TitleBar } from "./ui";

/**
 * Time and day of an entry. A new entry defaults to now. The day follows the time:
 * at 00:30, "23:50" means yesterday, and on day 2 of the diary "02:40" means the night after it.
 */
function useWhen(original: Entry | undefined, type: EntryType) {
  const { now: ticking, days, settings } = useStore();
  // The shared clock can be half a minute old, which matters around midnight.
  const [opened] = useState(Date.now);
  const now = Math.max(ticking, opened);
  const today = dateOf(now);
  const day = useSearchParams().get("day");
  const past = !original && day !== null && /^\d{4}-\d\d-\d\d$/.test(day) && (day !== today || type === "wake") ? day : null;

  const [time, setTimeValue] = useState(() => (original ? timeOf(original.at, original.offset) : past ? "" : timeOf(now)));
  const [touched, setTouched] = useState(false);
  const [picked, setPicked] = useState<string | null>(original ? dateOf(original.at, original.offset) : null);

  const follow = () => {
    if (past) {
      const wake = days.find((d) => d.date === past)?.wake;
      const nightStarts = wake ? timeOf(wake.at, wake.offset) : "05:00";
      const next = addDays(past, 1);
      const isNight = type !== "wake" && time !== "" && minutesOf(time) < minutesOf(nightStarts);
      return isNight && next <= today ? next : past;
    }
    return touched && time && toMoment(today, time).at > now ? addDays(today, -1) : today;
  };
  const date = picked ?? follow();

  const start = settings.diary?.startDate;
  const dates = new Set([today, addDays(today, -1), date]);
  if (start) for (let d = start; d <= today && dates.size < 40; d = addDays(d, 1)) dates.add(d);

  return {
    time,
    date,
    today,
    dates: [...dates].sort().reverse(),
    setTime(value: string) {
      setTimeValue(value);
      setTouched(true);
    },
    setDate: setPicked,
    /** null while the time is empty. */
    moment() {
      if (!time) return null;
      if (original) return toMomentLike(date, time, original);
      // Untouched means "now", also when the form stayed open for a while.
      if (!touched && !past && !picked) {
        const at = floorMinute(Date.now());
        return { at, offset: -new Date(at).getTimezoneOffset() };
      }
      return toMoment(date, time);
    },
  };
}

/** The frame of every log screen: title, time, the fields, Save and, for an existing entry, Delete. */
function LogForm({
  type,
  title,
  save,
  tone,
  original,
  build,
  children,
}: {
  type: EntryType;
  title: string;
  save: string;
  tone: string;
  original: Entry | undefined;
  /** Returns the entry's own fields, or an error text. */
  build: () => object | string;
  children?: React.ReactNode;
}) {
  const { tr, add, update, remove } = useStore();
  const { t, longDate } = tr;
  const router = useRouter();
  const from = useSearchParams().get("from");
  const back = from === "/diary" || from === "/share" ? from : "/";
  const when = useWhen(original, type);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const dayName = (date: string) =>
    date === when.today ? t.log.isToday : date === addDays(when.today, -1) ? t.log.isYesterday : longDate(date);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (busy) return;
    const moment = when.moment();
    if (!moment) return;
    if (moment.at > Date.now()) return setError(t.log.future);
    const fields = build();
    if (typeof fields === "string") return setError(fields);
    setBusy(true);
    const draft = { type, ...moment, ...fields } as EntryDraft;
    const ok = original
      ? await update({ ...draft, id: original.id, createdAt: original.createdAt, updatedAt: original.updatedAt } as Entry)
      : await add(draft);
    setBusy(false);
    if (ok) router.push(back);
  }

  return (
    <main className="screen">
      <TitleBar title={title} back={back} />
      <form onSubmit={submit} style={{ display: "contents" }}>
        <div className="when">
          <label>
            {t.log.time}
            <input type="time" required value={when.time} onChange={(e) => when.setTime(e.target.value)} />
          </label>
          <label>
            {t.log.day}
            <select value={when.date} onChange={(e) => when.setDate(e.target.value)}>
              {when.dates.map((date) => (
                <option key={date} value={date}>
                  {dayName(date)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {children}
        <div className="push stack">
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className={`button ${tone}`} disabled={busy}>
            {save}
          </button>
          {original && (
            <button
              type="button"
              className="link danger center"
              onClick={async () => {
                if (await remove(original)) router.push(back);
              }}
            >
              {t.log.delete}
            </button>
          )}
        </div>
      </form>
    </main>
  );
}

/** Loads the entry named in the address, then shows the form for it. */
function useOriginal<T extends EntryType>(...types: T[]): Extract<Entry, { type: T }> | undefined | "missing" {
  const { entries } = useStore();
  const id = useSearchParams().get("id");
  // Kept from the first render, so deleting the entry doesn't change the form while it closes.
  const [original] = useState(() => entries.find((e) => e.id === id && (types as string[]).includes(e.type)));
  if (!id) return undefined;
  return (original as Extract<Entry, { type: T }> | undefined) ?? "missing";
}

function Missing() {
  const { t } = useStore().tr;
  return (
    <main className="screen">
      <TitleBar title={t.nav.diary} back="/diary" />
      <p>{t.log.missing}</p>
    </main>
  );
}

/** "" is an amount left empty. */
type AmountText = string;
const amountText = (ml: number | null | undefined): AmountText => (ml == null ? "" : String(ml));

/** null for empty, undefined for something that isn't a usable amount. */
function readAmount(text: AmountText, max: number): number | null | undefined {
  if (text === "") return null;
  const value = Number(text);
  return Number.isInteger(value) && value >= 1 && value <= max ? value : undefined;
}

function Amount({ value, onChange, max }: { value: AmountText; onChange: (value: AmountText) => void; max: number }) {
  const { t } = useStore().tr;
  const id = useId();
  const step = (by: number) => {
    const next = Math.min(max, (Number(value) || 0) + by);
    onChange(next > 0 ? String(next) : "");
  };
  return (
    <div style={{ flex: 1, minWidth: 0 }}>
      <div className="amount-field">
        <label htmlFor={id} className="sr-only">
          {t.log.amount}
        </label>
        <input
          id={id}
          inputMode="numeric"
          autoComplete="off"
          placeholder={t.none}
          value={value}
          onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
        />
        <span aria-hidden="true">{fill(t.ml, { n: "" }).trim()}</span>
      </div>
      <div className="row" style={{ justifyContent: "flex-end", marginTop: "0.875rem" }}>
        <button type="button" className="step-button" aria-label={t.log.less} disabled={!Number(value)} onClick={() => step(-10)}>
          −
        </button>
        <button type="button" className="step-button" aria-label={t.log.more} onClick={() => step(10)}>
          +
        </button>
      </div>
    </div>
  );
}

function Jug({ ml }: { ml: number }) {
  const { t } = useStore().tr;
  return (
    <svg role="img" aria-label={t.log.jug} width="118" height="157" viewBox="0 0 138 184" style={{ flex: "none" }}>
      <clipPath id="jug">
        <path d="M17 0H121V115a52 52 0 0 1-104 0Z" />
      </clipPath>
      {ml > 0 && <rect x="17" y={167 - Math.min(ml, 400) * 0.39} width="104" height="184" fill={colors.gold} clipPath="url(#jug)" />}
      <path d="M12 10V115a57 57 0 0 0 114 0V10" fill="none" stroke={colors.primary} strokeWidth="10" strokeLinecap="round" />
      <path d="M22 128h16M22 89h16M22 50h16" stroke={colors.primary} strokeWidth="2.5" />
    </svg>
  );
}

export { Amount, amountText, Jug, LogForm, Missing, readAmount, useOriginal };

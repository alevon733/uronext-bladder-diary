"use client";

import Link from "next/link";
import { useState } from "react";
import { fill } from "@/i18n";
import { addLink, editLink, entryName, entryValue } from "@/components/entry-text";
import { FitGrid, Title } from "@/components/fit";
import { Icon } from "@/components/icons";
import { useStore } from "@/components/store";
import { timeOf } from "@/lib/time";
import type { Entry, EntryType } from "@/lib/types";
import { colors } from "@/theme";

const LOOK: Record<EntryType, { fill?: string; color: string }> = {
  void: { fill: colors.gold, color: colors.primary },
  drink: { color: colors.drink },
  leak: { color: colors.leak },
  bed: { color: colors.primary },
  wake: { color: colors.primary },
};
const TYPES: EntryType[] = ["void", "drink", "leak", "bed", "wake"];

export default function Diary() {
  const { days, tr } = useStore();
  const { t, n, plural, volume } = tr;
  const current = days.findLast((d) => d.status !== "waiting")?.number ?? 1;
  const [picked, setPicked] = useState<number | null>(null);
  const day = days[(picked ?? current) - 1] ?? days[0];
  if (!day) return null;
  const amount = (e: Entry) => entryValue(e, tr);
  const first = day.entries.find((e) => e.type === "void" && day.wake && e.at >= day.wake.at);
  // The last morning has no day of its own, so its two entries are listed here.
  const morning = day.number === days.length ? [day.nextWake, day.nextFirstVoid].filter((e) => e !== null) : [];

  return (
    <main className="screen with-nav">
      <Title>{t.diary.title}</Title>
      <div className="tabs">
        {days.map((d) => (
          <button key={d.number} className="choice" aria-pressed={d === day} onClick={() => setPicked(d.number)}>
            <strong>{fill(t.diary.day, { n: n(d.number) })}</strong>
            <br />
            {tr.shortDate(d.date)}
          </button>
        ))}
      </div>
      {day.status === "waiting" ? (
        <p className="muted">{t.diary.waiting}</p>
      ) : (
        <>
          <FitGrid className="card totals">
            <div>
              <strong className="big">{volume(day.fluids)}</strong>
              <p className="small muted">{t.diary.fluids}</p>
            </div>
            <div>
              <strong className="big">{day.urine ? volume(day.urine) : t.none}</strong>
              <p className="small muted">{day.status === "open" ? t.diary.urineSoFar : t.diary.urine}</p>
            </div>
            <div>
              <strong className="big">{n(day.voids)}</strong>
              <p className="small muted">
                {plural(t.diary.urinations, day.voids)}
                {day.nightVoids !== null && `, ${fill(t.diary.atNight, { n: n(day.nightVoids) })}`}
              </p>
            </div>
            <div>
              <strong className="big">{n(day.leaks)}</strong>
              <p className="small muted">{plural(t.diary.leaks, day.leaks)}</p>
            </div>
          </FitGrid>
          {day.entries.length === 0 ? (
            <p className="muted">{t.diary.empty}</p>
          ) : (
            <ul>
              {[...day.entries, ...morning].map((e) => (
                <li key={e.id}>
                  <Link className="entry" href={editLink(e, "/diary")}>
                    <time>{timeOf(e.at, e.offset)}</time>
                    <Icon name={e.type} size={22} {...LOOK[e.type]} />
                    <span className="name">{entryName(e, t)}</span>
                    <span>{amount(e)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {first || day.nextFirstVoid ? (
            <div className="small muted stack" style={{ gap: "0.25rem" }}>
              {first && <p>{fill(t.diary.firstNote, { ml: amount(first) })}</p>}
              {day.nextFirstVoid && <p>{fill(t.diary.nextMorning, { ml: amount(day.nextFirstVoid) })}</p>}
            </div>
          ) : null}
          <section className="stack">
            <Title as="h2">{t.diary.add}</Title>
            <FitGrid className="grid-2">
              {TYPES.filter((type) => (type !== "wake" || !day.wake) && (type !== "bed" || !day.bed)).map((type) => (
                <Link
                  key={type}
                  className="choice"
                  style={{ display: "flex", alignItems: "center", gap: "0.5rem", textDecoration: "none" }}
                  href={addLink(type, day.date, "/diary")}
                >
                  <Icon name={type} size={22} {...LOOK[type]} />
                  {t.diary.entries[type]}
                </Link>
              ))}
            </FitGrid>
          </section>
        </>
      )}
    </main>
  );
}

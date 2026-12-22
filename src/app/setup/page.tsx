"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { fill } from "@/i18n";
import { Title } from "@/components/fit";
import { Icon } from "@/components/icons";
import { useStore } from "@/components/store";
import { Choices, TitleBar } from "@/components/ui";
import { addDays, dateOf, HOUR, toMoment } from "@/lib/time";
import { MAX_DAYS, MIN_DAYS } from "@/lib/types";

/** Sets the length and start of a new diary, or changes the length of a running one. */
export default function Setup() {
  const { tr, settings, days, now, today, change, add } = useStore();
  const { t, n, plural } = tr;
  const router = useRouter();
  const [running] = useState(settings.diary?.started ?? false);
  const reached = Math.max(MIN_DAYS, days.filter((d) => d.status !== "waiting" && d.entries.length).length);
  const min = running ? reached : MIN_DAYS;
  const [count, setCount] = useState(settings.diary?.days ?? 3);
  const [start, setStart] = useState<"morning" | "today">("morning");
  const [wokeAt, setWokeAt] = useState("");
  const [error, setError] = useState<string | null>(null);

  // Before 04:00 the next morning is still the same date.
  const nextMorning = addDays(dateOf(now - 4 * HOUR), 1);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (running && settings.diary) {
      if (await change({ diary: { ...settings.diary, days: count } })) router.push("/settings");
      return;
    }
    const startsToday = start === "today";
    const wake = startsToday && wokeAt ? toMoment(today, wokeAt) : null;
    if (wake && wake.at > Date.now()) return setError(t.log.future);
    if (!(await change({ diary: { startDate: startsToday ? today : nextMorning, days: count, started: startsToday } }))) return;
    if (wake) await add({ type: "wake", ...wake }, { quiet: true });
    router.push("/");
  }

  const back = running ? "/settings" : settings.diary ? "/" : "/welcome";
  return (
    <main className="screen first">
      <TitleBar title={running ? t.setup.changeTitle : t.setup.title} back={back} />
      <form onSubmit={save} style={{ display: "contents" }}>
        <section className="card" style={{ textAlign: "center" }}>
          <Title as="h2" className="serif">{t.setup.howMany}</Title>
          <div className="row" style={{ margin: "1rem 0", flexWrap: "nowrap" }}>
            <button type="button" className="step-button" aria-label={t.setup.less} disabled={count <= min} onClick={() => setCount(count - 1)}>
              −
            </button>
            <output className="big" style={{ fontSize: "4.5rem", lineHeight: 1 }}>
              {n(count)}
            </output>
            <button type="button" className="step-button" aria-label={t.setup.more} disabled={count >= MAX_DAYS} onClick={() => setCount(count + 1)}>
              +
            </button>
          </div>
          <p className="muted">{running && count <= min && min > 1 ? fill(t.setup.tooShort, { days: plural(t.settings.days, min) }) : t.setup.usual}</p>
        </section>
        {!running && (
          <>
            <Choices
              label={t.setup.when}
              columns={1}
              clearable={false}
              value={start}
              onChange={(value) => setStart(value ?? "morning")}
              options={[
                { value: "morning", label: nextMorning === today ? t.setup.nextMorning : t.setup.tomorrow },
                { value: "today", label: t.setup.today },
              ]}
            />
            {start === "today" && (
              <section className="card stack">
                <label className="field">
                  {t.setup.wokeAt}
                  <input type="time" value={wokeAt} onChange={(e) => setWokeAt(e.target.value)} />
                </label>
                <p className="muted">{t.setup.catchUp}</p>
              </section>
            )}
            <p className="muted">{t.setup.explain}</p>
          </>
        )}
        <div className="push stack">
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
          <button className="button">
            {running ? t.setup.save : t.setup.start}
            {!running && <Icon name="next" />}
          </button>
        </div>
      </form>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { fill } from "@/i18n";
import { Dial } from "@/components/Dial";
import { addLink, editLink, entryName, entryValue } from "@/components/entry-text";
import { FitGrid, Title } from "@/components/fit";
import { Icon } from "@/components/icons";
import { useInstall } from "@/components/install";
import { Night } from "@/components/Night";
import { useStore } from "@/components/store";
import { ConfirmDialog } from "@/components/ui";
import { PLAN_ENABLED } from "@/lib/config";
import { isDiaryComplete, sleepingSince, sortEntries } from "@/lib/days";
import { planBasis } from "@/lib/plan";
import { addDays, dateOf, deviceOffset, floorMinute, timeOf } from "@/lib/time";

export default function Today() {
  const { entries, now, settings, days } = useStore();
  const asleep = sleepingSince(entries, now);
  if (asleep) return <Night since={asleep} />;
  if (!settings.diary?.started) return <Waiting />;
  if (days.every((d) => d.status === "closed")) return <Finished />;
  return <Running />;
}

const nowMoment = () => {
  const at = floorMinute(Date.now());
  return { at, offset: deviceOffset(at) };
};

/** Set up, but the first morning hasn't come yet. */
function Waiting() {
  const { tr, settings, today, add, change } = useStore();
  const { t, longDate } = tr;
  return (
    <main className="screen with-nav">
      <header>
        <p className="muted">{longDate(today)}</p>
        <Title>{t.today.waitingTitle}</Title>
      </header>
      <p>{t.today.waitingText}</p>
      <button
        className="button gold"
        onClick={async () => {
          const moment = nowMoment();
          if (!settings.diary) return;
          if (await change({ diary: { ...settings.diary, startDate: dateOf(moment.at, moment.offset), started: true } })) {
            await add({ type: "wake", ...moment });
          }
        }}
      >
        <Icon name="wake" />
        {t.today.up}
      </button>
      <Link href="/setup" className="link center">
        {t.today.startNow}
      </Link>
    </main>
  );
}

function Running() {
  const { tr, days, entries, now, today, add } = useStore();
  const { t } = tr;
  const day = days.find((d) => d.status === "open") ?? days[0];
  const previous = days[day.number - 2];
  const before = day.wake ? sortEntries(entries).filter((e) => e.at < day.wake!.at) : [];
  const lastSleep = before.findLast((e) => e.type === "bed" || e.type === "wake");
  const last = sortEntries(entries).at(-1);

  return (
    <main className="screen with-nav">
      <header>
        <p className="muted">{tr.longDate(today)}</p>
        <Title>{fill(t.today.day, { n: tr.n(day.number), total: tr.n(days.length) })}</Title>
      </header>
      {!day.wake && (
        <section className="card strong">
          <Title as="h2">{t.today.wakeMissing}</Title>
          <Link className="link" href={addLink("wake", day.date, "/")}>
            {t.today.wakeMissingAdd}
          </Link>
        </section>
      )}
      <NightAmounts />
      <Dial day={day} lastBed={lastSleep?.type === "bed" ? lastSleep : (previous?.bed ?? null)} now={now} tr={tr} />
      <FitGrid className="log-buttons">
        <Link href="/log/urination" className="log-button void">
          <Icon name="void" size={28} />
          {t.today.urination}
        </Link>
        <Link href="/log/drink" className="log-button drink">
          <Icon name="drink" size={28} />
          {t.today.drink}
        </Link>
        <Link href="/log/leak" className="log-button leak">
          <Icon name="leak" size={28} />
          {t.today.leak}
        </Link>
        <button className="log-button bed" onClick={() => void add({ type: "bed", ...nowMoment() })}>
          <Icon name="bed" size={28} />
          {t.today.bed}
        </button>
      </FitGrid>
      {last && (
        <p className="row">
          <span>
            {fill(t.today.last, {
              entry: [entryName(last, t), entryValue(last, tr)].filter(Boolean).join(", "),
              time: timeOf(last.at, last.offset),
            })}
          </span>
          <Link className="link" href={editLink(last, "/")}>
            {t.today.edit}
          </Link>
        </p>
      )}
      <PlanCard />
      <InstallCard />
    </main>
  );
}

/** All days are over. Either the last morning is still missing, or the diary is complete. */
function Finished() {
  const { tr, days, today, add, startOver, now } = useStore();
  const { t } = tr;
  const { ios, installed, install } = useInstall();
  const [asking, setAsking] = useState(false);
  const last = days.at(-1)!;
  const complete = isDiaryComplete(days);
  const morning = addDays(last.date, 1);

  return (
    <main className="screen with-nav">
      <header>
        <p className="muted">{tr.longDate(today)}</p>
        <Title>{complete ? t.today.doneTitle : t.today.lastMorningTitle}</Title>
      </header>
      <p>{complete ? t.today.doneText : last.nextWake ? t.today.lastMorningVoid : t.today.lastMorningWake}</p>
      {!last.nextWake && dateOf(now) === morning && (
        <button className="button white" onClick={() => void add({ type: "wake", ...nowMoment() })}>
          <Icon name="wake" />
          {t.today.up}
        </button>
      )}
      {!last.nextWake && (
        <Link className="link center" href={addLink("wake", morning, "/")}>
          {t.today.wakeMissingAdd}
        </Link>
      )}
      {last.nextWake && !complete && (
        <Link className="button gold" href={morning === today ? "/log/urination" : addLink("void", morning, "/")}>
          <Icon name="void" />
          {t.log.urinationTitle}
        </Link>
      )}
      <NightAmounts />
      <Link className={complete ? "button" : "button outline"} href="/share">
        {t.today.doneShare}
      </Link>
      <PlanCard />
      <button className="link center push" onClick={() => setAsking(true)}>
        {t.today.doneNew}
      </button>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title={t.today.newConfirmTitle}
        text={t.today.newConfirmText}
        confirm={t.today.newConfirmYes}
        onConfirm={async () => {
          if ((await startOver()) && ios && !installed) install();
        }}
      />
    </main>
  );
}

/** Morning check: last night's urinations that still have no amount. */
function NightAmounts() {
  const { days, tr } = useStore();
  const { t } = tr;
  const night = days.findLast((d) => d.status === "closed");
  const open = (night?.entries ?? []).filter(
    (e) => e.type === "void" && e.ml === null && !e.unmeasured && night?.bed && e.at > night.bed.at,
  );
  if (!open.length) return null;
  return (
    <section className="card strong">
      <Title as="h2">{t.today.nightTitle}</Title>
      <ul>
        {open.map((e) => (
          <li key={e.id} className="row">
            <span>{timeOf(e.at, e.offset)}</span>
            <Link className="link" href={editLink(e, "/")}>
              {t.today.addAmount}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function PlanCard() {
  const { settings, days, tr, change } = useStore();
  const { t } = tr;
  if (!PLAN_ENABLED || settings.plan?.on || settings.planDismissed || !planBasis(days)) return null;
  return (
    <section className="card">
      <Title as="h2">{t.today.planTitle}</Title>
      <p style={{ margin: "0.25rem 0" }}>{t.today.planText}</p>
      <div className="row">
        <Link className="link" href="/plan">
          {t.today.planOpen}
        </Link>
        <button className="link" onClick={() => void change({ planDismissed: true })}>
          {t.today.dismiss}
        </button>
      </div>
    </section>
  );
}

/**
 * Suggests installing after the first entry, and on Android opens the instructions once by itself.
 * Not on iPhone: its Home Screen app starts empty, so there the welcome page suggests it before the diary begins.
 */
function InstallCard() {
  const { entries, settings, tr, change } = useStore();
  const { t } = tr;
  const { installed, ios, android, install } = useInstall();
  const show = !installed && !ios && !settings.installDismissed && entries.some((e) => e.type !== "wake");
  const offered = useRef(settings.installOffered);
  useEffect(() => {
    if (!show || !android || offered.current) return;
    offered.current = true;
    void change({ installOffered: true });
    install();
  }, [show, android, change, install]);
  if (!show) return null;
  return (
    <section className="card">
      <Title as="h2">{t.today.installTitle}</Title>
      <p style={{ margin: "0.25rem 0" }}>{t.today.installText}</p>
      <div className="row">
        <button className="link" onClick={() => install()}>
          {t.settings.installHow}
        </button>
        <button className="link" onClick={() => void change({ installDismissed: true })}>
          {t.today.dismiss}
        </button>
      </div>
    </section>
  );
}

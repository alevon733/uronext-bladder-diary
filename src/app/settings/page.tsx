"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { fill, LANG_NAMES } from "@/i18n";
import { Title } from "@/components/fit";
import { Logo } from "@/components/icons";
import { useInstall } from "@/components/install";
import { useStore } from "@/components/store";
import { ConfirmDialog } from "@/components/ui";
import { useReminders } from "@/components/useReminders";
import { PLAN_ENABLED, RELEASE_DATE, VERSION } from "@/lib/config";
import { pushSupport, REMINDER_TIMES, syncReminders } from "@/lib/reminders";
import { DEFAULT_SETTINGS, type ReminderSettings } from "@/lib/types";

export default function Settings() {
  const { tr, settings, today, wipe } = useStore();
  const { t, plural } = tr;
  const router = useRouter();
  const { installed, install } = useInstall();
  const setReminders = useReminders();
  const support = useSyncExternalStore(() => () => {}, pushSupport, () => "unavailable" as const);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const { checkin, bedtime, morning } = REMINDER_TIMES;
  const reminders: { key: keyof ReminderSettings; title: string; text: string }[] = [
    { key: "checkin", title: t.settings.checkin, text: fill(t.settings.atTwo, { time: checkin[0], time2: checkin[1] }) },
    { key: "bedtime", title: t.settings.bedtime, text: fill(t.settings.at, { time: bedtime[0] }) },
    { key: "morning", title: t.settings.morning, text: fill(t.settings.morningText, { time: morning[0] }) },
  ];

  async function toggle(key: keyof ReminderSettings, on: boolean) {
    setBusy(true);
    setError(await setReminders({ reminders: { ...settings.reminders, [key]: on } }));
    setBusy(false);
  }

  async function deleteEverything() {
    try {
      // The server forgets this device first. Afterwards nothing here would know its address.
      if (settings.reminderId) await syncReminders({ ...DEFAULT_SETTINGS, reminderId: settings.reminderId }, tr.lang, today);
      await wipe();
      router.push("/language");
    } catch {
      setDeleteError(t.settings.deleteServer);
      setAsking(false);
    }
  }

  return (
    <main className="screen with-nav">
      <Title>{t.settings.title}</Title>
      {!installed && (
        <section className="card dark stack">
          <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
            <Logo size={60} onGold />
            <Title as="strong" className="big" style={{ fontSize: "1.25rem" }}>
              {t.settings.installTitle}
            </Title>
          </div>
          <p>{t.settings.installText}</p>
          <button className="button gold compact" onClick={install}>
            {t.settings.installHow}
          </button>
        </section>
      )}
      <section>
        <Title as="h2" className="serif" style={{ marginBottom: "0.5rem" }}>
          {t.settings.reminders}
        </Title>
        {support !== "ok" && <p style={{ marginBottom: "0.75rem" }}>{t.settings[support]}</p>}
        {PLAN_ENABLED && (
          <div className="setting">
            <span>
              <strong>{t.settings.drink}</strong>
              <br />
              <span className="small muted">
                {settings.plan?.on ? fill(t.settings.drinkOn, { times: settings.plan.times.join(", ") }) : t.settings.drinkOff}
              </span>
            </span>
            <Link className="link" href="/plan">
              {settings.plan?.on ? t.settings.drinkChange : t.settings.drinkSetUp}
            </Link>
          </div>
        )}
        {reminders.map(({ key, title, text }) => (
          <label key={key} className="setting">
            <span>
              <strong>{title}</strong>
              <br />
              <span className="small muted">{text}</span>
            </span>
            <input
              type="checkbox"
              checked={settings.reminders[key]}
              disabled={busy || !settings.diary || (support !== "ok" && !settings.reminders[key])}
              onChange={(e) => void toggle(key, e.target.checked)}
            />
          </label>
        ))}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {support === "ok" && <p className="small muted">{t.settings.remindersPrivacy}</p>}
      </section>
      <section>
        <Title as="h2" className="serif" style={{ marginBottom: "0.5rem" }}>
          {t.settings.diary}
        </Title>
        <div className="setting">
          <span>
            <strong>{t.settings.language}</strong>
            <br />
            <span className="small muted">{LANG_NAMES[tr.lang]}</span>
          </span>
          <Link className="link" href="/language">
            {t.change}
          </Link>
        </div>
        <div className="setting">
          <span>
            <strong>{t.settings.length}</strong>
            <br />
            <span className="small muted">{settings.diary ? plural(t.settings.days, settings.diary.days) : t.settings.notStarted}</span>
          </span>
          <Link className="link" href="/setup">
            {t.change}
          </Link>
        </div>
        <div className="setting">
          <span>
            <strong>{t.settings.deleteAll}</strong>
            <br />
            <span className="small muted">{t.settings.deleteText}</span>
          </span>
          <button className="link danger" onClick={() => setAsking(true)}>
            {t.settings.delete}
          </button>
        </div>
        {deleteError && (
          <p role="alert" className="error">
            {deleteError}
          </p>
        )}
      </section>
      <DoctorCard />
      <p className="small muted" style={{ textAlign: "center" }}>
        {fill(t.settings.version, { version: VERSION, date: tr.fullDate(RELEASE_DATE) })}
      </p>
      <ConfirmDialog
        open={asking}
        onClose={() => setAsking(false)}
        title={t.settings.deleteConfirmTitle}
        text={t.settings.deleteConfirmText}
        confirm={t.settings.deleteConfirmYes}
        onConfirm={() => void deleteEverything()}
      />
    </main>
  );
}

function DoctorCard() {
  const { doctor, tr } = useStore();
  if (!doctor) return null;
  const phone = (value: string) => (
    <a className="link" href={`tel:${value.replace(/[^\d+]/g, "")}`}>
      {value}
    </a>
  );
  return (
    <section className="card">
      <Title as="h2" className="serif">{tr.t.settings.doctor}</Title>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-start", marginTop: "0.5rem" }}>
        <strong>{doctor.name}</strong>
        {doctor.speciality && <span className="muted">{doctor.speciality}</span>}
        {doctor.phone && phone(doctor.phone)}
        {doctor.email && (
          <a className="link" href={`mailto:${doctor.email}`}>
            {doctor.email}
          </a>
        )}
        {doctor.website && /^https:\/\//.test(doctor.website) && (
          <a className="link" href={doctor.website} target="_blank" rel="noopener">
            {doctor.website.replace(/^https:\/\/|\/$/g, "")}
          </a>
        )}
        {doctor.practices.map((practice, i) => (
          <div key={i} style={{ marginTop: "0.75rem" }}>
            {practice.name && <strong>{practice.name}</strong>}
            {practice.address && <p className="muted">{practice.address}</p>}
            {practice.phone && phone(practice.phone)}
          </div>
        ))}
      </div>
    </section>
  );
}

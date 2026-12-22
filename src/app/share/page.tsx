"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fill, LANG_NAMES, translator } from "@/i18n";
import { addLink, editLink } from "@/components/entry-text";
import { Title } from "@/components/fit";
import { useStore } from "@/components/store";
import { findGaps, type Gap } from "@/lib/days";
import { makeReport } from "@/lib/report";
import { timeOf } from "@/lib/time";
import { LANGS, type Lang } from "@/lib/types";
import { colors } from "@/theme";

type Pdf = { file: File; url: string } | "failed" | null;

export default function Share() {
  const { days, settings, doctor, tr, change, today } = useStore();
  const { t, n, plural } = tr;
  const [name, setName] = useState(settings.report.name);
  const [birthDate, setBirthDate] = useState(settings.report.birthDate);
  const [lang, setLang] = useState<Lang>(settings.report.lang ?? tr.lang);
  const [pdf, setPdf] = useState<Pdf>(null);
  const [attempt, setAttempt] = useState(0);

  const logged = days.some((d) => d.entries.length > 0);
  // The PDF is ready before the tap, because browsers only open the share sheet directly from one.
  const content = JSON.stringify([days, name, birthDate, lang, doctor?.name]);
  useEffect(() => {
    if (!logged) return;
    let url: string | null = null;
    let current = true;
    const timer = setTimeout(async () => {
      try {
        const file = await makeReport({ days, tr: translator(lang), name: name.trim(), birthDate, doctor: doctor?.name ?? null });
        if (!current) return;
        url = URL.createObjectURL(file);
        setPdf({ file, url });
      } catch {
        if (current) setPdf("failed");
      }
    }, 300);
    return () => {
      current = false;
      clearTimeout(timer);
      setPdf(null);
      if (url) URL.revokeObjectURL(url);
    };
    // `content` stands for everything the report shows; `days` is a new object every half minute.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [content, logged, attempt]);

  if (!logged) {
    return (
      <main className="screen with-nav">
        <Title>{t.share.title}</Title>
        <p>{t.share.empty}</p>
      </main>
    );
  }

  const full = days.filter((d) => d.status === "closed" && d.urineComplete && d.bed).length;
  const last = days[days.length - 1];
  const remember = (patch: Partial<typeof settings.report>) => void change({ report: { name, birthDate, lang: settings.report.lang, ...patch } });
  const ready = pdf && pdf !== "failed" ? pdf : null;
  const canShare = ready !== null && !!navigator.canShare?.({ files: [ready.file] });

  async function share() {
    if (!ready) return;
    try {
      await navigator.share({ files: [ready.file] });
    } catch {
      // The patient closed the share sheet. "Save PDF" is still there.
    }
  }

  return (
    <main className="screen with-nav">
      <header>
        <Title>{t.share.title}</Title>
        <p className="muted">{t.share.intro}</p>
      </header>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1.125rem", alignItems: "center" }}>
        <Preview label={t.share.previewLabel} />
        <div style={{ flex: 1, minWidth: "min-content" }}>
          <strong className="big" style={{ fontSize: "1.25rem" }}>
            {full === days.length ? plural(t.share.fullDays, full) : fill(t.share.ofDays, { n: n(full), total: n(days.length) })}
          </strong>
          <p className="muted">
            {days[0] === last ? tr.fullDate(last.date) : fill(t.report.range, { from: tr.dayMonth(days[0].date), to: tr.fullDate(last.date) })}
          </p>
          {ready ? (
            <a className="link" href={ready.url} target="_blank" rel="noopener">
              {t.share.preview}
            </a>
          ) : (
            <span className="link muted" role="status">
              {pdf === "failed" ? "" : t.share.making}
            </span>
          )}
        </div>
      </div>
      <Gaps gaps={findGaps(days)} />
      <label className="field">
        {t.share.name}
        <input
          type="text"
          autoComplete="name"
          maxLength={80}
          placeholder={t.share.optional}
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => remember({ name: name.trim() })}
        />
      </label>
      <label className="field">
        {t.share.birthDate} <span className="muted small">({t.share.optional})</span>
        <input
          type="date"
          autoComplete="bday"
          min="1900-01-01"
          max={today}
          value={birthDate}
          onChange={(e) => {
            const value = e.target.validity.valid ? e.target.value : "";
            setBirthDate(value);
            remember({ birthDate: value });
          }}
        />
      </label>
      <label className="field">
        {t.share.reportLanguage}
        <select
          value={lang}
          onChange={(e) => {
            const value = e.target.value as Lang;
            setLang(value);
            remember({ lang: value });
          }}
        >
          {LANGS.map((code) => (
            <option key={code} value={code}>
              {LANG_NAMES[code]}
            </option>
          ))}
        </select>
      </label>
      {pdf === "failed" && (
        <p role="alert" className="error">
          {t.share.failed}
        </p>
      )}
      <div className="stack">
        {canShare && (
          <button className="button" onClick={() => void share()}>
            {t.share.share}
          </button>
        )}
        {ready ? (
          <a className={canShare ? "button outline" : "button"} href={ready.url} download={ready.file.name}>
            {t.share.download}
          </a>
        ) : (
          <button className="button" disabled={pdf !== "failed"} onClick={() => setAttempt(attempt + 1)}>
            {pdf === "failed" ? t.share.download : t.share.making}
          </button>
        )}
      </div>
      <p className="muted small">{t.share.note}</p>
    </main>
  );
}

function Gaps({ gaps }: { gaps: Gap[] }) {
  const { tr } = useStore();
  const { t, shortDate } = tr;
  if (!gaps.length) return null;
  const line = (gap: Gap): { text: string; href: string } => {
    if (gap.kind === "amount") {
      const { entry } = gap;
      const date = shortDate(new Date(entry.at + entry.offset * 60_000).toISOString().slice(0, 10));
      const text = entry.type === "void" ? t.share.gapVoidAmount : t.share.gapDrinkAmount;
      return { text: fill(text, { date, time: timeOf(entry.at, entry.offset) }), href: editLink(entry, "/share") };
    }
    const date = shortDate(gap.date);
    if (gap.kind === "wake") return { text: fill(t.share.gapWake, { date }), href: addLink("wake", gap.date, "/share") };
    if (gap.kind === "bed") return { text: fill(t.share.gapBed, { date }), href: addLink("bed", gap.date, "/share") };
    return { text: fill(t.share.gapFirstVoid, { date }), href: addLink("void", gap.date, "/share") };
  };
  return (
    <section className="card strong">
      <Title as="h2">{t.share.gapsTitle}</Title>
      <p className="muted small">{t.share.gapsText}</p>
      <ul>
        {gaps.map(line).map(({ text, href }) => (
          <li key={href} className="row">
            <span>{text}</span>
            <Link className="link" href={href} aria-label={`${t.share.gapAdd}: ${text}`}>
              {t.share.gapAdd}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Preview({ label }: { label: string }) {
  return (
    <svg role="img" aria-label={label} width="100" height="141" viewBox="0 0 112 158" style={{ flex: "none" }}>
      <rect x="1" y="1" width="110" height="156" rx="4" fill={colors.surface} stroke={colors.line} strokeWidth="2" />
      <g strokeWidth="4" fill="none">
        <path d="M12 16h46M12 25h30" stroke={colors.primary} />
        <path d="M12 42h88M12 52h88M12 62h88" stroke={colors.line} />
        <path d="M18 92v-14M34 92v-8M50 92v-10M72 92v-9M18 116v-13M38 116v-9M56 116v-11M80 116v-8M20 140v-12M42 140v-8M66 140v-10" stroke={colors.gold} />
        <path d="M26 92v6M58 92v8M30 116v7M66 116v7M30 140v8M76 140v6" stroke={colors.drink} />
        <path d="M12 92h88M12 116h88M12 140h88" stroke={colors.primary} strokeWidth="1" />
      </g>
    </svg>
  );
}

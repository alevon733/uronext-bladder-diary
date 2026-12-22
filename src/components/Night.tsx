"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fill } from "@/i18n";
import { deviceOffset, floorMinute, timeOf } from "@/lib/time";
import type { Entry, SleepEntry } from "@/lib/types";
import { colors } from "@/theme";
import { editLink } from "./entry-text";
import { FitGrid, Title } from "./fit";
import { Icon } from "./icons";
import { useStore } from "./store";

/** Replaces the home screen from "Going to bed" until "I'm up for the day". Dark, with one big button. */
export function Night({ since }: { since: SleepEntry }) {
  const { tr, add, remove } = useStore();
  const { t } = tr;
  const [saved, setSaved] = useState<Entry | null>(null);

  useEffect(() => {
    document.documentElement.style.background = colors.night;
    return () => {
      document.documentElement.style.background = "";
    };
  }, []);

  const now = () => {
    const at = floorMinute(Date.now());
    return { at, offset: deviceOffset(at) };
  };

  return (
    <main className="screen night">
      <header className="row" style={{ alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Title>{t.night.title}</Title>
          <p className="muted">{fill(t.night.since, { time: timeOf(since.at, since.offset) })}</p>
        </div>
        <Icon name="bed" size={36} color={colors.gold} />
      </header>
      {saved ? (
        <div className="night-main" role="status">
          <strong className="big">{fill(t.night.savedAt, { time: timeOf(saved.at, saved.offset) })}</strong>
          <Link className="button gold compact" href={editLink(saved, "/")}>
            {t.night.amountNow}
          </Link>
          <div className="row" style={{ gap: "0 2rem" }}>
            <button
              className="link"
              onClick={async () => {
                if (await remove(saved, { quiet: true })) setSaved(null);
              }}
            >
              {t.undo}
            </button>
            <button className="link" onClick={() => setSaved(null)}>
              {t.night.done}
            </button>
          </div>
        </div>
      ) : (
        <button className="night-main" onClick={async () => setSaved(await add({ type: "void", ml: null, ...now() }, { quiet: true }))}>
          <Icon name="void" size={88} />
          <span className="big">{t.night.gotUp}</span>
          <span className="hint">{t.night.gotUpText}</span>
        </button>
      )}
      <FitGrid className="grid-2" style={{ gap: "0.75rem" }}>
        <Link className="button night-outline" href="/log/drink">
          <Icon name="drink" />
          {t.today.drink}
        </Link>
        <Link className="button night-outline" href="/log/leak">
          <Icon name="leak" />
          {t.today.leak}
        </Link>
      </FitGrid>
      <button className="button white" onClick={() => void add({ type: "wake", ...now() })}>
        <Icon name="wake" />
        {t.today.up}
      </button>
    </main>
  );
}

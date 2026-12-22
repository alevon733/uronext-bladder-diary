"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deviceLang, DICTS, LANG_NAMES } from "@/i18n";
import { Logo } from "@/components/icons";
import { useStore } from "@/components/store";
import { TitleBar } from "@/components/ui";
import { LANGS } from "@/lib/types";

export default function Language() {
  const { settings, change } = useStore();
  const router = useRouter();
  const [device] = useState(deviceLang);
  const [lang, setLang] = useState(settings.lang ?? device);
  const t = DICTS[lang].language;

  return (
    <main className="screen" lang={lang}>
      {settings.welcomed ? (
        <TitleBar title={t.title} back="/settings" />
      ) : (
        <>
          <Logo />
          <h1>{t.title}</h1>
        </>
      )}
      <div className="stack" style={{ gap: "0.625rem" }}>
        {LANGS.map((code) => (
          <button key={code} type="button" lang={code} className="choice language" aria-pressed={code === lang} onClick={() => setLang(code)}>
            <span>{LANG_NAMES[code]}</span>
            {code === device && <small lang={lang}>{t.device}</small>}
          </button>
        ))}
      </div>
      <button
        className="button push"
        onClick={async () => {
          if (await change({ lang })) router.push(settings.welcomed ? "/settings" : "/welcome");
        }}
      >
        {t.next}
      </button>
    </main>
  );
}

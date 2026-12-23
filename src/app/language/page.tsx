"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deviceLang, DICTS, LANG_NAMES } from "@/i18n";
import { Title } from "@/components/fit";
import { Brand } from "@/components/Brand";
import { Icon } from "@/components/icons";
import { useStore } from "@/components/store";
import { TitleBar } from "@/components/ui";
import { LANGS } from "@/lib/types";

export default function Language() {
  const { settings, change } = useStore();
  const router = useRouter();
  const [device] = useState(deviceLang);
  const [lang, setLang] = useState(settings.lang ?? device);
  const t = DICTS[lang].language;

  const icon = <Icon name="languages" size={30} />;

  return (
    <main className="screen first" lang={lang}>
      {!settings.welcomed && <Brand />}
      <div className="stack languages">
        {settings.welcomed ? (
          <TitleBar title={t.title} back="/settings" icon={icon} />
        ) : (
          <Title icon={icon}>{t.title}</Title>
        )}
        <div className="stack" style={{ gap: "0.5rem" }}>
          {LANGS.map((code) => (
            <div key={code}>
              <button
                type="button"
                lang={code}
                className="choice language"
                aria-pressed={code === lang}
                aria-describedby={code === device ? "device-language" : undefined}
                onClick={() => setLang(code)}
              >
                {LANG_NAMES[code]}
                {code === lang && <Icon name="check" />}
              </button>
              {code === device && (
                <p id="device-language" className="device-language">
                  {t.device}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="push">
        <button
          className="button"
          onClick={async () => {
            if (await change({ lang })) router.push(settings.welcomed ? "/settings" : "/welcome");
          }}
        >
          {t.next}
          <Icon name="next" />
        </button>
      </div>
    </main>
  );
}

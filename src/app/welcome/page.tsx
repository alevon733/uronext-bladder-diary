"use client";

import { useRouter } from "next/navigation";
import { Title } from "@/components/fit";
import { Brand } from "@/components/Brand";
import { Icon } from "@/components/icons";
import { AlreadyAdded, useInstall } from "@/components/install";
import { useStore } from "@/components/store";

export default function Welcome() {
  const { tr, change } = useStore();
  const { t } = tr;
  const router = useRouter();
  const { ios, installed, install } = useInstall();

  async function goOn() {
    if (await change({ welcomed: true })) router.push("/setup");
  }

  return (
    <main className="screen first">
      <Brand />
      <header>
        <Title>{t.welcome.title}</Title>
        <p className="muted">
          {t.welcome.intro}
        </p>
        <AlreadyAdded />
      </header>
      <ol className="stack" style={{ gap: "1.25rem" }}>
        {t.welcome.steps.map((step, i) => (
          <li key={step.title} style={{ display: "flex", gap: "1rem" }}>
            <span className="number" aria-hidden="true">
              {i + 1}
            </span>
            <div>
              <strong>{step.title}</strong>
              <p className="muted">{step.text}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="card">{t.welcome.privacy}</p>
      <div className="push">
        <button
          className="button"
          // On iPhone the installed app starts empty, so it is suggested before the diary begins.
          onClick={() => (ios && !installed ? install(goOn) : void goOn())}
        >
          {t.welcome.next}
          <Icon name="next" />
        </button>
      </div>
    </main>
  );
}

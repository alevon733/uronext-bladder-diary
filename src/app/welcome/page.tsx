"use client";

import { useRouter } from "next/navigation";
import { Title } from "@/components/fit";
import { Icon, Logo } from "@/components/icons";
import { useInstall } from "@/components/install";
import { useStore } from "@/components/store";

export default function Welcome() {
  const { tr, change } = useStore();
  const { t } = tr;
  const router = useRouter();
  const { ios, installed, install } = useInstall();

  return (
    <main className="screen">
      <Logo />
      <header>
        <Title>{t.welcome.title}</Title>
        <p className="muted" style={{ marginTop: "0.25rem" }}>
          {t.welcome.intro}
        </p>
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
      {ios && !installed && (
        <section className="card strong">
          <Title as="h2">{t.welcome.iosTitle}</Title>
          <p style={{ margin: "0.25rem 0" }}>{t.welcome.iosText}</p>
          <button className="link" onClick={install}>
            {t.settings.installHow}
          </button>
        </section>
      )}
      <div className="push">
        <button
          className="button"
          onClick={async () => {
            if (await change({ welcomed: true })) router.push("/setup");
          }}
        >
          {t.welcome.next}
          <Icon name="next" />
        </button>
      </div>
    </main>
  );
}

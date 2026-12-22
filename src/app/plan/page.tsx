"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useSyncExternalStore } from "react";
import { fill } from "@/i18n";
import { Title } from "@/components/fit";
import { useInstall } from "@/components/install";
import { useStore } from "@/components/store";
import { TitleBar } from "@/components/ui";
import { useReminders } from "@/components/useReminders";
import { PLAN_ENABLED } from "@/lib/config";
import { makePlan, PLAN_DEFAULTS, PLAN_LIMITS, planBasis, type DrinkingPlan, type PlanBasis } from "@/lib/plan";
import { pushSupport } from "@/lib/reminders";
import type { PlanSettings } from "@/lib/types";
import { colors } from "@/theme";

export default function Plan() {
  const { settings, days, tr } = useStore();
  const { t } = tr;
  const basis = planBasis(days);
  const saved = settings.plan?.on ? settings.plan : null;
  if (PLAN_ENABLED && (basis || saved)) return <Editor basis={basis} saved={saved} />;
  return (
    <main className="screen">
      <TitleBar title={t.plan.title} back="/settings" />
      <p>{t.plan.notReady}</p>
    </main>
  );
}

function Editor({ basis, saved }: { basis: PlanBasis | null; saved: PlanSettings | null }) {
  const { tr, change } = useStore();
  const { t, ml, n, percent: asPercent, plural } = tr;
  const router = useRouter();
  const setReminders = useReminders();
  const { install } = useInstall();
  const support = useSyncExternalStore(() => () => {}, pushSupport, () => "unavailable" as const);
  const [total, setTotal] = useState(saved?.totalMl ?? basis?.startMl ?? PLAN_LIMITS.total.min);
  const [hours, setHours] = useState(saved?.hoursBeforeBed ?? PLAN_DEFAULTS.hoursBeforeBed);
  const [percent, setPercent] = useState(saved?.latePercent ?? PLAN_DEFAULTS.latePercent);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const wake = basis?.wake ?? saved?.wake ?? "07:00";
  const bed = basis?.bed ?? saved?.bed ?? "23:00";
  const plan = makePlan({ wake, bed, totalMl: total, hoursBeforeBed: hours, latePercent: percent });

  async function apply(on: boolean) {
    if (on && support === "needsInstall") return install();
    setBusy(true);
    const problem = await setReminders({
      plan: { on, totalMl: total, hoursBeforeBed: hours, latePercent: percent, wake, bed, times: plan.times },
    });
    setBusy(false);
    setError(problem);
    if (!problem) router.push("/settings");
  }

  return (
    <main className="screen">
      <TitleBar title={t.plan.title} back="/settings" />
      <p>{fill(t.plan.intro, { wake, bed })}</p>
      <Bar plan={plan} wake={wake} bed={bed} />
      {basis?.outsideLimits && !saved && <p className="card strong">{fill(t.plan.outside, { average: ml(basis.averageMl) })}</p>}
      <section className="card stack">
        <Stepper label={t.plan.daily} value={total} shown={ml(total)} onChange={setTotal} {...PLAN_LIMITS.total} />
        <Stepper label={t.plan.hours} value={hours} shown={n(hours)} onChange={setHours} {...PLAN_LIMITS.hours} />
        <Stepper label={t.plan.percent} value={percent} shown={asPercent(percent / 100)} onChange={setPercent} {...PLAN_LIMITS.percent} />
      </section>
      <section className="stack" style={{ gap: "0.5rem" }}>
        <Title as="h2">{plural(t.plan.reminders, plan.times.length, { ml: ml(plan.eachMl) })}</Title>
        <ul className="grid-3">
          {plan.times.map((time) => (
            <li key={time} className="time-chip">
              {time}
            </li>
          ))}
        </ul>
        <p>{fill(t.plan.late, { time: plan.lateFrom, ml: ml(plan.lateMl) })}</p>
      </section>
      <p className="card strong">{t.plan.advice}</p>
      <div className="push stack">
        {(error || support !== "ok") && (
          <p role={error ? "alert" : undefined} className={error ? "error" : ""}>
            {error ?? t.settings[support as Exclude<typeof support, "ok">]}
          </p>
        )}
        <button className="button drink" disabled={busy || (support !== "ok" && support !== "needsInstall")} onClick={() => void apply(true)}>
          {saved ? t.plan.update : t.plan.turnOn}
        </button>
        {saved ? (
          <button className="link danger center" disabled={busy} onClick={() => void apply(false)}>
            {t.plan.turnOff}
          </button>
        ) : (
          <button
            className="link center"
            onClick={() => {
              void change({ planDismissed: true });
              router.push("/");
            }}
          >
            {t.plan.notNow}
          </button>
        )}
      </div>
    </main>
  );
}

function Stepper(props: {
  label: string;
  value: number;
  shown: string;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const { t } = useStore().tr;
  const { label, value, shown, min, max, step, onChange } = props;
  const id = useId();
  return (
    <div className="plan-row" role="group" aria-labelledby={id}>
      <span id={id}>{label}</span>
      <div>
        <button
          type="button"
          className="step-button small-step"
          aria-label={`${label}: ${t.plan.less}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - step))}
        >
          −
        </button>
        <output>{shown}</output>
        <button
          type="button"
          className="step-button small-step"
          aria-label={`${label}: ${t.plan.more}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + step))}
        >
          +
        </button>
      </div>
    </div>
  );
}

/** The waking day as a bar: reminders in the light part, the low-drinking hours in the dark part. */
function Bar({ plan, wake, bed }: { plan: DrinkingPlan; wake: string; bed: string }) {
  const { t, ml } = useStore().tr;
  const W = 342;
  const cut = plan.latePosition * W;
  return (
    <svg role="img" aria-label={t.plan.chart} viewBox={`0 0 ${W} 84`} style={{ display: "block", width: "100%" }}>
      <rect x="0" y="22" width={cut} height="34" fill={colors.drink} />
      <rect x={cut} y="22" width={W - cut} height="34" fill={colors.primary} />
      {plan.positions.map((p) => (
        <circle key={p} cx={p * W} cy="39" r="7" fill={colors.surface} />
      ))}
      <g fontSize="15" fontWeight="700" fill={colors.primary}>
        <text x="0" y="14">
          {ml(plan.dayMl)}
        </text>
        <text x={W} y="14" textAnchor="end">
          {fill(t.plan.upTo, { value: ml(plan.lateMl) })}
        </text>
      </g>
      <g fontSize="14" fill={colors.muted}>
        <text x="0" y="76">
          {wake}
        </text>
        <text x={Math.min(W - 86, Math.max(86, cut))} y="76" textAnchor="middle">
          {plan.lateFrom}
        </text>
        <text x={W} y="76" textAnchor="end">
          {bed}
        </text>
      </g>
    </svg>
  );
}

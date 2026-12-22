"use client";

import { Suspense, useState } from "react";
import { fill } from "@/i18n";
import { Amount, amountText, Jug, LogForm, Missing, readAmount, useOriginal } from "@/components/log";
import { useStore } from "@/components/store";
import { Choices } from "@/components/ui";
import { MAX_VOID_ML, URGES, type Urge, type VoidEntry } from "@/lib/types";

export default function Page() {
  return (
    <Suspense>
      <Urination />
    </Suspense>
  );
}

function Urination() {
  const original = useOriginal("void");
  return original === "missing" ? <Missing /> : <Form original={original} />;
}

function Form({ original }: { original: VoidEntry | undefined }) {
  const { tr } = useStore();
  const { t, n } = tr;
  const [amount, setAmount] = useState(amountText(original?.ml));
  const [unmeasured, setUnmeasured] = useState(original?.unmeasured ?? false);
  const [urge, setUrge] = useState<Urge | undefined>(original?.urge);

  const pick = (value: string) => {
    setAmount(value);
    if (value) setUnmeasured(false);
  };
  const build = () => {
    const ml = readAmount(amount, MAX_VOID_ML);
    if (ml === undefined) return fill(t.log.invalidAmount, { max: n(MAX_VOID_ML) });
    return { ml, unmeasured: ml === null && unmeasured ? true : undefined, urge };
  };

  return (
    <LogForm type="void" title={t.log.urinationTitle} save={t.log.saveUrination} tone="gold" original={original} build={build}>
      <div className="row">
        <Jug ml={Number(amount)} />
        <Amount value={amount} onChange={pick} max={MAX_VOID_ML} />
      </div>
      <div className="grid-4">
        {[100, 200, 300, 400].map((ml) => (
          <button key={ml} type="button" className="choice" aria-pressed={amount === String(ml)} onClick={() => pick(String(ml))}>
            {ml}
          </button>
        ))}
      </div>
      <label className="check">
        <input
          type="checkbox"
          checked={unmeasured}
          onChange={(e) => {
            setUnmeasured(e.target.checked);
            if (e.target.checked) setAmount("");
          }}
        />
        {t.log.unmeasured}
      </label>
      <Choices label={t.log.urge} value={urge} onChange={setUrge} options={URGES.map((value) => ({ value, label: t.log.urges[value] }))} />
    </LogForm>
  );
}

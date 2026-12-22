"use client";

import { Suspense, useState } from "react";
import { fill } from "@/i18n";
import { Amount, amountText, LogForm, Missing, readAmount, useOriginal } from "@/components/log";
import { useStore } from "@/components/store";
import { Choices } from "@/components/ui";
import { DRINKS, MAX_DRINK_ML, type DrinkEntry, type DrinkKind } from "@/lib/types";

const CUPS = [
  ["small", 150],
  ["mug", 200],
  ["glass", 250],
  ["bottle", 500],
] as const;

export default function Page() {
  return (
    <Suspense>
      <Drink />
    </Suspense>
  );
}

function Drink() {
  const original = useOriginal("drink");
  return original === "missing" ? <Missing /> : <Form original={original} />;
}

function Form({ original }: { original: DrinkEntry | undefined }) {
  const { tr } = useStore();
  const { t, n, ml: inMl } = tr;
  const [amount, setAmount] = useState(amountText(original?.ml));
  const [kind, setKind] = useState<DrinkKind | undefined>(original?.kind);

  const build = () => {
    const ml = readAmount(amount, MAX_DRINK_ML);
    return ml === undefined ? fill(t.log.invalidAmount, { max: n(MAX_DRINK_ML) }) : { ml, kind };
  };

  return (
    <LogForm type="drink" title={t.log.drinkTitle} save={t.log.saveDrink} tone="drink" original={original} build={build}>
      <Choices label={t.log.what} columns={3} value={kind} onChange={setKind} options={DRINKS.map((value) => ({ value, label: t.log.kinds[value] }))} />
      <Choices
        label={t.log.howMuch}
        value={amount}
        onChange={(value) => setAmount(value ?? "")}
        options={CUPS.map(([cup, ml]) => ({ value: String(ml), label: `${t.log.cups[cup]}, ${inMl(ml)}` }))}
      />
      <Amount value={amount} onChange={setAmount} max={MAX_DRINK_ML} />
    </LogForm>
  );
}

"use client";

import { Suspense, useState } from "react";
import { LogForm, Missing, useOriginal } from "@/components/log";
import { useStore } from "@/components/store";
import { Choices } from "@/components/ui";
import { LEAK_CAUSES, LEAK_SIZES, type LeakCause, type LeakEntry, type LeakSize } from "@/lib/types";

export default function Page() {
  return (
    <Suspense>
      <Leak />
    </Suspense>
  );
}

function Leak() {
  const original = useOriginal("leak");
  return original === "missing" ? <Missing /> : <Form original={original} />;
}

function Form({ original }: { original: LeakEntry | undefined }) {
  const { t } = useStore().tr;
  const [size, setSize] = useState<LeakSize | undefined>(original?.size);
  const [cause, setCause] = useState<LeakCause | undefined>(original?.cause);
  const [changed, setChanged] = useState(original?.changed ?? false);

  return (
    <LogForm
      type="leak"
      title={t.log.leakTitle}
      save={t.log.saveLeak}
      tone="leak"
      original={original}
      build={() => ({ size, cause, changed: changed || undefined })}
    >
      <Choices label={t.log.leaked} columns={3} value={size} onChange={setSize} options={LEAK_SIZES.map((value) => ({ value, label: t.log.sizes[value] }))} />
      <Choices label={t.log.happening} value={cause} onChange={setCause} options={LEAK_CAUSES.map((value) => ({ value, label: t.log.causes[value] }))} />
      <label className="check">
        <input type="checkbox" checked={changed} onChange={(e) => setChanged(e.target.checked)} />
        {t.log.changed}
      </label>
    </LogForm>
  );
}

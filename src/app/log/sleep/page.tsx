"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { LogForm, Missing, useOriginal } from "@/components/log";
import { useStore } from "@/components/store";

export default function Page() {
  return (
    <Suspense>
      <Sleep />
    </Suspense>
  );
}

/** Adds or corrects a bedtime or a waking time. Tonight's are logged from the home screen. */
function Sleep() {
  const { t } = useStore().tr;
  const original = useOriginal("bed", "wake");
  const asked = useSearchParams().get("type");
  if (original === "missing") return <Missing />;
  const type = original?.type ?? (asked === "wake" ? "wake" : "bed");
  return (
    <LogForm
      type={type}
      title={type === "wake" ? t.log.wakeTitle : t.log.bedTitle}
      save={t.log.save}
      tone=""
      original={original}
      build={() => ({})}
    />
  );
}

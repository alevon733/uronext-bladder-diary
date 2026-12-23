"use client";

import { Logo } from "./icons";
import { useStore } from "./store";

/** The logo with "UroNext by Dr. …" beside it, in English in every language. The name comes from the doctor's profile. */
export function Brand() {
  const { doctor } = useStore();
  return (
    <div className="brand">
      <Logo />
      <div lang="en">
        {/* The logo already says UroNext to screen readers. */}
        <span className="brand-name" aria-hidden="true">
          UroNext
        </span>
        {doctor && (
          <span className="brand-by">
            <i>by</i> {doctor.name}
          </span>
        )}
      </div>
    </div>
  );
}

"use client";

import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";

/** Calls `measure` before the first paint and whenever the element's size or the loaded fonts change. */
function useMeasure(ref: React.RefObject<HTMLElement | null>, measure: (element: HTMLElement) => void, content: unknown) {
  const latest = useRef(measure);
  useLayoutEffect(() => {
    latest.current = measure;
  });
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const run = () => latest.current(element);
    const observer = new ResizeObserver(run);
    observer.observe(element);
    document.fonts.addEventListener("loadingdone", run);
    return () => {
      observer.disconnect();
      document.fonts.removeEventListener("loadingdone", run);
    };
  }, [ref, content]);
}

const REDUCED = "(prefers-reduced-motion: reduce)";
const useReducedMotion = () =>
  useSyncExternalStore(
    (changed) => {
      const query = matchMedia(REDUCED);
      query.addEventListener("change", changed);
      return () => query.removeEventListener("change", changed);
    },
    () => matchMedia(REDUCED).matches,
    () => false,
  );

/**
 * A title is never hyphenated or broken inside a word. It wraps between words, and only when
 * a single word is wider than the space does it run as one line. A tap pauses it. For people
 * who turned off motion it stays still and can be swiped.
 */
export function Title({
  as: Tag = "h1",
  id,
  className = "",
  style,
  icon,
  children,
}: {
  as?: "h1" | "h2" | "strong";
  id?: string;
  className?: string;
  style?: React.CSSProperties;
  icon?: React.ReactNode;
  children: string;
}) {
  const box = useRef<HTMLSpanElement>(null);
  const [runs, setRuns] = useState(false);
  const [paused, setPaused] = useState(false);
  const still = useReducedMotion();
  useMeasure(
    box,
    (element) => {
      const probe = document.createElement("span");
      probe.className = "title-probe";
      probe.textContent = children;
      element.append(probe);
      const widestWord = probe.getBoundingClientRect().width;
      probe.remove();
      setRuns(widestWord > element.getBoundingClientRect().width + 0.5);
    },
    children,
  );

  return (
    <Tag id={id} className={`title ${className}`} style={style}>
      {icon}
      <span ref={box} className="title-box">
        {!runs ? (
          children
        ) : still ? (
          <span className="title-line still" tabIndex={0}>
            {children}
          </span>
        ) : (
          <button type="button" className="title-line" aria-pressed={paused} onClick={() => setPaused(!paused)}>
            <span className="title-track" style={{ animationDuration: `${2 + children.length * 0.32}s` }}>
              <span>{children}</span>
              <span aria-hidden="true">{children}</span>
            </span>
          </button>
        )}
      </span>
    </Tag>
  );
}

/** Boxes side by side. When a word in one of them doesn't fit, all of them become full-width rows. */
export function FitGrid({ className, style, children }: { className: string; style?: React.CSSProperties; children: React.ReactNode }) {
  const grid = useRef<HTMLDivElement>(null);
  useMeasure(
    grid,
    (element) => {
      // The attribute is set here only, so that both layouts can be compared without a flicker.
      element.removeAttribute("data-rows");
      const range = document.createRange();
      const tooNarrow = [...element.children].some((child) => {
        const css = getComputedStyle(child);
        const edges = [css.paddingLeft, css.paddingRight, css.borderLeftWidth, css.borderRightWidth];
        // Not clientWidth: it is rounded to whole pixels.
        const room = child.getBoundingClientRect().width - edges.reduce((sum, edge) => sum + parseFloat(edge), 0);
        range.selectNodeContents(child);
        return range.getBoundingClientRect().width > room + 0.5;
      });
      element.toggleAttribute("data-rows", tooNarrow);
    },
    children,
  );
  return (
    <div ref={grid} className={className} style={style}>
      {children}
    </div>
  );
}

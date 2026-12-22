"use client";

import { useRouter } from "next/navigation";
import { useEffect, useId, useRef } from "react";
import { FitGrid, Title } from "./fit";
import { Icon } from "./icons";
import { useStore } from "./store";

export function TitleBar({ title, back, icon }: { title: string; back: string; icon?: React.ReactNode }) {
  const router = useRouter();
  const { t } = useStore().tr;
  return (
    <header className="title-bar">
      <button type="button" className="icon-button" aria-label={t.back} onClick={() => router.push(back)}>
        <Icon name="back" size={28} />
      </button>
      <Title icon={icon}>{title}</Title>
    </header>
  );
}

/** A row of buttons where one can be chosen. Tapping the chosen one again clears it. */
export function Choices<T extends string>({
  label,
  options,
  value,
  onChange,
  columns = 2,
  clearable = true,
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T | undefined;
  onChange: (value: T | undefined) => void;
  columns?: 1 | 2 | 3;
  clearable?: boolean;
}) {
  const id = useId();
  return (
    <section role="group" aria-labelledby={id} className="stack" style={{ gap: "0.5rem" }}>
      <Title as="h2" id={id}>
        {label}
      </Title>
      <FitGrid className={{ 1: "stack", 2: "grid-2", 3: "thirds" }[columns]} style={{ gap: "0.5rem" }}>
        {options.map((option) => {
          const on = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              className="choice"
              aria-pressed={on}
              onClick={() => onChange(on && clearable ? undefined : option.value)}
            >
              {option.label}
            </button>
          );
        })}
      </FitGrid>
    </section>
  );
}

export function Dialog({
  open,
  onClose,
  title,
  sheet = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** At the bottom of the screen, with a close button beside the title. */
  sheet?: boolean;
  children: React.ReactNode;
}) {
  const { t } = useStore().tr;
  const ref = useRef<HTMLDialogElement>(null);
  /** The app closed the dialog. The browser reports that a little later, when it may already be open again. */
  const closing = useRef(false);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      // The sheet can open by itself. Starting on the close button would mark that one.
      if (sheet) dialog.focus();
    }
    if (!open && dialog.open) {
      closing.current = true;
      dialog.close();
    }
  }, [open, sheet]);
  return (
    <dialog
      ref={ref}
      className={sheet ? "sheet" : undefined}
      tabIndex={-1}
      onClose={() => {
        if (!closing.current) onClose();
        closing.current = false;
      }}
      aria-labelledby={id}
    >
      {open && (
        <div className="stack" style={{ gap: sheet ? "0.75rem" : "1.125rem" }}>
          <header>
            <Title as="h2" id={id}>
              {title}
            </Title>
            {sheet && (
              <button type="button" className="icon-button" aria-label={t.close} onClick={onClose}>
                <Icon name="close" size={26} />
              </button>
            )}
          </header>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  title,
  text,
  confirm,
  onConfirm,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  text: string;
  confirm: string;
  onConfirm: () => void;
}) {
  const { t } = useStore().tr;
  return (
    <Dialog open={open} onClose={onClose} title={title}>
      <p>{text}</p>
      <div className="stack">
        <button className="button leak compact" onClick={onConfirm}>
          {confirm}
        </button>
        <button className="button outline compact" onClick={onClose}>
          {t.cancel}
        </button>
      </div>
    </Dialog>
  );
}

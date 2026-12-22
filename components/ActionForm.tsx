"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/app/actions";

type Props = {
  action: (state: ActionState, fd: FormData) => Promise<ActionState>;
  children: ReactNode;
  /** Asks before submitting, e.g. "Run every job now?" */
  confirm?: string;
  className?: string;
  /** Clears the fields after a successful submit (e.g. add forms). */
  resetOnSuccess?: boolean;
  /** Where the result message goes: under the form (default) or inline beside it. */
  inline?: boolean;
};

/** A form bound to a server action, showing its result message and optionally asking for confirmation. */
export function ActionForm({ action, children, confirm, className, resetOnSuccess, inline }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  const ref = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (resetOnSuccess && state?.ok) ref.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form
      ref={ref}
      action={formAction}
      className={`${className ?? ""} ${inline ? "form-inline" : ""}`}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      {state?.message && (
        <p className={`form-msg ${state.ok ? "is-ok" : "is-error"}`} role={state.ok ? "status" : "alert"}>
          {state.message}
        </p>
      )}
    </form>
  );
}

/** A submit button that shows it's working while the action runs. */
export function Submit({ children, pending: pendingLabel, variant = "primary", name, value, title }: {
  children: ReactNode;
  pending?: string;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  name?: string;
  value?: string;
  title?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`btn btn-${variant}`} disabled={pending} name={name} value={value} title={title}>
      {pending ? pendingLabel ?? "Working…" : children}
    </button>
  );
}

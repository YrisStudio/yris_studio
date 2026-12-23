"use client";

import { startTransition, useActionState } from "react";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import { lineBtn } from "@/components/ui";
import type { SettingsState } from "./actions";

// Un bloc de réglage : titre, description, champs, et message de retour.
export default function SettingsForm({
  action,
  title,
  description,
  submitLabel,
  resetOnSuccess = false,
  children,
}: {
  action: (prev: SettingsState, formData: FormData) => Promise<SettingsState>;
  title: string;
  description: string;
  submitLabel: string;
  resetOnSuccess?: boolean;
  children: React.ReactNode;
}) {
  const [state, run, pending] = useActionState<SettingsState, FormData>(action, { status: "idle" });

  function onSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const form = ev.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      await run(fd);
      if (resetOnSuccess) form.reset();
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="grid gap-6 rounded-tile bg-panel p-6 sm:p-8 md:grid-cols-[1fr_1.4fr] md:gap-12"
    >
      <div>
        <h2 className="rond text-[21px] font-semibold tracking-[-0.015em]">{title}</h2>
        <p className="mt-1.5 text-[16px] text-muted">{description}</p>
      </div>
      <div className="space-y-4">
        {children}

        {state.message && (
          <p
            role={state.status === "error" ? "alert" : "status"}
            className={`flex items-start gap-2 rounded-2xl px-4 py-3 ${state.status === "error" ? "bg-red-50 text-red-800" : "bg-accent/10 text-accent"}`}
          >
            {state.status === "success" && <CheckCircle2 size={20} className="mt-0.5 shrink-0" aria-hidden />}
            {state.message}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={pending}
            className={lineBtn}
          >
            {pending && <LoaderCircle size={18} className="animate-spin" aria-hidden />}
            {submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}

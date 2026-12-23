"use client";

import { startTransition, useActionState } from "react";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import { sendReport, type ReportState } from "./actions";
import { fieldCls as field, labelCls as label, mainBtn } from "@/components/ui";
import { reportCategories } from "@/lib/site";

function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return (
    <p id={id} className="mt-1.5 text-[15px] text-red-700">
      {msg}
    </p>
  );
}

export default function ReportForm({
  user,
  initialCategory,
  initialOrder,
}: {
  user: { name: string; email: string } | null;
  initialCategory?: string;
  initialOrder?: string;
}) {
  const [state, action, pending] = useActionState<ReportState, FormData>(sendReport, { status: "idle" });

  if (state.status === "success") {
    return (
      <div role="status" className="rounded-tile bg-panel px-6 py-14 text-center">
        <CheckCircle2 className="mx-auto size-14 text-accent" strokeWidth={1.5} aria-hidden />
        <p className="titre mt-5 text-[32px]">Message reçu</p>
        <p className="mt-2 text-muted">Merci de nous avoir prévenus. On revient vers vous rapidement.</p>
      </div>
    );
  }

  const e = state.errors ?? {};

  function onSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    startTransition(() => action(fd));
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <div className="hidden" aria-hidden>
        <label>
          Ne pas remplir
          <input name="site_web" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset>
        <legend className={label}>Le problème concerne</legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {reportCategories.map((c) => (
            <label
              key={c.id}
              className="rond cursor-pointer rounded-full border border-line-strong px-3 py-2.5 text-center font-medium transition hover:border-fg has-[:checked]:border-fg has-[:checked]:ring-1 has-[:checked]:ring-fg has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent"
            >
              <input
                type="radio"
                name="category"
                value={c.id}
                defaultChecked={c.id === (initialCategory ?? "commande")}
                className="sr-only"
              />
              {c.label}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="order_ref" className={label}>
          Numéro de commande <span className="font-normal text-muted">(facultatif)</span>
        </label>
        <input id="order_ref" name="order_ref" defaultValue={initialOrder} placeholder="#A1B2C3D4" className={field} />
        <p className="mt-1.5 text-[15px] text-muted">Vous le trouvez dans « Mon compte », sous chaque commande.</p>
      </div>

      <div>
        <label htmlFor="message" className={label}>Que se passe-t-il ?</label>
        <textarea
          id="message"
          name="message"
          rows={6}
          placeholder="Décrivez le problème : ce que vous avez fait, ce qui s'est passé, ce que vous attendiez…"
          aria-invalid={!!e.message}
          aria-describedby={e.message ? "message-err" : undefined}
          className={`${field} resize-y`}
        />
        <FieldError id="message-err" msg={e.message} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="name" className={label}>Nom</label>
          <input
            id="name"
            name="name"
            autoComplete="name"
            defaultValue={user?.name}
            aria-invalid={!!e.name}
            aria-describedby={e.name ? "name-err" : undefined}
            className={field}
          />
          <FieldError id="name-err" msg={e.name} />
        </div>
        <div>
          <label htmlFor="email" className={label}>Email</label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            defaultValue={user?.email}
            aria-invalid={!!e.email}
            aria-describedby={e.email ? "email-err" : undefined}
            className={field}
          />
          <FieldError id="email-err" msg={e.email} />
        </div>
      </div>

      {state.message && (
        <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-red-800">
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className={`${mainBtn} h-15 w-full text-[18px]`}
      >
        {pending && <LoaderCircle size={18} className="animate-spin" aria-hidden />}
        {pending ? "Envoi…" : "Envoyer"}
      </button>
    </form>
  );
}

"use client";

import { startTransition, useActionState, useState } from "react";
import { Eye, EyeOff, LoaderCircle, MailCheck } from "lucide-react";
import { fieldCls as field, labelCls as label, mainBtn } from "@/components/ui";
import { authenticate, type AuthState } from "./actions";
import Welcome from "./Welcome";

type Mode = "connexion" | "inscription";

const copy: Record<Mode, { title: string; intro: string; submit: string }> = {
  connexion: { title: "Se connecter", intro: "Retrouvez vos commandes, vos devis et vos favoris.", submit: "Se connecter" },
  inscription: { title: "Créer un compte", intro: "Pour suivre vos commandes, de l'impression à la livraison.", submit: "Créer mon compte" },
};

// Solidité du mot de passe, de 0 à 4.
function strength(pw: string) {
  let s = 0;
  if (pw.length >= 8) s++;
  if (pw.length >= 12) s++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) s++;
  return s;
}
const strengthLabel = ["Trop court", "Fragile", "Correct", "Solide", "Très solide"];

export default function AuthForm({ next, initialMode, reason }: { next: string; initialMode: Mode; reason?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(authenticate, { status: "idle" });
  const [mode, setMode] = useState<Mode>(initialMode);
  const [showPw, setShowPw] = useState(false);
  const [pw, setPw] = useState("");

  // On soumet nous-mêmes pour que React ne vide pas le formulaire en cas d'erreur.
  function onSubmit(ev: React.FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const fd = new FormData(ev.currentTarget);
    startTransition(() => action(fd));
  }

  const level = strength(pw);
  const text = copy[mode];

  const form =
    state.status === "check-email" ? (
      <div role="status">
        <MailCheck className="size-14 text-accent" strokeWidth={1.5} aria-hidden />
        <h1 className="titre mt-5 text-[38px] sm:text-[52px]">Vérifiez vos emails</h1>
        <p className="mt-4 text-[18px] text-muted">
          On a envoyé un lien de confirmation à <span className="font-medium text-fg">{state.email}</span>. Cliquez dessus pour activer votre compte.
        </p>
      </div>
    ) : (
      <>
        <h1 className="titre text-[38px] sm:text-[52px]">{text.title}</h1>
        <p className="mt-3 text-[18px] text-muted">{reason ?? text.intro}</p>

        {/* Bascule connexion / inscription, avec une pastille qui glisse */}
        <div className="relative mt-8 grid grid-cols-2 rounded-full bg-panel p-1" role="tablist" aria-label="Type de compte">
          <span
            aria-hidden
            className="absolute inset-y-1 left-1 w-[calc(50%-4px)] rounded-full bg-lift shadow-[0_2px_10px_rgb(18_22_20/0.1)] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: mode === "inscription" ? "translateX(100%)" : "none" }}
          />
          {(["connexion", "inscription"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              onClick={() => setMode(m)}
              className="rond relative rounded-full px-2 py-2.5 font-semibold text-muted transition-colors focus-visible:outline-3 focus-visible:outline-accent aria-selected:text-fg"
            >
              {m === "connexion" ? "J'ai un compte" : "Je suis nouveau"}
            </button>
          ))}
        </div>

        <form onSubmit={onSubmit} noValidate className="mt-7 space-y-4">
          <input type="hidden" name="next" value={next} />
          <input type="hidden" name="mode" value={mode} />

          {mode === "inscription" && (
            <div>
              <label htmlFor="name" className={label}>
                Nom
              </label>
              <input id="name" name="name" autoComplete="name" placeholder="Camille Martin" className={field} />
            </div>
          )}
          <div>
            <label htmlFor="email" className={label}>
              Email
            </label>
            <input id="email" name="email" type="email" inputMode="email" autoComplete="email" placeholder="vous@exemple.fr" defaultValue={state.email} className={field} />
          </div>
          <div>
            <label htmlFor="password" className={`${label} flex items-baseline justify-between gap-3`}>
              Mot de passe
              {mode === "inscription" && <span className="font-normal text-muted">8 caractères minimum</span>}
            </label>
            <div className="relative">
              <input
                id="password"
                name="password"
                type={showPw ? "text" : "password"}
                autoComplete={mode === "connexion" ? "current-password" : "new-password"}
                value={pw}
                onChange={(e) => setPw(e.target.value)}
                className={`${field} pr-13`}
              />
              <button
                type="button"
                onClick={() => setShowPw((s) => !s)}
                aria-label={showPw ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                aria-pressed={showPw}
                className="absolute inset-y-0 right-0 grid w-13 place-items-center rounded-2xl text-muted transition hover:text-fg focus-visible:outline-3 focus-visible:outline-accent"
              >
                {showPw ? <EyeOff size={20} aria-hidden /> : <Eye size={20} aria-hidden />}
              </button>
            </div>

            {mode === "inscription" && pw.length > 0 && (
              <div className="mt-3 flex items-center gap-3" aria-live="polite">
                <div className="grid flex-1 grid-cols-4 gap-1.5">
                  {[1, 2, 3, 4].map((i) => (
                    <span key={i} className={`h-1.5 rounded-full transition-colors duration-300 ${i <= level ? "bg-accent" : "bg-line-strong"}`} />
                  ))}
                </div>
                <span className="w-24 text-right text-[15px] text-muted">{strengthLabel[level]}</span>
              </div>
            )}
          </div>

          {state.message && (
            <p role="alert" className="rounded-2xl bg-red-50 px-4 py-3 text-red-800">
              {state.message}
            </p>
          )}

          <button type="submit" disabled={pending} className={`${mainBtn} !mt-6 h-15 w-full text-[18px]`}>
            {pending && <LoaderCircle size={20} className="animate-spin" aria-hidden />}
            {text.submit}
          </button>
        </form>
        <p className="mt-6 text-center text-[15px] text-muted">Pas besoin de compte pour personnaliser un objet ou demander un devis.</p>
      </>
    );

  return (
    <div className="grid items-center gap-16 lg:grid-cols-[minmax(0,430px)_1fr]">
      <div className="mx-auto w-full max-w-[430px]">{form}</div>
      <Welcome side={mode === "inscription" ? 1 : 0} className="hidden h-[560px] lg:block" />
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Container, fieldCls as field, labelCls as label } from "@/components/ui";
import SettingsForm from "./SettingsForm";
import { updateCompany, updateEmail, updateName, updatePassword } from "./actions";
import { CompanyFields } from "@/components/CompanyFields";
import { companyFromMeta } from "@/lib/site";
import { getUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Paramètres",
  robots: { index: false },
};

export default async function ParametresPage() {
  const user = await getUser();
  if (!user) redirect("/connexion?next=/compte/parametres");
  const name = String(user.user_metadata?.full_name ?? "");
  const pendingEmail = user.new_email;
  const company = companyFromMeta(user.user_metadata);

  return (
    <Container className="max-w-[920px] pb-24 pt-8 sm:pt-12">
      <Link href="/compte" className="inline-flex items-center gap-1 text-muted transition hover:text-fg">
        <ChevronLeft size={18} aria-hidden /> Mon compte
      </Link>
      <h1 className="titre mt-5 text-[42px] sm:text-[60px]">Paramètres</h1>
      <div className="mt-10 space-y-4">
          <SettingsForm
            action={updateName}
            title="Prénom ou pseudo"
            description="C'est le nom affiché dans votre compte et utilisé dans nos emails."
            submitLabel="Enregistrer"
          >
            <div>
              <label htmlFor="name" className={label}>Prénom ou pseudo</label>
              <input id="name" name="name" defaultValue={name} maxLength={40} autoComplete="given-name" className={field} />
            </div>
          </SettingsForm>

          <SettingsForm
            action={updateCompany}
            title="Entreprise"
            description="Vous commandez pour une société ? Ses informations seront pré-remplies et figureront sur vos devis et factures. Laissez le nom vide pour la retirer."
            submitLabel="Enregistrer"
          >
            <CompanyFields initial={company} field={field} label={label} />
          </SettingsForm>

          <SettingsForm
            action={updateEmail}
            title="Adresse email"
            description="On enverra un lien de confirmation à la nouvelle adresse. Elle ne changera qu'après validation."
            submitLabel="Changer l'email"
          >
            <div>
              <span className={label}>Adresse actuelle</span>
              <p className="rounded-2xl bg-bg/60 px-4 py-3 text-muted">{user.email}</p>
              {pendingEmail && (
                <p className="mt-2 text-[15px] text-muted">
                  En attente de confirmation : <span className="text-fg">{pendingEmail}</span>
                </p>
              )}
            </div>
            <div>
              <label htmlFor="email" className={label}>Nouvelle adresse</label>
              <input id="email" name="email" type="email" autoComplete="email" placeholder="vous@exemple.fr" className={field} />
            </div>
          </SettingsForm>

          <SettingsForm
            action={updatePassword}
            title="Mot de passe"
            description="Par sécurité, on vous demande d'abord votre mot de passe actuel."
            submitLabel="Changer le mot de passe"
            resetOnSuccess
          >
            <input type="email" name="username" autoComplete="username" value={user.email ?? ""} readOnly hidden />
            <div>
              <label htmlFor="current" className={label}>Mot de passe actuel</label>
              <input id="current" name="current" type="password" autoComplete="current-password" className={field} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="password" className={label}>Nouveau</label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  placeholder="8 caractères minimum"
                  className={field}
                />
              </div>
              <div>
                <label htmlFor="confirm" className={label}>Confirmer</label>
                <input id="confirm" name="confirm" type="password" autoComplete="new-password" className={field} />
              </div>
            </div>
          </SettingsForm>
      </div>
    </Container>
  );
}

"use server";

import { revalidatePath } from "next/cache";
import { logActivity } from "@/lib/activity";
import { isAdmin } from "@/lib/admin";
import { clientKey, type RegularOrder } from "@/lib/clients";
import { formatPrice, orderRef } from "@/lib/site";
import { createClient, getUser } from "@/lib/supabase/server";

// Commandes régulières d'un client : la même chose, tous les mois ou plus. Seule l'équipe les voit, jamais le client.
export type RegularState = { ok: boolean; message: string; orderId?: string };
const fail = (message: string): RegularState => ({ ok: false, message });
const page = (email: string) => `/admin/clients/${clientKey(email)}#regulieres`;

// Ajoute des mois à une date AAAA-MM-JJ (le 31 devient le dernier jour du mois si besoin).
function addMonths(date: string, months: number) {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

export async function saveRegular(who: { email: string; name: string | null; company: string | null }, form: FormData): Promise<RegularState> {
  if (!(await isAdmin())) return fail("Accès refusé.");
  const get = (k: string) => String(form.get(k) ?? "").trim();
  const email = who.email.trim().toLowerCase();
  const title = get("title").slice(0, 200);
  const qty = Number(get("qty").replace(/\s/g, ""));
  const unit = Math.round(Number(get("unit").replace(/\s|€/g, "").replace(",", ".")) * 100);
  const every = Number(get("every_months"));
  const next = get("next_on");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("L'adresse email de ce client n'est pas valable.");
  if (!title) return fail("Écris ce qu'il faut fabriquer.");
  if (!Number.isInteger(qty) || qty < 1 || qty > 10_000) return fail("Vérifie le nombre de pièces.");
  if (!get("unit") || !Number.isFinite(unit) || unit < 0) return fail("Vérifie le prix d'une pièce.");
  if (!Number.isInteger(every) || every < 1 || every > 12) return fail("Choisis tous les combien de mois.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(next)) return fail("Choisis la date de la prochaine commande.");

  const supabase = await createClient();
  const { error } = await supabase.from("recurring_orders").insert({
    customer_email: email,
    customer_name: who.name?.slice(0, 100) || null,
    customer_company: who.company?.slice(0, 120) || null,
    title,
    lines: [{ label: title, qty, unit_cents: unit }],
    every_months: every,
    next_on: next,
    notes: get("notes").slice(0, 2000) || null,
  });
  if (error) {
    console.error("Commande régulière :", error.message);
    return fail("Ça n'a pas pu être enregistré. Réessaie.");
  }
  await logActivity("a ajouté la commande régulière", title, page(email));
  revalidatePath("/admin", "layout");
  return { ok: true, message: "C'est noté. Tu auras un rappel sur l'accueil le jour venu." };
}

// Crée la vraie commande, puis passe à la date suivante. seen : la date affichée quand on a cliqué.
export async function createFromRegular(id: string, seen: string): Promise<RegularState> {
  if (!(await isAdmin())) return fail("Accès refusé.");
  const supabase = await createClient();
  const { data } = await supabase.from("recurring_orders").select("*").eq("id", id).maybeSingle();
  const r = data as (RegularOrder & { customer_email: string; customer_name: string | null; customer_company: string | null }) | null;
  if (!r) return fail("Cette commande régulière n'existe plus. Recharge la page.");

  // La date avance d'abord, et seulement si elle n'a pas bougé : un double clic ne crée pas deux commandes.
  // Si on a oublié un mois ou deux, la suivante est quand même dans le futur.
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Paris" }).format(new Date());
  let months = r.every_months;
  while (addMonths(r.next_on, months) <= today) months += r.every_months;
  const { data: moved } = await supabase.from("recurring_orders").update({ next_on: addMonths(r.next_on, months) }).eq("id", id).eq("next_on", seen).select("id");
  if (!moved?.length) return fail("Cette commande a déjà été créée. Recharge la page.");

  const total = r.lines.reduce((n, l) => n + l.qty * l.unit_cents, 0);
  const orderId = crypto.randomUUID();
  const { error } = await supabase.from("orders").insert({
    id: orderId,
    kind: "projet",
    customer_name: r.customer_name,
    customer_email: r.customer_email,
    customer_company: r.customer_company,
    product_name: r.title,
    quantity: Math.min(1000, r.lines.reduce((n, l) => n + l.qty, 0) || 1),
    details: `Commande régulière.${r.notes ? `\n\n${r.notes}` : ""}`,
    files: [],
    estimated_cents: total,
    lines: r.lines,
  });
  if (error) {
    console.error("Commande régulière → commande :", error.message);
    await supabase.from("recurring_orders").update({ next_on: r.next_on }).eq("id", id);
    return fail("La commande n'a pas pu être créée. Réessaie.");
  }
  // Prix connu d'avance : il devient le prix final (la création publique ne peut pas le fixer).
  await supabase.from("orders").update({ final_cents: total }).eq("id", orderId);
  const user = await getUser();
  await supabase.from("order_events").insert({ order_id: orderId, kind: "creation", body: "Créée depuis une commande régulière.", author_email: user?.email ?? null });
  await logActivity(`a créé une commande régulière (${formatPrice(total)})`, `${orderRef(orderId)} · ${r.customer_company ?? r.customer_name ?? r.customer_email}`, `/admin/commandes/${orderId}`);
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Commande ${orderRef(orderId)} créée. Le prix est déjà rempli : il reste à l'envoyer au client.`, orderId };
}

export async function pauseRegular(id: string, active: boolean): Promise<RegularState> {
  if (!(await isAdmin())) return fail("Accès refusé.");
  const supabase = await createClient();
  const { error } = await supabase.from("recurring_orders").update({ active }).eq("id", id);
  if (error) return fail("Ça n'a pas marché. Réessaie.");
  revalidatePath("/admin", "layout");
  return { ok: true, message: active ? "C'est reparti." : "En pause : plus de rappel." };
}

export async function deleteRegular(id: string): Promise<RegularState> {
  if (!(await isAdmin())) return fail("Accès refusé.");
  const supabase = await createClient();
  const { error } = await supabase.from("recurring_orders").delete().eq("id", id);
  if (error) return fail("Ça n'a pas marché. Réessaie.");
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Supprimée. Les commandes déjà créées ne bougent pas." };
}

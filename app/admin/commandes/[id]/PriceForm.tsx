"use client";

import { useState } from "react";
import { useAction } from "@/app/admin/useAction";
import { Send } from "lucide-react";
import MailDialog, { type MailPreview } from "../MailDialog";
import { savePrice } from "../actions";
import { formatPrice } from "@/lib/site";

const toCents = (v: string) => {
  const n = Number(v.replace(/\s|€/g, "").replace(",", "."));
  return v.trim() === "" ? 0 : Number.isFinite(n) && n >= 0 ? Math.round(n * 100) : NaN;
};
const toText = (c: number | null) => (c === null ? "" : (c / 100).toFixed(2).replace(".", ","));

// Le prix, en deux cases : l'objet et la livraison. Le total se fait tout seul.
export default function PriceForm({
  id,
  piece,
  shipping,
  delivery,
  abroad,
  canSend,
  mail,
  to,
  first,
}: {
  id: string;
  piece: number | null;
  shipping: number | null;
  delivery: boolean;
  abroad: boolean;
  canSend: boolean;
  mail: MailPreview;
  to: string | null;
  first: string;
}) {
  const [a, setA] = useState(toText(piece));
  const [b, setB] = useState(toText(shipping));
  const [ask, setAsk] = useState(false);
  const [pending, start] = useAction();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const pieceCents = toCents(a), shippingCents = toCents(b), total = pieceCents + shippingCents;
  const valid = Number.isFinite(total) && pieceCents > 0;

  const submit = (send: boolean) =>
    start(async () => {
      const res = await savePrice(id, pieceCents, shippingCents, send);
      setMessage({ ok: res.status !== "error", text: res.message ?? "" });
      setAsk(false);
    });

  const input = (label: string, value: string, set: (v: string) => void) => (
    <label className="block">
      <span className="mb-1.5 block text-[13.5px] text-fg/80">{label}</span>
      <span className="flex h-12 items-center rounded-xl border border-line-strong bg-bg/60 px-3.5 focus-within:border-accent">
        <input
          inputMode="decimal"
          value={value}
          placeholder="0,00"
          onChange={(e) => {
            set(e.target.value);
            setMessage(null);
          }}
          className="w-full min-w-0 bg-transparent font-mono text-[17px] text-fg outline-none placeholder:text-muted/50"
        />
        <span className="text-muted">€</span>
      </span>
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        {input("L'objet", a, setA)}
        {input(delivery ? "La livraison" : "Livraison (retrait : 0)", b, setB)}
      </div>
      {abroad && (
        <p className="rounded-xl bg-amber-400/10 px-3.5 py-2.5 text-[13.5px] text-amber-300">
          L&apos;adresse a l&apos;air d&apos;être hors de France. Vérifie le prix de l&apos;envoi et la douane avant de donner ton prix.
        </p>
      )}
      <p className="flex items-baseline justify-between border-t border-line pt-3">
        <span className="text-[15px]">Total pour le client</span>
        <span className="font-mono text-[24px] font-medium">{Number.isFinite(total) ? formatPrice(total) : "—"}</span>
      </p>
      <div className="flex flex-col gap-2 sm:flex-row">
        {canSend && (
          <button
            type="button"
            disabled={!valid || pending}
            onClick={() => setAsk(true)}
            className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-4 text-[15px] font-medium text-on-accent transition hover:brightness-110 disabled:opacity-50"
          >
            <Send size={16} aria-hidden /> Envoyer le prix au client
          </button>
        )}
        <button
          type="button"
          disabled={!valid || pending}
          onClick={() => submit(false)}
          className="min-h-12 rounded-xl border border-line px-4 text-[14px] text-fg/80 transition hover:bg-fg/5 disabled:opacity-50"
        >
          Garder sans envoyer
        </button>
      </div>
      {message && (
        <p role="status" className={`text-[14px] ${message.ok ? "text-accent" : "text-red-300"}`}>
          {message.text}
        </p>
      )}
      {ask && (
        <MailDialog
          title={`Envoyer le prix de ${formatPrice(total)} ?`}
          facts={shippingCents ? [`Objet : ${formatPrice(pieceCents)}`, `Livraison : ${formatPrice(shippingCents)}`, "L'email montre seulement le total."] : []}
          mail={mail}
          to={to}
          first={first}
          price={formatPrice(total)}
          confirmLabel={to ? "Oui, envoyer" : "Enregistrer ce prix"}
          forced
          pending={pending}
          onConfirm={() => submit(true)}
          onClose={() => setAsk(false)}
        />
      )}
    </div>
  );
}

"use client";

import { useState } from "react";
import { useAction } from "@/app/admin/useAction";
import MailDialog, { type MailPreview } from "../MailDialog";
import { setOrderStatus } from "../actions";

// Un bouton qui fait passer la commande à une autre étape, toujours après confirmation.
export default function StepButton({
  id,
  status,
  label,
  title,
  facts,
  mail,
  to,
  first,
  price,
  confirmLabel,
  look = "main",
  tellByDefault = true,
}: {
  id: string;
  status: string;
  label: string;
  title: string;
  facts?: string[];
  mail: MailPreview | null;
  to: string | null;
  first: string;
  price?: string | null;
  confirmLabel: string;
  look?: "main" | "quiet" | "danger";
  tellByDefault?: boolean;
}) {
  const [ask, setAsk] = useState(false);
  const [pending, start] = useAction();
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <>
      <button
        type="button"
        disabled={pending}
        onClick={() => setAsk(true)}
        className={
          look === "main"
            ? "inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-accent px-4 text-[15px] font-medium text-on-accent transition hover:brightness-110 disabled:opacity-60"
            : `min-h-11 rounded-xl px-3 text-[13.5px] underline-offset-4 hover:underline ${look === "danger" ? "text-red-300" : "text-muted hover:text-fg"}`
        }
      >
        {label}
      </button>
      {message && (
        <p role="status" className={`mt-2 text-[14px] ${message.ok ? "text-accent" : "text-red-300"}`}>
          {message.text}
        </p>
      )}
      {ask && (
        <MailDialog
          title={title}
          facts={facts}
          mail={mail}
          to={to}
          first={first}
          price={price}
          confirmLabel={confirmLabel}
          tellByDefault={tellByDefault}
          danger={look === "danger"}
          pending={pending}
          onConfirm={(tell) =>
            start(async () => {
              const res = await setOrderStatus(id, status, tell);
              setMessage({ ok: res.status !== "error", text: res.message ?? "" });
              setAsk(false);
            })
          }
          onClose={() => setAsk(false)}
        />
      )}
    </>
  );
}

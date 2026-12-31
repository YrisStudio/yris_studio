"use client";

import { Check, LoaderCircle, Undo2 } from "lucide-react";
import { useAction } from "../useAction";
import { setThreadStatus } from "./actions";

// « Ranger » (ou « Remettre ») au bout d'une ligne, sans ouvrir le mail. Sur téléphone, le bouton est dans le mail.
export default function FileButton({ threadKey, subject, done }: { threadKey: string; subject: string; done: boolean }) {
  const [pending, start] = useAction();
  const label = done ? "Remettre" : "Ranger";
  const Icon = pending ? LoaderCircle : done ? Undo2 : Check;
  return (
    <button
      type="button"
      disabled={pending}
      aria-label={`${label} : ${subject}`}
      onClick={() =>
        start(async () => {
          const res = await setThreadStatus(threadKey, done ? "nouveau" : "traité");
          if (res.status === "error") alert(res.message);
        })
      }
      className="mr-2 inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg px-2.5 text-[13px] text-muted hover:bg-fg/[0.06] hover:text-fg disabled:opacity-60 max-md:hidden"
    >
      <Icon size={15} className={pending ? "animate-spin" : ""} aria-hidden /> {label}
    </button>
  );
}

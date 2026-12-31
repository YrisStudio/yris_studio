import { cache } from "react";
import { Mail } from "lucide-react";
import MessageList, { type MailRow } from "./MessageList";
import { buildThreads, mailDate, mailPreview, mailSender, mailTags, mailTitle, orderOfThread, type InboxThread } from "@/lib/inbox";
import { getInboxHeaders, getSenders, syncInbox } from "@/lib/inbox-server";
import type { AdminOrder } from "@/lib/orders";
import { persoItems } from "@/lib/perso";

// Va d'abord chercher les nouveaux mails chez Resend. Une seule fois par page, même appelé à deux endroits.
// Les pubs n'arrivent pas ici : elles sont dans la boîte mail, dossier « Pubs ».
const loadMails = cache(async (orders: AdminOrder[]) => {
  const sync = await syncInbox();
  const [headers, senders] = await Promise.all([getInboxHeaders({ open: true }), getSenders(orders)]);
  const threads = buildThreads(headers, senders).filter((t) => t.kind !== "pub");
  return { ...sync, toSort: threads.filter((t) => t.unanswered), answered: threads.filter((t) => !t.unanswered) };
});

// Sur téléphone, les messages sont sous les commandes : un raccourci tout en haut.
export async function MessagesShortcut({ orders }: { orders: AdminOrder[] }) {
  const n = (await loadMails(orders)).toSort.length;
  if (!n) return null;
  return (
    <a href="#messages" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-panel px-3.5 text-[14px] font-medium hover:border-line-strong">
      <Mail size={16} className="text-red-300" aria-hidden />
      {n} message{n > 1 ? "s" : ""} à trier ↓
    </a>
  );
}

// Les mails de contact@ pas encore rangés, du plus récent au plus ancien.
export default async function Messages({ orders }: { orders: AdminOrder[] }) {
  const { toSort, answered, missed, enabled } = await loadMails(orders);
  const row = (t: InboxThread): MailRow => {
    const order = orderOfThread(t, orders);
    return {
      id: t.last.id,
      key: t.key,
      status: t.status,
      answered: !t.unanswered,
      at: t.last.received_at,
      when: mailDate(t.last.received_at),
      who: mailSender(t, order),
      subject: mailTitle(t.subject),
      preview: mailPreview(t),
      tag: mailTags[t.kind],
      files: t.last.attachments.length,
      orderId: order?.id ?? null,
      models: persoItems(order?.items).map(({ product, values }) => ({ slug: product.slug, name: product.short, values })),
    };
  };
  return <MessageList toSort={toSort.map(row)} answered={answered.map(row)} missed={missed} enabled={enabled} />;
}

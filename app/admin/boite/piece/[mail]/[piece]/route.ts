import { NextResponse, type NextRequest } from "next/server";
import { isAdmin } from "@/lib/admin";
import { resendGet } from "@/lib/email";
import { openableFile, type InboxMessage } from "@/lib/inbox";
import { createClient } from "@/lib/supabase/server";

const text = (message: string, status: number) => new Response(message, { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });

// Pièce jointe d'un mail reçu : Resend donne un lien valable une heure, on y envoie le navigateur.
// Une route n'est pas protégée par la mise en page de /admin : le contrôle d'accès se fait ici.
export async function GET(_request: NextRequest, { params }: { params: Promise<{ mail: string; piece: string }> }) {
  const { mail, piece } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(mail) || !(await isAdmin())) return text("Page introuvable.", 404);

  const supabase = await createClient();
  const { data } = await supabase.from("inbox_messages").select("resend_id, attachments").eq("id", mail).maybeSingle();
  const file = (data?.attachments as InboxMessage["attachments"] | undefined)?.find((a) => a.id === piece);
  if (!data?.resend_id || !file || !openableFile(file.filename)) return text("Fichier introuvable.", 404);

  const link = await resendGet<{ download_url?: string }>(`/emails/receiving/${data.resend_id}/attachments/${encodeURIComponent(piece)}`);
  if (!link?.download_url?.startsWith("https://")) return text("Ce fichier n'est plus disponible ici : il est gardé environ un mois. Tu le retrouveras dans le mail, sur Gmail.", 410);
  return NextResponse.redirect(link.download_url);
}

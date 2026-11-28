import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Rafraîchit la session Supabase sur les pages qui lisent le compte côté serveur. Aucune page
// n'est bloquée ici : elles vérifient elles-mêmes. Les pages publiques (accueil, boutique,
// pages légales) n'y passent pas : elles sont servies tout de suite, sans appel à Supabase.
export async function proxy(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let response = NextResponse.next({ request });
  if (!url || !key) return response;
  // Visiteur jamais connecté : pas de session à rafraîchir.
  if (!request.cookies.getAll().some((c) => c.name.startsWith("sb-"))) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  await supabase.auth.getUser();
  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/compte/:path*",
    "/connexion/:path*",
    "/auth/:path*",
    "/imprimer/:path*",
    "/panier/:path*",
    "/demande",
    "/signaler",
  ],
};

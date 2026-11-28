"use client";

import { useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toggleFavorite } from "@/app/(site)/boutique/actions";
import { setFavoriteLocal, useFavoriteSlugs } from "@/lib/favorites-client";

export default function FavoriteButton({ slug, initial, name }: { slug: string; initial: boolean; name: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [pending, startTransition] = useTransition();
  const slugs = useFavoriteSlugs();
  const favorite = slugs ? slugs.has(slug) : initial;

  function onClick() {
    const next = !favorite;
    setFavoriteLocal(slug, next);
    startTransition(async () => {
      const res = await toggleFavorite(slug, next);
      if (!res.ok) {
        setFavoriteLocal(slug, !next);
        if (res.needLogin) router.push(`/connexion?raison=favoris&next=${encodeURIComponent(pathname)}`);
      } else if (pathname.startsWith("/compte")) {
        router.refresh();
      }
    });
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-pressed={favorite}
      aria-label={favorite ? `Retirer ${name} des favoris` : `Ajouter ${name} aux favoris`}
      className="grid size-9 place-items-center rounded-full border border-line bg-panel-2/90 backdrop-blur transition-all hover:scale-110 hover:border-accent active:scale-95"
    >
      <Heart
        size={16}
        className={`transition-all duration-300 ${favorite ? "scale-110 fill-accent text-accent" : "text-muted"}`}
        aria-hidden
      />
    </button>
  );
}

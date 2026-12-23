import { Car, Crosshair, House, KeyRound, LampDesk, Palette, PartyPopper, Wrench, type LucideIcon } from "lucide-react";
import type { Category } from "@/lib/site";

export const categoryIcons: Record<Category, LucideIcon> = {
  Accessoires: KeyRound,
  Evenements: PartyPopper,
  Bureau: LampDesk,
  Maison: House,
  Art: Palette,
  Airsoft: Crosshair,
  Auto: Car,
  Pratique: Wrench,
};

// Article sans photo : l'icône de son rayon, sur fond neutre.
export function CategoryGlyph({ category, className = "" }: { category: Category; className?: string }) {
  const Icon = categoryIcons[category] ?? Wrench;
  return (
    <div className={`grid place-items-center bg-panel ${className}`} aria-hidden>
      <Icon className="size-1/4 text-muted" strokeWidth={1.2} />
    </div>
  );
}

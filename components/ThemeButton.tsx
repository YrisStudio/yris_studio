"use client";

import { Moon, Sun } from "lucide-react";
import { switchTheme, useTheme } from "@/lib/theme";

// Jour ou nuit. Le dessin (.jour-nuit dans globals.css) suit <html data-theme> : il est juste dès le premier affichage.
export default function ThemeButton({ className = "" }: { className?: string }) {
  const night = useTheme() === "nuit";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={night}
      aria-label="Mode nuit"
      title={night ? "Passer en mode jour" : "Passer en mode nuit"}
      onClick={(e) => switchTheme(e.currentTarget)}
      className={`jour-nuit ${className}`}
    >
      <Sun size={22} strokeWidth={1.8} className="soleil" aria-hidden />
      <Moon size={22} strokeWidth={1.8} className="lune" aria-hidden />
    </button>
  );
}

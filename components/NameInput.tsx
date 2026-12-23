"use client";

import { PRENOM_MAX, setPrenom, usePrenom } from "@/lib/prenom";

// Le même champ partout sur le site : ce qu'on y écrit apparaît sur tous les objets.
export default function NameInput({
  id,
  placeholder = "Votre prénom",
  onFocus,
  onEnter,
  className = "",
}: {
  id: string;
  placeholder?: string;
  onFocus?: () => void;
  onEnter?: () => void;
  className?: string;
}) {
  const prenom = usePrenom();
  return (
    <input
      id={id}
      value={prenom}
      onChange={(e) => setPrenom(e.target.value)}
      onFocus={onFocus}
      onKeyDown={(e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        e.currentTarget.blur();
        onEnter?.();
      }}
      placeholder={placeholder}
      maxLength={PRENOM_MAX}
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="words"
      spellCheck={false}
      enterKeyHint="done"
      aria-label="Écrivez un prénom"
      className={`rond min-w-0 bg-transparent font-semibold tracking-[-0.02em] outline-none placeholder:font-medium placeholder:text-muted/70 ${className}`}
    />
  );
}

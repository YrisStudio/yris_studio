import { permanentRedirect } from "next/navigation";

// L'accueil des particuliers est désormais la page d'accueil du site.
export default function Particuliers() {
  permanentRedirect("/");
}

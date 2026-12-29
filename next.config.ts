import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Laisse passer les fichiers joints au formulaire de demande (4 Mo max, voir lib/site.ts).
    serverActions: { bodySizeLimit: "4.5mb" },
  },
  // Anciens liens /personnalisation?modele=plaque : vers la page de l'objet.
  redirects: async () => [
    // Objet retiré du catalogue.
    { source: "/personnalisation/voix", destination: "/personnalisation", permanent: false },
    {
      source: "/personnalisation",
      has: [{ type: "query", key: "modele", value: "(?<modele>porte-cles|plaque|plaque-porte|medaille|patte-chien|patte-chat|urne-animal|coeur-duo)" }],
      destination: "/personnalisation/:modele",
      permanent: true,
    },
  ],
};

export default nextConfig;

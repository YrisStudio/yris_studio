"use client";

import { Analytics } from "@vercel/analytics/next";

// Visites du site. Le gestionnaire n'est pas compté : les adresses de ses pages contiennent celles des clients.
export default function Stats() {
  return <Analytics beforeSend={(e) => (new URL(e.url).pathname.startsWith("/admin") ? null : e)} />;
}

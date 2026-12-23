import CartDrawer from "@/components/CartDrawer";
import Footer from "@/components/Footer";
import Header from "@/components/Header";

// Pages publiques : thème clair, en-tête, pied de page et panneau du panier. L'espace admin a sa propre mise en page.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="theme-site flex flex-1 flex-col text-[17px] leading-normal">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <CartDrawer />
    </div>
  );
}

import PageHeader from "../PageHeader";
import OrdersBoard from "./OrdersBoard";
import { getAssignees, getMe, requireAdmin } from "@/lib/admin";
import { getAllOrders, isLate } from "@/lib/orders";
import { stepMeta, stepOf } from "@/lib/steps";

export const metadata = { title: "Commandes" };

export default async function AdminOrders() {
  await requireAdmin();
  const [orders, people, me] = await Promise.all([getAllOrders(), getAssignees(), getMe()]);
  const todo = orders.filter((o) => stepMeta[stepOf(o)].todo).length;

  return (
    <div className="mx-auto max-w-[960px]">
      <PageHeader
        title="Commandes"
        description={todo ? `${todo} commande${todo > 1 ? "s" : ""} où c'est à toi d'agir. Ouvre-en une, elle te guide.` : "Rien à faire pour le moment."}
      />
      <OrdersBoard orders={orders} people={people} me={me?.name ?? null} lateIds={orders.filter(isLate).map((o) => o.id)} />
    </div>
  );
}

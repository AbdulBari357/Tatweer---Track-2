import { MessageCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api, type MyShop, type Order } from "../../api";
import i18n, { day, money, number } from "../../i18n";
import { whatsapp } from "../../lib";
import { Button, Note, Panel, look, useAction } from "../../ui";
import { useManage } from "./Manage";

export default function Orders() {
  const { t } = useTranslation();
  const { token, data, reload } = useManage();
  const { busy, error, run } = useAction();
  const { results: r } = data;
  const set = (o: Order, status: Order["status"]) =>
    run(async () => {
      await api.setOrder(token, o.id, status);
      await reload();
    });

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        {[
          ["scans", number(r.scans)],
          ["customers", number(r.customers)],
          ["repeat_orders", number(r.repeat_orders)],
          ["repeat_income", money(r.repeat_income)],
        ].map(([key, value]) => (
          <div key={key} className="rounded-xl border border-line bg-white p-3">
            <p className="text-2xl font-bold text-clay">{value}</p>
            <p className="text-sm">{t(`orders.${key}`)}</p>
          </div>
        ))}
      </div>
      <p className="text-sm text-soft">{t("orders.counting")}</p>
      {error && <Note warn>{error}</Note>}
      {data.orders.length === 0 && <Panel><p>{t("orders.none")}</p></Panel>}
      {data.orders.map((o) => (
        <Panel key={o.id}>
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-bold break-words">{o.name ?? t("orders.deleted")}</p>
              <p className="text-sm text-soft">{t("card.order_no", { id: o.id })} · {day(o.created_on)}</p>
            </div>
            <span className={`rounded-full px-3 py-1 text-sm whitespace-nowrap ${o.status === "new" ? "bg-palm text-white" : "bg-sand"}`}>
              {t(`status.${o.status}`)}
            </span>
          </div>
          {o.items.map((i) => <p key={i.product_id} className="break-words">{i.qty} × {i.name}</p>)}
          {o.wanted_on && <p>{t("card.message_date", { date: day(o.wanted_on) })}</p>}
          {o.note && <p className="break-words whitespace-pre-line">{o.note}</p>}
          <p className="font-bold">{money(o.total)}</p>
          {o.status === "new" && (
            <div className="grid grid-cols-2 gap-2">
              <Button busy={busy} onClick={() => set(o, "confirmed")}>{t("orders.confirm")}</Button>
              <Button kind="danger" busy={busy} onClick={() => set(o, "cancelled")}>{t("orders.cancel")}</Button>
            </div>
          )}
          {o.status === "confirmed" && (
            <div className="grid grid-cols-2 gap-2">
              <Button busy={busy} onClick={() => set(o, "done")}>{t("orders.done")}</Button>
              <Reply order={o} shop={data.shop} />
            </div>
          )}
        </Panel>
      ))}
    </>
  );
}

/** Confirmation in the customer's language. */
function Reply({ order, shop }: { order: MyShop["orders"][number]; shop: MyShop["shop"] }) {
  const { t } = useTranslation();
  if (!order.phone || !order.lang) return null;
  const text = i18n.getFixedT(order.lang)("orders.reply", { id: order.id, shop: shop.name, total: money(order.total, order.lang) });
  return (
    <a href={whatsapp(order.phone, text)} target="_blank" rel="noreferrer" className={look("whatsapp")}>
      <MessageCircle aria-hidden className="size-5" />
      {t("orders.tell")}
    </a>
  );
}

import { MessageCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { api, type MyShop, type Order } from "../../api";
import { Coffee } from "../../art/art";
import i18n, { day, money } from "../../i18n";
import { whatsapp } from "../../lib";
import { Button, Figures, Note, Panel, ReadyOn, look, useAction } from "../../ui";
import { useManage } from "./Manage";

const STATUS_LOOK: Record<Order["status"], string> = {
  new: "bg-palm text-white",
  confirmed: "bg-honey/25",
  done: "bg-sand",
  cancelled: "bg-red-50 text-red-700",
};

export default function Orders() {
  const { t } = useTranslation();
  const { token, data, reload } = useManage();
  const { busy, error, run } = useAction();
  const set = (o: Order, status: Order["status"]) =>
    run(async () => {
      await api.setOrder(token, o.id, status);
      await reload();
    });

  return (
    <>
      <Figures of={data.results} show={["scans", "customers", "repeat_orders", "repeat_income", "would_order_again"]} />
      <p className="text-sm text-soft">{t("orders.counting")}</p>
      {error && <Note warn>{error}</Note>}
      {data.orders.length === 0 && (
        <Panel>
          <Coffee className="mx-auto size-28" />
          <p className="text-center text-soft">{t("orders.none")}</p>
        </Panel>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-2">
        {data.orders.map((o) => (
          <Panel key={o.id}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-xl leading-snug break-words">{o.name ?? t("orders.deleted")}</p>
                <p className="text-sm text-soft">{t("card.order_no", { id: o.id })} · {day(o.created_on)}</p>
              </div>
              <span className={`rounded-full px-3 py-1 text-sm whitespace-nowrap ${STATUS_LOOK[o.status]}`}>
                {t(`status.${o.status}`)}
              </span>
            </div>
            {o.items.map((i) => (
              <div key={i.product_id}>
                <p className="break-words">{i.qty} × {i.name}</p>
                <ReadyOn date={i.ready_on} />
              </div>
            ))}
            {o.wanted_on && <p>{t("card.message_date", { date: day(o.wanted_on) })}</p>}
            {o.note && <p className="break-words whitespace-pre-line">{o.note}</p>}
            <p className="border-t border-line pt-3 font-display text-xl text-clay">{money(o.total)}</p>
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
      </div>
      {data.feedback.length > 0 && (
        <Panel title={t("feedback.title")}>
          {data.feedback.map((f) => (
            <div key={f.id} className="border-t border-line pt-3">
              <p><span className="font-semibold">{f.name ?? t("orders.deleted")}</span> · {t(f.again ? "feedback.would" : "feedback.would_not")}</p>
              {f.comment && <p dir="auto" className="break-words whitespace-pre-line">{f.comment}</p>}
            </div>
          ))}
        </Panel>
      )}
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

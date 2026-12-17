import { BellRing, Download, Megaphone, MessageCircle, UserPlus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { api, type Customer } from "../../api";
import { Coffee } from "../../art/art";
import i18n, { day, money } from "../../i18n";
import { addCustomer, saveCsv, whatsapp } from "../../lib";
import { Button, DeleteButton, Field, Note, Panel, inputLook, look, useAction } from "../../ui";
import JoinForm from "../JoinForm";
import { useManage } from "./Manage";

export default function Customers() {
  const { t } = useTranslation();
  const { token, data, reload } = useManage();
  const { busy, error, run } = useAction();
  const [adding, setAdding] = useState(false);
  const [news, setNews] = useState("");
  const [harvestId, setHarvestId] = useState<number | null>(null);
  const { shop, customers } = data;

  const harvests = data.products.filter((p) => p.ready_on && p.available);
  const harvest = harvests.find((p) => p.id === harvestId);

  /** Names the sender and how to stop, in the customer's language. */
  function message(c: Customer) {
    const say = i18n.getFixedT(c.lang);
    const text = harvest
      ? say("customers.harvest_message", { product: harvest.name, date: day(harvest.ready_on!, c.lang) })
      : news.trim() || say("customers.reminder", { product: c.running_out });
    const link = `${location.origin}/c/${c.token}`;
    return [say("customers.from", { name: c.name, shop: shop.name }), text, say("customers.order_here", { link }), say("customers.stop")].join("\n\n");
  }

  const due = customers.filter((c) => c.running_out);
  const list = harvest || news.trim() ? customers.filter((c) => c.can_message) : due;

  return (
    <>
      <Button onClick={() => setAdding(!adding)}>
        <UserPlus aria-hidden className="size-5" />
        {t(adding ? "ui.cancel" : "customers.add")}
      </Button>
      {adding && (
        <Panel title={t("customers.add")}>
          <p>{t("customers.add_hint")}</p>
          <JoinForm
            shopName={shop.name}
            products={data.products.filter((p) => p.available)}
            onJoin={async (body) => {
              await addCustomer(token, body);
              setAdding(false);
              await reload();
            }}
          />
        </Panel>
      )}

      <Panel title={t("customers.follow_up")}>
        {!shop.licence ? (
          <Note>{t("customers.need_licence")}</Note>
        ) : (
          <>
            <p className="flex gap-2"><BellRing aria-hidden className="mt-0.5 size-5 shrink-0" />{t("customers.due", { n: due.length })}</p>
            {harvests.map((p) => (
              <Button key={p.id} kind={p === harvest ? "primary" : "secondary"} aria-pressed={p === harvest} onClick={() => setHarvestId(p === harvest ? null : p.id)}>
                <Megaphone aria-hidden className="size-5" />
                {t("customers.harvest", { product: p.name })}
              </Button>
            ))}
            {!harvest && (
              <Field label={t("customers.news")} hint={t("customers.news_hint")} optional>
                <textarea className={inputLook} rows={2} maxLength={300} value={news} onChange={(e) => setNews(e.target.value)} />
              </Field>
            )}
            {(harvest || news.trim()) && list.length === 0 && <p>{t("customers.nobody")}</p>}
            {list.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 border-t border-line pt-3">
                <div className="min-w-0">
                  <p className="font-semibold break-words">{c.name}</p>
                  {c.running_out && <p className="text-sm text-soft">{t("customers.running_out", { product: c.running_out })}</p>}
                </div>
                <a
                  href={whatsapp(c.phone, message(c))}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => run(async () => {
                    await api.messageSent(token, c.id);
                    await reload();
                  })}
                  className={look("whatsapp").replace("w-full", "shrink-0")}
                >
                  <MessageCircle aria-hidden className="size-5" />
                  {t("customers.send")}
                </a>
              </div>
            ))}
            <p className="text-sm text-soft">{t("customers.rules")}</p>
          </>
        )}
      </Panel>
      {error && <Note warn>{error}</Note>}

      <Panel title={t("customers.all", { n: customers.length })}>
        {customers.length === 0 && (
          <>
            <Coffee className="mx-auto size-28" />
            <p className="text-center text-soft">{t("customers.none")}</p>
          </>
        )}
        {customers.map((c) => (
          <details key={c.id} className="border-t border-line pt-3">
            <summary className="break-words">
              <span className="font-semibold">{c.name}</span> · {money(c.spent)}
            </summary>
            <div className="mt-2 space-y-2">
              <p className="text-sm text-soft">
                <span dir="ltr">{c.phone}</span> · {t("customers.since", { date: day(c.joined_on) })} · {t("customers.orders", { n: c.orders })}
                {!c.messages_ok && <> · {t("customers.no_messages")}</>}
              </p>
              <DeleteButton
                label={t("customers.remove")}
                question={t("customers.remove_question")}
                busy={busy}
                onDelete={() => run(async () => {
                  await api.removeCustomer(token, c.id);
                  await reload();
                })}
              />
            </div>
          </details>
        ))}
        {customers.length > 0 && (
          <Button
            kind="secondary"
            onClick={() => saveCsv(
              [["name", "whatsapp", "joined", "orders", "spent_aed", "messages_allowed"],
                ...customers.map((c) => [c.name, c.phone, c.joined_on, c.orders, c.spent / 100, c.messages_ok ? "yes" : "no"])],
              "customers.csv",
            )}
          >
            <Download aria-hidden className="size-5" />
            {t("customers.download")}
          </Button>
        )}
      </Panel>
    </>
  );
}

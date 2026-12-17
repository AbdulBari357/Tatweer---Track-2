import { MessageCircle, RotateCcw, ThumbsDown, ThumbsUp } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { ApiError, api, type Card as CardData, type Order } from "../api";
import dunes from "../art/dunes.svg";
import { day, money } from "../i18n";
import { forgetCard, whatsapp } from "../lib";
import { BasketPicker, Button, DeleteButton, Field, LoadState, Note, Panel, ReadyOn, Tick, inputLook, orderLines, toItems, useAction, useLoad, type Basket } from "../ui";

/** The visitor's own page: order again, see past orders, control their data. */
export default function Card() {
  const { token = "" } = useParams();
  const { t } = useTranslation();
  const isNew = useSearchParams()[0].has("new");
  const { data: card, error, reload } = useLoad(() => api.card(token), token);
  const gone = error instanceof ApiError && error.status === 404;
  useEffect(() => {
    if (gone) forgetCard(token);
  }, [gone, token]);
  if (!card) return <LoadState error={error} reload={reload} />;

  return (
    <>
      {isNew && <Note>{t("card.saved")}</Note>}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="space-y-5">
          <div className="relative overflow-hidden rounded-3xl bg-dusk text-white shadow-card">
            <img src={dunes} alt="" className="absolute inset-0 size-full object-cover object-right-bottom rtl:-scale-x-100" />
            <div className="relative p-6 pb-20 sm:pb-24">
              <h1 className="text-3xl leading-tight break-words">{t("card.hello", { name: card.name })}</h1>
              <Link to={`/s/${card.shop.slug}`} className="mt-1 inline-block underline underline-offset-4">{card.shop.name}</Link>
            </div>
            <div aria-hidden className="sadu relative" />
          </div>
          {!isNew && <Feedback token={token} card={card} onDone={reload} />}
          <Reorder token={token} card={card} onDone={reload} />
        </div>
        <div className="space-y-5">
          {card.orders.length > 0 && (
            <Panel title={t("card.orders")}>
              {card.orders.map((o) => <Receipt key={o.id} order={o} shop={card.shop} />)}
            </Panel>
          )}
          <MyData token={token} card={card} onDone={reload} />
        </div>
      </div>
    </>
  );
}

/** One question about the latest delivered order. */
function Feedback({ token, card, onDone }: { token: string; card: CardData; onDone: () => void }) {
  const { t } = useTranslation();
  const { busy, error, run } = useAction();
  const [again, setAgain] = useState<boolean | null>(null);
  const [comment, setComment] = useState("");
  const [thanks, setThanks] = useState(false);
  const order = card.orders.find((o) => o.status === "done");
  if (thanks) return <Note>{t("feedback.thanks")}</Note>;
  if (!order || order.again !== null) return null;
  return (
    <Panel title={t("feedback.question", { shop: card.shop.name })}>
      <p className="text-sm text-soft">{day(order.created_on)} · {order.items.map((i) => i.name).join(" · ")}</p>
      <div className="grid grid-cols-2 gap-2">
        {([[true, "yes", ThumbsUp], [false, "no", ThumbsDown]] as const).map(([value, key, Icon]) => (
          <Button key={key} kind={again === value ? "primary" : "secondary"} aria-pressed={again === value} onClick={() => setAgain(value)}>
            <Icon aria-hidden className="size-5" />
            {t(`feedback.${key}`)}
          </Button>
        ))}
      </div>
      {again !== null && (
        <>
          <Field label={t("feedback.comment")} hint={t("feedback.hint")} optional>
            <textarea className={inputLook} rows={2} maxLength={300} value={comment} onChange={(e) => setComment(e.target.value)} />
          </Field>
          <Button
            busy={busy}
            onClick={() => run(async () => {
              await api.giveFeedback(token, order.id, again, comment);
              setThanks(true);
              onDone();
            })}
          >
            {t("feedback.send")}
          </Button>
        </>
      )}
      {error && <Note warn>{error}</Note>}
    </Panel>
  );
}

function Reorder({ token, card, onDone }: { token: string; card: CardData; onDone: () => void }) {
  const { t } = useTranslation();
  const { busy, error, run } = useAction();
  const [basket, setBasket] = useState<Basket>({});
  const [wanted, setWanted] = useState("");
  const [note, setNote] = useState("");
  const [sent, setSent] = useState("");
  const { shop } = card;

  const items = toItems(basket);
  const product = (id: number) => shop.products.find((p) => p.id === id)!;
  const total = items.reduce((sum, i) => sum + product(i.product_id).price * i.qty, 0);
  const ready = items.map((i) => product(i.product_id).ready_on ?? "").sort().at(-1); // the latest harvest chosen
  const earliest = ready || new Date().toLocaleDateString("en-CA");
  const tooEarly = wanted !== "" && wanted < earliest;
  const last = Object.fromEntries(
    (card.orders[0]?.items ?? []).filter((i) => shop.products.some((p) => p.id === i.product_id)).map((i) => [i.product_id, i.qty]),
  );

  const send = () =>
    run(async () => {
      const { id } = await api.order(token, { items, wanted_on: wanted || null, note });
      const text = [
        t("card.message", { id, name: card.name }),
        orderLines(items.map((i) => ({ ...i, name: product(i.product_id).name }))),
        ready && t("card.message_ready", { date: day(ready) }),
        t("card.message_total", { total: money(total) }),
        wanted && t("card.message_date", { date: day(wanted) }),
        note,
        shop.offer,
      ];
      const link = whatsapp(shop.phone, text.filter(Boolean).join("\n"));
      setSent(link);
      setBasket({});
      onDone();
      location.assign(link);
    });

  return (
    <Panel title={t("card.order_again")}>
      {shop.offer && <p dir="auto" className="font-semibold">{shop.offer}</p>}
      {shop.products.length === 0 && <p>{t("card.no_products")}</p>}
      {Object.keys(last).length > 0 && (
        <Button kind="secondary" onClick={() => setBasket(last)}>
          <RotateCcw aria-hidden className="size-5" />
          {t("card.same")}
        </Button>
      )}
      <BasketPicker products={shop.products} value={basket} onChange={setBasket} />
      {items.length > 0 && (
        <>
          <Field label={t("card.wanted")} error={tooEarly && "errors.too_early"} optional>
            <input type="date" className={inputLook} value={wanted} min={earliest} onChange={(e) => setWanted(e.target.value)} />
          </Field>
          <Field label={t("card.note")} hint={t("card.note_hint")} optional>
            <textarea className={inputLook} rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <p className="flex items-baseline justify-between border-t border-line pt-4 font-display text-2xl"><span>{t("card.total")}</span><span>{money(total)}</span></p>
          <Button kind="whatsapp" busy={busy} disabled={tooEarly} onClick={send}>
            <MessageCircle aria-hidden className="size-5" />
            {t(ready ? "card.reserve" : "card.send")}
          </Button>
          <p className="text-sm text-soft">{t("card.pay_hint")}</p>
        </>
      )}
      {error && <Note warn>{error}</Note>}
      {sent && (
        <Note>
          {t("card.sent")} <a href={sent} className="font-semibold underline">{t("card.send_again")}</a>
        </Note>
      )}
    </Panel>
  );
}

/** Dated record of one purchase. */
function Receipt({ order, shop }: { order: Order; shop: CardData["shop"] }) {
  const { t } = useTranslation();
  return (
    <details className="border-t border-line pt-3">
      <summary>
        <span className="font-semibold">{day(order.created_on)}</span> · {money(order.total)} ·{" "}
        {t(order.source === "stall" ? "status.stall" : `status.${order.status}`)}
      </summary>
      <div className="mt-2 space-y-1 text-sm">
        <p>{t("card.order_no", { id: order.id })} · {shop.name} · {t("details.licence")}: {shop.licence || t("shop.no_licence")}</p>
        {order.items.map((i) => (
          <div key={i.product_id}>
            <p className="flex justify-between gap-3">
              <span className="break-words">{i.qty} × {i.name}</span>
              <span>{money(i.price * i.qty)}</span>
            </p>
            <ReadyOn date={i.ready_on} />
          </div>
        ))}
        {order.wanted_on && <p>{t("card.message_date", { date: day(order.wanted_on) })}</p>}
        {order.note && <p className="break-words">{order.note}</p>}
      </div>
    </details>
  );
}

function MyData({ token, card, onDone }: { token: string; card: CardData; onDone: () => void }) {
  const { t } = useTranslation();
  const go = useNavigate();
  const { busy, error, run } = useAction();
  return (
    <Panel title={t("card.my_data")}>
      <p>{t("card.my_data_intro", { shop: card.shop.name, phone: card.phone })}</p>
      <Tick
        checked={card.messages_ok}
        onChange={(ok) => run(async () => {
          await api.setMessages(token, ok);
          onDone();
        })}
      >
        {t("join.messages", { shop: card.shop.name })}
      </Tick>
      {error && <Note warn>{error}</Note>}
      <DeleteButton
        label={t("card.delete")}
        question={t("card.delete_question")}
        busy={busy}
        onDelete={() => run(async () => {
          await api.deleteCard(token);
          forgetCard(token);
          go("/", { replace: true });
        })}
      />
    </Panel>
  );
}

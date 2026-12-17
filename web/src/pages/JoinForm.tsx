import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { NewCustomer, Product } from "../api";
import { currentLang } from "../i18n";
import { phoneOk } from "../lib";
import { BasketPicker, Button, Field, Note, Tick, inputLook, showFirstError, toItems, useAction, type Basket } from "../ui";

/** Visitor details and consent. Filled in by the visitor, or by the producer for them. */
export default function JoinForm({ shopName, products, onJoin }: { shopName: string; products: Product[]; onJoin: (c: NewCustomer) => Promise<unknown> }) {
  const { t } = useTranslation();
  const inHand = products.filter((p) => !p.ready_on); // nobody bought the next harvest today
  const { busy, error, setError, run } = useAction();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [basket, setBasket] = useState<Basket>({});
  const [consent, setConsent] = useState(false);
  const [transfer, setTransfer] = useState(false);
  const [messages, setMessages] = useState(false);
  const [tried, setTried] = useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!name.trim() || !phoneOk(phone) || !consent || !transfer) {
      setError(t("errors.fix"));
      showFirstError();
      return;
    }
    run(
      () => onJoin({ name, phone, lang: currentLang(), items: toItems(basket), messages_ok: messages, consent, consent_transfer: transfer }),
      { 409: t("join.already") },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label={t("join.name")} error={tried && !name.trim() && "errors.required"}>
        <input className={inputLook} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} autoComplete="name" />
      </Field>
      <Field label={t("join.phone")} hint={t("join.phone_hint")} error={tried && !phoneOk(phone) && "errors.phone"}>
        <input className={inputLook} type="tel" dir="ltr" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} autoComplete="tel" />
      </Field>
      {inHand.length > 0 && (
        <div>
          <p className="font-semibold">{t("join.bought")} <span className="font-normal text-soft">({t("ui.optional")})</span></p>
          <BasketPicker products={inHand} value={basket} onChange={setBasket} />
        </div>
      )}
      <Tick checked={consent} onChange={setConsent} error={tried && !consent}>{t("join.consent", { shop: shopName })}</Tick>
      <Tick checked={transfer} onChange={setTransfer} error={tried && !transfer}>{t("join.consent_transfer")}</Tick>
      <Tick checked={messages} onChange={setMessages}>
        {t("join.messages", { shop: shopName })} <span className="text-soft">({t("ui.optional")})</span>
      </Tick>
      <p><Link to="/privacy" target="_blank" className="underline">{t("join.read_privacy")}</Link></p>
      {error && <Note warn>{error}</Note>}
      <Button type="submit" busy={busy}>{t("join.submit")}</Button>
    </form>
  );
}

import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CATEGORIES, TOWNS, type ShopDetails } from "../api";
import { currentLang } from "../i18n";
import { phoneOk } from "../lib";
import { Button, Field, Note, Panel, inputLook, showFirstError, useAction } from "../ui";

const EMPTY: ShopDetails = {
  name: "", owner: "", phone: "", town: "liwa", category: "dates", place: "", story: "", offer: "", licence: "", returns: "", lang: currentLang(),
};

/** Shop details. Used to open a shop and to change it later. */
export default function ShopForm({ start = EMPTY, submit, ready = true, onSave, children }: {
  start?: ShopDetails;
  submit: string;
  ready?: boolean;
  onSave: (d: ShopDetails) => Promise<unknown>;
  children?: (tried: boolean) => React.ReactNode;
}) {
  const { t } = useTranslation();
  const { busy, error, setError, run } = useAction();
  const [d, setD] = useState(start);
  const [tried, setTried] = useState(false);
  const set = (k: keyof ShopDetails) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setD({ ...d, [k]: e.target.value });

  const errors = {
    name: !d.name.trim() && "errors.required",
    owner: !d.owner.trim() && "errors.required",
    phone: !phoneOk(d.phone) && "errors.phone",
    returns: !d.returns.trim() && "errors.required",
    offer: d.offer.trim() !== "" && !d.licence.trim() && "errors.offer_licence",
  };
  const shown: Partial<typeof errors> = tried ? errors : {};

  function save(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!ready || Object.values(errors).some(Boolean)) {
      setError(t("errors.fix"));
      showFirstError();
      return;
    }
    run(() => onSave({ ...d, lang: currentLang() }));
  }

  return (
    <form onSubmit={save} noValidate className="space-y-4">
      <Note>{t("details.arabic")}</Note>
      <Panel title={t("details.shop")}>
        <Field label={t("details.name")} error={shown.name}>
          <input className={inputLook} value={d.name} onChange={set("name")} maxLength={80} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t("details.category")}>
            <select className={inputLook} value={d.category} onChange={set("category")}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{t(`categories.${c}`)}</option>)}
            </select>
          </Field>
          <Field label={t("details.town")}>
            <select className={inputLook} value={d.town} onChange={set("town")}>
              {TOWNS.map((c) => <option key={c} value={c}>{t(`towns.${c}`)}</option>)}
            </select>
          </Field>
        </div>
        <Field label={t("details.place")} hint={t("details.place_hint")} optional>
          <input className={inputLook} value={d.place} onChange={set("place")} maxLength={120} />
        </Field>
        <Field label={t("details.story")} hint={t("details.story_hint")} optional>
          <textarea className={inputLook} rows={3} value={d.story} onChange={set("story")} maxLength={600} />
        </Field>
      </Panel>
      <Panel title={t("details.seller")}>
        <Field label={t("details.owner")} error={shown.owner}>
          <input className={inputLook} value={d.owner} onChange={set("owner")} maxLength={80} autoComplete="name" />
        </Field>
        <Field label={t("details.phone")} hint={t("details.phone_hint")} error={shown.phone}>
          <input className={inputLook} type="tel" dir="ltr" value={d.phone} onChange={set("phone")} maxLength={30} autoComplete="tel" />
        </Field>
        <Field label={t("details.licence")} hint={t("details.licence_hint")} optional>
          <input className={inputLook} value={d.licence} onChange={set("licence")} maxLength={40} />
        </Field>
        <Field label={t("details.returns")} hint={t("details.returns_hint")} error={shown.returns}>
          <textarea className={inputLook} rows={2} value={d.returns} onChange={set("returns")} maxLength={300} />
        </Field>
        <Field label={t("details.offer")} hint={t("details.offer_hint")} error={shown.offer} optional>
          <input className={inputLook} value={d.offer} onChange={set("offer")} maxLength={120} />
        </Field>
      </Panel>
      {children?.(tried)}
      {error && <Note warn>{error}</Note>}
      <Button type="submit" busy={busy}>{submit}</Button>
    </form>
  );
}

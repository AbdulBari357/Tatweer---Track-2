import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { api, type Product, type ProductDetails } from "../../api";
import { Cover } from "../../art/art";
import { money } from "../../i18n";
import { parseNumber, toSmallJpeg } from "../../lib";
import { Button, DeleteButton, Field, Note, Panel, ReadyOn, Tick, inputLook, useAction } from "../../ui";
import { useManage } from "./Manage";

const EMPTY: ProductDetails = { kind: "product", name: "", unit: "", price: 0, lasts_days: null, available: true, ready_on: null };

export default function Products() {
  const { t } = useTranslation();
  const { data } = useManage();
  const isNew = useSearchParams()[0].has("new");
  const [editing, setEditing] = useState<number | "new" | null>(isNew && !data.products.length ? "new" : null);
  const close = () => setEditing(null);

  return (
    <>
      {isNew && <Note>{t("products.welcome")}</Note>}
      {editing === "new" ? (
        <ProductForm onClose={close} />
      ) : (
        <Button onClick={() => setEditing("new")}>
          <Plus aria-hidden className="size-5" />
          {t("products.add")}
        </Button>
      )}
      {data.products.map((p) =>
        editing === p.id ? (
          <ProductForm key={p.id} product={p} onClose={close} />
        ) : (
          <div key={p.id} className="flex items-center gap-4 rounded-2xl border border-line bg-white p-3 shadow-card">
            <div className="size-18 shrink-0 overflow-hidden rounded-xl">
              <Cover photo={p.has_photo ? p.id : null} of={p.kind === "experience" ? "experiences" : "product"} className="h-full" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold break-words">{p.name}</p>
              <p className="text-sm text-soft">
                {money(p.price)} {p.unit && <>· <bdi>{p.unit}</bdi></>} {!p.available && <>· {t("products.hidden")}</>}
              </p>
              <ReadyOn date={p.ready_on} />
              {p.reserved > 0 && <p className="text-sm font-semibold">{t("products.reserved", { n: p.reserved })}</p>}
            </div>
            <button type="button" onClick={() => setEditing(p.id)} aria-label={t("products.edit", { name: p.name })} className="grid size-12 shrink-0 place-items-center rounded-full text-clay hover:bg-sand">
              <Pencil className="size-5" />
            </button>
          </div>
        ),
      )}
    </>
  );
}

function ProductForm({ product, onClose }: { product?: Product; onClose: () => void }) {
  const { t } = useTranslation();
  const { token, reload } = useManage();
  const { busy, error, setError, run } = useAction();
  const [d, setD] = useState<ProductDetails>(product ?? EMPTY);
  const [price, setPrice] = useState(product ? String(product.price / 100) : "");
  const [lasts, setLasts] = useState(product?.lasts_days ? String(product.lasts_days) : "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [tried, setTried] = useState(false);

  const aed = parseNumber(price);
  const days = parseNumber(lasts);
  const errors = {
    name: !d.name.trim() && "errors.required",
    price: (aed === null || aed < 0 || aed > 100_000) && "errors.price",
    lasts: lasts.trim() !== "" && (days === null || !Number.isInteger(days) || days < 1 || days > 730) && "errors.days",
  };
  const shown: Partial<typeof errors> = tried ? errors : {};

  function save(e: React.FormEvent) {
    e.preventDefault();
    setTried(true);
    if (Object.values(errors).some(Boolean)) return setError(t("errors.fix"));
    run(async () => {
      // Read the photo first: a file that is not a picture must not leave half a product behind.
      const jpeg = photo && (await toSmallJpeg(photo));
      const { kind, name, unit, available, ready_on } = d;
      const body = { kind, name, unit, available, ready_on, price: Math.round(aed! * 100), lasts_days: kind === "product" ? days : null };
      let id = product?.id;
      if (id) await api.updateProduct(token, id, body);
      else id = (await api.addProduct(token, body)).id;
      if (jpeg) await api.setPhoto(token, id, jpeg);
      await reload();
      onClose();
    }, { 409: t("products.too_many") });
  }

  return (
    <Panel>
      <form onSubmit={save} noValidate className="space-y-4">
        <div className="grid grid-cols-2 gap-2">
          {(["product", "experience"] as const).map((kind) => (
            <button
              key={kind}
              type="button"
              aria-pressed={d.kind === kind}
              onClick={() => setD({ ...d, kind })}
              className={`min-h-12 rounded-xl border px-2 font-semibold transition ${d.kind === kind ? "border-clay bg-clay text-white" : "border-line bg-white"}`}
            >
              {t(`products.${kind}`)}
            </button>
          ))}
        </div>
        <Field label={t("products.name")} hint={t("details.arabic")} error={shown.name}>
          <input className={inputLook} value={d.name} maxLength={80} onChange={(e) => setD({ ...d, name: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t("products.price")} error={shown.price}>
            <input className={inputLook} inputMode="decimal" dir="ltr" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <Field label={t("products.unit")} optional>
            <input className={inputLook} value={d.unit} maxLength={40} placeholder={t(`products.unit_${d.kind}`)} onChange={(e) => setD({ ...d, unit: e.target.value })} />
          </Field>
        </div>
        {d.kind === "product" && (
          <Field label={t("products.lasts")} hint={t("products.lasts_hint")} error={shown.lasts} optional>
            <input className={inputLook} inputMode="numeric" dir="ltr" value={lasts} onChange={(e) => setLasts(e.target.value)} />
          </Field>
        )}
        <Field label={t("products.ready")} hint={t("products.ready_hint")} optional>
          <input type="date" className={inputLook} value={d.ready_on ?? ""} onChange={(e) => setD({ ...d, ready_on: e.target.value || null })} />
        </Field>
        <Field label={t("products.photo")} optional>
          <input type="file" accept="image/*" className={inputLook} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </Field>
        <Tick checked={d.available} onChange={(available) => setD({ ...d, available })}>{t("products.available")}</Tick>
        {error && <Note warn>{error}</Note>}
        <Button type="submit" busy={busy}>{t("ui.save")}</Button>
        <Button kind="secondary" onClick={onClose}>{t("ui.cancel")}</Button>
        {product && (
          <DeleteButton
            label={t("products.delete")}
            question={t("products.delete_question")}
            busy={busy}
            onDelete={() => run(async () => {
              await api.deleteProduct(token, product.id);
              await reload();
              onClose();
            })}
          />
        )}
      </form>
    </Panel>
  );
}

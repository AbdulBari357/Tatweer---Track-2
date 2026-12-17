import type { TFunction } from "i18next";
import { Info, Loader2, Minus, Plus, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ApiError, photoUrl, type Item, type Product, type Results } from "./api";
import { day, money, number } from "./i18n";

const LOOKS = {
  primary: "bg-clay text-white shadow-card hover:bg-clay-dark",
  secondary: "border border-clay/35 bg-white text-clay hover:border-clay hover:bg-sand",
  whatsapp: "bg-palm text-white shadow-card hover:brightness-90",
  danger: "border border-red-700/35 bg-white text-red-700 hover:border-red-700 hover:bg-red-50",
};
export const look = (kind: keyof typeof LOOKS = "primary") =>
  `flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-center font-semibold transition [&>svg]:shrink-0 disabled:opacity-45 disabled:shadow-none ${LOOKS[kind]}`;

export function Button({ kind, busy, children, ...props }: React.ComponentProps<"button"> & { kind?: keyof typeof LOOKS; busy?: boolean }) {
  return (
    <button type="button" {...props} disabled={props.disabled || busy} className={look(kind)}>
      {busy && <Loader2 aria-hidden className="size-5 animate-spin" />}
      {children}
    </button>
  );
}

/** One column of forms or text, centred on wide screens. */
export const NARROW = "mx-auto w-full max-w-2xl space-y-5";

export const Title = ({ children }: { children: React.ReactNode }) => (
  <h1 className="text-3xl leading-tight break-words md:text-4xl">{children}</h1>
);

export const Panel = ({ title, children }: { title?: string; children: React.ReactNode }) => (
  <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-card">
    {title && <h2 className="text-xl leading-snug">{title}</h2>}
    {children}
  </section>
);

export function Note({ warn, children }: { warn?: boolean; children: React.ReactNode }) {
  const Icon = warn ? TriangleAlert : Info;
  return (
    <div role={warn ? "alert" : "status"} className={`flex gap-3 rounded-xl border p-4 ${warn ? "border-honey/60 bg-honey/15" : "border-palm/15 bg-palm/7"}`}>
      <Icon aria-hidden className={`mt-0.5 size-5 shrink-0 ${warn ? "text-clay" : "text-palm"}`} />
      <div className="min-w-0">{children}</div>
    </div>
  );
}

export const inputLook =
  "field min-h-12 w-full rounded-xl border border-[#a8968a] bg-white px-3.5 py-2.5 transition hover:border-clay file:me-3 file:rounded-lg file:border-0 file:bg-sand file:px-3 file:py-1 file:font-semibold file:text-clay";

/** Label, optional hint and error around one input. `error` is a translation key. */
export function Field(props: { label: string; hint?: string; error?: string | false; optional?: boolean; children: React.ReactNode }) {
  const { t } = useTranslation();
  return (
    <label className="block" data-invalid={props.error ? "" : undefined}>
      <span className="mb-1.5 block font-semibold">
        {props.label} {props.optional && <span className="font-normal text-soft">({t("ui.optional")})</span>}
      </span>
      {props.children}
      {props.error && <span role="alert" className="mt-1 block text-red-700">{t(props.error)}</span>}
      {props.hint && <span className="mt-1 block text-sm text-soft">{props.hint}</span>}
    </label>
  );
}

export function Tick({ checked, onChange, error, children }: { checked: boolean; onChange: (v: boolean) => void; error?: boolean; children: React.ReactNode }) {
  return (
    <label data-invalid={error ? "" : undefined} className={`flex gap-3 ${error ? "text-red-700" : ""}`}>
      <input type="checkbox" className="mt-0.5 size-6 shrink-0 accent-clay" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

/** Harvest date of something that can only be reserved for now. */
export function ReadyOn({ date }: { date: string | null }) {
  const { t } = useTranslation();
  return date && <p className="text-sm font-semibold text-palm">{t("card.ready", { date: day(date) })}</p>;
}

/** Number tiles. */
export function Figures({ of, show }: { of: Results; show: (keyof Results)[] }) {
  const { t } = useTranslation();
  const text = (k: keyof Results) => {
    if (k === "repeat_income") return money(of[k]);
    if (k === "would_order_again") return t("orders.x_of_y", { x: number(of[k]), y: number(of.answers) });
    return number(of[k]);
  };
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-card sm:grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))]">
      {show.map((k) => (
        <div key={k} className="bg-white p-4 max-sm:last:odd:col-span-2">
          <p className="font-display text-3xl leading-snug text-clay">{text(k)}</p>
          <p className="text-sm leading-snug text-soft">{t(`orders.${k}`)}</p>
        </div>
      ))}
    </div>
  );
}

/** Choose products and quantities. */
export type Basket = Record<number, number>;
export const toItems = (b: Basket): Item[] =>
  Object.entries(b).flatMap(([id, qty]) => (qty > 0 ? [{ product_id: Number(id), qty }] : []));

export function BasketPicker({ products, value, onChange }: { products: Product[]; value: Basket; onChange: (b: Basket) => void }) {
  const { t } = useTranslation();
  const step = "grid size-10 place-items-center rounded-full border border-clay/40 text-clay transition hover:bg-sand disabled:opacity-30";
  return (
    <ul className="divide-y divide-line">
      {products.map((p) => {
        const qty = value[p.id] ?? 0;
        const set = (n: number) => onChange({ ...value, [p.id]: n });
        return (
          <li key={p.id} className="flex items-center gap-2.5 py-3">
            {p.has_photo && <img src={photoUrl(p.id)} alt="" className="size-14 rounded-xl object-cover" />}
            <div className="min-w-0 flex-1">
              <p className="font-semibold break-words">{p.name}</p>
              <p className="flex flex-wrap gap-x-2 text-sm"><span className="font-semibold">{money(p.price)}</span><bdi className="text-soft">{p.unit}</bdi></p>
              <ReadyOn date={p.ready_on} />
            </div>
            <button type="button" className={step} onClick={() => set(qty - 1)} disabled={!qty} aria-label={t("ui.less", { name: p.name })}>
              <Minus className="size-5" />
            </button>
            <span className="w-6 text-center font-bold" aria-live="polite">{qty}</span>
            <button type="button" className={step} onClick={() => set(qty + 1)} disabled={qty >= 99} aria-label={t("ui.more", { name: p.name })}>
              <Plus className="size-5" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export const orderLines = (items: { name: string; qty: number }[]) => items.map((i) => `${i.qty} × ${i.name}`).join("\n");

export function errorText(e: unknown, t: TFunction): string {
  const status = e instanceof ApiError ? e.status : -1;
  if (status === 0) return t("errors.offline");
  if (status === 403) return t("errors.demo");
  if (status === 404) return t("errors.not_found");
  if (status === 429) return t("errors.busy");
  return t(status >= 500 ? "errors.server" : "errors.check");
}

/** Run an action with a busy flag and a readable error. */
export function useAction() {
  const { t } = useTranslation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = async (action: () => Promise<unknown>, messages: Record<number, string> = {}) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError((e instanceof ApiError && messages[e.status]) || errorText(e, t));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}

export function useLoad<T>(load: () => Promise<T>, key: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const reload = useCallback(async () => {
    setError(null);
    try {
      setData(await load());
    } catch (e) {
      setError(e);
    }
  }, [key]);
  useEffect(() => {
    setData(null);
    reload();
  }, [reload]);
  return { data, error, reload };
}

export function LoadState({ error, reload }: { error: unknown; reload: () => void }) {
  const { t } = useTranslation();
  if (!error)
    return (
      <p className="flex items-center justify-center gap-2 p-10 text-soft">
        <Loader2 aria-hidden className="size-6 animate-spin" />
        {t("ui.loading")}
      </p>
    );
  return (
    <div className="space-y-3">
      <Note warn>{errorText(error, t)}</Note>
      <Button kind="secondary" onClick={reload}>{t("ui.retry")}</Button>
    </div>
  );
}

/** Two-step delete, so nothing is lost by one wrong tap. */
export function DeleteButton({ label, question, busy, onDelete }: { label: string; question: string; busy?: boolean; onDelete: () => void }) {
  const { t } = useTranslation();
  const [asking, setAsking] = useState(false);
  if (!asking) return <Button kind="danger" onClick={() => setAsking(true)}>{label}</Button>;
  return (
    <div className="space-y-3 rounded-xl bg-red-50 p-4">
      <p>{question}</p>
      <div className="grid grid-cols-2 gap-2">
        <Button kind="danger" busy={busy} onClick={onDelete}>{t("ui.yes_delete")}</Button>
        <Button kind="secondary" onClick={() => setAsking(false)}>{t("ui.cancel")}</Button>
      </div>
    </div>
  );
}

/** Scroll to the first field with a problem once the errors are on screen. */
export const showFirstError = () =>
  setTimeout(() => document.querySelector("[data-invalid]")?.scrollIntoView({ block: "center" }));

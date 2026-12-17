import { Download } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { api, type TeamShop } from "../api";
import { money, number } from "../i18n";
import { saveCsv } from "../lib";
import { Button, Field, Note, Panel, inputLook, useAction } from "../ui";

const SUMS = ["scans", "customers", "repeat_orders", "repeat_income", "after_message"] as const;

/** Our team approves shops here and reads the results. */
export default function Team() {
  const { t } = useTranslation();
  const { busy, error, run } = useAction();
  const [password, setPassword] = useState("");
  const [shops, setShops] = useState<TeamShop[] | null>(null);
  const load = () => run(async () => setShops(await api.teamShops(password)), { 401: t("team.wrong"), 503: t("team.off") });

  if (!shops)
    return (
      <form onSubmit={(e) => { e.preventDefault(); load(); }} className="space-y-4">
        <h1 className="text-2xl font-bold text-clay">{t("team.title")}</h1>
        <Field label={t("team.password")}>
          <input type="password" className={inputLook} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <Note warn>{error}</Note>}
        <Button type="submit" busy={busy} disabled={!password}>{t("team.enter")}</Button>
      </form>
    );

  return (
    <>
      <h1 className="text-2xl font-bold text-clay">{t("team.title")}</h1>
      <div className="grid grid-cols-2 gap-3">
        {SUMS.map((k) => {
          const sum = shops.reduce((n, s) => n + s[k], 0);
          return (
            <div key={k} className="rounded-xl border border-line bg-white p-3">
              <p className="text-2xl font-bold text-clay">{k === "repeat_income" ? money(sum) : number(sum)}</p>
              <p className="text-sm">{t(`orders.${k}`)}</p>
            </div>
          );
        })}
      </div>
      <Button
        kind="secondary"
        onClick={() => saveCsv(
          [["shop", "town", "category", "joined", "link_visits", "scans", "customers", "repeat_orders", "repeat_income_aed", "orders_after_message"],
            ...shops.map((s) => [`Shop ${s.id}`, s.town, s.category, s.joined_on, s.link_visits, s.scans, s.customers, s.repeat_orders, s.repeat_income / 100, s.after_message])],
          "results.csv",
        )}
      >
        <Download aria-hidden className="size-5" />
        {t("team.download")}
      </Button>
      {error && <Note warn>{error}</Note>}
      {shops.length === 0 && <p>{t("team.none")}</p>}
      {shops.map((s) => (
        <Panel key={s.id}>
          <Link to={`/s/${s.slug}`} className="font-bold break-words underline">{s.name}</Link>
          <p className="text-sm text-soft">
            {t(`towns.${s.town}`)} · {t("details.licence")}: {s.licence || t("shop.no_licence")} · {t(`team.${s.status}`)}
          </p>
          <p className="text-sm">{t("team.summary", { scans: s.scans, customers: s.customers, orders: s.repeat_orders })}</p>
          <div className="grid grid-cols-2 gap-2">
            {(["listed", "blocked"] as const).map((status) => {
              const next = s.status === status ? "new" : status;
              return (
                <Button
                  key={status}
                  kind={status === "listed" ? "secondary" : "danger"}
                  busy={busy}
                  disabled={next === "listed" && !s.licence}
                  onClick={() => run(async () => {
                    await api.setShop(password, s.id, next);
                    setShops(await api.teamShops(password));
                  })}
                >
                  {t(s.status === status ? `team.undo_${status}` : `team.do_${status}`)}
                </Button>
              );
            })}
          </div>
        </Panel>
      ))}
    </>
  );
}

import { Download } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { api, type Results, type TeamShop } from "../api";
import { saveCsv } from "../lib";
import { Button, Field, Figures, Note, Panel, Title, inputLook, useAction } from "../ui";
import TeamEvents from "./TeamEvents";

const SUMS: (keyof Results)[] = ["scans", "customers", "repeat_orders", "repeat_income", "after_message", "would_order_again"];

/** Our team approves shops here and reads the results. */
export default function Team() {
  const { t } = useTranslation();
  const { busy, error, run } = useAction();
  const [password, setPassword] = useState("");
  const [shops, setShops] = useState<TeamShop[] | null>(null);
  const load = () => run(async () => setShops(await api.teamShops(password)), { 401: t("team.wrong"), 503: t("team.off") });

  if (!shops)
    return (
      <form onSubmit={(e) => { e.preventDefault(); load(); }} className="mx-auto w-full max-w-md space-y-5">
        <Title>{t("team.title")}</Title>
        <Field label={t("team.password")}>
          <input type="password" className={inputLook} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {error && <Note warn>{error}</Note>}
        <Button type="submit" busy={busy} disabled={!password}>{t("team.enter")}</Button>
      </form>
    );

  const sum = (k: keyof Results) => shops.reduce((n, s) => n + s[k], 0);
  const sums = Object.fromEntries([...SUMS, "answers" as const].map((k) => [k, sum(k)])) as unknown as Results;
  const answers = shops.flatMap((s) => s.feedback.map((f) => [`Shop ${s.id}`, f.again ? "yes" : "no", f.comment]));

  return (
    <>
      <Title>{t("team.title")}</Title>
      <Figures of={sums} show={SUMS} />
      <Button
        kind="secondary"
        onClick={() => saveCsv(
          [["shop", "town", "category", "joined", "link_visits", "scans", "customers", "repeat_orders", "repeat_income_aed", "orders_after_message", "feedback_answers", "would_order_again"],
            ...shops.map((s) => [`Shop ${s.id}`, s.town, s.category, s.joined_on, s.link_visits, s.scans, s.customers, s.repeat_orders, s.repeat_income / 100, s.after_message, s.answers, s.would_order_again])],
          "results.csv",
        )}
      >
        <Download aria-hidden className="size-5" />
        {t("team.download")}
      </Button>
      {answers.length > 0 && (
        <>
          <Button kind="secondary" onClick={() => saveCsv([["shop", "would_order_again", "comment"], ...answers], "feedback.csv")}>
            <Download aria-hidden className="size-5" />
            {t("team.download_feedback")}
          </Button>
          <p className="text-sm text-soft">{t("team.feedback_hint")}</p>
        </>
      )}
      {error && <Note warn>{error}</Note>}
      {shops.length === 0 && <p>{t("team.none")}</p>}
      <div className="grid items-start gap-5 md:grid-cols-2">
        {shops.map((s) => (
          <Panel key={s.id}>
            <Link to={`/s/${s.slug}`} className="font-display text-xl break-words underline decoration-clay/40 underline-offset-4">{s.name}</Link>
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
      </div>
      <TeamEvents password={password} />
    </>
  );
}

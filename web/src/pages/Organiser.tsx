import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import QrPoster from "../QrPoster";
import ShopList from "../ShopList";
import { api } from "../api";
import { Figures, LoadState, Note, useLoad } from "../ui";
import { EventTitle } from "./Event";

/** The festival organiser's private page: totals and the code to print. */
export default function Organiser() {
  const { token = "" } = useParams();
  const { t } = useTranslation();
  const { data: event, error, reload } = useLoad(() => api.myEvent(token), token);
  if (!event) return <LoadState error={error} reload={reload} />;
  return (
    <>
      <EventTitle event={event} />
      <Note>{t("event.private")}</Note>
      <Figures of={event.results} show={["scans", "customers", "repeat_orders", "repeat_income", "would_order_again"]} />
      <p className="text-sm text-soft">{t("event.counting")}</p>
      <h2 className="text-2xl">{t("event.poster_title")}</h2>
      <div className="mx-auto w-full max-w-sm space-y-3">
        <QrPoster name={event.name} path={`/e/${event.slug}`} text="event.poster" />
      </div>
      <h2 className="text-2xl">{t("event.stalls", { n: event.shops.length })}</h2>
      <p>{t("event.how_to_join")}</p>
      <ShopList shops={event.shops} />
    </>
  );
}

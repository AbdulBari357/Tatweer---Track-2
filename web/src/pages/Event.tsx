import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useParams } from "react-router-dom";
import ShopList from "../ShopList";
import { api, type Festival } from "../api";
import { day } from "../i18n";
import { countVisit } from "../lib";
import { LoadState, useLoad } from "../ui";

export function EventTitle({ event }: { event: Festival }) {
  const { t } = useTranslation();
  return (
    <div>
      <h1 className="text-3xl leading-tight font-bold break-words text-clay">{event.name}</h1>
      <p className="text-soft">{t(`towns.${event.town}`)} · {day(event.starts_on)} - {day(event.ends_on)}</p>
    </div>
  );
}

/** One code for a whole festival: every stall taking part. */
export default function Event() {
  const { slug = "" } = useParams();
  const { t } = useTranslation();
  const { data: event, error, reload } = useLoad(() => api.event(slug), slug);
  const found = event !== null;
  useEffect(() => {
    if (found) countVisit(`event:${slug}`, () => api.visitEvent(slug));
  }, [found, slug]);
  if (!event) return <LoadState error={error} reload={reload} />;
  return (
    <>
      <EventTitle event={event} />
      <p className="text-lg">{t(event.shops.length ? "event.intro" : "event.no_stalls")}</p>
      <ShopList shops={event.shops} />
    </>
  );
}

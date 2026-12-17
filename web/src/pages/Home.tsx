import { IdCard, Store, Tent } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { STEPS } from "../art/art";
import dunes from "../art/dunes.svg";
import ShopList from "../ShopList";
import { TOWNS, api } from "../api";
import { myLinks } from "../lib";
import { Button, LoadState, Note, look, useLoad } from "../ui";

/** Producers across Al Dhafra, so visitors find more than the stall they stopped at. */
export default function Home({ notFound = false }) {
  const { t } = useTranslation();
  const { data, error, reload } = useLoad(api.shops, "shops");
  const { data: events } = useLoad(api.events, "events");
  const [town, setTown] = useState("");
  const mine = myLinks();
  const towns = TOWNS.filter((x) => data?.some((s) => s.town === x));
  const shown = data?.filter((s) => !town || s.town === town);

  return (
    <>
      {notFound && <Note warn>{t("errors.not_found")}</Note>}
      <section className="full page relative -mt-6 overflow-hidden bg-dusk text-white md:-mt-9">
        <img src={dunes} alt="" className="full absolute bottom-0 h-80 w-full object-cover object-[88%_100%] sm:h-full rtl:-scale-x-100" />
        <div className="relative max-w-xl space-y-5 pt-10 pb-60 sm:pb-56 md:pt-16 lg:pb-48">
          <h1 className="text-4xl leading-[1.15] sm:text-5xl rtl:leading-[1.35]">{t("home.title")}</h1>
          <p className="text-lg text-white/90">{t("home.intro")}</p>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(17rem,1fr))]">
        {Object.entries(mine.cards).map(([slug, c]) => (
          <Link key={slug} to={`/c/${c.token}`} className={look()}>
            <IdCard aria-hidden className="size-5" />
            {t("home.my_card", { name: c.name })}
          </Link>
        ))}
        {events?.map((e) => (
          <Link key={e.slug} to={`/e/${e.slug}`} className={look("secondary")}>
            <Tent aria-hidden className="size-5" />
            {e.name}
          </Link>
        ))}
        <Link to={mine.shop ? `/m/${mine.shop}` : "/open"} className={look("secondary")}>
          <Store aria-hidden className="size-5" />
          {t(mine.shop ? "home.my_shop" : "home.open")}
        </Link>
      </div>

      <ol className="grid gap-5 py-4 sm:grid-cols-3 md:py-8">
        {STEPS.map((art, i) => (
          <li key={i} className="flex items-center gap-4 sm:flex-col sm:items-start">
            {art}
            <div>
              <h2 className="text-xl">{t(`home.step_${i + 1 as 1 | 2 | 3}`)}</h2>
              <p className="text-soft">{t(`home.step_${i + 1 as 1 | 2 | 3}_text`)}</p>
            </div>
          </li>
        ))}
      </ol>

      <h2 className="text-2xl md:text-3xl">{t("home.producers")}</h2>
      {towns.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {["", ...towns].map((x) => (
            <button
              key={x}
              type="button"
              aria-pressed={town === x}
              onClick={() => setTown(x)}
              className={`min-h-11 rounded-full border px-5 transition ${town === x ? "border-clay bg-clay text-white" : "border-line bg-white hover:border-clay/50"}`}
            >
              {x ? t(`towns.${x}`) : t("home.all")}
            </button>
          ))}
        </div>
      )}
      {!shown && <LoadState error={error} reload={reload} />}
      {shown && <ShopList shops={shown} />}
      {error !== null && data && <Button kind="secondary" onClick={reload}>{t("ui.retry")}</Button>}
    </>
  );
}

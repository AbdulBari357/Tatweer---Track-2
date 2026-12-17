import { IdCard, MapPin, Store } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { TOWNS, api, photoUrl } from "../api";
import { myLinks } from "../lib";
import { Button, LoadState, Note, look, useLoad } from "../ui";

/** Producers across Al Dhafra, so visitors find more than the stall they stopped at. */
export default function Home({ notFound = false }) {
  const { t } = useTranslation();
  const { data, error, reload } = useLoad(api.shops, "shops");
  const [town, setTown] = useState("");
  const mine = myLinks();
  const towns = TOWNS.filter((x) => data?.some((s) => s.town === x));
  const shown = data?.filter((s) => !town || s.town === town);

  return (
    <>
      {notFound && <Note warn>{t("errors.not_found")}</Note>}
      <h1 className="pt-2 text-3xl leading-tight font-bold text-clay">{t("home.title")}</h1>
      <p className="text-lg">{t("home.intro")}</p>

      {Object.entries(mine.cards).map(([slug, c]) => (
        <Link key={slug} to={`/c/${c.token}`} className={look()}>
          <IdCard aria-hidden className="size-5" />
          {t("home.my_card", { name: c.name })}
        </Link>
      ))}
      <Link to={mine.shop ? `/m/${mine.shop}` : "/open"} className={look("secondary")}>
        <Store aria-hidden className="size-5" />
        {t(mine.shop ? "home.my_shop" : "home.open")}
      </Link>

      <h2 className="pt-2 text-xl font-bold">{t("home.producers")}</h2>
      {towns.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {["", ...towns].map((x) => (
            <button
              key={x}
              type="button"
              aria-pressed={town === x}
              onClick={() => setTown(x)}
              className={`rounded-full border px-4 py-2 ${town === x ? "border-clay bg-clay text-white" : "border-line bg-white"}`}
            >
              {x ? t(`towns.${x}`) : t("home.all")}
            </button>
          ))}
        </div>
      )}
      {!shown && <LoadState error={error} reload={reload} />}
      <div className="grid gap-3 sm:grid-cols-2">
        {shown?.map((s) => (
          <Link key={s.slug} to={`/s/${s.slug}`} className="overflow-hidden rounded-xl border border-line bg-white">
            {s.photo && <img src={photoUrl(s.photo)} alt="" className="h-36 w-full object-cover" />}
            <div className="p-4">
              <p className="text-lg font-bold break-words">{s.name}</p>
              <p className="flex items-center gap-1 text-soft">
                <MapPin aria-hidden className="size-4" />
                {t(`towns.${s.town}`)} · {t(`categories.${s.category}`)}
              </p>
            </div>
          </Link>
        ))}
      </div>
      {error !== null && data && <Button kind="secondary" onClick={reload}>{t("ui.retry")}</Button>}
    </>
  );
}

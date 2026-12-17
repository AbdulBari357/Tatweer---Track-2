import { Contact, IdCard, MapPin, MessageCircle, Tag } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, type PublicShop } from "../api";
import { Cover } from "../art/art";
import { money } from "../i18n";
import { countVisit, myLinks, saveFile, setLinks, whatsapp } from "../lib";
import { LoadState, Note, Panel, ReadyOn, Title, look, useLoad } from "../ui";
import JoinForm from "./JoinForm";

function saveContact(shop: PublicShop) {
  const clean = (s: string) => s.replace(/[\\;,]/g, "\\$&");
  const card = ["BEGIN:VCARD", "VERSION:3.0", `N:;${clean(shop.name)};;;`, `FN:${clean(shop.name)}`,
    `TEL;TYPE=CELL:+${shop.phone}`, `URL:${location.origin}/s/${shop.slug}`, "END:VCARD"];
  saveFile(card.join("\r\n"), `${shop.slug}.vcf`, "text/vcard");
}

export default function Shop() {
  const { slug = "" } = useParams();
  const { t } = useTranslation();
  const go = useNavigate();
  const { data: shop, error, reload } = useLoad(() => api.shop(slug), slug);
  const found = shop !== null;
  useEffect(() => {
    const source = new URLSearchParams(location.search).get("from") === "qr" ? "qr" : "link";
    if (found) countVisit(slug, () => api.visit(slug, source));
  }, [found, slug]);
  if (!shop) return <LoadState error={error} reload={reload} />;

  const card = myLinks().cards[slug];
  const where = [shop.place, t(`towns.${shop.town}`)].filter(Boolean).join(", ");

  return (
    <>
      {shop.demo && <Note>{t("shop.demo")}</Note>}
      <div className="overflow-hidden rounded-3xl shadow-card">
        <Cover photo={shop.products.find((p) => p.has_photo)?.id} of={shop.category} className="h-48 md:h-60" />
        <div aria-hidden className="sadu" />
      </div>
      <div className="grid items-start gap-x-10 gap-y-6 lg:grid-cols-[minmax(0,1fr)_25rem] lg:grid-rows-[auto_1fr]">
        <div className="space-y-4">
          <div>
            <p className="text-clay">{t(`categories.${shop.category}`)}</p>
            <Title>{shop.name}</Title>
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${where}, Abu Dhabi, UAE`)}`}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 text-soft underline underline-offset-4 hover:text-clay"
            >
              <MapPin aria-hidden className="size-4 text-clay" />
              <bdi>{shop.place}</bdi> {t(`towns.${shop.town}`)}
            </a>
          </div>
          {shop.story && <p dir="auto" className="text-lg break-words whitespace-pre-line">{shop.story}</p>}
          {shop.offer && (
            <p className="flex items-center gap-3 rounded-xl border border-dashed border-honey bg-honey/15 p-4 font-semibold">
              <Tag aria-hidden className="size-5 shrink-0" />
              <bdi>{shop.offer}</bdi>
            </p>
          )}
        </div>
        <div className="lg:sticky lg:top-6 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          {card ? (
            <Link to={`/c/${card.token}`} className={look()}>
              <IdCard aria-hidden className="size-5" />
              {t("shop.open_card")}
            </Link>
          ) : (
            <Panel title={t("shop.join_title")}>
              <p>{t("shop.join_intro")}</p>
              <JoinForm
                shopName={shop.name}
                products={shop.products}
                onJoin={async (body) => {
                  const { token } = await api.join(slug, body);
                  setLinks((l) => (l.cards[slug] = { token, name: shop.name }));
                  go(`/c/${token}?new`);
                }}
              />
            </Panel>
          )}
        </div>
        <div className="space-y-5">
          {shop.products.length > 0 && <h2 className="text-2xl">{t("shop.products")}</h2>}
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {shop.products.map((p) => (
              <div key={p.id} className="overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                <Cover photo={p.has_photo ? p.id : null} of={p.kind === "experience" ? "experiences" : "product"} className="h-32 sm:h-40" />
                <div className="p-4">
                  <p className="font-semibold break-words">{p.name}</p>
                  {p.unit && <p dir="auto" className="text-sm text-soft">{p.unit}</p>}
                  <p className="mt-1 font-display text-xl text-clay">{money(p.price)}</p>
                  <ReadyOn date={p.ready_on} />
                </div>
              </div>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <a href={whatsapp(shop.phone, t("shop.hello", { shop: shop.name }))} target="_blank" rel="noreferrer" className={look("whatsapp")}>
              <MessageCircle aria-hidden className="size-5" />
              {t("shop.chat")}
            </a>
            {!shop.demo && (
              <button type="button" onClick={() => saveContact(shop)} className={look("secondary")}>
                <Contact aria-hidden className="size-5" />
                {t("shop.save_contact")}
              </button>
            )}
          </div>

          <Panel title={t("shop.seller")}>
            <dl className="space-y-2">
              <div><dt className="text-sm text-soft">{t("shop.sold_by")}</dt><dd>{shop.owner}</dd></div>
              <div><dt className="text-sm text-soft">{t("details.licence")}</dt><dd>{shop.licence || t("shop.no_licence")}</dd></div>
              <div><dt className="text-sm text-soft">{t("details.returns")}</dt><dd dir="auto" className="break-words whitespace-pre-line">{shop.returns}</dd></div>
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}

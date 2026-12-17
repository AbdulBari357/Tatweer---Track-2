import { Contact, IdCard, MapPin, MessageCircle, Tag } from "lucide-react";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, photoUrl, type PublicShop } from "../api";
import { money } from "../i18n";
import { myLinks, saveFile, setLinks, whatsapp } from "../lib";
import { LoadState, Note, Panel, look, useLoad } from "../ui";
import JoinForm from "./JoinForm";

/** Count one visit per browser session, and tell a stall QR scan from a shared link. */
function countVisit(slug: string) {
  const key = `visited:${slug}`;
  if (sessionStorage.getItem(key)) return;
  sessionStorage.setItem(key, "1");
  const fromQr = new URLSearchParams(location.search).get("from") === "qr";
  api.visit(slug, fromQr ? "qr" : "link").catch(() => sessionStorage.removeItem(key));
}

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
    if (found) countVisit(slug);
  }, [found, slug]);
  if (!shop) return <LoadState error={error} reload={reload} />;

  const card = myLinks().cards[slug];
  const where = [shop.place, t(`towns.${shop.town}`)].filter(Boolean).join(", ");

  return (
    <>
      {shop.demo && <Note>{t("shop.demo")}</Note>}
      <div>
        <p className="text-soft">{t(`categories.${shop.category}`)}</p>
        <h1 className="text-3xl leading-tight font-bold break-words text-clay">{shop.name}</h1>
        <a
          href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${where}, Abu Dhabi, UAE`)}`}
          target="_blank"
          rel="noreferrer"
          className="mt-1 inline-flex items-center gap-1 underline"
        >
          <MapPin aria-hidden className="size-4" />
          <bdi>{shop.place}</bdi> {t(`towns.${shop.town}`)}
        </a>
      </div>
      {shop.story && <p dir="auto" className="text-lg break-words whitespace-pre-line">{shop.story}</p>}
      {shop.offer && (
        <p className="flex items-center gap-2 rounded-lg bg-amber-100 p-3 font-semibold">
          <Tag aria-hidden className="size-5 shrink-0" />
          <bdi>{shop.offer}</bdi>
        </p>
      )}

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

      {shop.products.length > 0 && <h2 className="text-xl font-bold">{t("shop.products")}</h2>}
      <div className="grid grid-cols-2 gap-3">
        {shop.products.map((p) => (
          <div key={p.id} className="overflow-hidden rounded-xl border border-line bg-white">
            {p.has_photo && <img src={photoUrl(p.id)} alt={p.name} loading="lazy" className="h-32 w-full object-cover" />}
            <div className="p-3">
              <p className="font-semibold break-words">{p.name}</p>
              {p.unit && <p dir="auto" className="text-sm text-soft">{p.unit}</p>}
              <p className="font-bold text-clay">{money(p.price)}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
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
    </>
  );
}

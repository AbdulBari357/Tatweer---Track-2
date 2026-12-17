import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { ListedShop } from "./api";
import { Cover } from "./art/art";

export default function ShopList({ shops }: { shops: ListedShop[] }) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {shops.map((s) => (
        <Link key={s.slug} to={`/s/${s.slug}`} className="overflow-hidden rounded-2xl border border-line bg-white shadow-card transition hover:border-clay/50">
          <Cover photo={s.photo} of={s.category} className="h-44" />
          <div className="space-y-1 p-5">
            <p className="text-sm text-soft">{t(`categories.${s.category}`)}</p>
            <p className="font-display text-xl leading-snug break-words">{s.name}</p>
            <p className="flex items-center gap-1.5 text-sm text-soft">
              <MapPin aria-hidden className="size-4 text-clay" />
              {t(`towns.${s.town}`)}
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
}

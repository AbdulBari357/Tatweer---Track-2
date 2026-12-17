import { MapPin } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { photoUrl, type ListedShop } from "./api";

export default function ShopList({ shops }: { shops: ListedShop[] }) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {shops.map((s) => (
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
  );
}

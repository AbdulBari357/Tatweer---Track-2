import { Package, QrCode, ShoppingBag, Store, Users } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { NavLink, Outlet, useOutletContext, useParams } from "react-router-dom";
import { ApiError, api, type MyShop, type Product } from "../../api";
import { addCustomer, offlineShop, saveOfflineShop, sendWaiting, setLinks, waiting } from "../../lib";
import { LoadState, Note, Panel, useLoad } from "../../ui";
import JoinForm from "../JoinForm";

const TABS = [
  ["", "orders", ShoppingBag],
  ["/customers", "customers", Users],
  ["/products", "products", Package],
  ["/qr", "qr", QrCode],
  ["/details", "details", Store],
] as const;

export interface ManageContext {
  token: string;
  data: MyShop;
  reload: () => Promise<void>;
}
export const useManage = () => useOutletContext<ManageContext>();

/** The producer's private area. */
export default function Manage() {
  const { token = "" } = useParams();
  const { t } = useTranslation();
  const { data, error, reload } = useLoad(() => api.mine(token), token);
  const [refused, setRefused] = useState<string[]>([]);

  const sync = useCallback(async () => {
    if (waiting(token).length) setRefused(await sendWaiting(token));
    await reload();
  }, [token, reload]);

  useEffect(() => {
    if (waiting(token).length) sync();
    window.addEventListener("online", sync);
    return () => window.removeEventListener("online", sync);
  }, [token, sync]);

  useEffect(() => {
    if (!data) return;
    saveOfflineShop(token, data);
    if (!data.shop.demo) setLinks((l) => (l.shop = token));
  }, [token, data]);

  const offline = offlineShop(token);
  if (!data && offline && error instanceof ApiError && error.status === 0)
    return <OfflineAdd token={token} name={offline.name} products={offline.products} retry={sync} />;
  if (!data) return <LoadState error={error} reload={reload} />;

  const fresh = data.orders.filter((o) => o.status === "new").length;
  return (
    <>
      <h1 className="text-2xl font-bold break-words text-clay">{data.shop.name}</h1>
      {data.shop.demo && <Note>{t("manage.demo")}</Note>}
      {data.shop.status === "blocked" && <Note warn>{t("manage.blocked")}</Note>}
      {refused.length > 0 && <Note warn>{t("manage.refused", { names: refused.join(", ") })}</Note>}
      <nav className="grid grid-cols-5 gap-1 rounded-xl border border-line bg-white p-1">
        {TABS.map(([path, key, Icon]) => (
          <NavLink
            key={key}
            end
            to={`/m/${token}${path}`}
            className={({ isActive }) =>
              `relative flex flex-col items-center gap-1 rounded-lg py-2 text-center text-xs ${isActive ? "bg-clay text-white" : "text-soft"}`
            }
          >
            <Icon aria-hidden className="size-6" />
            {t(`manage.${key}`)}
            {key === "orders" && fresh > 0 && (
              <span className="absolute end-2 top-1 grid size-5 place-items-center rounded-full bg-palm text-xs font-bold text-white">{fresh}</span>
            )}
          </NavLink>
        ))}
      </nav>
      <Outlet context={{ token, data, reload } satisfies ManageContext} />
    </>
  );
}

/** With no signal, the producer can still add customers. They are sent later. */
function OfflineAdd({ token, name, products, retry }: { token: string; name: string; products: Product[]; retry: () => void }) {
  const { t } = useTranslation();
  const [count, setCount] = useState(waiting(token).length);
  return (
    <>
      <h1 className="text-2xl font-bold break-words text-clay">{name}</h1>
      <Note warn>
        {t("manage.offline")}{" "}
        <button type="button" onClick={retry} className="font-semibold underline">{t("ui.retry")}</button>
      </Note>
      {count > 0 && <Note>{t("manage.waiting", { n: count })}</Note>}
      <Panel title={t("customers.add")}>
        <JoinForm
          key={count}
          shopName={name}
          products={products.filter((p) => p.available)}
          onJoin={async (body) => {
            if ((await addCustomer(token, body)) === "saved") retry();
            else setCount(waiting(token).length);
          }}
        />
      </Panel>
    </>
  );
}

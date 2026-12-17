import { useTranslation } from "react-i18next";
import QrPoster from "../../QrPoster";
import { useManage } from "./Manage";

export default function Poster() {
  const { t } = useTranslation();
  const { shop } = useManage().data;
  return (
    <>
      <p>{t("qr.intro")}</p>
      <QrPoster name={shop.name} path={`/s/${shop.slug}`} text="qr.poster" offer={shop.offer} />
    </>
  );
}

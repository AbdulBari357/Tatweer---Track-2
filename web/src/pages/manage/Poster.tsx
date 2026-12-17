import { Check, Copy, Printer } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import i18n from "../../i18n";
import { Button } from "../../ui";
import { useManage } from "./Manage";

/** A sign for the stall, in Arabic and English. */
export default function Poster() {
  const { t } = useTranslation();
  const { data } = useManage();
  const [copied, setCopied] = useState(false);
  const link = `${location.origin}/s/${data.shop.slug}`;

  return (
    <>
      <p>{t("qr.intro")}</p>
      <div className="poster mx-auto flex max-w-sm flex-col items-center rounded-xl border border-line bg-white pb-6 text-center">
        <div className="sadu w-full rounded-t-xl" />
        <p className="mt-5 px-4 text-2xl font-bold break-words text-clay">{data.shop.name}</p>
        {(["ar", "en"] as const).map((lang) => (
          <p key={lang} lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className="mt-2 px-4 text-xl font-semibold">
            {i18n.getFixedT(lang)("qr.poster")}
          </p>
        ))}
        <QRCodeSVG value={`${link}?from=qr`} level="M" marginSize={2} className="mt-4 h-auto w-64" />
        {data.shop.offer && <p className="mt-2 px-4 font-semibold" dir="auto">{data.shop.offer}</p>}
      </div>
      <Button onClick={() => window.print()}>
        <Printer aria-hidden className="size-5" />
        {t("qr.print")}
      </Button>
      <Button kind="secondary" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true))}>
        {copied ? <Check aria-hidden className="size-5" /> : <Copy aria-hidden className="size-5" />}
        {t(copied ? "ui.copied" : "qr.copy")}
      </Button>
    </>
  );
}

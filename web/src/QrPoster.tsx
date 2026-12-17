import { Check, Copy, Printer } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Logo } from "./art/art";
import i18n from "./i18n";
import { Button } from "./ui";

/** A sign to print, in Arabic and English. `path` is the public page it opens. */
export default function QrPoster({ name, path, text, offer }: { name: string; path: string; text: string; offer?: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const link = location.origin + path;

  return (
    <>
      <div className="poster mx-auto flex max-w-sm flex-col items-center overflow-hidden rounded-3xl border border-line bg-white pb-7 text-center shadow-card">
        <div className="grid w-full place-items-center gap-2 bg-dusk px-4 py-5 text-white">
          <Logo className="size-14" />
          <p className="font-display text-2xl leading-snug break-words">{name}</p>
        </div>
        <div className="sadu w-full" />
        {(["ar", "en"] as const).map((lang) => (
          <p key={lang} lang={lang} dir={lang === "ar" ? "rtl" : "ltr"} className="mt-3 px-4 font-display text-xl leading-snug">
            {i18n.getFixedT(lang)(text)}
          </p>
        ))}
        <QRCodeSVG value={`${link}?from=qr`} level="M" marginSize={2} className="mt-4 h-auto w-64" />
        {offer && <p className="mt-2 px-4 font-semibold" dir="auto">{offer}</p>}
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

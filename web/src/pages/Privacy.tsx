import { useTranslation } from "react-i18next";
import { Panel } from "../ui";

const SECTIONS = ["who", "what", "why", "where", "how_long", "rights", "seller"] as const;
const CONTACT = import.meta.env.VITE_PRIVACY_CONTACT as string | undefined;

export default function Privacy() {
  const { t } = useTranslation();
  return (
    <>
      <h1 className="text-2xl font-bold text-clay">{t("app.privacy")}</h1>
      {SECTIONS.map((k) => (
        <Panel key={k} title={t(`privacy.${k}_title`)}>
          <p>{t(`privacy.${k}`)}</p>
        </Panel>
      ))}
      <Panel title={t("privacy.contact_title")}>
        {CONTACT ? <a href={`mailto:${CONTACT}`} dir="ltr" className="underline">{CONTACT}</a> : <p>{t("privacy.contact")}</p>}
      </Panel>
    </>
  );
}

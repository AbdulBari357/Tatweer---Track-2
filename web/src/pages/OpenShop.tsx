import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { setLinks } from "../lib";
import { NARROW, Panel, Tick, Title } from "../ui";
import ShopForm from "./ShopForm";

export default function OpenShop() {
  const { t } = useTranslation();
  const go = useNavigate();
  const [agreed, setAgreed] = useState({ consent: false, responsible: false, consent_transfer: false });

  return (
    <div className={NARROW}>
      <Title>{t("open.title")}</Title>
      <p>{t("open.intro")}</p>
      <ShopForm
        submit={t("open.submit")}
        ready={Object.values(agreed).every(Boolean)}
        onSave={async (d) => {
          const { token } = await api.openShop({ ...d, ...agreed });
          setLinks((l) => (l.shop = token));
          go(`/m/${token}/products?new`, { replace: true });
        }}
      >
        {(tried) => (
          <Panel>
            {(["consent", "responsible", "consent_transfer"] as const).map((k) => (
              <Tick key={k} checked={agreed[k]} error={tried && !agreed[k]} onChange={(v) => setAgreed({ ...agreed, [k]: v })}>
                {t(`open.${k}`)}
              </Tick>
            ))}
            <p><Link to="/privacy" target="_blank" className="underline">{t("join.read_privacy")}</Link></p>
          </Panel>
        )}
      </ShopForm>
    </div>
  );
}

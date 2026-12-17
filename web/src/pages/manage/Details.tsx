import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { api, type ShopDetails } from "../../api";
import { day } from "../../i18n";
import { forgetShop } from "../../lib";
import { Button, DeleteButton, Note, Panel, Tick, useAction } from "../../ui";
import ShopForm from "../ShopForm";
import { useManage } from "./Manage";

export default function Details() {
  const { t } = useTranslation();
  const go = useNavigate();
  const { token, data, reload } = useManage();
  const { busy, error, run } = useAction();
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const { slug: _, status, demo, ...details } = data.shop;
  if (demo) return <Note>{t("errors.demo")}</Note>;

  return (
    <>
      <Note>{t(`details.status_${status}`)}</Note>
      <ShopForm
        start={details satisfies ShopDetails}
        submit={t("ui.save")}
        onSave={async (d) => {
          setSaved(false);
          await api.updateShop(token, d);
          await reload();
          setSaved(true);
        }}
      />
      {saved && <Note>{t("details.saved")}</Note>}

      {data.events.length > 0 && (
        <Panel title={t("event.title")}>
          <p>{t("event.join_hint")}</p>
          {data.events.map((e) => (
            <Tick
              key={e.slug}
              checked={e.joined}
              onChange={(join) => run(async () => {
                await (join ? api.joinEvent(token, e.slug) : api.leaveEvent(token, e.slug));
                await reload();
              })}
            >
              {t("event.at", { name: e.name, from: day(e.starts_on), to: day(e.ends_on) })}
            </Tick>
          ))}
        </Panel>
      )}

      <Panel title={t("details.private_link")}>
        <p>{t("details.private_hint")}</p>
        <Button kind="secondary" onClick={() => navigator.clipboard.writeText(`${location.origin}/m/${token}`).then(() => setCopied(true))}>
          {copied ? <Check aria-hidden className="size-5" /> : <Copy aria-hidden className="size-5" />}
          {t(copied ? "ui.copied" : "details.copy_private")}
        </Button>
        <Button
          kind="secondary"
          busy={busy}
          onClick={() => run(async () => {
            const { token: next } = await api.newLink(token);
            forgetShop(token);
            go(`/m/${next}/details`, { replace: true });
          })}
        >
          {t("details.new_link")}
        </Button>
        {error && <Note warn>{error}</Note>}
        <DeleteButton
          label={t("details.delete")}
          question={t("details.delete_question")}
          busy={busy}
          onDelete={() => run(async () => {
            await api.deleteShop(token);
            forgetShop(token);
            go("/", { replace: true });
          })}
        />
      </Panel>
    </>
  );
}

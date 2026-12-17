import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { TOWNS, api, type EventDetails } from "../api";
import { day } from "../i18n";
import { Button, DeleteButton, Field, LoadState, Note, Panel, inputLook, useAction, useLoad } from "../ui";

const EMPTY: EventDetails = { name: "", town: "liwa", starts_on: "", ends_on: "" };

/** Our team opens a festival and sends the organiser their private link. */
export default function TeamEvents({ password }: { password: string }) {
  const { t } = useTranslation();
  const { data: events, error: failed, reload } = useLoad(() => api.teamEvents(password), password);
  const { busy, error, run } = useAction();
  const [d, setD] = useState(EMPTY);
  const [copied, setCopied] = useState("");
  const set = (k: keyof EventDetails) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.value });
  const ready = d.name.trim() && d.starts_on && d.ends_on >= d.starts_on;

  return (
    <>
      <h2 className="pt-4 text-2xl">{t("event.title")}</h2>
      {!events && <LoadState error={failed} reload={reload} />}
      <div className="grid items-start gap-5 md:grid-cols-2">
        {events?.map((e) => (
          <Panel key={e.slug}>
            <Link to={`/e/${e.slug}`} className="font-display text-xl break-words underline decoration-clay/40 underline-offset-4">{e.name}</Link>
            <p className="text-sm text-soft">{t(`towns.${e.town}`)} · {day(e.starts_on)} - {day(e.ends_on)}</p>
            <Button kind="secondary" onClick={() => navigator.clipboard.writeText(`${location.origin}/o/${e.token}`).then(() => setCopied(e.slug))}>
              {copied === e.slug ? <Check aria-hidden className="size-5" /> : <Copy aria-hidden className="size-5" />}
              {t(copied === e.slug ? "ui.copied" : "event.copy_organiser")}
            </Button>
            <DeleteButton
              label={t("event.delete")}
              question={t("event.delete_question")}
              busy={busy}
              onDelete={() => run(async () => {
                await api.deleteEvent(password, e.slug);
                await reload();
              })}
            />
          </Panel>
        ))}
        <Panel title={t("event.add")}>
          <Field label={t("event.name")}>
            <input className={inputLook} value={d.name} maxLength={80} onChange={set("name")} />
          </Field>
          <Field label={t("details.town")}>
            <select className={inputLook} value={d.town} onChange={set("town")}>
              {TOWNS.map((c) => <option key={c} value={c}>{t(`towns.${c}`)}</option>)}
            </select>
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("event.starts")}>
              <input type="date" className={inputLook} value={d.starts_on} onChange={set("starts_on")} />
            </Field>
            <Field label={t("event.ends")}>
              <input type="date" className={inputLook} value={d.ends_on} min={d.starts_on} onChange={set("ends_on")} />
            </Field>
          </div>
          {error && <Note warn>{error}</Note>}
          <Button
            busy={busy}
            disabled={!ready}
            onClick={() => run(async () => {
              await api.addEvent(password, d);
              setD(EMPTY);
              await reload();
            })}
          >
            {t("event.add")}
          </Button>
        </Panel>
      </div>
    </>
  );
}

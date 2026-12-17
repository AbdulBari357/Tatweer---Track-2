import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import ar from "./locales/ar.json";
import en from "./locales/en.json";

export type Lang = "ar" | "en";

// The build fails if one language is missing a text the other has.
const arabic: typeof en = ar;
const english: typeof ar = en;

const stored = new URLSearchParams(location.search).get("lang") ?? localStorage.getItem("lang") ?? navigator.language;

export const currentLang = (): Lang => (i18n.language === "ar" ? "ar" : "en");

i18n.use(initReactI18next).on("languageChanged", (lang) => {
  localStorage.setItem("lang", lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
});
i18n.init({
  resources: { ar: { translation: arabic }, en: { translation: english } },
  lng: stored.startsWith("ar") ? "ar" : "en",
  interpolation: { escapeValue: false }, // React escapes text
});

// Western digits in both languages, as on UAE price tags and phones.
const locale = (lang: Lang) => (lang === "ar" ? "ar-AE-u-nu-latn" : "en-GB");

export const number = (n: number) => new Intl.NumberFormat(locale(currentLang())).format(n);

export const money = (fils: number, lang = currentLang()) =>
  new Intl.NumberFormat(locale(lang), {
    style: "currency",
    currency: "AED",
    minimumFractionDigits: fils % 100 ? 2 : 0,
  }).format(fils / 100);

export const day = (iso: string, lang = currentLang()) =>
  new Intl.DateTimeFormat(locale(lang), { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso + "T12:00"));

export default i18n;

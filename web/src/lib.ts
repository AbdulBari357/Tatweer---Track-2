import { ApiError, api, type MyShop, type NewCustomer, type Product } from "./api";

/** WhatsApp link with the message ready. Without a number, WhatsApp asks who to send it to. */
export const whatsapp = (phone: string, text: string) =>
  `https://wa.me/${/^\d+$/.test(phone) ? phone : ""}?text=${encodeURIComponent(text)}`;

/** Read a typed number: Arabic digits, "1,000" = 1000, "4,5" = 4.5. Returns null if it is not a number. */
export function parseNumber(text: string): number | null {
  const s = text
    .trim()
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/٫/g, ".")
    .replace(/[٬،]/g, ",");
  const n = Number(/^[1-9]\d{0,2}(,\d{3})+(\.\d+)?$/.test(s) ? s.replace(/,/g, "") : s.replace(",", "."));
  return s === "" || !Number.isFinite(n) ? null : n;
}

export const phoneOk = (text: string) => (text.match(/[\d٠-٩]/g) ?? []).length >= 8;

export function saveFile(text: string, name: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

/** CSV that opens correctly in Excel, with Arabic text and no names run as formulas. */
export function saveCsv(rows: (string | number)[][], name: string) {
  const cell = (v: string | number) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
  saveFile("﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n"), name, "text/csv");
}

/** Shrink a photo on the phone before upload, so it loads fast for visitors. */
export async function toSmallJpeg(file: File): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 900 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = image.width * scale;
  canvas.height = image.height * scale;
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((done, fail) => canvas.toBlob((b) => (b ? done(b) : fail(new Error("photo"))), "image/jpeg", 0.75));
}

// ---- Saved on this device ----

const load = <T>(key: string, empty: T): T => JSON.parse(localStorage.getItem(key) ?? "null") ?? empty;
const save = (key: string, value: unknown) => localStorage.setItem(key, JSON.stringify(value));

/** Count one visit per page and browser session. */
export function countVisit(page: string, send: () => Promise<unknown>) {
  const key = `visited:${page}`;
  if (sessionStorage.getItem(key)) return;
  sessionStorage.setItem(key, "1");
  send().catch(() => sessionStorage.removeItem(key));
}

/** Private links opened on this phone, so people can find them again. */
export interface Links {
  shop?: string;
  cards: Record<string, { token: string; name: string }>;
}
export const myLinks = () => load<Links>("links", { cards: {} });
export const setLinks = (change: (links: Links) => void) => {
  const links = myLinks();
  change(links);
  save("links", links);
};

export const forgetCard = (token: string) =>
  setLinks((l) => (l.cards = Object.fromEntries(Object.entries(l.cards).filter(([, c]) => c.token !== token))));

/** What the "add customer" form needs when there is no signal. Holds no customer data. */
export interface OfflineShop {
  name: string;
  products: Product[];
}
export const offlineShop = (token: string) => load<OfflineShop | null>(`offline:${token}`, null);
export const saveOfflineShop = (token: string, { shop, products }: MyShop) => save(`offline:${token}`, { name: shop.name, products });

export const waiting = (token: string) => load<NewCustomer[]>(`waiting:${token}`, []);

export async function addCustomer(token: string, body: NewCustomer): Promise<"saved" | "waiting"> {
  try {
    await api.addCustomer(token, body);
    return "saved";
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 0) throw e;
    save(`waiting:${token}`, [...waiting(token), body]);
    return "waiting";
  }
}

/** Send customers saved without signal. Returns the names the server refused. */
export async function sendWaiting(token: string): Promise<string[]> {
  const refused: string[] = [];
  for (const body of waiting(token)) {
    try {
      await api.addCustomer(token, body);
    } catch (e) {
      const status = e instanceof ApiError ? e.status : 0;
      if (status === 0 || status === 429 || status >= 500) break; // try again later
      if (status !== 409) refused.push(body.name); // 409: already a customer
    }
    save(`waiting:${token}`, waiting(token).slice(1));
  }
  return refused;
}

export function forgetShop(token: string) {
  for (const key of ["offline", "waiting"]) localStorage.removeItem(`${key}:${token}`);
  setLinks((l) => delete l.shop);
}

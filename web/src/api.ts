import type { Lang } from "./i18n";

export const TOWNS = ["liwa", "madinat_zayed", "ghayathi", "ruwais", "mirfa", "sila", "delma"] as const;
export const CATEGORIES = ["dates", "honey", "dairy", "crafts", "food", "experiences"] as const;

export interface ShopDetails {
  name: string;
  owner: string;
  phone: string;
  town: (typeof TOWNS)[number];
  category: (typeof CATEGORIES)[number];
  place: string;
  story: string;
  offer: string;
  licence: string;
  returns: string;
  lang: Lang;
}

export interface PublicShop extends Omit<ShopDetails, "lang"> {
  slug: string;
  demo: boolean;
}

/** A shop as shown in a list, with the id of a product photo. */
export interface ListedShop extends PublicShop {
  photo: number | null;
}

export interface EventDetails {
  name: string;
  town: ShopDetails["town"];
  starts_on: string;
  ends_on: string;
}

export interface Festival extends EventDetails {
  slug: string;
}

export interface ProductDetails {
  kind: "product" | "experience";
  name: string;
  unit: string;
  price: number; // fils
  lasts_days: number | null;
  available: boolean;
  ready_on: string | null; // next harvest: until then, only reservations
}

export interface Product extends ProductDetails {
  id: number;
  has_photo: boolean;
}

export interface Item {
  product_id: number;
  qty: number;
}

export interface NewCustomer {
  name: string;
  phone: string;
  lang: Lang;
  items: Item[];
  messages_ok: boolean;
  consent: boolean;
  consent_transfer: boolean;
}

export interface Order {
  id: number;
  source: "stall" | "card";
  status: "new" | "confirmed" | "done" | "cancelled";
  items: (Item & { name: string; price: number; ready_on: string | null })[];
  total: number;
  wanted_on: string | null;
  note: string;
  created_on: string;
  again: boolean | null;
  comment: string;
}

export interface Card {
  name: string;
  phone: string;
  messages_ok: boolean;
  joined_on: string;
  shop: PublicShop & { products: Product[] };
  orders: Order[];
}

export interface Results {
  scans: number;
  customers: number;
  repeat_orders: number;
  repeat_income: number;
  after_message: number;
  answers: number;
  would_order_again: number;
}

export interface Customer {
  id: number;
  token: string;
  name: string;
  phone: string;
  lang: Lang;
  messages_ok: boolean;
  joined_on: string;
  orders: number;
  spent: number;
  can_message: boolean;
  running_out: string | null;
}

export interface MyShop {
  shop: ShopDetails & { slug: string; status: "new" | "listed" | "blocked"; demo: boolean };
  results: Results;
  products: (Product & { reserved: number })[];
  events: (Festival & { joined: boolean })[];
  feedback: (Pick<Order, "id" | "again" | "comment"> & { name: string | null })[];
  customers: Customer[];
  orders: (Order & { name: string | null; phone: string | null; lang: Lang | null; repeat: boolean })[];
}

export interface TeamShop extends Results, Pick<ShopDetails, "name" | "town" | "category" | "licence"> {
  id: number;
  slug: string;
  status: MyShop["shop"]["status"];
  joined_on: string;
  link_visits: number;
  feedback: Pick<Order, "again" | "comment">[];
}

/** status 0 means the server could not be reached. */
export class ApiError extends Error {
  constructor(public status: number) {
    super(`HTTP ${status}`);
  }
}

// Long enough for a free server to wake up (about 50 seconds).
const TIMEOUT_MS = 70_000;

async function send(method: string, path: string, body?: unknown, headers?: HeadersInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch("/api" + path, {
      method,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: body && !(body instanceof Blob) ? { "Content-Type": "application/json", ...headers } : headers,
      body: body instanceof Blob ? body : body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0);
  }
  if (!res.ok) throw new ApiError(res.status);
  return res;
}

const read = async <T>(path: string, headers?: HeadersInit): Promise<T> => (await send("GET", path, undefined, headers)).json();
const create = async <T>(path: string, body?: unknown): Promise<T> => (await send("POST", path, body)).json();

export const photoUrl = (productId: number) => `/api/photos/${productId}`;

export const api = {
  shops: () => read<ListedShop[]>("/shops"),
  shop: (slug: string) => read<PublicShop & { products: Product[] }>(`/shops/${slug}`),
  openShop: (body: ShopDetails & { consent: boolean; responsible: boolean; consent_transfer: boolean }) =>
    create<{ token: string }>("/shops", body),
  visit: (slug: string, source: "qr" | "link") => send("POST", `/shops/${slug}/visits`, { source }),
  join: (slug: string, body: NewCustomer) => create<{ token: string }>(`/shops/${slug}/customers`, body),

  events: () => read<Festival[]>("/events"),
  event: (slug: string) => read<Festival & { shops: ListedShop[] }>(`/events/${slug}`),
  visitEvent: (slug: string) => send("POST", `/events/${slug}/visits`),
  myEvent: (t: string) => read<Festival & { shops: ListedShop[]; results: Results }>(`/organise/${t}`),

  card: (t: string) => read<Card>(`/cards/${t}`),
  order: (t: string, body: { items: Item[]; wanted_on: string | null; note: string }) => create<{ id: number }>(`/cards/${t}/orders`, body),
  giveFeedback: (t: string, id: number, again: boolean, comment: string) =>
    send("PUT", `/cards/${t}/orders/${id}/feedback`, { again, comment }),
  setMessages: (t: string, messages_ok: boolean) => send("PATCH", `/cards/${t}`, { messages_ok }),
  deleteCard: (t: string) => send("DELETE", `/cards/${t}`),

  mine: (t: string) => read<MyShop>(`/manage/${t}`),
  updateShop: (t: string, body: ShopDetails) => send("PUT", `/manage/${t}`, body),
  deleteShop: (t: string) => send("DELETE", `/manage/${t}`),
  newLink: (t: string) => create<{ token: string }>(`/manage/${t}/new-link`),
  joinEvent: (t: string, slug: string) => send("PUT", `/manage/${t}/events/${slug}`),
  leaveEvent: (t: string, slug: string) => send("DELETE", `/manage/${t}/events/${slug}`),
  addProduct: (t: string, body: ProductDetails) => create<{ id: number }>(`/manage/${t}/products`, body),
  updateProduct: (t: string, id: number, body: ProductDetails) => send("PUT", `/manage/${t}/products/${id}`, body),
  deleteProduct: (t: string, id: number) => send("DELETE", `/manage/${t}/products/${id}`),
  setPhoto: (t: string, id: number, photo: Blob) => send("PUT", `/manage/${t}/products/${id}/photo`, photo),
  addCustomer: (t: string, body: NewCustomer) => create<{ token: string }>(`/manage/${t}/customers`, body),
  removeCustomer: (t: string, id: number) => send("DELETE", `/manage/${t}/customers/${id}`),
  messageSent: (t: string, id: number) => send("POST", `/manage/${t}/customers/${id}/messages`),
  setOrder: (t: string, id: number, status: Order["status"]) => send("PATCH", `/manage/${t}/orders/${id}`, { status }),

  teamShops: (password: string) => read<TeamShop[]>("/team/shops", { "X-Team-Password": password }),
  setShop: (password: string, id: number, status: TeamShop["status"]) =>
    send("PATCH", `/team/shops/${id}`, { status }, { "X-Team-Password": password }),
  teamEvents: (password: string) => read<(Festival & { token: string })[]>("/team/events", { "X-Team-Password": password }),
  addEvent: (password: string, body: EventDetails) => send("POST", "/team/events", body, { "X-Team-Password": password }),
  deleteEvent: (password: string, slug: string) => send("DELETE", `/team/events/${slug}`, undefined, { "X-Team-Password": password }),
};

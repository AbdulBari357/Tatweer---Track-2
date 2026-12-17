import { Languages } from "lucide-react";
import { Component, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { useTranslation } from "react-i18next";
import { BrowserRouter, Link, Outlet, Route, Routes } from "react-router-dom";
import i18n, { currentLang } from "./i18n";
import "./index.css";
import Card from "./pages/Card";
import Event from "./pages/Event";
import Home from "./pages/Home";
import Customers from "./pages/manage/Customers";
import Details from "./pages/manage/Details";
import Manage from "./pages/manage/Manage";
import Orders from "./pages/manage/Orders";
import Poster from "./pages/manage/Poster";
import Products from "./pages/manage/Products";
import OpenShop from "./pages/OpenShop";
import Organiser from "./pages/Organiser";
import Privacy from "./pages/Privacy";
import Shop from "./pages/Shop";
import Team from "./pages/Team";
import { Button, Note } from "./ui";

function Layout() {
  const { t } = useTranslation();
  return (
    <div className="mx-auto flex min-h-screen max-w-2xl flex-col">
      <header className="flex items-center justify-between bg-clay px-4 py-2 text-white">
        <Link to="/" className="py-1 text-xl font-bold">{t("app.name")}</Link>
        <button
          type="button"
          onClick={() => i18n.changeLanguage(currentLang() === "ar" ? "en" : "ar")}
          className="flex items-center gap-2 rounded-lg px-2 py-2"
        >
          <Languages aria-hidden className="size-5" />
          {t("app.other_language")}
        </button>
      </header>
      <div aria-hidden className="sadu" />
      <main className="flex-1 space-y-4 p-4">
        <Outlet />
      </main>
      <footer className="p-4 text-center text-soft">
        <Link to="/privacy" className="underline">{t("app.privacy")}</Link>
      </footer>
    </div>
  );
}

/** Shows a message instead of a blank page if a screen crashes. */
class CrashGuard extends Component<{ children: React.ReactNode }, { crashed: boolean }> {
  state = { crashed: false };
  static getDerivedStateFromError = () => ({ crashed: true });
  render() {
    if (!this.state.crashed) return this.props.children;
    return (
      <div className="mx-auto max-w-md space-y-3 p-4">
        <Note warn>{i18n.t("errors.server")}</Note>
        <Button onClick={() => location.reload()}>{i18n.t("ui.retry")}</Button>
      </div>
    );
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CrashGuard>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home />} />
            <Route path="open" element={<OpenShop />} />
            <Route path="s/:slug" element={<Shop />} />
            <Route path="e/:slug" element={<Event />} />
            <Route path="o/:token" element={<Organiser />} />
            <Route path="c/:token" element={<Card />} />
            <Route path="m/:token" element={<Manage />}>
              <Route index element={<Orders />} />
              <Route path="customers" element={<Customers />} />
              <Route path="products" element={<Products />} />
              <Route path="qr" element={<Poster />} />
              <Route path="details" element={<Details />} />
            </Route>
            <Route path="team" element={<Team />} />
            <Route path="privacy" element={<Privacy />} />
            <Route path="*" element={<Home notFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </CrashGuard>
  </StrictMode>,
);

if (import.meta.env.PROD) navigator.serviceWorker?.register("/sw.js");

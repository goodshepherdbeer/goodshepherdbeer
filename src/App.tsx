import { lazy, Suspense } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./auth";
import { Layout } from "./components/Layout";

// ogni pagina si scarica solo quando la si apre: l'app parte più veloce sul telefono
// Dopo un aggiornamento i pezzi vecchi dell'app spariscono: se il telefono ha ancora la pagina vecchia in memoria,
// il pezzo non si trova e la pagina resta bianca. In quel caso ricarico una volta l'app aggiornata.
function reloadFresh() {
  const k = "gs-reload-at";
  if (Date.now() - Number(sessionStorage.getItem(k) ?? 0) < 30000) return false;
  sessionStorage.setItem(k, String(Date.now()));
  location.replace(location.pathname.replace(/[^/]*$/, "") + "?v=" + Date.now() + location.hash);
  return true;
}
window.addEventListener("vite:preloadError", (e) => { if (reloadFresh()) e.preventDefault(); });
const page: typeof lazy = (f) => lazy(() => f().catch((err) => { if (reloadFresh()) return new Promise(() => {}); throw err; }));
const BeerCosts = page(() => import("./pages/BeerCosts").then((m) => ({ default: m.BeerCosts })));
const Utilities = page(() => import("./pages/Utilities").then((m) => ({ default: m.Utilities })));
const Tasks = page(() => import("./pages/Tasks").then((m) => ({ default: m.Tasks })));
const Recipes = page(() => import("./pages/Recipes").then((m) => ({ default: m.Recipes })));
const RecipeDetail = page(() => import("./pages/RecipeDetail").then((m) => ({ default: m.RecipeDetail })));
const Batches = page(() => import("./pages/Batches").then((m) => ({ default: m.Batches })));
const BatchDetail = page(() => import("./pages/BatchDetail").then((m) => ({ default: m.BatchDetail })));
const PurchaseDetail = page(() => import("./pages/Purchases").then((m) => ({ default: m.PurchaseDetail })));
const MaterialsHub = page(() => import("./pages/MaterialsHub").then((m) => ({ default: m.MaterialsHub })));
const Expenses = page(() => import("./pages/Expenses").then((m) => ({ default: m.Expenses })));
const Tastings = page(() => import("./pages/Tastings").then((m) => ({ default: m.Tastings })));
const Cellar = page(() => import("./pages/Cellar").then((m) => ({ default: m.Cellar })));
const RevenuePage = page(() => import("./pages/Sales").then((m) => ({ default: m.RevenuePage })));
const Events = page(() => import("./pages/Events").then((m) => ({ default: m.Events })));
const EquipmentProjects = page(() => import("./pages/Equipment").then((m) => ({ default: m.EquipmentProjects })));
const EquipmentProject = page(() => import("./pages/Equipment").then((m) => ({ default: m.EquipmentProject })));
const EquipmentQuote = page(() => import("./pages/Equipment").then((m) => ({ default: m.EquipmentQuote })));
const Dashboard = page(() => import("./pages/Misc").then((m) => ({ default: m.Dashboard })));
const HistoryPage = page(() => import("./pages/Misc").then((m) => ({ default: m.HistoryPage })));
const Login = page(() => import("./pages/Misc").then((m) => ({ default: m.Login })));
const Settings = page(() => import("./pages/Misc").then((m) => ({ default: m.Settings })));

export default function App() {
  const { session, loading } = useAuth();
  if (loading) return <div className="center-screen">🍺 Caricamento…</div>;
  if (!session) return <Suspense fallback={<div className="center-screen">🍺 Caricamento…</div>}><Login /></Suspense>;
  return (
    <HashRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Dashboard />} />
          <Route path="ricette" element={<Recipes />} />
          <Route path="ricette/:id" element={<RecipeDetail />} />
          <Route path="batch" element={<Batches />} />
          <Route path="batch/:id" element={<BatchDetail />} />
          <Route path="degustazioni" element={<Tastings />} />
          <Route path="cantina" element={<Cellar />} />
          <Route path="ricavi" element={<RevenuePage />} />
          <Route path="acquisti" element={<Navigate to="/materie-prime?vista=acquisti" replace />} />
          <Route path="acquisti/:id" element={<PurchaseDetail />} />
          <Route path="materie-prime" element={<MaterialsHub />} />
          <Route path="spese" element={<Expenses />} />
          <Route path="costi" element={<BeerCosts />} />
          <Route path="impianto" element={<EquipmentProjects />} />
          <Route path="impianto/:id" element={<EquipmentProject />} />
          <Route path="impianto/preventivo/:id" element={<EquipmentQuote />} />
          <Route path="chat" element={<Navigate to="/task" replace />} />
          <Route path="task" element={<Tasks />} />
          <Route path="eventi" element={<Events />} />
          <Route path="storico" element={<HistoryPage />} />
          <Route path="impostazioni" element={<Settings />} />
          <Route path="utilita" element={<Navigate to="/utilita/carbonazione" replace />} />
          <Route path="utilita/:tool" element={<Utilities />} />
          <Route path="*" element={<Navigate to="/" />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../styles.css";
import "./vetrina.css";
import { Vetrina } from "./Vetrina";

createRoot(document.getElementById("root")!).render(<StrictMode><Vetrina /></StrictMode>);

// Se il telefono mostra una versione vecchia (pagina tenuta in memoria), controllo quella online e ricarico da solo.
function freshCheck() {
  const mine = (document.querySelector('script[type="module"][src*="birre-"]') as HTMLScriptElement | null)?.getAttribute("src")?.match(/birre-[\w-]+\.js/)?.[0];
  if (!mine) return;
  fetch(location.pathname + "?v=" + Date.now(), { cache: "no-store" }).then((r) => r.text()).then((html) => {
    const live = html.match(/birre-[\w-]+\.js/)?.[0];
    if (!live || live === mine) return;
    try { if (sessionStorage.getItem("vt-reload") === live) return; sessionStorage.setItem("vt-reload", live); } catch { /* niente */ }
    location.reload();
  }).catch(() => { /* offline: va bene così */ });
}
freshCheck();
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") freshCheck(); });

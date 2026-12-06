import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "../styles.css";
import "./vetrina.css";
import { Vetrina } from "./Vetrina";

createRoot(document.getElementById("root")!).render(<StrictMode><Vetrina /></StrictMode>);

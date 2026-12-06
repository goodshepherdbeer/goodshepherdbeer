import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

// base "./" => funziona anche su GitHub Pages in una sottocartella
// data e ora della build: mostrata in Impostazioni per sapere quale versione si sta usando
const BUILD = new Date().toLocaleString("it-IT", { timeZone: "Europe/Rome", dateStyle: "short", timeStyle: "short" });

// due pagine: l'app dei soci (index.html) e la vetrina pubblica per i clienti (birre/index.html)
export default defineConfig({
  plugins: [react()], base: "./", define: { __BUILD_TIME__: JSON.stringify(BUILD) },
  build: { rollupOptions: { input: { index: resolve(__dirname, "index.html"), birre: resolve(__dirname, "birre/index.html") } } },
});

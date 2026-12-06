import { useState } from "react";
import { Check, ExternalLink, Instagram } from "lucide-react";
import { supabase, errMsg, type Row } from "../lib";

/** Indirizzo della vetrina per i clienti (vale sia per l'indirizzo lungo sia per quello corto del sito). */
export const showcaseHome = () => new URL("birre/", location.href.split("#")[0]).href;

/** Iconcina in alto nella ricetta (accanto a modifica, duplica, elimina): mostra la birra in vetrina oppure no. */
export function ShowcaseToggle({ recipe, onSaved }: { recipe: Row; onSaved: (r: Row) => void }) {
  const [busy, setBusy] = useState(false);
  const on = Boolean(recipe.showcase);
  const toggle = async () => {
    setBusy(true);
    const { data, error } = await supabase.from("recipes").update({ showcase: !on }).eq("id", recipe.id).select().single();
    setBusy(false);
    if (error) return alert(/showcase|column|schema cache/i.test(error.message) ? "Manca un aggiornamento del database: esegui su Supabase il file 0036_vetrina_clienti.sql." : errMsg(error));
    onSaved(data);
  };
  return (
    <button type="button" className={"showcase-toggle" + (on ? " on" : "")} disabled={busy} onClick={toggle}
      title={on ? "In vetrina: tocca per toglierla" : "Mostra in vetrina"} aria-label={on ? "Togli dalla vetrina" : "Mostra in vetrina"} aria-pressed={on}>
      <Instagram size={18} />
      {on && <span className="showcase-check" aria-hidden="true"><Check size={10} strokeWidth={4} /></span>}
    </button>
  );
}

/** Impostazioni → Vetrina: solo l'accesso alla vetrina per i clienti. */
export function VetrinaSettings() {
  const home = showcaseHome();
  return (
    <div className="panel">
      <h2>La vetrina per i clienti</h2>
      <p className="muted small">La pagina pubblica con le vostre birre, cosa mangiarci e gli assaggi dei clienti. Le birre si mettono in vetrina dalla ricetta, con l'icona in alto.</p>
      <a className="btn primary" href={home} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> Apri la vetrina</a>
    </div>
  );
}

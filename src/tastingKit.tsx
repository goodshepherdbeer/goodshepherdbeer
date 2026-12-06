// Pezzi della scheda di degustazione, usati dall'app dei soci e dalla vetrina per i clienti.
import { useState } from "react";
import { Star } from "lucide-react";
import { type Row } from "./lib";

export function Stars({ value, onChange, size = 20 }: { value: number; onChange?: (v: number) => void; size?: number }) {
  return (
    <span className="stars" role={onChange ? "radiogroup" : undefined} aria-label={`${value} su 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} onClick={() => onChange?.(n)} aria-label={`${n} stelle`}
          className={n <= value ? "on" : ""}>
          <Star size={size} fill={n <= value ? "currentColor" : "none"} />
        </button>
      ))}
    </span>
  );
}

/** Caratteristiche a scelta rapida (3–4 opzioni, oppure «Altro» da scrivere). */
/* Voci delle schede di degustazione (aspetto, schiuma, aroma, gusto, amaro, corpo, bollicine, finale).
   Si salvano nei campi della degustazione: es. aspetto «Velata · schiuma cremosa», gusto «Secco · amaro medio · finale lungo». */
// scale: la voce si valuta con un cursore da 0 a 100 (le parole sono i punti di riferimento sulla scala)
export const CHOICES: { key: string; label: string; options: string[]; field: string; prefix?: string; scale?: boolean; multi?: boolean }[] = [
  { key: "appearance", label: "Aspetto", options: ["Limpida", "Velata", "Torbida"], field: "appearance", scale: true },
  { key: "foam", label: "Schiuma", options: ["Scarsa", "Persistente", "Cremosa"], field: "appearance", prefix: "schiuma", scale: true },
  { key: "aroma", label: "Aroma", options: ["Luppolato", "Maltato", "Fruttato", "Speziato"], field: "aroma", multi: true },
  { key: "flavor", label: "Gusto", options: ["Secco", "Equilibrato", "Dolce"], field: "flavor", scale: true },
  { key: "bitter", label: "Amaro", options: ["Basso", "Medio", "Alto"], field: "flavor", prefix: "amaro", scale: true },
  { key: "body", label: "Corpo", options: ["Leggero", "Medio", "Pieno"], field: "mouthfeel", prefix: "corpo", scale: true },
  { key: "fizz", label: "Bollicine", options: ["Poche", "Giuste", "Tante"], field: "mouthfeel", prefix: "bollicine", scale: true },
  { key: "finish", label: "Finale", options: ["Corto", "Medio", "Lungo"], field: "flavor", prefix: "finale", scale: true },
];
/** Posizione (0–100) di ogni parola della scala. */
export const posOf = (i: number, n: number) => (n <= 1 ? 50 : Math.round((i * 100) / (n - 1)));
/** Da un valore del cursore alla descrizione: «Medio», oppure «tra medio e alto» per i valori intermedi. */
export function describe(v: number, options: string[]): string {
  const n = options.length;
  for (let i = 0; i < n; i++) if (Math.abs(v - posOf(i, n)) <= 8) return options[i];
  const i = Math.min(n - 2, Math.floor((v / 100) * (n - 1)));
  return `tra ${options[i].toLowerCase()} e ${options[i + 1].toLowerCase()}`;
}
/** Dal testo salvato al valore del cursore: «tra medio e alto (65)» → 65, «Medio» → 50; altrimenti il testo così com'è. */
export function toScale(txt: string, options: string[]): number | string {
  const m = txt.match(/\((\d{1,3})\)\s*$/);
  if (m) return Math.min(100, Number(m[1]));
  const i = options.findIndex((o) => o.toLowerCase() === txt.trim().toLowerCase());
  return i >= 0 ? posOf(i, options.length) : txt;
}
export const capF = (x: string) => (x ? x.charAt(0).toUpperCase() + x.slice(1) : "");
/** Dai campi salvati ai valori delle singole voci. */
export function splitFields(t: Row): Row {
  const out: Row = {};
  for (const f of ["appearance", "aroma", "flavor", "mouthfeel"]) {
    for (const part of String(t[f] ?? "").split(/\s*·\s*/).filter(Boolean)) {
      const c = CHOICES.find((x) => x.field === f && x.prefix && part.toLowerCase().startsWith(x.prefix + " "));
      if (c) { const v = capF(part.slice(c.prefix!.length + 1).trim()); out[c.key] = c.scale ? toScale(v, c.options) : v; }
      else { const main = CHOICES.find((x) => x.field === f && !x.prefix); if (main && out[main.key] == null) out[main.key] = main.scale ? toScale(part, main.options) : part; else if (!main) out.body = part; }
    }
  }
  const pair = String(t.notes ?? "").match(/(?:^|\n)Abbinata a:\s*(.+)$/);
  out.pairing = pair ? pair[1].trim() : "";
  out.notes = String(t.notes ?? "").replace(/(?:^|\n)Abbinata a:\s*.+$/, "").trim();
  return out;
}
/** Dai valori delle voci ai campi da salvare. */
export function joinFields(t: Row): Row {
  const out: Row = {};
  for (const f of ["appearance", "aroma", "flavor", "mouthfeel"]) {
    const parts = CHOICES.filter((c) => c.field === f && t[c.key] != null && t[c.key] !== "").map((c) => {
      const v = t[c.key];
      if (typeof v === "number") { const d = `${describe(v, c.options)} (${v})`; return c.prefix ? `${c.prefix} ${d.toLowerCase()}` : d; }
      return c.prefix && c.options.includes(v) ? `${c.prefix} ${String(v).toLowerCase()}` : v;
    });
    out[f] = parts.length ? capF(parts.join(" · ")) : null;
  }
  out.notes = [t.notes?.trim(), t.pairing?.trim() && `Abbinata a: ${t.pairing.trim()}`].filter(Boolean).join("\n") || null;
  return out;
}

/** Cursore da 0 a 100 con le parole della scala sotto; finché non lo tocchi la voce non è valutata. */
export function Scale({ label, options, value, onChange }: { label: string; options: string[]; value: number | string | null; onChange: (v: number | null) => void }) {
  const num = typeof value === "number" ? value : null;
  const legacy = typeof value === "string" && value ? value : null;   // testo libero scritto prima («altro…»)
  return (
    <div className={"tc-scale" + (num == null ? " unset" : "")}>
      <div className="tc-scale-head">
        <span className="tc-title">{label}</span>
        <span className="tc-scale-val">{num != null ? describe(num, options) : legacy ?? "tocca il cursore"}</span>
        {num != null && <button type="button" className="tc-scale-x" aria-label="Togli" onClick={() => onChange(null)}>✕</button>}
      </div>
      <input type="range" min={0} max={100} step={1} value={num ?? 50}
        onChange={(e) => onChange(Number(e.target.value))} onClick={(e) => num == null && onChange(Number((e.target as HTMLInputElement).value))} />
      <div className="tc-scale-ticks" style={{ ["--n" as string]: options.length }}>
        {options.map((o, i) => <button key={o} type="button" style={{ left: `${posOf(i, options.length)}%` }} onClick={() => onChange(posOf(i, options.length))}>{o}</button>)}
      </div>
    </div>
  );
}

/** Più scelte insieme (es. aroma luppolato e fruttato), più un testo libero: si salvano come «Luppolato, fruttato». */
export function MultiChoice({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  const items = value.split(/\s*,\s*/).map((x) => x.trim()).filter(Boolean);
  const isOpt = (x: string) => options.some((o) => o.toLowerCase() === x.toLowerCase());
  const picked = options.filter((o) => items.some((x) => x.toLowerCase() === o.toLowerCase()));
  const extra = items.filter((x) => !isOpt(x)).join(", ");
  const [otherOn, setOtherOn] = useState(Boolean(extra));
  const emit = (sel: string[], ext: string) => onChange(capF([...sel, ext.trim()].filter(Boolean).map((x, i) => (i ? x.toLowerCase() : x)).join(", ")));
  const toggle = (o: string) => emit(picked.includes(o) ? picked.filter((x) => x !== o) : options.filter((x) => x === o || picked.includes(x)), extra);
  return (
    <div className="tc-choice">
      <span className="tc-title">{label} <span className="muted small">· anche più di uno</span></span>
      <div className="tc-opts grid" style={{ ["--n" as string]: options.length }}>
        {options.map((o) => <button key={o} type="button" className={"tc-opt" + (picked.includes(o) ? " on" : "")} onClick={() => toggle(o)}>{o}</button>)}
      </div>
      <button type="button" className={"tc-other-btn" + (otherOn || extra ? " on" : "")} onClick={() => { if (otherOn) emit(picked, ""); setOtherOn(!otherOn); }}>✎ altro…</button>
      {(otherOn || extra) && <input className="tc-other" autoFocus={otherOn && !extra} value={extra} placeholder="es. agrumi, resina, caramello" onChange={(e) => emit(picked, e.target.value)} />}
    </div>
  );
}

export function Choice({ label, options, value, onChange }: { label: string; options: string[]; value: string; onChange: (v: string) => void }) {
  const other = value !== "" && !options.includes(value);
  const [otherOn, setOtherOn] = useState(other);
  return (
    <div className="tc-choice">
      <span className="tc-title">{label}</span>
      <div className="tc-opts grid" style={{ ["--n" as string]: options.length }}>
        {options.map((o) => <button key={o} type="button" className={"tc-opt" + (value === o ? " on" : "")} onClick={() => { setOtherOn(false); onChange(value === o ? "" : o); }}>{o}</button>)}
      </div>
      <button type="button" className={"tc-other-btn" + (otherOn || other ? " on" : "")} onClick={() => { setOtherOn(!otherOn); if (otherOn) onChange(""); }}>✎ altro…</button>
      {(otherOn || other) && <input className="tc-other" autoFocus={otherOn && !other} value={other ? value : ""} placeholder="scrivi tu" onChange={(e) => onChange(e.target.value)} />}
    </div>
  );
}


import { Droplets, Wheat, ShowerHead, Flame, Wind, Snowflake, FlaskConical, ScrollText, Beer, Leaf } from "lucide-react";
import type { ReactNode } from "react";
import { num, type Row } from "../lib";
import { nameColor, sortByCat } from "../categories";

interface Props {
  ingredients: Row[];
  mashTemp?: number | null;
  mashTime?: number | null;
  boilTime?: number | null;
  mashWater?: number | null;
  spargeWater?: number | null;
  volume?: number | null;
  waterAdjustments?: Row[];
  procedure?: string | null;
  notes?: string | null;
}

/** A cosa serve una sosta del mash, dalla temperatura. */
const restRole = (t: number, out: boolean) =>
  out || t >= 75 ? "mash-out: ferma gli enzimi"
  : t < 45 ? "sosta acida"
  : t < 58 ? "sosta proteica"
  : t < 65 ? "beta-amilasi: birra più secca"
  : t < 70 ? "saccarificazione"
  : "alfa-amilasi: più corpo";

const qty = (i: Row) => `${num(Number(i.quantity), 3)} ${i.unit}`;
const minutesOf = (step?: string | null) => {
  if (!step) return null;
  const m = String(step).toLowerCase().match(/(\d{1,3})\s*(?:min|'|’)/);
  return m ? Number(m[1]) : /flame\s?out|fine bollitura|^0$/.test(String(step).toLowerCase()) ? 0 : null;
};
const isWhirlpool = (s?: string | null) => /whirlpool|hop\s?stand|flame\s?out|fuoco spento/i.test(s ?? "");
const isDryHop = (s?: string | null) => /dry\s?hop|a freddo|fermentator|fermentazione/i.test(s ?? "");
const isFirstWort = (s?: string | null) => /first wort|fwh/i.test(s ?? "");
const isMash = (s?: string | null) => /mash|ammostament/i.test(s ?? "");
const dayOf = (s?: string | null) => { const m = (s ?? "").match(/giorno\s*(\d+)/i); return m ? Number(m[1]) : 999; };

function Step({ icon, color, title, sub, children }: { icon: ReactNode; color: string; title: string; sub?: string; children?: ReactNode }) {
  return (
    <li className="bd-step" style={{ ["--c" as string]: color }}>
      <span className="bd-dot">{icon}</span>
      <div className="bd-body">
        <div className="bd-title"><strong>{title}</strong>{sub && <span className="muted small"> · {sub}</span>}</div>
        {children}
      </div>
    </li>
  );
}

function Items({ list, showStep }: { list: Row[]; showStep?: boolean }) {
  if (!list.length) return null;
  return (
    <ul className="bd-items">
      {sortByCat(list).map((i) => (
        <li key={i.id ?? i.name + i.step}>
          <span className={"bd-cat c-" + i.category} />
          <strong style={{ color: nameColor(i.category) }}>{i.name}</strong> <span className="muted">{qty(i)}</span>
          {showStep && i.step && <span className="badge">{i.step}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Piano di cotta: tutti gli step in ordine, con le aggiunte di luppolo minuto per minuto. */
export function BrewDay(p: Props) {
  const ing = p.ingredients;
  const boil = p.boilTime ? Number(p.boilTime) : null;
  // mash-out scritto nel procedimento (es. «Mash-out 78 °C × 10 min»): lo mostro tra parentesi accanto al mash
  const mo = String(p.procedure ?? "").match(/mash[\s-]*out\s*:?\s*(\d{2}(?:[.,]\d)?)\s*°\s*C?\s*(?:×|x|per)?\s*(\d{1,3})?\s*(?:min)?/i);
  const mashOut = mo ? `mash-out ${mo[1].replace(".", ",")} °C${mo[2] ? ` × ${mo[2]} min` : ""}` : null;
  // righe del procedimento («2. Mash: Sosta 51 °C × 5 min → …», «Sparge con 15 L a 78–80 °C», «Fermentazione: 18 °C → …»)
  const procLines = String(p.procedure ?? "").split(/\n+/).map((l) => l.replace(/^\s*\d+[.)]\s*/, "").trim());
  const procLine = (rx: RegExp) => procLines.find((l) => rx.test(l)) ?? "";
  // soste del mash: «51 °C × 5' → 66 °C × 20' → … → mash-out 77 °C × 5'»
  const mashRests = (() => {
    const m = procLine(/^mash\s*:/i).match(/^mash\s*:\s*(.+?)(?:\s+con\s+.*)?\.?$/i);
    if (!m || !m[1].includes("→")) return [];
    return m[1].split("→").map((s) => {
      const r = s.match(/(\d{2}(?:[.,]\d)?)\s*°\s*C\s*(?:×|x|per)?\s*(\d{1,3})?/i);
      return r ? { t: Number(r[1].replace(",", ".")), min: r[2] ? Number(r[2]) : null, out: /mash[\s-]*out/i.test(s) } : null;
    }).filter((x): x is { t: number; min: number | null; out: boolean } => !!x);
  })();
  const restMin = mashRests.filter((r) => !r.out).reduce((s, r) => s + (r.min ?? 0), 0);
  // acqua d'impasto scritta nelle note: «Scaldare 20 litri d'acqua a 54°C»
  const strike = String(p.notes ?? "").match(/scald[a-z]*\s+(\d{1,3}(?:[.,]\d)?)\s*(?:l|lt|litri)\b[^\n]*?a\s+(\d{2})\s*°\s*C/i);
  const spargeT = procLine(/^sparge\b/i).match(/a\s+(\d{2}(?:\s*[–—-]\s*\d{2})?)\s*°\s*C/i)?.[1].replace(/\s*[–—-]\s*/, "–") ?? "76–78";
  const coolT = procLine(/^raffredd/i).match(/(\d{2}(?:\s*[–—-]\s*\d{2})?)\s*°\s*C/i)?.[1];
  const fermTemps = procLine(/^fermentazione\s*:/i).replace(/^fermentazione\s*:\s*/i, "").replace(/\.$/, "").split("→").map((x) => x.trim()).filter(Boolean);
  const fermRole = (i: number, n: number) => (i === 0 ? "all'inoculo" : i === n - 1 ? "fine fermentazione" : "poi, piano piano");

  const waterSalts = ing.filter((i) => i.category === "sali_acqua" && !isMash(i.step) && minutesOf(i.step) == null);
  const mashItems = ing.filter((i) => (i.category === "malto" || isMash(i.step)) && !isDryHop(i.step) && !isWhirlpool(i.step) && minutesOf(i.step) == null);
  const firstWort = ing.filter((i) => isFirstWort(i.step));
  const boilItems = ing
    .filter((i) => minutesOf(i.step) != null && !isWhirlpool(i.step) && !isDryHop(i.step))
    .sort((a, b) => (minutesOf(b.step) ?? 0) - (minutesOf(a.step) ?? 0));
  const whirl = ing.filter((i) => isWhirlpool(i.step));
  const yeast = ing.filter((i) => i.category === "lievito");
  const dry = ing.filter((i) => isDryHop(i.step) && i.category !== "lievito").sort((a, b) => dayOf(a.step) - dayOf(b.step));
  const placed = new Set([...waterSalts, ...mashItems, ...firstWort, ...boilItems, ...whirl, ...yeast, ...dry]);
  const others = ing.filter((i) => !placed.has(i));

  // raggruppa le aggiunte in bollitura per minuto
  const byMinute = new Map<number, Row[]>();
  for (const i of boilItems) { const m = minutesOf(i.step)!; byMinute.set(m, [...(byMinute.get(m) ?? []), i]); }
  const hopTotal = ing.filter((i) => i.category === "luppolo").reduce((s, i) => s + (i.unit === "g" ? Number(i.quantity) : i.unit === "kg" ? Number(i.quantity) * 1000 : 0), 0);

  if (!ing.length && !p.mashTemp && !boil) return <p className="muted">Inserisci ingredienti e parametri (mash, bollitura) per vedere il piano di cotta.</p>;

  return (
    <div>
      <div className="bd-kpis">
        <div style={{ ["--c" as string]: "var(--gold)" }}><Beer size={18} /><small>Birra</small><strong>{p.volume ? `${num(p.volume, 1)} L` : "—"}</strong></div>
        <div style={{ ["--c" as string]: "var(--teal)" }}><Wheat size={18} /><small>Mash</small><strong>{p.mashTemp ? `${num(p.mashTemp, 1)} °C` : "—"}</strong><span>{p.mashTime ? `${p.mashTime} min` : ""}{mashOut ? ` (${mashOut})` : ""}</span></div>
        <div style={{ ["--c" as string]: "var(--magenta)" }}><Flame size={18} /><small>Bollitura</small><strong>{boil ? `${boil} min` : "—"}</strong></div>
        <div style={{ ["--c" as string]: "var(--violet)" }}><Leaf size={18} /><small>Luppoli</small><strong>{hopTotal > 0 ? `${num(hopTotal, 0)} g` : "—"}</strong><span>{hopTotal > 0 && p.volume ? `${num(hopTotal / Number(p.volume), 1)} g/L` : ""}</span></div>
      </div>
      <ol className="brewday">
        <Step icon={<Droplets size={18} />} color="var(--teal)" title="Preparazione acqua"
          sub={[p.mashWater && `mash ${num(p.mashWater, 1)} L`, p.spargeWater && `sparge ${num(p.spargeWater, 1)} L`].filter(Boolean).join(" · ") || undefined}>
          {(p.waterAdjustments ?? []).length > 0 && (
            <ul className="bd-items">
              {p.waterAdjustments!.map((w) => <li key={w.id}><span className="bd-cat c-sali_acqua" /><strong>{w.additive}</strong> <span className="muted">{num(w.amount, 2)} {w.unit}</span> <span className="badge">{w.target}</span></li>)}
            </ul>
          )}
          <Items list={waterSalts} />
        </Step>
        <Step icon={<Wheat size={18} />} color="var(--gold)" title="Ammostamento (mash)"
          sub={mashRests.length ? `${mashRests.length} soste · ${restMin} min${mashRests.some((r) => r.out) ? " + mash-out" : ""}` : (p.mashTemp ? `${num(p.mashTemp, 1)} °C per ${p.mashTime ?? "?"} min${mashOut ? ` (${mashOut})` : ""}` : undefined)}>
          {strike && <p className="small">Scalda {strike[1].replace(".", ",")} L d'acqua a <strong>{strike[2]} °C</strong>, poi aggiungi i malti mescolando:</p>}
          <Items list={mashItems} />
          {mashRests.length > 0 && (
            <div className="hop-timeline temps">
              {mashRests.map((r, i) => (
                <div key={i} className="hop-slot">
                  <div className="hop-time">
                    <strong>{num(r.t, 1)} °C</strong>
                    <span className="muted small">{r.min ? `${r.min} min` : ""}</span>
                  </div>
                  <ul className="bd-items"><li>{i === 0 ? "Sosta" : r.out ? "Porta" : "Sali"} a {num(r.t, 1)} °C{r.min ? ` e tieni ${r.min} min` : ""} <span className="muted small">· {restRole(r.t, r.out)}</span></li></ul>
                </div>
              ))}
            </div>
          )}
        </Step>
        <Step icon={<ShowerHead size={18} />} color="var(--teal)" title="Mash out e sparge" sub={p.spargeWater ? `${num(p.spargeWater, 1)} L a ${spargeT} °C` : `risciacquo a ${spargeT} °C`}>
          <Items list={firstWort} showStep />
        </Step>
        <Step icon={<Flame size={18} />} color="var(--orange)" title="Bollitura" sub={boil ? `${boil} minuti` : undefined}>
          {byMinute.size > 0 ? (
            <div className="hop-timeline">
              {[...byMinute.entries()].map(([m, list]) => (
                <div key={m} className="hop-slot">
                  <div className="hop-time">
                    <strong>{m === 0 ? "fine" : `${m}'`}</strong>
                    <span className="muted small">{m === 0 ? "a fuoco spento" : boil ? (boil - m <= 0 ? "a inizio bollitura" : `dopo ${boil - m} min`) : "alla fine"}</span>
                  </div>
                  <Items list={list} />
                </div>
              ))}
            </div>
          ) : <p className="muted small">Nessuna aggiunta in bollitura.</p>}
        </Step>
        {whirl.length > 0 && (
          <Step icon={<Wind size={18} />} color="var(--hop)" title="Whirlpool" sub={whirl[0].step && /\d/.test(whirl[0].step) ? whirl[0].step : undefined}>
            <Items list={whirl} />
          </Step>
        )}
        <Step icon={<Snowflake size={18} />} color="#7fd9c8" title="Raffreddamento e inoculo" sub={coolT ? `a ${coolT} °C` : undefined}>
          <Items list={yeast} />
        </Step>
        <Step icon={<FlaskConical size={18} />} color="var(--magenta)" title="Fermentazione" sub={dry.length ? "con dry hop" : undefined}>
          {fermTemps.length > 0 && (
            <div className="hop-timeline temps">
              {fermTemps.map((t, i) => (
                <div key={i} className="hop-slot">
                  <div className="hop-time"><strong>{t}</strong></div>
                  <ul className="bd-items"><li>{fermRole(i, fermTemps.length)}</li></ul>
                </div>
              ))}
            </div>
          )}
          <Items list={dry} showStep />
        </Step>
        {others.length > 0 && (
          <Step icon={<ScrollText size={18} />} color="var(--muted)" title="Altri ingredienti" sub="momento non indicato">
            <Items list={others} showStep />
          </Step>
        )}
      </ol>
      {p.procedure && (
        <div className="panel-sub">
          <h3>Procedimento</h3>
          <p className="pre">{p.procedure}</p>
        </div>
      )}
    </div>
  );
}

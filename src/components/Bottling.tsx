import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { supabase, errMsg, num, primingGrams, type Row } from "../lib";
import { findStyle, STYLE_CO2 } from "../styleGuide";

const BIG = 0.66, SMALL = 0.33;
const NEED_DB = "Manca un aggiornamento del database: esegui su Supabase i file 0039_quote_imbottigliamento.sql, 0040_quote_formato.sql e 0041_quote_due_formati.sql.";
const dbMissing = (m: string) => /batch_shares|bottles_66|bottles_33|relation|schema cache|column/i.test(m);

type Share = { big: number; small: number };   // bottiglie da 0,66 e da 0,33
type Person = { id: string; display_name: string };

/** Formato abituale dei soci: da 0,66 (si può aggiungere anche da 0,33). */
const defaultSize = (_name: string) => BIG;

/**
 * Proposta: nel fondo birre metà dei litri in bottiglie da 0,33, arrotondata al multiplo di 3 più vicino;
 * il resto diviso in parti uguali tra i soci, ognuno nel suo formato abituale (poi può prenderne anche dell'altro).
 */
function planFor(liters: number, people: Person[], fundSize: number) {
  let fund = Math.round(liters / 2 / fundSize / 3) * 3;
  while (fund > 0 && fund * fundSize > liters + 1e-9) fund -= 3;
  return { fund, shares: redistribute(liters, fund, people, fundSize) };
}

function Step({ value, onChange, disabled }: { value: number; onChange: (n: number) => void; disabled?: boolean }) {
  return (
    <div className="mini-step">
      <button type="button" disabled={disabled} onClick={() => onChange(Math.max(0, value - 1))} aria-label="Una in meno"><Minus size={16} /></button>
      <span><input inputMode="numeric" disabled={disabled} value={value} onChange={(e) => onChange(Math.max(0, Math.round(Number(e.target.value) || 0)))} /></span>
      <button type="button" disabled={disabled} onClick={() => onChange(value + 1)} aria-label="Una in più"><Plus size={16} /></button>
    </div>
  );
}

/**
 * Imbottigliamento: carbonazione dello stile, zucchero per bottiglia, bottiglie del fondo birre e di ogni socio
 * (ognuno col suo formato), totale delle bottiglie da 0,66 e da 0,33 e grado alcolico.
 * Si salva tutto con «Salva e chiudi».
 */
export function Bottling({ batch, liters, co2, style, canEdit, people, accept, onSaved, flushers }: {
  batch: Row; liters: number | null; co2: number | null; style?: string | null; canEdit: boolean;
  people: Person[]; accept: boolean; onSaved: (b: Row) => void;
  flushers: Set<() => Promise<void>>;   // il «Salva e chiudi» della pagina
}) {
  const L = liters ?? 0;

  // --- dati salvati ---
  const [fund, setFund] = useState<number | null>(null);
  const [fundSize, setFundSize] = useState(SMALL);   // formato del fondo birre (i vecchi batch erano da 0,66)
  const [shares, setShares] = useState<Record<string, Share> | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState("");
  const [savedSplit, setSavedSplit] = useState(false);   // divisione già segnata per questo batch
  const inCellar = useRef<Record<string, { n: number; s33: number }>>({});    // bottiglie della quota già messe nella cantina di ognuno (di cui da 0,33)
  useEffect(() => {
    Promise.all([
      supabase.from("batch_shares").select("*").eq("batch_id", batch.id),
      supabase.from("common_bottles").select("*").eq("batch_id", batch.id).maybeSingle(),
    ]).then(([s, c]) => {
      if (s.error) setErr(dbMissing(s.error.message) ? NEED_DB : errMsg(s.error));
      if (s.data?.length) {
        setShares(Object.fromEntries(s.data.map((r) => [r.user_id, { big: Number(r.bottles_66 ?? 0), small: Number(r.bottles_33 ?? 0) }])));
        inCellar.current = Object.fromEntries(s.data.map((r) => [r.user_id, { n: Number(r.cellar_added ?? 0), s33: Number(r.cellar_added_33 ?? 0) }]));
      }
      if (c.data) { setFund(Number(c.data.bottles)); if (c.data.size_l != null) setFundSize(Number(c.data.size_l)); }
      setSavedSplit(Boolean(s.data?.length || c.data));
      setLoaded(true);
    });
  }, [batch.id]);   // eslint-disable-line react-hooks/exhaustive-deps

  // proposta finché non tocchi niente (si ricalcola se cambi i litri)
  const fundN = fund ?? planFor(L, people, fundSize).fund;
  const planShares = redistribute(L, fundN, people, fundSize);
  const shareOf = (id: string): Share => shares?.[id] ?? planShares[id] ?? { big: 0, small: 0 };
  const splitDirty = useRef(false);
  const freeze = (): Record<string, Share> => Object.fromEntries(people.map((p) => [p.id, shareOf(p.id)]));
  const setShare = (id: string, s: Share) => {
    splitDirty.current = true;
    if (fund == null) setFund(fundN);
    setShares({ ...freeze(), [id]: s });
  };
  const changeFund = (v: number) => {
    splitDirty.current = true;
    setFund(v);   // finché non tocchi le quote dei soci, si ridividono sui litri che restano
  };
  // formati aggiunti a mano (l'altro formato di un socio, anche se ancora a zero)
  const [added, setAdded] = useState<Set<string>>(new Set());
  const shows = (p: Person, size: number) => {
    const s = shareOf(p.id);
    return (size === BIG ? s.big : s.small) > 0 || defaultSize(p.display_name) === size || added.has(`${p.id}:${size}`);
  };

  // --- totali (somma finale) ---
  const list = people.map((p) => shareOf(p.id));
  const bigN = (fundSize === BIG ? fundN : 0) + list.reduce((t, s) => t + s.big, 0);
  const smallN = (fundSize === BIG ? 0 : fundN) + list.reduce((t, s) => t + s.small, 0);
  const total = bigN + smallN;
  const capacity = bigN * BIG + smallN * SMALL;

  // --- carbonazione e zucchero ---
  const gPerL = co2 != null ? primingGrams(1, co2, 20, "saccarosio") : null;
  const st = findStyle(style);
  const range = st ? STYLE_CO2[st.name] : null;
  const g66 = (v: number) => primingGrams(BIG, v, 20, "saccarosio");

  // --- grado alcolico (dalla densità: OG e FG) ---
  const og = Number(batch.original_gravity), fg = Number(batch.final_gravity);
  const abv = batch.abv != null ? Number(batch.abv) : og > 1 && fg > 0 && og > fg ? (og - fg) * 131.25 : null;

  // stato più recente per il salvataggio
  const cur = useRef({ total, capacity, L, gPerL, fundN, fundSize, shares: freeze() });
  cur.current = { total, capacity, L, gPerL, fundN, fundSize, shares: freeze() };

  useEffect(() => {
    if (!canEdit) return;
    const flush = async () => {
      const c = cur.current;
      const fresh = accept && !savedSplit && loaded && batch.bottles_count == null;   // primo imbottigliamento: vale la proposta
      const writeSplit = splitDirty.current || fresh;
      const patch: Row = {};
      if (writeSplit && c.total > 0) {
        patch.bottles_count = c.total; patch.bottle_size_l = Math.round((c.capacity / c.total) * 1000) / 1000;
        // bottiglie divise = birra imbottigliata: segno la data (e lo stato) se mancano, così compare in cantina
        if (!batch.bottling_date) patch.bottling_date = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
        if (["pianificato", "cotta", "fermentazione", "maturazione", "", null, undefined].includes(batch.status)) patch.status = "imbottigliato";
      }
      // il totale dello zucchero resta nel batch per i costi
      const sugar = c.gPerL != null && c.L > 0 ? Math.round(c.gPerL * c.L) : null;
      if (sugar != null && (accept || batch.priming_sugar_g != null || writeSplit) && Number(batch.priming_sugar_g) !== sugar) patch.priming_sugar_g = sugar;
      if (Object.keys(patch).length) {
        const { data, error } = await supabase.from("batches").update(patch).eq("id", batch.id).select().single();
        if (error) setErr(errMsg(error)); else if (data) onSaved(data);
      }
      if (writeSplit && c.total > 0) {
        const now = new Date().toISOString();
        const rows = Object.entries(c.shares).map(([user_id, s]) => ({ batch_id: batch.id, user_id, bottles: s.big + s.small, bottles_66: s.big, bottles_33: s.small, bottle_size_l: null, updated_at: now }));
        const r1 = await supabase.from("batch_shares").upsert(rows, { onConflict: "batch_id,user_id" });
        const r2 = await supabase.from("common_bottles").upsert({ batch_id: batch.id, bottles: c.fundN, bottles_33: c.fundSize === BIG ? 0 : c.fundN, size_l: c.fundSize, updated_at: now });
        const e = r1.error ?? r2.error;
        if (e) setErr(dbMissing(e.message) ? NEED_DB : errMsg(e)); else { splitDirty.current = false; setSavedSplit(true); }
      }
      if ((writeSplit || savedSplit) && c.total > 0) await toCellar(c.shares);
    };
    /** Cantina di ognuno: aggiungo (o tolgo) solo la differenza rispetto a quello che era già stato messo. */
    const toCellar = async (sh: Record<string, Share>) => {
      for (const [user_id, x] of Object.entries(sh)) {
        const was = inCellar.current[user_id] ?? { n: 0, s33: 0 };
        const n = x.big + x.small, delta = n - was.n, d33 = x.small - was.s33;
        if (!delta && !d33) continue;
        const { data: row } = await supabase.from("cellar_bottles").select("bottles, bottles_33").eq("user_id", user_id).eq("batch_id", batch.id).maybeSingle();
        const now = new Date().toISOString();
        const tot = Math.max(0, Number(row?.bottles ?? 0) + delta);
        const r1 = await supabase.from("cellar_bottles").upsert({ user_id, batch_id: batch.id, bottles: tot, bottles_33: Math.min(tot, Math.max(0, Number(row?.bottles_33 ?? 0) + d33)), updated_at: now }, { onConflict: "user_id,batch_id" });
        if (r1.error) { setErr(errMsg(r1.error)); return; }
        const r2 = await supabase.from("batch_shares").update({ cellar_added: n, cellar_added_33: x.small }).eq("batch_id", batch.id).eq("user_id", user_id);
        if (r2.error) { setErr(dbMissing(r2.error.message) || /cellar_added/i.test(r2.error.message) ? "Manca un aggiornamento del database: esegui su Supabase il file 0042_quote_in_cantina.sql." : errMsg(r2.error)); return; }
        inCellar.current[user_id] = { n, s33: x.small };
      }
    };
    flushers.add(flush);
    return () => { flushers.delete(flush); };
  });

  return (
    <div className="bottling">
      {range && (
        <div className="bt-co2">
          <span className="nb-label">🫧 Carbonazione per lo stile {st!.name}</span>
          <p className="small">
            Di solito da <strong>{num(range[0], 1)}</strong> a <strong>{num(range[1], 1)}</strong> volumi di CO₂ (media <strong>{num((range[0] + range[1]) / 2, 2)}</strong>).
            {co2 != null && (co2 < range[0] - 0.01 ? " La tua è sotto lo stile: birra più piatta." : co2 > range[1] + 0.01 ? " La tua è sopra lo stile: birra più frizzante, attenzione alle bottiglie." : co2 < (range[0] + range[1]) / 2 - 0.05 ? " La tua è nello stile, verso il poco frizzante." : co2 > (range[0] + range[1]) / 2 + 0.05 ? " La tua è nello stile, verso il più frizzante." : " La tua è nella media dello stile.")}
          </p>
          <p className="muted small">
            Puoi muoverti dentro lo stile: dal minimo al massimo vanno da {num(g66(range[0]), 1)} g a {num(g66(range[1]), 1)} g di zucchero in una 0,66.
            Ogni 0,1 volumi in più ≈ {num(g66(2.6) - g66(2.5), 1)} g in più in una 0,66 ({num((g66(2.6) - g66(2.5)) / 2, 1)} g in una 0,33).
          </p>
        </div>
      )}

      <div className="bt-sugar">
        <span className="nb-label">🍬 Zucchero da mettere in ogni bottiglia</span>
        {gPerL == null ? <p className="muted small">Scegli prima i volumi di CO₂.</p> : (
          <div className="bt-sugar-row">
            <div><strong>{num(gPerL * BIG, 1)} g</strong><small>bottiglia da 0,66</small></div>
            <div><strong>{num(gPerL * SMALL, 1)} g</strong><small>bottiglia da 0,33</small></div>
          </div>
        )}
        {gPerL != null && <p className="muted small">zucchero bianco (saccarosio), birra a 20 °C</p>}
      </div>

      {!L ? <p className="muted small split-empty">Scrivi i litri imbottigliati per dividere le bottiglie.</p> : (loaded || err) && (
        <>
          <div className="bt-split">
            <span className="nb-label">Chi le prende</span>
            <div className="bt-line bt-fund">
              <span>🍺 Fondo birre <small className="muted">da {fundSize === BIG ? "0,66" : "0,33"}</small></span>
              <Step value={fundN} onChange={changeFund} disabled={!canEdit} />
            </div>
            {fund == null && !savedSplit && <p className="muted small">Proposta: metà della birra in bottiglie da 0,33, a multipli di 3.</p>}
            {people.map((p) => {
              const s = shareOf(p.id);
              const sizes = [BIG, SMALL].filter((z) => shows(p, z));
              const other = [BIG, SMALL].find((z) => !shows(p, z));
              return (
                <div key={p.id} className="bt-person">
                  <span className="bt-name">{p.display_name}</span>
                  {sizes.map((z) => (
                    <div key={z} className="bt-line">
                      <span className="bt-fmt">da {z === BIG ? "0,66" : "0,33"}</span>
                      <Step value={z === BIG ? s.big : s.small} onChange={(v) => setShare(p.id, z === BIG ? { ...s, big: v } : { ...s, small: v })} disabled={!canEdit} />
                    </div>
                  ))}
                  {canEdit && other != null && (
                    <button type="button" className="bt-add" onClick={() => setAdded((x) => new Set(x).add(`${p.id}:${other}`))}>
                      <Plus size={14} /> anche da {other === BIG ? "0,66" : "0,33"}
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="bt-total">
            <span className="nb-label">Totale imbottigliato</span>
            <div className="bt-sugar-row">
              <div><strong>{bigN}</strong><small>da 0,66</small></div>
              <div><strong>{smallN}</strong><small>da 0,33</small></div>
            </div>
            <p className={"small " + (Math.abs(capacity - L) > 0.4 ? "warn" : "muted")}>
              {total} bottiglie = {num(capacity, 2)} L su {num(L, 1)} L
              {capacity - L > 0.4 ? ` · mancano ${num(capacity - L, 1)} L: togli qualche bottiglia` : L - capacity > 0.4 ? ` · avanzano ${num(L - capacity, 1)} L: aggiungi qualche bottiglia` : ""}
            </p>
          </div>
        </>
      )}

      {abv != null && <p className="qe-abv">🍺 Grado alcolico: <strong>{num(abv, 1)}% vol</strong> <small className="muted">(dalla densità iniziale e finale)</small></p>}
      {err && <p className="error small">{err}</p>}
    </div>
  );
}

/** Quote dei soci quando cambi il fondo: i litri che restano divisi in parti uguali, ognuno nel suo formato. */
function redistribute(liters: number, fund: number, people: Person[], fundSize = SMALL): Record<string, Share> {
  const rest = Math.max(0, liters - fund * fundSize);
  const each = people.length ? rest / people.length : 0;
  return Object.fromEntries(people.map((p) => { const size = defaultSize(p.display_name); const n = Math.round(each / size); return [p.id, size === BIG ? { big: n, small: 0 } : { big: 0, small: n }]; }));
}

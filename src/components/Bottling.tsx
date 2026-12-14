import { useEffect, useRef, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { supabase, errMsg, num, primingGrams, type Row } from "../lib";

const BIG = 0.66, SMALL = 0.33;
const NEED_0039 = "Manca un aggiornamento del database: esegui su Supabase il file 0039_quote_imbottigliamento.sql.";

/** Bottiglie da 0,66 e 0,33 già salvate nel batch (dal totale e dalla capacità media). */
function savedMix(b: Row): { big: number; small: number } | null {
  const total = Number(b.bottles_count ?? 0);
  if (!total) return null;
  let size = Number(b.bottle_size_l ?? SMALL) || SMALL;
  // i batch vecchi hanno il numero delle bottiglie da 0,66 ma la capacità rimasta a 0,33 (valore iniziale)
  if (Math.abs(size - SMALL) < 0.001 && Number(b.volume_bottled_l ?? 0) > total * SMALL * 1.5) size = BIG;
  const big = Math.max(0, Math.min(total, Math.round((size * total) / SMALL - total)));
  return { big, small: total - big };
}
/** Proposta: tutte da 0,66 quante ci stanno, il resto in quelle da 0,33. */
function smallFor(liters: number, big: number) {
  const rest = liters - big * BIG;
  return rest > 0.1 ? Math.ceil(rest / SMALL - 1e-9) : 0;
}

/** Chi imbottiglia da 0,33 (gli altri da 0,66). */
const smallBottler = (name: string) => /roberto/i.test(name);

/** Proposta di imbottigliamento: metà dei litri nel fondo birre, il resto in parti uguali tra i soci. */
function planFor(liters: number, people: { id: string; display_name: string }[]) {
  const shares: Record<string, number> = {};
  if (liters <= 0) return { big: 0, small: 0, fund: 0, shares };
  const each = people.length ? liters / 2 / people.length : 0;
  let big = 0, small = 0, used = 0;
  for (const p of people) {
    const size = smallBottler(p.display_name) ? SMALL : BIG;
    const k = Math.round(each / size);
    shares[p.id] = k; used += k * size;
    if (size === BIG) big += k; else small += k;
  }
  // il resto nel fondo, in bottiglie da 0,66 (più una da 0,33 se avanza mezzo litro scarso)
  const rest = Math.max(0, liters - used);
  let fund = Math.floor(rest / BIG + 1e-9);
  big += fund;
  if (rest - fund * BIG > 0.1) { fund += 1; small += 1; }
  return { big, small, fund, shares };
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
 * Imbottigliamento: zucchero per bottiglia (dai volumi di CO₂), bottiglie miste da 0,66 e 0,33
 * e quante ne prende ciascun socio e quante vanno nel fondo birre.
 * Si salva tutto con «Salva e chiudi».
 */
export function Bottling({ batch, liters, co2, canEdit, people, accept, onSaved, flushers }: {
  batch: Row; liters: number | null; co2: number | null; canEdit: boolean;
  people: { id: string; display_name: string }[]; accept: boolean; onSaved: (b: Row) => void;
  flushers: Set<() => Promise<void>>;   // il «Salva e chiudi» della pagina
}) {
  const L = liters ?? 0;

  // --- dati salvati ---
  const [fund, setFund] = useState<number | null>(null);
  const [shares, setShares] = useState<Record<string, number> | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [err, setErr] = useState("");
  const [savedSplit, setSavedSplit] = useState(false);   // divisione già segnata per questo batch
  useEffect(() => {
    Promise.all([
      supabase.from("batch_shares").select("user_id, bottles").eq("batch_id", batch.id),
      supabase.from("common_bottles").select("bottles").eq("batch_id", batch.id).maybeSingle(),
    ]).then(([s, c]) => {
      if (s.error) setErr(/batch_shares|relation|schema cache/i.test(s.error.message) ? NEED_0039 : errMsg(s.error));
      if (s.data?.length) setShares(Object.fromEntries(s.data.map((r) => [r.user_id, Number(r.bottles)])));
      if (c.data) setFund(Number(c.data.bottles));
      setSavedSplit(Boolean(s.data?.length || c.data));
      setLoaded(true);
    });
  }, [batch.id]);

  // proposta: metà dei litri al fondo birre (da 0,66), il resto diviso in parti uguali tra i soci;
  // Roberto imbottiglia da 0,33, gli altri da 0,66
  const plan = planFor(L, people);
  const usePlan = loaded && !savedSplit;
  const saved = savedMix(batch);

  // --- bottiglie ---
  const [big, setBig] = useState<number | null>(null);       // null = proposta
  const [small, setSmall] = useState<number | null>(null);
  const bigN = big ?? (usePlan ? plan.big : saved?.big ?? Math.floor(L / BIG + 1e-9));
  const smallN = small ?? (usePlan ? plan.small : saved?.small ?? smallFor(L, bigN));
  const total = bigN + smallN;
  const capacity = bigN * BIG + smallN * SMALL;
  const bottlesDirty = useRef(false);
  const changeBig = (n: number) => { bottlesDirty.current = true; setBig(n); setSmall(smallFor(L, n)); };
  const changeSmall = (n: number) => { bottlesDirty.current = true; setBig(bigN); setSmall(n); };

  // --- zucchero per bottiglia ---
  const gPerL = co2 != null ? primingGrams(1, co2, 20, "saccarosio") : null;

  // --- divisione ---
  const splitDirty = useRef(false);
  const n = people.length || 1;
  const each = Math.floor(total / n);
  const shareOf = (id: string) => shares?.[id] ?? (usePlan ? plan.shares[id] ?? 0 : each);
  const fundN = fund ?? (usePlan ? plan.fund : Math.max(0, total - people.reduce((t, p) => t + shareOf(p.id), 0)));
  const assigned = people.reduce((t, p) => t + shareOf(p.id), 0) + fundN;
  const freeze = () => { if (!shares) setShares(Object.fromEntries(people.map((p) => [p.id, shareOf(p.id)]))); if (fund == null) setFund(fundN); };
  const setShare = (id: string, v: number) => {
    splitDirty.current = true; freeze();
    setShares((sh) => ({ ...Object.fromEntries(people.map((p) => [p.id, sh?.[p.id] ?? shareOf(p.id)])), [id]: v }));
  };
  const changeFund = (v: number) => { splitDirty.current = true; freeze(); setFund(v); };

  // stato più recente per il salvataggio
  const cur = useRef({ bigN, smallN, total, capacity, L, gPerL, fundN, shares: Object.fromEntries(people.map((p) => [p.id, shareOf(p.id)])) });
  cur.current = { bigN, smallN, total, capacity, L, gPerL, fundN, shares: Object.fromEntries(people.map((p) => [p.id, shareOf(p.id)])) };

  useEffect(() => {
    if (!canEdit) return;
    const flush = async () => {
      const c = cur.current;
      const writeBottles = bottlesDirty.current || splitDirty.current || (accept && batch.bottles_count == null);
      const patch: Row = {};
      if (writeBottles && c.total > 0) { patch.bottles_count = c.total; patch.bottle_size_l = Math.round((c.capacity / c.total) * 1000) / 1000; }
      // il totale dello zucchero resta nel batch per i costi
      const sugar = c.gPerL != null && c.L > 0 ? Math.round(c.gPerL * c.L) : null;
      if (sugar != null && (accept || batch.priming_sugar_g != null || writeBottles) && Number(batch.priming_sugar_g) !== sugar) patch.priming_sugar_g = sugar;
      if (Object.keys(patch).length) {
        const { data, error } = await supabase.from("batches").update(patch).eq("id", batch.id).select().single();
        if (error) setErr(errMsg(error)); else { bottlesDirty.current = false; if (data) onSaved(data); }
      }
      if (splitDirty.current && c.total > 0) {   // la divisione si salva solo se l'hai toccata
        const now = new Date().toISOString();
        const rows = Object.entries(c.shares).map(([user_id, bottles]) => ({ batch_id: batch.id, user_id, bottles, updated_at: now }));
        const r1 = await supabase.from("batch_shares").upsert(rows, { onConflict: "batch_id,user_id" });
        const r2 = await supabase.from("common_bottles").upsert({ batch_id: batch.id, bottles: c.fundN, updated_at: now });
        const e = r1.error ?? r2.error;
        if (e) setErr(/batch_shares|relation|schema cache/i.test(e.message) ? NEED_0039 : errMsg(e)); else splitDirty.current = false;
      }
    };
    flushers.add(flush);
    return () => { flushers.delete(flush); };
  });

  if (!L) return <p className="muted small split-empty">Scrivi i litri imbottigliati per calcolare zucchero e bottiglie.</p>;

  return (
    <div className="bottling">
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

      <div className="bt-bottles">
        <span className="nb-label">Bottiglie</span>
        <div className="bt-line"><span>da 0,66 L</span><Step value={bigN} onChange={changeBig} disabled={!canEdit} /></div>
        <div className="bt-line"><span>da 0,33 L</span><Step value={smallN} onChange={changeSmall} disabled={!canEdit} /></div>
        <p className="muted small">
          {total} bottiglie = {num(capacity, 2)} L
          {capacity - L > 0.05 ? ` · l'ultima resta un po' vuota` : L - capacity > 0.05 ? ` · avanzano ${num(L - capacity, 2)} L: aggiungi una bottiglia` : ""}
          {big == null && usePlan && " · proposta: metà nel fondo, Roberto da 0,33, gli altri da 0,66"}
        </p>
      </div>

      {total > 0 && (loaded || err) && (
        <div className="bt-split">
          <span className="nb-label">Chi le prende</span>
          {people.map((p) => (
            <div key={p.id} className="bt-line"><span>{p.display_name}</span><Step value={shareOf(p.id)} onChange={(v) => setShare(p.id, v)} disabled={!canEdit} /></div>
          ))}
          <div className="bt-line bt-fund"><span>🍺 Fondo birre</span><Step value={fundN} onChange={changeFund} disabled={!canEdit} /></div>
          <p className={"small " + (assigned === total ? "muted" : "warn")}>
            {assigned === total ? `Tutte le ${total} bottiglie sono assegnate` : assigned < total ? `Ne mancano ${total - assigned} da assegnare (su ${total})` : `Ne hai assegnate ${assigned - total} in più (le bottiglie sono ${total})`}
          </p>
        </div>
      )}
      {err && <p className="error small">{err}</p>}
    </div>
  );
}

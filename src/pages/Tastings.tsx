import { notify } from "../push";
import { useSearchParams } from "react-router-dom";
import { BeerPairings } from "../components/Pairings";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Star, Minus, Plus } from "lucide-react";
import { Stars, CHOICES, splitFields, joinFields, Scale, MultiChoice, Choice } from "../tastingKit";
export { Stars } from "../tastingKit";
import { CapDot } from "../components/CapColor";
import { supabase, errMsg, date, type Row } from "../lib";
import { isProduced, loadTasted } from "../cellar";
import { useAuth } from "../auth";

const FIELDS: [string, string, string][] = [
  ["appearance", "Aspetto", "colore, limpidezza, schiuma"],
  ["aroma", "Aroma", "luppolo, malto, frutta, difetti…"],
  ["flavor", "Gusto", "dolce/amaro, retrogusto"],
  ["mouthfeel", "Corpo e bollicine", "leggera/piena, carbonazione"],
  ["notes", "Note generali", "abbinamenti, cosa cambiare…"],
];

/** Elenco e inserimento degustazioni. Con batchId mostra solo quel batch (scheda nel batch). */
export function TastingsPanel({ batchId }: { batchId?: string }) {
  const { session, nameOf, isAdmin } = useAuth();
  const me = session!.user.id;
  const [rows, setRows] = useState<Row[]>([]);
  const [batches, setBatches] = useState<Row[]>([]);
  const [summary, setSummary] = useState<Row[]>([]);
  const [filter, setFilter] = useState(batchId ?? "");
  const [editing, setEditing] = useState<Row | null>(null);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let q = supabase.from("tastings").select("*, batches(code, recipes(name))").order("created_at", { ascending: false });
    if (filter) q = q.eq("batch_id", filter);
    q.then(({ data }) => setRows(data ?? []));
    supabase.from("tasting_summary").select("*").then(({ data }) => setSummary(data ?? []));
  }, [filter, reload]);
  useEffect(() => {
    // si degustano solo le birre imbottigliate
    Promise.all([
      supabase.from("batches").select("id, code, status, bottling_date, first_tasting_date, bottles_count, cap_color, recipes(name, style)").order("brew_date", { ascending: false, nullsFirst: true }).order("created_at", { ascending: false }),
      loadTasted(),
    ]).then(([{ data }, tasted]) => setBatches((data ?? []).filter((b) => isProduced(b, tasted))));
  }, []);

  const remove = async (t: Row) => {
    if (!confirm("Eliminare questa degustazione?")) return;
    const { error } = await supabase.from("tastings").delete().eq("id", t.id);
    if (error) return alert(errMsg(error));
    setReload((x) => x + 1);
  };

  const sum = filter ? summary.find((s) => s.batch_id === filter) : null;
  const ranked = summary.filter((s) => s.tastings_count > 0).sort((a, b) => b.avg_rating - a.avg_rating);

  return (
    <div>
      {(() => {
        const ok = batchId ? batches.some((b) => b.id === batchId) : batches.length > 0;
        return ok ? (
          <button className="btn primary btn-wide" onClick={() => setEditing({ batch_id: (filter && batches.some((b) => b.id === filter) ? filter : batches[0]?.id) || "", rating: 0, serving_temp_c: 4, tasted_on: new Date().toISOString().slice(0, 10) })}>
            <Star size={20} /> Nuova degustazione
          </button>
        ) : (
          <p className="muted tasting-wait">🍾 {batchId ? "Questa birra non è ancora imbottigliata: la degustazione si potrà fare dopo l'imbottigliamento." : "Nessuna birra imbottigliata da degustare: si degustano solo le birre già in bottiglia."}</p>
        );
      })()}
      <div className="toolbar">
        {!batchId && (
          <select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Tutti i batch</option>
            {batches.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.recipes?.name}</option>)}
          </select>
        )}
        {sum && sum.tastings_count > 0 && (
          <span className="tasting-avg"><Stars value={Math.round(sum.avg_rating)} size={18} /> <strong>{Number(sum.avg_rating).toLocaleString("it-IT")}</strong> <span className="muted">media di {sum.tastings_count}</span></span>
        )}
      </div>

      {!batchId && !filter && ranked.length > 0 && (
        <div className="panel">
          <h2>Classifica dei batch</h2>
          <ul className="plain">
            {ranked.slice(0, 5).map((s, i) => (
              <li key={s.batch_id}>
                <span className="rank">{i + 1}</span>
                <button className="link" onClick={() => setFilter(s.batch_id)}>{s.code}</button>
                <Stars value={Math.round(s.avg_rating)} size={16} />
                <strong>{Number(s.avg_rating).toLocaleString("it-IT")}</strong>
                <span className="muted small">({s.tastings_count} {s.tastings_count === 1 ? "voto" : "voti"})</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="tasting-list">
        {rows.map((t) => (
          <article key={t.id} className="tasting">
            <header>
              <div>
                <strong>{nameOf(t.user_id)}</strong>
                {!batchId && <> · <Link to={`/batch/${t.batch_id}`}>{t.batches?.code}</Link> <span className="muted small">{t.batches?.recipes?.name}</span></>}
                <div className="muted small">{date(t.tasted_on)}{t.serving_temp_c != null && ` · servita a ${t.serving_temp_c} °C`}</div>
              </div>
              <Stars value={t.rating} size={18} />
            </header>
            <dl>
              {FIELDS.filter(([k]) => t[k]).map(([k, label]) => (
                <div key={k}><dt>{label}</dt><dd className="pre">{String(t[k]).replace(/\s*\(\d{1,3}\)/g, "")}</dd></div>
              ))}
            </dl>
            {t.would_brew_again != null && <p className="small">{t.would_brew_again ? "👍 La rifarei" : "👎 Non la rifarei così"}</p>}
            {(t.user_id === me || isAdmin) && (
              <div className="row-actions">
                {t.user_id === me && <button className="btn small" onClick={() => setEditing(t)}>Modifica</button>}
                <button className="btn small danger" onClick={() => remove(t)}>Elimina</button>
              </div>
            )}
          </article>
        ))}
        {!rows.length && <p className="muted">Nessuna degustazione ancora. Apri una bottiglia e lascia il tuo voto! 🍻</p>}
      </div>

      {editing && <TastingForm initial={editing} batches={batches} lockBatch={Boolean(batchId)} onClose={() => setEditing(null)} onSaved={() => setReload((x) => x + 1)} />}
    </div>
  );
}

function TastingForm({ initial, batches, lockBatch, onClose, onSaved }: { initial: Row; batches: Row[]; lockBatch: boolean; onClose: () => void; onSaved: () => void }) {
  // corpo e bollicine sono salvati insieme in «mouthfeel» («Corpo medio · bollicine giuste»)

  const cap = (x?: string) => (x ? x.charAt(0).toUpperCase() + x.slice(1) : "");
  const [t, setT] = useState<Row>({ serving_temp_c: 4, ...initial, ...splitFields(initial) });
  const [error, setError] = useState("");
  const set = (k: string, v: unknown) => setT((x) => ({ ...x, [k]: v }));
  const temp = Number(t.serving_temp_c ?? 4);

  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setError("");
    if (!t.batch_id) return setError("Scegli la birra");
    if (!t.rating) return setError("Dai un voto da 1 a 5 stelle");
    const rec = {
      batch_id: t.batch_id, tasted_on: t.tasted_on || new Date().toISOString().slice(0, 10), rating: t.rating, serving_temp_c: temp,
      would_brew_again: t.would_brew_again ?? null,
      ...joinFields(t),
    };
    const res = t.id ? await supabase.from("tastings").update(rec).eq("id", t.id) : await supabase.from("tastings").insert(rec);
    if (res.error) return setError(/tastings|schema cache|relation/i.test(res.error.message) ? "Manca un aggiornamento del database: esegui su Supabase il file 0005_degustazioni.sql." : errMsg(res.error));
    if (!t.id) {
      const b = batches.find((x) => x.id === t.batch_id);
      notify({ title: "⭐ Nuova degustazione", body: `{chi} ha assaggiato ${b?.recipes?.name ?? b?.code ?? "una birra"}: ${"★".repeat(Number(t.rating))}`, url: "/degustazioni" });
    }
    onSaved(); onClose();
  };

  return (
    <div className="modal-backdrop">
      <form className="modal tc-form" onSubmit={save}>
        <h2>{t.id ? "Modifica degustazione" : "⭐ Nuova degustazione"}</h2>

        <span className="tc-title">Quale birra</span>
        <div className="tc-beers">
          {batches.filter((b) => !lockBatch || b.id === t.batch_id).map((b) => (
            <button key={b.id} type="button" className={"tc-beer" + (t.batch_id === b.id ? " on" : "")} onClick={() => set("batch_id", b.id)}>
              <CapDot batchId={b.id} color={b.cap_color} size={20} />
              <span className="tc-beer-txt"><strong>{b.recipes?.name ?? b.code}</strong><span className="muted small">{[b.recipes?.style, b.code].filter(Boolean).join(" · ")}</span></span>
              {t.batch_id === b.id && <span className="tc-check">✓</span>}
            </button>
          ))}
        </div>

        <div className="tc-two">
          <div className="big-field">
            <div className="bf-head"><span>Temperatura</span></div>
            <div className="bf-row">
              <button type="button" className="bf-btn" aria-label="Diminuisci" onClick={() => set("serving_temp_c", Math.max(0, temp - 1))}><Minus size={22} /></button>
              <div className="bf-input"><input inputMode="decimal" value={String(temp).replace(".", ",")} onChange={(e) => set("serving_temp_c", Number(e.target.value.replace(",", ".")) || 0)} /><span className="bf-unit">°C</span></div>
              <button type="button" className="bf-btn" aria-label="Aumenta" onClick={() => set("serving_temp_c", temp + 1)}><Plus size={22} /></button>
            </div>
          </div>
          <label className="tc-date"><span className="nb-label">Data</span><input type="date" value={t.tasted_on ?? ""} onChange={(e) => set("tasted_on", e.target.value)} /></label>
        </div>

        {CHOICES.map((c) => (c.scale
          ? <Scale key={c.key} label={c.label} options={c.options} value={t[c.key] ?? null} onChange={(v) => set(c.key, v)} />
          : c.multi ? <MultiChoice key={c.key} label={c.label} options={c.options} value={t[c.key] ?? ""} onChange={(v) => set(c.key, v)} />
          : <Choice key={c.key} label={c.label} options={c.options} value={t[c.key] ?? ""} onChange={(v) => set(c.key, v)} />))}

        <label className="block tc-pair"><span className="tc-title">🍽️ Abbinata a</span>
          <input value={t.pairing ?? ""} placeholder="es. pizza margherita, formaggi stagionati…" onChange={(e) => set("pairing", e.target.value)} /></label>
        <label className="block"><span className="tc-title">Note (facoltative)</span>
          <textarea rows={2} placeholder="impressioni, cosa cambiare…" value={t.notes ?? ""} onChange={(e) => set("notes", e.target.value)} /></label>

        <div className="tc-final">
          <span className="tc-title">Valutazione</span>
          <Stars value={t.rating ?? 0} onChange={(v) => set("rating", v)} size={36} />
          <div className="tc-opts">
            <button type="button" className={"tc-opt" + (t.would_brew_again === true ? " on" : "")} onClick={() => set("would_brew_again", t.would_brew_again === true ? null : true)}>👍 La rifarei così</button>
            <button type="button" className={"tc-opt" + (t.would_brew_again === false ? " on" : "")} onClick={() => set("would_brew_again", t.would_brew_again === false ? null : false)}>✏️ Cambierei qualcosa</button>
          </div>
        </div>
        {error && <p className="error">{error}</p>}
        <div className="qe-sheet-btns">
          <button type="button" className="btn" onClick={onClose}>Annulla</button>
          <button className="btn primary">Salva</button>
        </div>
      </form>
    </div>
  );
}

export function Tastings() {
  // due schede: le degustazioni (voti e note) e gli abbinamenti con il cibo
  const [sp, setSp] = useSearchParams();
  const vista = sp.get("vista") === "abbinamenti" ? "abbinamenti" : sp.get("vista") === "clienti" ? "clienti" : "degustazioni";
  return (
    <div>
      <div className="pv-views sub-switch">
        <button className={"pv-view" + (vista === "degustazioni" ? " on" : "")} onClick={() => setSp({}, { replace: true })}>Degustazioni</button>
        <button className={"pv-view" + (vista === "abbinamenti" ? " on" : "")} onClick={() => setSp({ vista: "abbinamenti" }, { replace: true })}>Abbinamenti</button>
        <button className={"pv-view" + (vista === "clienti" ? " on" : "")} onClick={() => setSp({ vista: "clienti" }, { replace: true })}>Clienti</button>
      </div>
      {vista === "clienti" ? (
        <>
          <div className="page-head"><h1>Assaggi dei clienti</h1></div>
          <CustomerTastings />
        </>
      ) : vista === "abbinamenti" ? (
        <>
          <div className="page-head"><h1>Abbinamenti</h1></div>
          <BeerPairings />
        </>
      ) : (
        <>
          <div className="page-head"><h1>Degustazioni</h1></div>
          <TastingsPanel />
        </>
      )}
    </div>
  );
}

/** Degustazioni lasciate dai clienti nella vetrina (pagina /birre), con il loro nome. */
function CustomerTastings() {
  const { isAdmin } = useAuth();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const load = () => supabase.from("customer_tastings").select("*, recipes(name, style)").order("created_at", { ascending: false }).limit(200)
    .then(({ data, error }) => { if (error) setErr(/customer_tastings|schema cache|relation/i.test(error.message) ? "Manca un aggiornamento del database: esegui su Supabase il file 0036_vetrina_clienti.sql." : errMsg(error)); setRows(data ?? []); });
  useEffect(() => { load(); }, []);
  const remove = async (t: Row) => {
    if (!confirm(`Togliere l'assaggio di ${t.name}? Sparisce anche dalla vetrina.`)) return;
    const { error } = await supabase.from("customer_tastings").delete().eq("id", t.id);
    if (error) return alert(errMsg(error));
    load();
  };
  if (err) return <p className="error">{err}</p>;
  if (rows == null) return <p className="muted">Carico…</p>;
  // voto medio per birra
  const by = new Map<string, { name: string; sum: number; n: number }>();
  for (const t of rows) { const k = t.recipe_id; const x = by.get(k ?? "altra:" + t.beer_name) ?? { name: t.recipes?.name ?? t.beer_name ?? "—", sum: 0, n: 0 }; x.sum += t.rating; x.n++; by.set(k ?? "altra:" + t.beer_name, x); }
  return (
    <div>
      <p className="muted small">Gli assaggi lasciati dai clienti nella vetrina, dopo aver inquadrato il QR sull'etichetta. Le birre si mettono in vetrina dalla scheda della ricetta.</p>
      {!rows.length ? <p className="muted">Nessun assaggio dei clienti, per ora.</p> : (
        <>
          <div className="ct-avg">
            {[...by.values()].sort((a, b) => b.sum / b.n - a.sum / a.n).map((x) => (
              <span key={x.name} className="ct-avg-item"><strong>{x.name}</strong><Stars value={Math.round(x.sum / x.n)} size={14} /><small>{(x.sum / x.n).toFixed(1).replace(".", ",")} · {x.n}</small></span>
            ))}
          </div>
          <div className="ct-list">
            {rows.map((t) => (
              <div key={t.id} className="tasting">
                <div className="ct-head">
                  <strong>{t.name}</strong>
                  <span className="muted small">{t.recipes?.name ?? (t.beer_name ? `${t.beer_name} (scritta dal cliente)` : "—")} · {date(t.created_at)}</span>
                  <Stars value={t.rating} size={15} />
                  {isAdmin && <button className="icon tiny" title="Togli" onClick={() => remove(t)}>✕</button>}
                </div>
                {[t.appearance, t.aroma, t.flavor, t.mouthfeel].filter(Boolean).map((x, i) => <div key={i} className="muted small">{x}</div>)}
                {t.notes && <p className="pre ct-notes">{t.notes}</p>}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// Vetrina pubblica per i clienti (pagina /birre): le birre messe «In vetrina» dai soci,
// con la presentazione, gli abbinamenti a tavola e le degustazioni dei clienti (nome obbligatorio).
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, BookOpen, ChevronRight, Sparkles } from "lucide-react";
import { supabase, type Row } from "../lib";
import { abvOf, cleanDescription, ebcColor, ebcName, ibuName } from "../beerLook";
import { COURSES, dishRecipeUrl, pairingFor } from "../pairings";
import { STYLE_STORY } from "../styleStories";
import { findStyle } from "../styleGuide";
import { slugOf } from "./slug";
import { CHOICES, Choice, MultiChoice, Scale, Stars, joinFields } from "../tastingKit";

const ACC = ["var(--gold)", "var(--teal)", "var(--magenta)", "var(--violet)", "var(--hop)"];
const COURSE_ACC = ["var(--gold)", "var(--teal)", "var(--magenta)", "var(--violet)"];
const IMG = (f: string) => `../${f}`;
const PHOTO_BASE = "https://yfinekpfymzpfhrlfpkz.supabase.co/storage/v1/object/public/vetrina/";

const storyOf = (style?: string | null) => (style && (STYLE_STORY[style] ?? STYLE_STORY[findStyle(style)?.name ?? ""])) || "";
const firstSentence = (t: string) => (t.match(/^.*?[.!?](\s|$)/)?.[0] ?? t).trim();
/** Birre velate (frumento, saison…): nel disegno il bicchiere è torbido. */
const isHazy = (b: Row) => /weiss|weizen|blanche|wit|saison|neipa|hazy/i.test(`${b.style ?? ""} ${b.name ?? ""}`);

type Tab = "birra" | "tavola" | "degusta";

export function Vetrina() {
  const [beers, setBeers] = useState<Row[] | null>(null);
  const [err, setErr] = useState(false);
  const [hash, setHash] = useState(() => decodeURIComponent(location.hash.slice(1)));
  useEffect(() => {
    supabase.rpc("showcase_beers").then(({ data, error }) => { if (error) setErr(true); setBeers((data as Row[]) ?? []); });
    // cambiando birra si torna in cima; cambiando sezione della stessa birra si resta sulle linguette
    const on = () => {
      const h = decodeURIComponent(location.hash.slice(1));
      setHash((prev) => {
        const tabs = document.querySelector(".vt-tabs") as HTMLElement | null;
        if (prev.split("/")[0] === h.split("/")[0] && tabs) window.setTimeout(() => window.scrollTo({ top: tabs.offsetTop - 4 }), 0);
        else window.scrollTo(0, 0);
        return h;
      });
    };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  const reload = () => supabase.rpc("showcase_beers").then(({ data }) => data && setBeers(data as Row[]));

  const [slug, tab] = hash.split("/") as [string, string | undefined];
  const idx = beers?.findIndex((b) => slugOf(b.name) === slug) ?? -1;
  const beer = idx >= 0 ? beers![idx] : null;

  return (
    <div className="vt">
      {beer ? <BeerPage beer={beer} accent={ACC[idx % ACC.length]} tab={(tab as Tab) ?? "birra"} onRated={reload} />
        : slug === "birre" ? <BeersList beers={beers} err={err} />
        : slug === "degustazioni" ? <TastingsSection beers={beers ?? []} pick={tab} onRated={reload} />
        : slug === "abbinamenti" ? <PairingsSection beers={beers ?? []} pick={tab} />
        : <Home />}
      <footer className="vt-foot">
        <img src={IMG("mascotte-faccia.webp")} alt="" />
        <span>Good Shepherd Beer · <em>birre da pascolo</em></span>
        <small>Birra artigianale fatta in casa da amici. Bevi responsabilmente.</small>
      </footer>
    </div>
  );
}

const SECTIONS: [string, string, string, string][] = [
  ["birre", "🍺", "Le nostre birre", "scoprile una per una"],
  ["degustazioni", "⭐", "Degustazioni", "dacci il tuo voto"],
  ["abbinamenti", "🍽️", "Abbinamenti", "cosa mangiarci"],
];

function Home() {
  return (
    <>
      <header className="vt-hero">
        <img className="vt-hero-scene" src={IMG("pascolo-scena.webp")} alt="" />
        <div className="vt-hero-in">
          <h1>Good Shepherd Beer</h1>
          <p className="vt-script">birre da pascolo</p>
        </div>
      </header>
      <div className="vt-rope" />
      <main className="vt-main">
        <nav className="vt-big">
          {SECTIONS.map(([k, e, l, sub], i) => (
            <a key={k} href={`#${k}`} className="vt-big-btn" style={{ ["--c" as string]: ACC[i] }}>
              <span className="vt-big-em">{e}</span>
              <span className="vt-big-txt"><strong>{l}</strong><small>{sub}</small></span>
              <ChevronRight size={22} />
            </a>
          ))}
        </nav>
      </main>
    </>
  );
}

/** Testata delle sezioni: torna alla pagina iniziale. */
function SectionHead({ k }: { k: string }) {
  const i = SECTIONS.findIndex((x) => x[0] === k);
  const [, e, l] = SECTIONS[i];
  return (
    <>
      <header className="vt-sec-head" style={{ ["--c" as string]: ACC[i] }}>
        <a className="vt-back" href="#" aria-label="Pagina iniziale"><ArrowLeft size={20} /></a>
        <span className="vt-sec-em">{e}</span>
        <h1>{l}</h1>
      </header>
      <div className="vt-rope" />
    </>
  );
}

function BeersList({ beers, err }: { beers: Row[] | null; err: boolean }) {
  return (
    <>
      <SectionHead k="birre" />
      <main className="vt-main">
        {beers == null && <p className="vt-muted">Spillo le birre…</p>}
        {err && <p className="vt-muted">Non riesco a caricare le birre. Riprova tra poco.</p>}
        {beers && !beers.length && !err && <p className="vt-muted">Presto qui le nostre birre. 🐑</p>}
        <div className="vt-grid">
          {beers?.map((b, i) => (
            <a key={b.id} href={`#${slugOf(b.name)}`} className="vt-card" style={{ ["--c" as string]: ACC[i % ACC.length] }}>
              <BeerArt beer={b} size={150} />
              <strong>{b.name}</strong>
              <span className="vt-style">{b.style ?? ""}</span>
              <span className="vt-card-foot">
                {abvOf(b.target_og, b.target_fg) != null && <span className="vt-abv">{abvOf(b.target_og, b.target_fg)!.toFixed(1).replace(".", ",")}%</span>}
                {Number(b.ratings) > 0 && <span className="vt-mini-stars">★ {String(b.avg_rating).replace(".", ",")}</span>}
              </span>
            </a>
          ))}
        </div>
      </main>
    </>
  );
}

/** Abbinamenti: si sceglie una delle birre in vetrina e sotto compaiono i piatti. */
function PairingsSection({ beers, pick }: { beers: Row[]; pick?: string }) {
  const sel = beers.find((b) => slugOf(b.name) === pick) ?? beers[0];
  return (
    <>
      <SectionHead k="abbinamenti" />
      <main className="vt-main">
        {!beers.length ? <p className="vt-muted">Presto qui le nostre birre. 🐑</p> : (
          <>
            <BeerPicker beers={beers} sel={sel?.id} href={(b) => `#abbinamenti/${slugOf(b.name)}`} />
            {sel && <div style={{ ["--c" as string]: ACC[beers.indexOf(sel) % ACC.length] }}><h2 className="vt-h2 vt-sel-name">{sel.name}</h2><Table beer={sel} /></div>}
          </>
        )}
      </main>
    </>
  );
}

/** Fila di birre da scegliere (con il loro bicchiere). */
function BeerPicker({ beers, sel, href, onPick }: { beers: Row[]; sel?: string | null; href?: (b: Row) => string; onPick?: (b: Row) => void }) {
  return (
    <div className="vt-picker">
      {beers.map((b, i) => {
        const inner = <><BeerArt beer={b} size={74} /><span>{b.name}</span></>;
        const cls = "vt-pick" + (sel === b.id ? " on" : "");
        const st = { ["--c" as string]: ACC[i % ACC.length] };
        return href ? <a key={b.id} className={cls} style={st} href={href(b)}>{inner}</a>
          : <button key={b.id} type="button" className={cls} style={st} onClick={() => onPick?.(b)}>{inner}</button>;
      })}
    </div>
  );
}

/** Degustazioni: si sceglie la birra (in vetrina, un'altra delle nostre o scritta a mano) e si lascia l'assaggio. */
function TastingsSection({ beers, pick, onRated }: { beers: Row[]; pick?: string; onRated: () => void }) {
  const [all, setAll] = useState<Row[]>([]);
  const [sel, setSel] = useState<string | null>(() => beers.find((b) => slugOf(b.name) === pick)?.id ?? null);
  const [other, setOther] = useState<string | null>(null);   // nome scritto a mano
  const [done, setDone] = useState<string | null>(null);
  const [canRate, setCanRate] = useState(true);
  const [recent, setRecent] = useState<Row[] | null>(null);
  const loadRecent = () => supabase.from("customer_tastings").select("id, name, rating, notes, recipe_id, created_at").order("created_at", { ascending: false }).limit(12)
    .then(({ data }) => setRecent(data ?? []));
  useEffect(() => {
    supabase.rpc("showcase_all_beers").then(({ data }) => setAll((data as Row[]) ?? []));
    supabase.rpc("showcase_tastings_on").then(({ data, error }) => setCanRate(error ? true : data !== false));
    loadRecent();
  }, []);
  useEffect(() => { if (!sel && pick) { const b = beers.find((x) => slugOf(x.name) === pick); if (b) setSel(b.id); } }, [beers, pick, sel]);
  const others = all.filter((r) => !beers.some((b) => b.id === r.id));
  const chosenName = sel ? (beers.find((b) => b.id === sel) ?? all.find((r) => r.id === sel))?.name : other;
  const nameOf = (t: Row) => beers.find((b) => b.id === t.recipe_id)?.name ?? all.find((r) => r.id === t.recipe_id)?.name;
  const choose = (id: string | null, txt: string | null) => { setSel(id); setOther(txt); setDone(null); };
  return (
    <>
      <SectionHead k="degustazioni" />
      <main className="vt-main">
        {done ? <div className="vt-thanks"><Sparkles size={22} /> Grazie! Il tuo assaggio di {done} è arrivato al pastore. 🐑</div>
          : !canRate ? <p className="vt-muted">Gli assaggi sono chiusi, per ora. 🐑</p> : (
          <>
            <h2 className="vt-h3 vt-center">Quale birra hai assaggiato?</h2>
            {beers.length > 0 && <BeerPicker beers={beers} sel={sel} onPick={(b) => choose(b.id, null)} />}
            {(
              <div className="vt-others">
                {others.map((r) => <button key={r.id} type="button" className={"vt-chip" + (sel === r.id ? " on" : "")} onClick={() => choose(r.id, null)}>{r.name}</button>)}
                <button type="button" className={"vt-chip" + (other != null ? " on" : "")} onClick={() => choose(null, other ?? "")}>✎ Un'altra</button>
              </div>
            )}
            {other != null && <input className="vt-other-in" autoFocus maxLength={80} value={other} placeholder="Scrivi il nome della birra" onChange={(e) => setOther(e.target.value)} />}
            {(sel || (other != null && other.trim().length >= 2)) && (
              <TasteForm key={sel ?? "altra"} recipeId={sel} beerName={sel ? null : other!.trim()} title={chosenName ?? ""}
                onClose={() => choose(null, null)} onSaved={() => { setDone(chosenName ?? "birra"); loadRecent(); onRated(); }} />
            )}
          </>
        )}
        <h3 className="vt-h3">Gli ultimi assaggi</h3>
        {recent == null ? <p className="vt-muted">Carico…</p> : !recent.length ? <p className="vt-muted">Nessun assaggio ancora: il primo è tuo!</p> : (
          <div className="vt-reviews">
            {recent.map((t) => (
              <div key={t.id} className="vt-review">
                <div className="vt-review-head"><strong>{t.name}{nameOf(t) ? <span className="vt-muted"> · {nameOf(t)}</span> : null}</strong><Stars value={t.rating} size={15} /></div>
                {t.notes && <p>«{t.notes}»</p>}
              </div>
            ))}
          </div>
        )}
      </main>
    </>
  );
}

/** Immagine della birra: la foto caricata dai soci oppure un bicchiere disegnato nel colore vero della birra. */
function BeerArt({ beer, size }: { beer: Row; size: number }) {
  if (beer.photo) return <span className="vt-art vt-photo" style={{ width: size, height: size }}><img src={PHOTO_BASE + beer.photo} alt={beer.name} loading="lazy" /></span>;
  return <span className="vt-art" style={{ width: size, height: size }}><Glass color={ebcColor(Number(beer.target_ebc ?? 12))} hazy={isHazy(beer)} /></span>;
}

function Glass({ color, hazy }: { color: string; hazy: boolean }) {
  const id = useMemo(() => "g" + Math.random().toString(36).slice(2, 8), []);
  return (
    <svg viewBox="0 0 120 140" className="vt-glass" aria-hidden="true">
      <defs>
        <linearGradient id={id + "b"} x1="0" x2="1">
          <stop offset="0" stopColor={color} stopOpacity=".78" />
          <stop offset=".45" stopColor={color} />
          <stop offset="1" stopColor={color} stopOpacity=".7" />
        </linearGradient>
        <clipPath id={id + "c"}><path d="M30 34 C28 60 34 92 42 116 L78 116 C86 92 92 60 90 34 Z" /></clipPath>
      </defs>
      <ellipse cx="60" cy="128" rx="34" ry="5" fill="rgba(60,50,20,.16)" />
      <g clipPath={`url(#${id}c)`}>
        <rect x="20" y="30" width="80" height="90" fill={`url(#${id}b)`} />
        {hazy && <rect x="20" y="30" width="80" height="90" fill="#fff6dc" opacity=".22" />}
        {[[48, 100, 1.6], [56, 84, 1.2], [70, 96, 1.4], [64, 70, 1], [52, 62, 1.1], [74, 58, 1.3]].map(([x, y, r], i) => (
          <circle key={i} cx={x} cy={y} r={r} fill="#fff" opacity=".55"><animate attributeName="cy" from={y} to={y - 34} dur={`${2.4 + i * .3}s`} repeatCount="indefinite" /><animate attributeName="opacity" values=".6;.6;0" dur={`${2.4 + i * .3}s`} repeatCount="indefinite" /></circle>
        ))}
        <path d="M36 40 C36 70 40 96 46 112" stroke="#fff" strokeOpacity=".35" strokeWidth="4" fill="none" strokeLinecap="round" />
      </g>
      <path d="M26 36 C22 22 34 14 44 18 C48 8 66 8 72 16 C82 10 98 18 94 34 C96 40 88 44 80 40 C74 46 50 46 42 41 C34 45 26 42 26 36 Z" fill="#fffaf0" stroke="rgba(90,80,40,.25)" strokeWidth="1.5" />
      <path d="M30 34 C28 60 34 92 42 116 L78 116 C86 92 92 60 90 34" fill="none" stroke="var(--text)" strokeOpacity=".55" strokeWidth="2.2" strokeDasharray="4 3" />
    </svg>
  );
}

function BeerPage({ beer, accent, tab, onRated }: { beer: Row; accent: string; tab: Tab; onRated: () => void }) {
  const slug = slugOf(beer.name);
  const abv = abvOf(beer.target_og, beer.target_fg);
  const ebc = Number(beer.target_ebc ?? 0), ibu = Number(beer.target_ibu ?? 0);
  const story = storyOf(beer.style);
  const go = (t: Tab) => { location.hash = t === "birra" ? slug : `${slug}/${t}`; };
  const TABS: [Tab, string, string][] = [["birra", "🍺", "La birra"], ["tavola", "🍽️", "A tavola"], ["degusta", "⭐", "Assaggia"]];
  return (
    <div style={{ ["--c" as string]: accent }}>
      <header className="vt-beer-hero">
        <a className="vt-back" href="#birre" aria-label="Tutte le birre"><ArrowLeft size={20} /> Le birre</a>
        <div className="vt-sun" />
        <BeerArt beer={beer} size={210} />
        <h1>{beer.name}</h1>
        <p className="vt-script">{beer.style}</p>
        {Number(beer.ratings) > 0 && <p className="vt-hero-stars"><Stars value={Math.round(Number(beer.avg_rating))} size={18} /> <span>{String(beer.avg_rating).replace(".", ",")} · {beer.ratings} {Number(beer.ratings) === 1 ? "assaggio" : "assaggi"}</span></p>}
      </header>
      <div className="vt-rope" />
      <nav className="vt-tabs">
        {TABS.map(([k, e, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => go(k)}><span>{e}</span>{l}</button>)}
      </nav>
      <main className="vt-main">
        {tab === "birra" && (
          <>
            <div className="vt-facts">
              {abv != null && <div><b>{abv.toFixed(1).replace(".", ",")}%</b><small>alcol</small></div>}
              {ibu > 0 && <div><b className="vt-hops">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= Math.min(5, Math.max(1, Math.round(ibu / 12))) ? "on" : ""} />)}</b><small>{ibuName(ibu)}</small></div>}
              {ebc > 0 && <div><i className="vt-swatch" style={{ background: ebcColor(ebc) }} /><small>{ebcName(ebc)}</small></div>}
            </div>
            {story && <p className="vt-tagline">{firstSentence(story)}</p>}
            <Notes desc={beer.description} />
            {story && <details className="vt-story"><summary><BookOpen size={16} /> Il racconto dello stile</summary><p>{story}</p></details>}
            <button className="vt-cta" onClick={() => go("tavola")}>Cosa ci mangio? <ChevronRight size={18} /></button>
          </>
        )}
        {tab === "tavola" && <Table beer={beer} onNext={() => go("degusta")} />}
        {tab === "degusta" && <Taste beer={beer} onRated={onRated} />}
      </main>
    </div>
  );
}

/** Le note della scheda («Aroma: agrumato · Gusto: fresco…») come piccole etichette con l'icona. */
function Notes({ desc }: { desc?: string | null }) {
  const ICON: Record<string, string> = { colore: "🎨", aspetto: "👁️", schiuma: "☁️", aroma: "👃", gusto: "👅", corpo: "💪", amaro: "🌿", luppolo: "🌿" };
  const parts = cleanDescription(desc).filter((p) => p.includes(":")).map((p) => { const [k, ...v] = p.split(":"); return [k.trim(), v.join(":").trim()]; }).filter(([, v]) => v);
  if (!parts.length) return null;
  return (
    <div className="vt-notes">
      {parts.slice(0, 6).map(([k, v]) => (
        <div key={k} className="vt-note"><span className="vt-note-i">{ICON[k.toLowerCase()] ?? "✦"}</span><span><small>{k}</small>{v}</span></div>
      ))}
    </div>
  );
}

function Table({ beer, onNext }: { beer: Row; onNext?: () => void }) {
  const p = pairingFor(beer.style);
  return (
    <>
      <p className="vt-tagline">{p.intro}</p>
      {COURSES.map((c, ci) => (
        <section key={c.key} className="vt-course" style={{ ["--k" as string]: COURSE_ACC[ci] }}>
          <h3>{c.label}</h3>
          <div className="vt-dishes">
            {p.dishes[c.key].map((d) => (
              <a key={d.name} className="vt-dish" href={dishRecipeUrl(d.name)} target="_blank" rel="noopener noreferrer">
                <span className="vt-dish-em">{d.emoji}</span>
                <strong>{d.name}</strong>
                <small>{d.why}</small>
                <span className="vt-dish-go">Ricetta ↗</span>
              </a>
            ))}
          </div>
        </section>
      ))}
      {onNext ? <button className="vt-cta" onClick={onNext}>L'hai assaggiata? Dacci il tuo voto <ChevronRight size={18} /></button>
        : <a className="vt-cta" href={`#degustazioni/${slugOf(beer.name)}`}>L'hai assaggiata? Dacci il tuo voto <ChevronRight size={18} /></a>}
    </>
  );
}

function Taste({ beer, onRated }: { beer: Row; onRated: () => void }) {
  const [list, setList] = useState<Row[] | null>(null);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const load = () => supabase.from("customer_tastings").select("id, name, rating, aroma, flavor, notes, created_at").eq("recipe_id", beer.id)
    .order("created_at", { ascending: false }).limit(30).then(({ data }) => setList(data ?? []));
  const [canRate, setCanRate] = useState(true);
  useEffect(() => { load(); supabase.rpc("showcase_tastings_on").then(({ data, error }) => setCanRate(error ? true : data !== false)); }, [beer.id]);
  return (
    <>
      {done ? <div className="vt-thanks"><Sparkles size={22} /> Grazie! Il tuo assaggio è arrivato al pastore. 🐑</div>
        : !canRate ? <p className="vt-muted">Gli assaggi sono chiusi, per ora. 🐑</p>
        : !open && <button className="vt-cta big" onClick={() => setOpen(true)}>⭐ Dai il tuo voto a {beer.name}</button>}
      {open && !done && <TasteForm recipeId={beer.id} title={beer.name} onClose={() => setOpen(false)} onSaved={() => { setDone(true); setOpen(false); load(); onRated(); }} />}
      <h3 className="vt-h3">Gli assaggi</h3>
      {list == null ? <p className="vt-muted">Carico…</p> : !list.length ? <p className="vt-muted">Nessun assaggio ancora: il primo è tuo!</p> : (
        <div className="vt-reviews">
          {list.map((t) => (
            <div key={t.id} className="vt-review">
              <div className="vt-review-head"><strong>{t.name}</strong><Stars value={t.rating} size={15} /></div>
              {[t.aroma, t.flavor].filter(Boolean).length > 0 && <small className="vt-muted">{[t.aroma, t.flavor].filter(Boolean).join(" · ")}</small>}
              {t.notes && <p>«{t.notes}»</p>}
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function TasteForm({ recipeId, beerName, title, onClose, onSaved }: { recipeId: string | null; beerName?: string | null; title: string; onClose: () => void; onSaved: () => void }) {
  const [t, setT] = useState<Row>({ name: (() => { try { return localStorage.getItem("vt-nome") ?? ""; } catch { return ""; } })() });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: unknown) => setT((x) => ({ ...x, [k]: v }));
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setErr("");
    const name = String(t.name ?? "").trim();
    if (name.length < 2) return setErr("Scrivi il tuo nome");
    if (!t.rating) return setErr("Dai un voto da 1 a 5 stelle");
    const f = joinFields(t);
    const cut = (x: unknown, n: number) => (x ? String(x).slice(0, n) : null);
    setBusy(true);
    const { error } = await supabase.from("customer_tastings").insert({
      recipe_id: recipeId, beer_name: recipeId ? null : cut(beerName, 80), name: name.slice(0, 60), rating: t.rating,
      appearance: cut(f.appearance, 300), aroma: cut(f.aroma, 300), flavor: cut(f.flavor, 300), mouthfeel: cut(f.mouthfeel, 300), notes: cut(f.notes, 600),
    });
    setBusy(false);
    if (error) return setErr("Non sono riuscito a salvare: riprova tra poco.");
    try { localStorage.setItem("vt-nome", name); } catch { /* niente */ }
    onSaved();
  };
  return (
    <form className="vt-form tc-form" onSubmit={save}>
      {title && <h3 className="vt-form-title">⭐ {title}</h3>}
      <label className="vt-name"><span className="tc-title">Il tuo nome *</span>
        <input value={t.name ?? ""} maxLength={60} autoComplete="given-name" placeholder="es. Giulia" onChange={(e) => set("name", e.target.value)} /></label>
      <div className="tc-final">
        <span className="tc-title">Quanto ti è piaciuta?</span>
        <Stars value={t.rating ?? 0} onChange={(v) => set("rating", v)} size={38} />
      </div>
      {CHOICES.map((c) => (c.scale
        ? <Scale key={c.key} label={c.label} options={c.options} value={t[c.key] ?? null} onChange={(v) => set(c.key, v)} />
        : c.multi ? <MultiChoice key={c.key} label={c.label} options={c.options} value={t[c.key] ?? ""} onChange={(v) => set(c.key, v)} />
        : <Choice key={c.key} label={c.label} options={c.options} value={t[c.key] ?? ""} onChange={(v) => set(c.key, v)} />))}
      <label className="block tc-pair"><span className="tc-title">🍽️ Con cosa l'hai bevuta?</span>
        <input value={t.pairing ?? ""} maxLength={120} placeholder="es. pizza, formaggi…" onChange={(e) => set("pairing", e.target.value)} /></label>
      <label className="block"><span className="tc-title">Due parole per noi</span>
        <textarea rows={2} maxLength={400} value={t.notes ?? ""} onChange={(e) => set("notes", e.target.value)} /></label>
      <p className="vt-muted small">Il tuo nome e il voto saranno visibili qui sotto.</p>
      {err && <p className="error">{err}</p>}
      <div className="vt-form-actions">
        <button className="vt-cta" disabled={busy}>{busy ? "Invio…" : "Invia il mio assaggio"}</button>
        <button type="button" className="vt-link" onClick={onClose}>Annulla</button>
      </div>
    </form>
  );
}

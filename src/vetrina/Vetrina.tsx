// Vetrina pubblica per i clienti (pagina /birre): le birre messe «In vetrina» dai soci,
// con la presentazione, gli abbinamenti a tavola e le degustazioni dei clienti (nome obbligatorio).
import { type ReactNode, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { supabase, type Row } from "../lib";
import { abvOf, cleanDescription, ebcColor, ebcName, ibuName } from "../beerLook";
import { COURSES, dishRecipeUrl, pairingFor } from "../pairings";
import { STYLE_STORY } from "../styleStories";
import { findStyle, STYLE_CO2 } from "../styleGuide";
import { FAMOUS_BEERS } from "../famousBeers";
import { slugOf } from "./slug";
import { CHOICES, Choice, MultiChoice, Scale, Stars, joinFields } from "../tastingKit";

const ACC = ["var(--gold)", "var(--teal)", "var(--magenta)", "var(--violet)", "var(--hop)"];
const COURSE_ACC = ["var(--gold)", "var(--teal)", "var(--magenta)", "var(--violet)"];
const IMG = (f: string) => `../${f}`;
const PHOTO_BASE = "https://yfinekpfymzpfhrlfpkz.supabase.co/storage/v1/object/public/vetrina/";

const storyOf = (style?: string | null) => (style && (STYLE_STORY[style] ?? STYLE_STORY[findStyle(style)?.name ?? ""])) || "";
const firstSentence = (t: string) => (t.match(/^.*?[.!?](\s|$)/)?.[0] ?? t).trim();

type Tab = "birra" | "tavola" | "degusta";

export function Vetrina() {
  const [beers, setBeers] = useState<Row[] | null>(null);
  const [err, setErr] = useState(false);
  const [hash, setHash] = useState(() => decodeURIComponent(location.hash.slice(1)));
  useEffect(() => {
    supabase.rpc("showcase_beers").then(({ data, error }) => { if (error) setErr(true); setBeers((data as Row[]) ?? []); });
    // cambiando birra si torna in cima; cambiando linguetta della stessa birra si resta alla stessa altezza
    const on = () => {
      const h = decodeURIComponent(location.hash.slice(1));
      const y = window.scrollY;
      setHash((prev) => {
        const main = document.querySelector(".vt-main") as HTMLElement | null;
        if (main) main.style.minHeight = "";
        if (prev.split("/")[0] === h.split("/")[0]) {
          // se la nuova linguetta è più corta, la pagina non si accorcia sotto il punto in cui sei
          if (main) main.style.minHeight = `${Math.max(0, y + window.innerHeight - main.offsetTop - 120)}px`;
          window.scrollTo(0, y);
          requestAnimationFrame(() => window.scrollTo(0, y));
        } else window.scrollTo(0, 0);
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
      <a className="vt-topbar" href="#" aria-label="Good Shepherd Beer · pagina iniziale"><img src={IMG("insegna.webp")} alt="Good Shepherd Beer · birra da pascolo" /></a>
      {beer ? <BeerPage beer={beer} accent={ACC[idx % ACC.length]} tab={(tab as Tab) ?? "birra"} onRated={reload} />
        : slug === "birre" ? <BeersList beers={beers} err={err} />
        : slug === "degustazioni" ? <TastingsSection beers={beers ?? []} pick={tab} onRated={reload} />
        : slug === "abbinamenti" ? <PairingsSection beers={beers ?? []} pick={tab} />
        : slug === "storia" ? <StorySection />
        : <Home beers={beers} />}
      <footer className="vt-foot">
        <img src={IMG("mascotte-faccia.webp")} alt="" />
        <span>Good Shepherd Beer · <em>birre da pascolo</em></span>
        <small>Birra artigianale fatta in casa da amici. Bevi responsabilmente.</small>
      </footer>
    </div>
  );
}

const SECTIONS: [string, string, string][] = [
  ["birre", "Le nostre birre", "Scoprile una per una"],
  ["degustazioni", "Degustazioni", "Dicci com'è"],
  ["abbinamenti", "Abbinamenti", "Cosa mangiarci"],
  ["storia", "La nostra storia", "Come è nato il pastore"],
];

function Home({ beers }: { beers: Row[] | null }) {
  return (
    <>
      <h1 className="vt-sr">Good Shepherd Beer · birre da pascolo</h1>
      <main className="vt-main">
        <a href="#birre" className="vt-patch" aria-label="Le nostre birre">
          <img src={IMG("btn-birre4.webp")} alt="Le nostre birre" />
        </a>
        <a href="#degustazioni" className="vt-patch" aria-label="Degustazioni">
          <img src={IMG("btn-degustazioni.webp")} alt="Degustazioni" />
        </a>
        <a href="#abbinamenti" className="vt-patch" aria-label="Abbinamenti">
          <img src={IMG("btn-abbinamenti.webp")} alt="Abbinamenti" />
        </a>
        <a href="#storia" className="vt-patch" aria-label="La nostra storia">
          <img src={IMG("btn-storia.webp")} alt="La nostra storia" />
        </a>
        <a href={waLink("Ciao GoodShepherdBeer, ti contatto per assaggiare le vostre birre. Come posso fare?")} target="_blank" rel="noopener" className="vt-patch" aria-label="Contattaci su WhatsApp">
          <img src={IMG("btn-contatti.webp")} alt="Contattaci" />
        </a>
      </main>
    </>
  );
}

/** Testata delle sezioni: torna alla pagina iniziale. */
/** Colori dei bordi a corda delle tre toppe. */
const PATCH_C: Record<string, string> = { birre: "#6f9a2a", degustazioni: "#8a2236", abbinamenti: "#2f5c94", storia: "#8a4f2a", contatti: "#d9a21b" };

/** Link WhatsApp con un messaggio già pronto. */
const waLink = (text: string) => `https://wa.me/393295398982?text=${encodeURIComponent(text)}`;

/** La nostra storia. */
function StorySection() {
  return (
    <>
      <SectionHead k="storia" />
      <main className="vt-main" style={{ ["--c" as string]: PATCH_C.storia }}>
        <div className="vt-prose">
          <p><em>Tutto è cominciato su un pianerottolo.</em></p>
          <p>Tre porte nello stesso palazzo, tre persone che per anni si sono incrociate sulle scale con un «buongiorno» e poco più.
            Poi, come succede alle cose buone, il tempo ha fatto il suo lavoro: un caffè, una cena, una serata che si allunga.
            E da vicini di casa siamo diventati amici.</p>
          <p>Una sera, tra un bicchiere e l'altro, uno di noi butta lì l'idea: <i>«E se la birra provassimo a farla noi?»</i>{" "}
            Le serate insieme c'erano già: mancava solo qualcosa da condividere con le mani, oltre che con il bicchiere.</p>
          <p>Così cominciano le serate davanti ai video, a cercare di capire cosa siano mosto, luppolatura e fermentazione.
            Compriamo il kit, i pentoloni, i termometri, e la cucina si trasforma in un piccolo laboratorio che profuma di cereali.</p>
          <p>Ma prima di accendere il fuoco, al secondo di noi viene in mente la mossa giusta: <i>«Conosco uno che la birra la fa davvero.»</i>{" "}
            Per la prima cotta convochiamo lui, il mastro birraio. Preciso, meticoloso, con la pazienza di chi sa che ogni grado
            e ogni minuto contano. Ci guida passo dopo passo e, senza accorgercene, ci passa qualcosa di più delle tecniche:
            il piacere di fare le cose per bene.</p>
          <p>Da lì il mondo della birra, che già ci piaceva, ci prende per davvero. Impariamo a riconoscere gli stili, giriamo per eventi
            e festival, facciamo domande a chiunque abbia un boccale in mano. Frequentiamo anche un corso di degustazione,
            per affinare il palato e capire meglio cosa cercare nel bicchiere e cosa mettere nel pentolone.</p>
          <p>Le prime cotte nascono dai kit già pronti. Ma dura poco: presto la voglia di metterci del nostro vince,
            e cominciamo a scrivere le nostre ricette. Le facciamo in casa, con calma, come si faceva una volta,
            e le portiamo a tavola con amici e parenti.</p>
          <p>Il nome? Un buon pastore si prende cura del suo gregge senza fretta. Noi facciamo lo stesso con ogni cotta.
            Sono birre da pascolo: semplici, sincere, fatte per essere bevute insieme.</p>
          <p><em>E la storia, per fortuna, è appena cominciata.</em></p>
        </div>
        <a className="vt-cta vt-wa" href="#birre">Scopri le nostre birre</a>
      </main>
    </>
  );
}


function SectionHead({ k }: { k: string }) {
  const i = SECTIONS.findIndex((x) => x[0] === k);
  const [, l, sub] = SECTIONS[i];
  return (
    <>
      <header className="vt-sec-title" style={{ ["--c" as string]: PATCH_C[k] }}>
        <h1 className="vt-sec-patch"><img src={IMG(k === "birre" ? "btn-birre4.webp" : `btn-${k}.webp`)} alt={l} /></h1>
        <p className="vt-sub">{sub}</p>
      </header>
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
        {beers && !beers.length && !err && <p className="vt-muted">Presto qui le nostre birre.</p>}
        <div className="vt-grid">
          {beers?.map((b, i) => (
            <a key={b.id} href={`#${slugOf(b.name)}`} className="vt-card" style={{ ["--c" as string]: ACC[i % ACC.length] }}>
              <BeerArt beer={b} size={190} />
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
        {!beers.length ? <p className="vt-muted">Presto qui le nostre birre.</p> : (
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
    <div className={"vt-picker" + (beers.length <= 4 ? " fit" : "")}>
      {beers.map((b, i) => {
        const inner = <><BeerArt beer={b} size={92} /><span>{b.name}</span></>;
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
  const [open, setOpen] = useState(false);
  const choose = (id: string | null, txt: string | null) => { setSel(id); setOther(txt); setDone(null); setOpen(false); };
  const shown = (recent ?? []).filter((t) => beers.some((b) => b.id === t.recipe_id));
  return (
    <>
      <SectionHead k="degustazioni" />
      <main className="vt-main">
        {done ? <div className="vt-thanks">Grazie! Il tuo assaggio di {done} è arrivato al pastore.</div>
          : !canRate ? <p className="vt-muted">Gli assaggi sono chiusi, per ora.</p> : (
          <>
            <h2 className="vt-h3 vt-center">Quale birra hai assaggiato?</h2>
            {beers.length > 0 && <BeerPicker beers={beers} sel={sel} onPick={(b) => choose(b.id, null)} />}
            {sel && !open && <button className="vt-cta big" onClick={() => setOpen(true)}>Raccontaci la tua esperienza</button>}
            {open && (sel || (other != null && other.trim().length >= 2)) && (
              <TasteForm key={sel ?? "altra"} recipeId={sel} beerName={sel ? null : other!.trim()} title={chosenName ?? ""}
                onClose={() => choose(null, null)} onSaved={() => { setDone(chosenName ?? "birra"); loadRecent(); onRated(); }} />
            )}
          </>
        )}
        <h3 className="vt-h3">Gli ultimi assaggi</h3>
        {recent == null ? <p className="vt-muted">Carico…</p> : !shown.length ? <p className="vt-muted">Nessun assaggio ancora: il primo è tuo!</p> : (
          <div className="vt-reviews">
            {shown.map((t) => (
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

/** Immagine della birra: la foto caricata dai soci oppure la nostra bottiglia con l'etichetta. */
function BeerArt({ beer, size }: { beer: Row; size: number }) {
  if (beer.photo) return <span className="vt-art vt-photo" style={{ width: size, height: size }}><img src={PHOTO_BASE + beer.photo} alt={beer.name} loading="lazy" /></span>;
  return <span className="vt-art vt-bottle" style={{ width: size, height: size }}><img src={IMG("bottiglia-gs2.webp")} alt={`Bottiglia di ${beer.name}`} loading="lazy" style={{ height: size, width: Math.round(size * 0.367) }} /></span>;
}

function BeerPage({ beer, accent, tab, onRated }: { beer: Row; accent: string; tab: Tab; onRated: () => void }) {
  const slug = slugOf(beer.name);
  const abv = abvOf(beer.target_og, beer.target_fg);
  const ebc = Number(beer.target_ebc ?? 0), ibu = Number(beer.target_ibu ?? 0);
  const go = (t: Tab) => { location.hash = t === "birra" ? slug : `${slug}/${t}`; };
  const TABS: [Tab, string][] = [["birra", "La birra"], ["degusta", "Assaggia"], ["tavola", "A tavola"]];
  return (
    <div style={{ ["--c" as string]: accent }}>
      <header className="vt-beer-hero">
        <a className="vt-back" href="#birre" aria-label="Tutte le birre"><ArrowLeft size={22} strokeWidth={2.6} /></a>
        <BeerArt beer={beer} size={260} />
        <h1>{beer.name}</h1>
        <p className="vt-script">{beer.style}</p>
        {Number(beer.ratings) > 0 && <p className="vt-hero-stars"><Stars value={Math.round(Number(beer.avg_rating))} size={18} /> <span>{String(beer.avg_rating).replace(".", ",")} · {beer.ratings} {Number(beer.ratings) === 1 ? "assaggio" : "assaggi"}</span></p>}
      </header>
      <nav className="vt-tabs">
        {TABS.map(([k, l]) => <button key={k} className={tab === k ? "on" : ""} onClick={() => go(k)}>{l}</button>)}
      </nav>
      <main className="vt-main">
        {tab === "birra" && (
          <>
            <div className="vt-facts">
              {abv != null && <div><b>{abv.toFixed(1).replace(".", ",")}%</b><small>alcol</small></div>}
              {ibu > 0 && <div><b className="vt-word">{ibu < 12 ? "lieve" : ibu < 25 ? "gentile" : ibu < 40 ? "bilanciato" : "deciso"}</b><small>amaro</small></div>}
              {ebc > 0 && <div><i className="vt-swatch" style={{ background: ebcColor(ebc) }} /><small>{ebcName(ebc)}</small></div>}
            </div>
            <Meters beer={beer} />
            <Describe beer={beer} />
            <Notes desc={beer.description} />
            <a className="vt-cta vt-wa" target="_blank" rel="noopener"
              href={waLink(`Ciao GoodShepherdBeer, ti contatto per assaggiare la ${beer.name}. Come posso fare?`)}>
              Contattaci per assaggiarla</a>
            <button className="vt-cta" onClick={() => go("degusta")}>Raccontaci la tua esperienza <ArrowRight size={18} /></button>
          </>
        )}
        {tab === "degusta" && <Taste beer={beer} onRated={onRated} onNext={() => go("tavola")} />}
        {tab === "tavola" && <Table beer={beer} cta={null} />}
      </main>
    </div>
  );
}

const fmt = (n: number, d = 1) => n.toFixed(d).replace(".", ",");
const lvl = (v: number, cuts: number[]) => 1 + cuts.filter((c) => v >= c).length;

/** Gli indicatori a barre: alcol, amaro, corpo, equilibrio, frizzantezza. */
function Meters({ beer }: { beer: Row }) {
  const og = Number(beer.target_og ?? 0), fg = Number(beer.target_fg ?? 0), ibu = Number(beer.target_ibu ?? 0);
  const abv = abvOf(beer.target_og, beer.target_fg);
  const st = findStyle(beer.style);
  const co2 = st && STYLE_CO2[st.name] ? (STYLE_CO2[st.name][0] + STYLE_CO2[st.name][1]) / 2 : null;
  const bugu = og > 1 && ibu > 0 ? ibu / ((og - 1) * 1000) : null;
  const rows: [string, number, string, string][] = [];
  if (abv != null) rows.push(["Alcol", lvl(abv, [4, 5, 6, 7.5]), "leggera", "robusta"]);
  if (ibu > 0) rows.push(["Amaro", lvl(ibu, [12, 20, 30, 45]), "morbida", "amara"]);
  if (fg > 1) rows.push(["Corpo", lvl(fg, [1.007, 1.010, 1.013, 1.017]), "secca", "piena"]);
  if (bugu != null) rows.push(["Equilibrio", lvl(bugu, [0.3, 0.42, 0.55, 0.75]), "maltata", "luppolata"]);
  if (co2 != null) rows.push(["Frizzantezza", lvl(co2, [2.0, 2.4, 2.7, 3.1]), "tranquilla", "vivace"]);
  if (!rows.length) return null;
  return (
    <div className="vt-meters">
      {rows.map(([l, v, a, b]) => (
        <div key={l} className="vt-meter">
          <span className="vt-meter-l">{l}</span>
          <span className="vt-meter-bar">{[1, 2, 3, 4, 5].map((n) => <i key={n} className={n <= v ? "on" : ""} />)}</span>
          <span className="vt-meter-ends"><small>{a}</small><small>{b}</small></span>
        </div>
      ))}
    </div>
  );
}

/** Il racconto della birra: lo stile, com'è nel bicchiere, al naso, in bocca, e la nostra rispetto allo stile. */
function Describe({ beer }: { beer: Row }) {
  const st = findStyle(beer.style);
  const s = st?.info;
  const story = storyOf(beer.style);
  const abv = abvOf(beer.target_og, beer.target_fg);
  const fg = Number(beer.target_fg ?? 0), ibu = Number(beer.target_ibu ?? 0), ebc = Number(beer.target_ebc ?? 0);
  // un ritratto a parole, senza numeri: forza, corpo, amaro, colore e il momento giusto per berla
  const strength = abv == null ? "" : abv < 4.5 ? "leggera e beverina" : abv < 6 ? "di giusta forza" : abv < 7.5 ? "calda e generosa" : "potente, da meditazione";
  const body = fg <= 1 ? "" : fg < 1.008 ? "secca e scattante" : fg < 1.013 ? "scorrevole e fresca" : "morbida e avvolgente";
  const bitter = ibu <= 0 ? "" : ibu < 12 ? "quasi senza amaro" : ibu < 25 ? "con un amaro gentile che non stanca" : ibu < 40 ? "con un amaro ben bilanciato" : "con un amaro deciso, per chi ama il luppolo";
  const moment = abv == null ? "" : abv < 5 ? "È la birra da stappare con gli amici in una sera d'estate, un sorso tira l'altro."
    : abv < 6.5 ? "Perfetta per una cena in compagnia o per una chiacchierata al tramonto."
    : "Da sorseggiare con calma, magari davanti al camino, lasciando che si scaldi nel bicchiere.";
  const traits = [strength, body].filter(Boolean).join(", ");
  const portrait = traits || bitter ? `Una birra ${ebc > 0 ? `dal colore ${ebcName(ebc)}, ` : ""}${traits}${bitter ? ` ${bitter}` : ""}. ${moment}` : "";
  const famous = st ? FAMOUS_BEERS[st.name] ?? [] : [];
  if (!story && !s && !portrait) return null;
  return (
    <section className="vt-desc">
      <h3 className="vt-h3">Com'è questa birra</h3>
      {portrait && <p className="vt-lead">{portrait}</p>}
      {s && (
        <dl className="vt-sense">
          <div><dt>Nel bicchiere</dt><dd>{s.look}</dd></div>
          <div><dt>Al naso</dt><dd>{s.aroma}</dd></div>
          <div><dt>In bocca</dt><dd>{s.taste}</dd></div>
        </dl>
      )}
      {famous.length > 0 && <p className="vt-muted">Ti ricorda {famous.map((f) => `${f.name} (${f.brewery})`).join(", ").replace(/, ([^,]*)$/, " o $1")}: se ti piacciono, questa fa per te.</p>}
      {story && (
        <>
          <h3 className="vt-h3">La storia dello stile</h3>
          <p>{story}</p>
          {s?.origin && <p className="vt-muted">Terra d'origine: {s.origin}.</p>}
        </>
      )}
    </section>
  );
}

/** Le note della scheda («Aroma: agrumato · Gusto: fresco…») come piccole etichette con l'icona. */
function Notes({ desc }: { desc?: string | null }) {
    const parts = cleanDescription(desc).filter((p) => p.includes(":")).map((p) => { const [k, ...v] = p.split(":"); return [k.trim(), v.join(":").trim()]; }).filter(([, v]) => v);
  if (!parts.length) return null;
  return (
    <div className="vt-notes">
      {parts.slice(0, 6).map(([k, v]) => <div key={k} className="vt-note"><small>{k}</small><span>{v}</span></div>)}
    </div>
  );
}

function Table({ beer, cta }: { beer: Row; cta?: ReactNode }) {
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
                <span className="vt-dish-em" aria-hidden="true">{d.emoji}</span>
                <strong>{d.name}</strong>
                <small>{d.why}</small>
                <span className="vt-dish-go">Ricetta →</span>
              </a>
            ))}
          </div>
        </section>
      ))}
      {cta !== undefined ? cta : <a className="vt-cta" href={`#degustazioni/${slugOf(beer.name)}`}>Raccontaci la tua esperienza <ArrowRight size={18} /></a>}
    </>
  );
}

function Taste({ beer, onRated, onNext }: { beer: Row; onRated: () => void; onNext?: () => void }) {
  const [list, setList] = useState<Row[] | null>(null);
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const load = () => supabase.from("customer_tastings").select("id, name, rating, aroma, flavor, notes, created_at").eq("recipe_id", beer.id)
    .order("created_at", { ascending: false }).limit(30).then(({ data }) => setList(data ?? []));
  const [canRate, setCanRate] = useState(true);
  useEffect(() => { load(); supabase.rpc("showcase_tastings_on").then(({ data, error }) => setCanRate(error ? true : data !== false)); }, [beer.id]);
  return (
    <>
      <div className="vt-invite">
        <p><em>Com'è andata con la {beer.name}?</em></p>
        <p>Ogni birra che versiamo nasce in casa, tra amici, con tanta pazienza e qualche pentolone di troppo.
          Per questo il tuo parere per noi vale oro: ci dice se siamo sulla strada giusta o se la prossima cotta va ritoccata.</p>
        <p>Raccontaci cosa hai sentito nel bicchiere: il primo profumo, il sapore che ti è rimasto in bocca, il momento in cui l'hai bevuta
          e con chi. Non servono parole da esperti: bastano le tue, anche solo una riga e qualche stella.</p>
      </div>
      {done ? <div className="vt-thanks">Grazie! Il tuo assaggio è arrivato al pastore.</div>
        : !canRate ? <p className="vt-muted">Gli assaggi sono chiusi, per ora.</p>
        : !open && <button className="vt-cta big" onClick={() => setOpen(true)}>Raccontaci la tua esperienza</button>}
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
      {onNext && <button className="vt-cta ghost" onClick={onNext}>Cosa ci mangio? <ArrowRight size={18} /></button>}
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
      {title && <h3 className="vt-form-title">{title}</h3>}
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
      <label className="block tc-pair"><span className="tc-title">Con cosa l'hai bevuta?</span>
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

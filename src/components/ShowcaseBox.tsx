import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import { Download, ExternalLink, ImagePlus, Store, Trash2 } from "lucide-react";
import { supabase, errMsg, type Row } from "../lib";
import { slugOf } from "../vetrina/slug";

const PHOTO_BASE = "https://yfinekpfymzpfhrlfpkz.supabase.co/storage/v1/object/public/vetrina/";
/** Indirizzo pubblico della birra nella vetrina (vale sia per l'indirizzo lungo sia per quello corto del sito). */
export const showcaseUrl = (name: string) => new URL("birre/", location.href.split("#")[0]).href + "#" + slugOf(name);

/** Riduce la foto (lato lungo 1200 px, JPEG). */
async function shrink(file: File): Promise<Blob> {
  try {
    const img = await createImageBitmap(file);
    const k = Math.min(1, 1200 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise<Blob>((ok) => c.toBlob((b) => ok(b ?? file), "image/jpeg", 0.85));
  } catch { return file; }
}

/** Scheda della ricetta → «In vetrina»: la birra visibile ai clienti, con foto e QR da stampare sull'etichetta. */
export function ShowcaseBox({ recipe, canEdit, onSaved }: { recipe: Row; canEdit: boolean; onSaved: (r: Row) => void }) {
  const [qr, setQr] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const url = showcaseUrl(recipe.name);
  const on = Boolean(recipe.showcase);
  useEffect(() => {
    if (!on) return;
    QRCode.toDataURL(url, { margin: 2, width: 1024, errorCorrectionLevel: "M", color: { dark: "#2c3414", light: "#ffffff" } }).then(setQr).catch(() => setQr(""));
  }, [url, on]);

  const save = async (patch: Row) => {
    setErr("");
    const { data, error } = await supabase.from("recipes").update(patch).eq("id", recipe.id).select().single();
    if (error) return setErr(/showcase|column|schema cache/i.test(error.message) ? "Manca un aggiornamento del database: esegui su Supabase il file 0036_vetrina_clienti.sql." : errMsg(error));
    onSaved(data);
  };
  const upload = async (f?: File) => {
    if (!f) return;
    setBusy(true); setErr("");
    try {
      const path = `${recipe.id}/${Date.now()}.jpg`;
      const { error } = await supabase.storage.from("vetrina").upload(path, await shrink(f), { contentType: "image/jpeg" });
      if (error) throw error;
      const old = recipe.showcase_photo;
      await save({ showcase_photo: path });
      if (old) await supabase.storage.from("vetrina").remove([old]);
    } catch (e) { setErr(errMsg(e)); } finally { setBusy(false); if (fileRef.current) fileRef.current.value = ""; }
  };
  const removePhoto = async () => {
    if (!confirm("Togliere la foto? In vetrina torna il bicchiere disegnato.")) return;
    const old = recipe.showcase_photo;
    await save({ showcase_photo: null });
    if (old) await supabase.storage.from("vetrina").remove([old]);
  };

  return (
    <div className="showcase-box">
      <div className="showcase-head">
        <Store size={20} />
        <strong>In vetrina</strong>
        <label className="switch">
          <input type="checkbox" checked={on} disabled={!canEdit} onChange={() => save({ showcase: !on })} />
          <span>{on ? "Visibile ai clienti" : "Solo per i soci"}</span>
        </label>
      </div>
      {!on && <p className="muted small">Accendila per mostrarla ai clienti nella vetrina, con abbinamenti e assaggi, e per avere il QR da stampare sull'etichetta.</p>}
      {on && (
        <div className="showcase-body">
          {qr && <img className="showcase-qr" src={qr} alt={`QR per ${recipe.name}`} />}
          <div className="showcase-actions">
            <a className="btn" href={url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> Apri la vetrina</a>
            {qr && <a className="btn" href={qr} download={`qr-${slugOf(recipe.name)}.png`}><Download size={16} /> Scarica il QR</a>}
            {canEdit && <button type="button" className="btn" disabled={busy} onClick={() => fileRef.current?.click()}><ImagePlus size={16} /> {busy ? "Carico…" : recipe.showcase_photo ? "Cambia foto" : "Metti una foto"}</button>}
            {canEdit && recipe.showcase_photo && <button type="button" className="btn" onClick={removePhoto}><Trash2 size={16} /> Togli foto</button>}
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => upload(e.target.files?.[0])} />
          </div>
          {recipe.showcase_photo && <img className="showcase-photo" src={PHOTO_BASE + recipe.showcase_photo} alt="" />}
          <p className="muted small showcase-url">{url}</p>
        </div>
      )}
      {err && <p className="error">{err}</p>}
    </div>
  );
}

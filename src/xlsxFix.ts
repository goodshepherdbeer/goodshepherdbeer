import { unzipSync, zipSync, strFromU8, strToU8 } from "fflate";

/** Alcuni .xlsx (es. quelli generati da script) hanno celle «inlineStr» vuote o con testo formattato
    che read-excel-file non sa leggere: le riscrivo in una forma standard prima di leggerle. */
export async function fixXlsx(f: File): Promise<File> {
  try {
    const files = unzipSync(new Uint8Array(await f.arrayBuffer()));
    let changed = false;
    for (const name of Object.keys(files)) {
      if (!/^xl\/worksheets\/.*\.xml$/.test(name)) continue;
      const xml = strFromU8(files[name]);
      if (!xml.includes("inlineStr")) continue;
      const out = xml
        // <c ... t="inlineStr"/> e <c ... t="inlineStr"></c> vuote → cella vuota
        .replace(/<c([^>]*?)\s+t="inlineStr"([^>]*?)\/>/g, "<c$1$2/>")
        .replace(/<c([^>]*?)\s+t="inlineStr"([^>]*?)>\s*<\/c>/g, "<c$1$2/>")
        // testo a più pezzi (<r><t>…</t></r>) → un solo <t>
        .replace(/<is>([\s\S]*?)<\/is>/g, (_, inner: string) => {
          const parts = [...inner.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]);
          return `<is><t xml:space="preserve">${parts.join("")}</t></is>`;
        });
      if (out !== xml) { files[name] = strToU8(out); changed = true; }
    }
    if (!changed) return f;
    return new File([zipSync(files)], f.name, { type: f.type });
  } catch { return f; }
}

/** Nome della birra → pezzo dell'indirizzo della vetrina (es. «Saison Weiss» → saison-weiss). */
export const slugOf = (name: string) => name.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/**
 * How a garment part is named in the UI.
 * 1. A localised term when the part is known, keyed by the manifest's part name: for a created garment (its state has
 *    a `garment`; each part's name is its region) the builder's glossary (`garment.regions`), so /create and the studio
 *    use the same words; for library and imported garments the atelier terms (`workspace.partNames`).
 * 2. Otherwise identifier-like names ("front-panel", "button_detail") read as words ("Front panel").
 * 3. Names a designer typed ("Sleeve, left") are kept exactly. The raw id stays visible in the part's details.
 */
export type PartNameDictionary = Readonly<Record<string, string>>;

const IDENTIFIER = /^[a-z0-9]+(?:[-_.][a-z0-9]+)*$/;

function lookup(dict: PartNameDictionary, key: string): string | undefined {
  return Object.hasOwn(dict, key) && typeof dict[key] === "string" ? dict[key] : undefined;
}

export function displayPartName(name: string | undefined | null, id: string, dict?: PartNameDictionary): string {
  const raw = (name ?? "").trim() || id;
  if (dict) {
    const key = raw.toLowerCase().replace(/[\s_.]+/g, "-");
    const hit = lookup(dict, key) ?? lookup(dict, id.toLowerCase().replace(/^p\d+-/, ""));
    if (hit) return hit;
  }
  if (!IDENTIFIER.test(raw)) return raw;
  const words = raw.replace(/[-_.]+/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** The dictionary from a messages object (client: useMessages(); server: getMessages()). */
export function partNamesFrom(messages: unknown): PartNameDictionary {
  const ws = (messages as { workspace?: { partNames?: unknown } } | null)?.workspace?.partNames;
  return ws && typeof ws === "object" ? (ws as PartNameDictionary) : {};
}

/** The builder's names for a created garment's regions (`garment.regions`, product's glossary). */
export function regionNamesFrom(messages: unknown): PartNameDictionary {
  const g = (messages as { garment?: { regions?: unknown } } | null)?.garment?.regions;
  return g && typeof g === "object" ? (g as PartNameDictionary) : {};
}

/** The dictionary for one design: `garment` when its state has a spec (a created garment). */
export function partNamesFor(messages: unknown, garment: boolean): PartNameDictionary {
  const atelier = partNamesFrom(messages);
  return garment ? { ...atelier, ...regionNamesFrom(messages) } : atelier;
}

/**
 * Library fabrics for the landing's garment band, read from codex-assets' catalogue (public/library/catalog.json).
 * Only tintable fabrics, so a chosen colour always shows on the cloth; names in the visitor's language.
 */
import catalog from "../../../public/library/catalog.json";
import type { BandFabric } from "./garment-band";

const SHOWN = ["wool-coating", "crepe-satin", "linen", "denim", "velvet", "leather-smooth"] as const;

type Material = { id: string; name: Record<string, string>; thumbnail?: string; tintable?: boolean };

export function bandFabrics(locale: string): BandFabric[] {
  const materials = ((catalog as { materials?: Material[] }).materials ?? []).filter((m) => m.tintable && m.thumbnail);
  return SHOWN.flatMap((id) => {
    const m = materials.find((x) => x.id === id);
    return m ? [{ id: m.id, name: m.name[locale] ?? m.name.en ?? m.id, thumbnail: m.thumbnail! }] : [];
  });
}

/**
 * The library as the atelier needs it: fabrics from the catalog (public/library/catalog.json) and garments /
 * accessories as imported assets (with blob hashes, so they can be placed in a design state).
 */
import "server-only";
import type { LibraryCatalog } from "@/contracts/asset";
import { loadCatalog } from "@/server/library";
import { listLibraryAssets, type LibraryAssetDTO } from "@/server/queries";
import type { LibraryData, LibraryFabric, LibraryItem } from "../data/types";

function fabricOf(m: LibraryCatalog["materials"][number]): LibraryFabric {
  return {
    id: m.id,
    name: m.name,
    description: m.description,
    category: m.category,
    thumbnail: m.thumbnail,
    baseColorMap: m.maps?.baseColor ?? null,
    tintable: m.tintable,
    tileSizeCm: m.tileSizeCm,
    defaults: {
      color: m.defaults.color,
      roughness: m.defaults.roughness,
      metalness: m.defaults.metalness,
      sheen: m.defaults.sheen,
      sheenColor: m.defaults.sheenColor,
    },
    license: { license: m.license.license, author: m.license.author, title: m.license.title, sourceUrl: m.license.sourceUrl, attribution: m.license.attribution },
  };
}

export function libraryItemOf(a: LibraryAssetDTO): LibraryItem {
  const name = a.names ?? { en: a.name, uz: a.name, ru: a.name };
  return {
    id: a.libraryId,
    kind: a.kind,
    name,
    category: a.category,
    thumbnail: a.thumbnailUrl ?? "",
    bounds: { min: a.manifest.bounds.min, max: a.manifest.bounds.max },
    triangles: a.manifest.triangles,
    asset: { id: a.id, blobHash: a.blobHash },
    license: a.license
      ? { license: a.license.license, author: a.license.author, title: a.license.title, sourceUrl: a.license.sourceUrl, attribution: a.license.attribution }
      : { license: "Original", author: "", title: a.name, sourceUrl: "", attribution: null },
  };
}

export async function loadLibrary(): Promise<LibraryData> {
  const catalog = loadCatalog();
  let assets: LibraryAssetDTO[] = [];
  try {
    assets = (await listLibraryAssets()) ?? [];
  } catch (err) {
    console.error("[atelier] library assets unavailable", err);
  }
  return {
    fabrics: catalog ? catalog.materials.map(fabricOf) : [],
    garments: assets.filter((a) => a.kind === "garment").map(libraryItemOf),
    accessories: assets.filter((a) => a.kind === "accessory").map(libraryItemOf),
    error: catalog ? null : "missing",
  };
}

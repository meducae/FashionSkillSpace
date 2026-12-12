import { libraryCatalogSchema, type LibraryCatalog } from "@/contracts/asset";

let catalog: Promise<LibraryCatalog> | undefined;
export function loadCatalog(): Promise<LibraryCatalog> {
  return catalog ??= fetch("/library/catalog.json", { credentials: "same-origin" }).then(async r => {
    if (!r.ok) throw new Error(`Library catalog (HTTP ${r.status})`);
    return libraryCatalogSchema.parse(await r.json());
  }).catch(error => { catalog = undefined; throw error; });
}

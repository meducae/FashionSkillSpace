/** Name/lookup helpers derived from the bootstrap, shared by panels, change lists and dialogs. */
import type { AssetPart } from "@/contracts/asset";
import type { DesignState } from "@/contracts/design-state";
import type {
  AlternativeSummary,
  Locale,
  ProjectMemberDTO,
  UserSummary,
  VersionSummary,
} from "@/contracts/domain";
import type { DescribeContext } from "../changes/describe";
import type { LibraryFabric, LibraryItem, WorkspaceBootstrap } from "./types";
import { displayPartName, type PartNameDictionary } from "./part-name";

export interface Lookups {
  parts: AssetPart[];
  part(id: string): AssetPart | undefined;
  fabric(id: string): LibraryFabric | undefined;
  libraryItemByAssetId(assetId: string): LibraryItem | undefined;
  assetName(assetId: string): string | null;
  member(userId: string): ProjectMemberDTO | undefined;
  user(userId: string): UserSummary | undefined;
  version(id: string): VersionSummary | undefined;
  alternative(id: string): AlternativeSummary | undefined;
  line: AlternativeSummary | undefined;
  describeContext(state: DesignState | null): DescribeContext;
  localized(text: { en: string; uz: string; ru: string }): string;
}

export function buildLookups(boot: WorkspaceBootstrap, locale: Locale, partNames: PartNameDictionary = {}): Lookups {
  const parts = [...boot.baseAsset.manifest.parts]
    .sort((a, b) => a.materialIndex - b.materialIndex)
    .map((p) => ({ ...p, name: displayPartName(p.name, p.id, partNames) }));
  const partMap = new Map(parts.map((p) => [p.id, p]));
  const fabrics = new Map(boot.library.fabrics.map((f) => [f.id, f]));
  const byAsset = new Map<string, LibraryItem>();
  for (const item of [...boot.library.accessories, ...boot.library.garments]) {
    if (item.asset) byAsset.set(item.asset.id, item);
  }
  const members = new Map(boot.project.members.map((m) => [m.user.id, m]));
  const versions = new Map(boot.versions.map((v) => [v.id, v]));
  const alternatives = new Map(boot.design.alternatives.map((a) => [a.id, a]));
  const localized = (text: { en: string; uz: string; ru: string }) => text[locale] || text.en;
  const identity = boot.brief?.identity;
  const paletteNames = new Map(
    (identity?.palette ?? []).map((hex, i) => [hex.toLowerCase(), identity?.paletteNames?.[i] ?? null] as const),
  );

  const assetName = (assetId: string): string | null => {
    const item = byAsset.get(assetId);
    if (item) return localized(item.name);
    if (assetId === boot.baseAsset.id) return boot.baseAsset.name;
    return boot.assetNames[assetId] ?? null;
  };

  const user = (id: string): UserSummary | undefined => {
    const m = members.get(id);
    if (m) return m.user;
    for (const v of boot.versions) if (v.author.id === id) return v.author;
    return undefined;
  };

  return {
    parts,
    part: (id) => partMap.get(id),
    fabric: (id) => fabrics.get(id),
    libraryItemByAssetId: (assetId) => byAsset.get(assetId),
    assetName,
    member: (id) => members.get(id),
    user,
    version: (id) => versions.get(id),
    alternative: (id) => alternatives.get(id),
    line: boot.design.alternatives.find((a) => a.kind === "main"),
    localized,
    describeContext(state) {
      return {
        partName: (id) => partMap.get(id)?.name ?? null,
        partOrder: (id) => partMap.get(id)?.materialIndex ?? 9999,
        fabric: (id) => {
          const f = fabrics.get(id);
          return f ? { name: localized(f.name), thumbnail: f.thumbnail, category: f.category } : null;
        },
        assetName,
        accessoryAssetId: (accessoryId) => state?.accessories.find((a) => a.id === accessoryId)?.assetId ?? null,
        colourName: (hex) => paletteNames.get(hex.toLowerCase()) ?? null,
      };
    },
  };
}

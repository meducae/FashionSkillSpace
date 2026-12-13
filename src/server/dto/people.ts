/** Row → DTO mappers and batch loaders for people and houses. OWNER: atelier-platform. */
import { eq, inArray } from "drizzle-orm";
import type { BrandDetailDTO, BrandSummary, UserSummary, Viewer } from "@/contracts/domain";
import type { Db } from "../db";
import { brandMembers, brands, users } from "../db/schema";

export type UserRow = typeof users.$inferSelect;
export type BrandRow = typeof brands.$inferSelect;

export function toUserSummary(u: UserRow): UserSummary {
  return {
    id: u.id,
    handle: u.handle,
    name: u.name,
    avatarUrl: u.avatarUrl,
    primaryRole: u.primaryRole,
    headline: u.headline,
    location: u.location,
    isSeed: u.isSeed,
  };
}

const uniq = (ids: Iterable<string | null | undefined>) => [...new Set([...ids].filter((x): x is string => !!x))];

export function loadUserRows(db: Db, ids: Iterable<string | null | undefined>): Map<string, UserRow> {
  const list = uniq(ids);
  if (!list.length) return new Map();
  return new Map(
    db
      .select()
      .from(users)
      .where(inArray(users.id, list))
      .all()
      .map((u) => [u.id, u]),
  );
}

export function loadUserSummaries(db: Db, ids: Iterable<string | null | undefined>): Map<string, UserSummary> {
  const rows = loadUserRows(db, ids);
  return new Map([...rows].map(([id, row]) => [id, toUserSummary(row)]));
}

/** For ids that must resolve (FK-guaranteed); throws if the row vanished, which would be a bug. */
export function mustUser(map: Map<string, UserSummary>, id: string): UserSummary {
  const u = map.get(id);
  if (!u) throw new Error(`user ${id} missing`);
  return u;
}

export function toBrandSummary(b: BrandRow): BrandSummary {
  return { id: b.id, slug: b.slug, name: b.name, logoUrl: b.logoUrl, city: b.city, isSeed: b.isSeed };
}

export function loadBrandSummaries(db: Db, ids: Iterable<string | null | undefined>): Map<string, BrandSummary> {
  const list = uniq(ids);
  if (!list.length) return new Map();
  return new Map(
    db
      .select()
      .from(brands)
      .where(inArray(brands.id, list))
      .all()
      .map((b) => [b.id, toBrandSummary(b)]),
  );
}

export function brandIdsForUser(db: Db, userId: string): string[] {
  return db
    .select({ brandId: brandMembers.brandId })
    .from(brandMembers)
    .where(eq(brandMembers.userId, userId))
    .all()
    .map((r) => r.brandId);
}

export function toViewer(db: Db, u: UserRow): Viewer {
  return { ...toUserSummary(u), email: u.email, locale: u.locale, brandIds: brandIdsForUser(db, u.id) };
}

export function toBrandDetail(db: Db, b: BrandRow): BrandDetailDTO {
  const members = db.select().from(brandMembers).where(eq(brandMembers.brandId, b.id)).all();
  const people = loadUserSummaries(
    db,
    members.map((m) => m.userId),
  );
  return {
    ...toBrandSummary(b),
    about: b.about,
    identity: b.identity,
    website: b.website,
    coverUrl: b.coverUrl,
    kind: b.kind,
    members: members
      .sort((x, y) => (x.createdAt < y.createdAt ? -1 : 1))
      .map((m) => ({ user: mustUser(people, m.userId), title: m.title ?? "" })),
  };
}

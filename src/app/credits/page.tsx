import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Frame } from "@/features/shell/editorial";
import { safeExternalUrl } from "@/features/shell/routes";

/**
 * Colophon: every third-party typeface, icon set, photograph, 3D asset and package, read from the repository's own
 * licence files and manifests at request time — so the page cannot drift from what actually ships.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("shell.credits");
  return { title: t("metaTitle") };
}

const ROOT = process.cwd();

async function readText(file: string): Promise<string | null> {
  try {
    return await readFile(path.join(ROOT, file), "utf8");
  } catch {
    return null;
  }
}

/** A malformed manifest is "not readable", never a crashed page. */
function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

const titleCase = (dir: string) => dir.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

/** One entry per font family folder, with the copyright line of every licence file it ships. */
async function typefaces() {
  const base = "src/styles/fonts";
  let dirs: string[] = [];
  try {
    dirs = (await readdir(path.join(ROOT, base), { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name);
  } catch {
    return [];
  }
  return Promise.all(
    dirs.sort().map(async (dir) => {
      const files = (await readdir(path.join(ROOT, base, dir))).filter((f) => /^(OFL|LICEN[CS]E)/i.test(f)).sort();
      const notices = (
        await Promise.all(files.map(async (f) => (await readText(path.join(base, dir, f)))?.split("\n").find((l) => /copyright/i.test(l))?.trim()))
      ).filter((l): l is string => !!l);
      const licence = files.some((f) => f.startsWith("OFL")) ? "SIL Open Font License 1.1" : files[0] ?? "";
      return { family: titleCase(dir), licence, notices };
    }),
  );
}

interface ImageEntry {
  title: string;
  date?: string;
  culture?: string;
  medium?: string;
  creditLine?: string;
  objectURL?: string;
  licence?: string;
}

async function photographs(): Promise<{ source: string; items: (ImageEntry & { key: string })[] }> {
  const data = parseJson<{ source?: string; images?: Record<string, ImageEntry> }>(await readText("public/images/images.json"));
  if (!data) return { source: "", items: [] };
  return {
    source: data.source ?? "",
    items: Object.entries(data.images ?? {}).map(([key, v]) => ({ key, ...v })),
  };
}

interface CampaignEntry {
  title?: string;
  creator?: string;
  creatorUrl?: string;
  landing?: string;
  licence?: string;
  licenceUrl?: string;
}

/** Identity's campaign photographs (images.json → campaign.images); cut-outs derive from these and need no row. */
async function campaignPhotography(): Promise<{ source: string; items: (CampaignEntry & { key: string })[] }> {
  const data = parseJson<{ campaign?: { source?: string; images?: Record<string, CampaignEntry> } }>(
    await readText("public/images/images.json"),
  );
  const campaign = data?.campaign;
  if (!campaign) return { source: "", items: [] };
  return {
    source: campaign.source ?? "",
    items: Object.entries(campaign.images ?? {})
      .filter(([, v]) => v.creator && v.title)
      .map(([key, v]) => ({ key, ...v })),
  };
}

interface LibraryLicence {
  license: string;
  title: string;
  author: string;
  sourceUrl: string;
  attribution: string | null;
  modifications: string | null;
}

/** Any object in the library catalogue that carries an AssetLicense (src/contracts/asset.ts) is listed. */
async function libraryAssets(): Promise<LibraryLicence[] | null> {
  const raw = await readText("public/library/catalog.json");
  if (!raw) return null;
  const found = new Map<string, LibraryLicence>();
  const walk = (node: unknown) => {
    if (!node || typeof node !== "object") return;
    if (Array.isArray(node)) return node.forEach(walk);
    const obj = node as Record<string, unknown>;
    const lic = obj.license as Partial<LibraryLicence> | undefined;
    if (lic && typeof lic === "object" && typeof lic.license === "string" && typeof lic.title === "string") {
      found.set(`${lic.title}|${lic.sourceUrl}`, {
        license: lic.license,
        title: lic.title,
        author: lic.author ?? "",
        sourceUrl: lic.sourceUrl ?? "",
        attribution: lic.attribution ?? null,
        modifications: lic.modifications ?? null,
      });
    }
    Object.values(obj).forEach(walk);
  };
  try {
    walk(JSON.parse(raw));
  } catch {
    return [];
  }
  return [...found.values()].sort((a, b) => a.title.localeCompare(b.title));
}

async function software(): Promise<{ name: string; version: string; license: string | null }[]> {
  const pkg = parseJson<{ dependencies?: Record<string, string> }>(await readText("package.json"));
  if (!pkg) return [];
  return Promise.all(
    Object.keys(pkg.dependencies ?? {})
      .sort()
      .map(async (name) => {
        const parsed = parseJson<{ version?: string; license?: string | { type?: string } }>(
          await readText(path.join("node_modules", name, "package.json")),
        );
        const license = typeof parsed?.license === "string" ? parsed.license : (parsed?.license?.type ?? null);
        return { name, version: parsed?.version ?? pkg.dependencies![name]!, license };
      }),
  );
}

function Band({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="grid grid-cols-1 gap-x-[var(--a-grid-gap)] gap-y-4 border-t border-line pt-5 pb-12 lg:grid-cols-12">
      <h2 className="font-display text-display-sm lg:col-span-3">{title}</h2>
      <div className="lg:col-span-9">{children}</div>
    </section>
  );
}

export default async function CreditsPage() {
  const [t, fonts, campaign, photos, library, packages, phosphor] = await Promise.all([
    getTranslations("shell.credits"),
    typefaces(),
    campaignPhotography(),
    photographs(),
    libraryAssets(),
    software(),
    readText("src/icons/LICENSE-phosphor.txt"),
  ]);
  const phosphorNotice = phosphor?.split("\n").find((l) => /copyright/i.test(l))?.trim();

  return (
    <>
      <Frame className="pt-10 pb-6 lg:pt-14">
        <div className="mt-3 mb-12 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-end">
          <h1 className="font-display text-display-md font-bold text-balance sm:text-display-lg lg:col-span-7">{t("title")}</h1>
          <p className="max-w-[58ch] text-body-md text-ink-2 lg:col-span-5">{t("lede")}</p>
        </div>

        <Band title={t("typefaces")}>
          {fonts.length === 0 ? <p className="text-body-sm text-ink-2">{t("missing")}</p> : null}
          <ul className="divide-y divide-line border-b border-line">
            {fonts.map((f) => (
              <li key={f.family} className="grid grid-cols-1 gap-2 py-4 md:grid-cols-[14rem_1fr]">
                <p className="font-display text-display-xs">{f.family}</p>
                <div className="text-body-sm text-ink-2">
                  <p>
                    <span className="text-ui-md text-ink-2">{t("licence")}</span> {f.licence}
                  </p>
                  {f.notices.map((n) => (
                    <p key={n} className="font-mono text-ui-sm">
                      {n}
                    </p>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </Band>

        <Band title={t("icons")}>
          <div className="border-b border-line py-4 text-body-sm text-ink-2">
            <p className="font-display text-display-xs text-ink">Phosphor Icons 2.1.1</p>
            <p className="mt-1">
              <span className="text-ui-md">{t("licence")}</span> MIT
            </p>
            {phosphorNotice ? <p className="font-mono text-ui-sm">{phosphorNotice}</p> : null}
            <p className="mt-2">{t("custom")}</p>
          </div>
        </Band>

        <Band title={t("campaign")}>
          {campaign.source ? <p className="mb-3 max-w-[72ch] text-body-sm text-ink-2">{campaign.source}</p> : null}
          {campaign.items.length === 0 ? <p className="text-body-sm text-ink-2">{t("missing")}</p> : null}
          <ul className="divide-y divide-line border-y border-line">
            {campaign.items.map((p) => {
              const creatorHref = safeExternalUrl(p.creatorUrl);
              const photoHref = safeExternalUrl(p.landing);
              const licenceHref = safeExternalUrl(p.licenceUrl);
              const link = "text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";
              return (
                <li key={p.key} className="py-3 text-body-sm text-ink-2 [overflow-wrap:anywhere]">
                  {creatorHref ? (
                    <a href={creatorHref} rel="noopener noreferrer" target="_blank" className={link}>
                      {p.creator}
                    </a>
                  ) : (
                    <span className="text-ink">{p.creator}</span>
                  )}
                  {" — "}
                  {photoHref ? (
                    <a href={photoHref} rel="noopener noreferrer" target="_blank" className={link}>
                      {p.title}
                    </a>
                  ) : (
                    p.title
                  )}
                  {p.licence ? (
                    <>
                      {", "}
                      {licenceHref ? (
                        <a href={licenceHref} rel="noopener noreferrer" target="_blank" className={link}>
                          {p.licence}
                        </a>
                      ) : (
                        p.licence
                      )}
                    </>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </Band>

        <Band title={t("images")}>
          {photos.source ? <p className="mb-3 text-body-sm text-ink">{photos.source}</p> : null}
          {photos.items.length === 0 ? <p className="text-body-sm text-ink-2">{t("missing")}</p> : null}
          <ul className="divide-y divide-line border-y border-line">
            {photos.items.map((img) => (
              <li key={img.key} className="grid grid-cols-1 gap-1 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:gap-6">
                <div className="min-w-0 text-body-sm [overflow-wrap:anywhere]">
                  <p className="text-ink">
                    {img.title}
                    {img.date ? <span className="text-ink-2"> · {img.date}</span> : null}
                    {img.culture ? <span className="text-ink-2"> · {img.culture}</span> : null}
                  </p>
                  {img.medium ? <p className="text-ui-md text-ink-2">{img.medium}</p> : null}
                  {img.creditLine ? <p className="font-mono text-ui-sm text-ink-2">{img.creditLine}</p> : null}
                </div>
                <div className="text-ui-md md:text-right">
                  {img.licence ? <p className="font-mono text-ui-sm text-ink">{img.licence}</p> : null}
                  {safeExternalUrl(img.objectURL) ? (
                    <a href={safeExternalUrl(img.objectURL)!} rel="noopener noreferrer" target="_blank" className="text-ink-2 underline underline-offset-4 hover:text-ink">
                      {t("source")}
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </Band>

        <Band title={t("library")}>
          {library === null ? (
            <p className="text-body-sm text-ink-2">{t("libraryPending")}</p>
          ) : library.length === 0 ? (
            <p className="text-body-sm text-ink-2">{t("missing")}</p>
          ) : (
            <ul className="divide-y divide-line border-y border-line">
              {library.map((a) => (
                <li key={`${a.title}-${a.sourceUrl}`} className="grid grid-cols-1 gap-1 py-3 md:grid-cols-[minmax(0,1fr)_auto] md:gap-6">
                  <div className="min-w-0 text-body-sm [overflow-wrap:anywhere]">
                    <p className="text-ink">
                      {a.title} <span className="text-ink-2">· {a.author}</span>
                    </p>
                    {a.attribution ? (
                      <p className="text-ui-md text-ink-2">
                        <span className="text-ui-md">{t("attribution")}</span> {a.attribution}
                      </p>
                    ) : null}
                    {a.modifications ? (
                      <p className="text-ui-md text-ink-2">
                        <span className="text-ui-md">{t("modified")}</span> {a.modifications}
                      </p>
                    ) : null}
                  </div>
                  <div className="text-ui-md md:text-right">
                    <p className="font-mono text-ui-sm text-ink">{a.license}</p>
                    {safeExternalUrl(a.sourceUrl) ? (
                      <a href={safeExternalUrl(a.sourceUrl)!} rel="noopener noreferrer" target="_blank" className="text-ink-2 underline underline-offset-4 hover:text-ink">
                        {t("source")}
                      </a>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Band>

        <Band title={t("software")}>
          <p className="mb-3 text-body-sm text-ink-2">{packages.length === 0 ? t("missing") : t("softwareLede")}</p>
          <ul className="grid grid-cols-1 border-t border-line sm:grid-cols-2 lg:grid-cols-3">
            {packages.map((p) => (
              <li key={p.name} className="flex items-baseline justify-between gap-3 border-b border-line py-2 pr-4">
                <span className="truncate font-mono text-ui-sm text-ink">
                  {p.name} <span className="text-ink-2">{p.version}</span>
                </span>
                <span className="shrink-0 font-mono text-ui-xs text-ink-2">{p.license ?? t("unknown")}</span>
              </li>
            ))}
          </ul>
        </Band>
      </Frame>
    </>
  );
}

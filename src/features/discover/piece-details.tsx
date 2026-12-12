import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { PublicPieceDTO } from "@/contracts/domain";
import { getRoleLabels } from "@/features/shell/labels-server";
import { routes } from "@/features/shell/routes";

/** A piece's credits set like a masthead (role · person · contribution), its design note and its sign-off. */
export async function PieceDetails({ piece }: { piece: PublicPieceDTO }) {
  const [t, tv, format, roles] = await Promise.all([
    getTranslations("discover.piece"),
    getTranslations("discover.piece.viewer"),
    getFormatter(),
    getRoleLabels(),
  ]);
  return (
    <div className="flex flex-col gap-6">
      {piece.version.note ? (
        <div>
          <p className="font-mono text-label text-ink-2 uppercase">{tv("versionNote")}</p>
          <p className="mt-2 font-display text-display-sm">{piece.version.note}</p>
        </div>
      ) : null}
      <dl className="divide-y divide-line border-y border-line">
        {piece.credits.map((c) => (
          <div key={`${c.user.id}-${c.role}`} className="grid grid-cols-[9rem_1fr] gap-4 py-3">
            <dt className="text-body-sm text-ink-2">{roles.name(c.role)}</dt>
            <dd className="text-body-sm">
              <Link href={routes.folio(c.user.handle)} className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                {c.user.name}
              </Link>
              {c.contribution ? <span className="block text-ui-md text-ink-2">{c.contribution}</span> : null}
            </dd>
          </div>
        ))}
        {piece.approval ? (
          <div className="grid grid-cols-[9rem_1fr] gap-4 py-3">
            <dt className="text-body-sm text-ink-2">{tv("approval")}</dt>
            <dd className="text-body-sm text-ink">
              <span aria-hidden="true" className="mr-1.5 inline-block size-1.5 -translate-y-px rounded-pill bg-accent" />
              {t("approvedBy", { name: piece.approval.reviewer.name })} · {roles.name(piece.approval.reviewerRole)}
              <span className="block font-mono text-ui-sm text-ink-2">
                {format.dateTime(new Date(piece.approval.decidedAt), { dateStyle: "medium" })}
              </span>
            </dd>
          </div>
        ) : null}
        {piece.brief ? (
          <div className="grid grid-cols-[9rem_1fr] gap-4 py-3">
            <dt className="text-body-sm text-ink-2">{tv("brief")}</dt>
            <dd className="text-body-sm">
              <Link href={routes.brief(piece.brief.id)} className="text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink">
                {piece.brief.title}
              </Link>
              <span className="text-ink-2"> · {piece.brief.brand.name}</span>
            </dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

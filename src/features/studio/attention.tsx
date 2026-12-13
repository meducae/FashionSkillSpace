/**
 * "Needs your attention": the work that is waiting for this person, by kind — sign-offs to decide, changes asked of
 * them, open reviewer notes and fit notes on their pieces, and invitations. Every row opens where the work happens.
 */
import Link from "next/link";
import { getFormatter, getTranslations } from "next-intl/server";
import type { NoteDTO, ReviewDTO } from "@/contracts/domain";
import type { AttentionDTO } from "@/server/queries";
import { DemoDataMark, Eyebrow } from "@/features/shell/editorial";
import { getRoleLabels } from "@/features/shell/labels-server";
import { routes } from "@/features/shell/routes";
import { InvitationActions } from "./invitation-actions";

const rowLink = "text-body-sm text-ink underline decoration-line-strong underline-offset-4 hover:decoration-ink";

export function attentionCount(a: AttentionDTO): number {
  return a.signOffQueue.length + a.changesRequested.length + a.openNotes.length + a.openFitNotes.length + a.invitations.length;
}

async function ReviewRows({ reviews, mode }: { reviews: ReviewDTO[]; mode: "queue" | "changes" }) {
  const [t, format] = await Promise.all([getTranslations("studio.attention"), getFormatter()]);
  return (
    <ul className="mt-2">
      {reviews.map((r) => {
        const decider = mode === "changes" ? r.decisions.find((d) => d.decision === "request_changes")?.reviewer : null;
        return (
          <li key={r.id} className="border-b border-line py-3">
            <Link href={routes.review(r.projectId, r.id)} className={rowLink}>
              {r.title}
            </Link>
            <p className="mt-0.5 text-ui-md text-ink-2">
              {t("version", { number: r.version.number })} ·{" "}
              {mode === "changes" && decider
                ? t("decidedBy", { name: decider.name })
                : t("requestedBy", { name: r.requestedBy.name })}{" "}
              · {format.dateTime(new Date(r.decidedAt ?? r.createdAt), { day: "numeric", month: "short" })}
            </p>
          </li>
        );
      })}
    </ul>
  );
}

async function NoteRows({ notes }: { notes: NoteDTO[] }) {
  const t = await getTranslations("studio.attention");
  return (
    <ul className="mt-2">
      {notes.map((n) => (
        <li key={n.id} className="border-b border-line py-3">
          <p className="line-clamp-2 text-body-sm text-ink">{n.body}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-ui-md text-ink-2">
            <span>{t("noteBy", { number: n.number, name: n.author?.name ?? t("aiAuthor") })}</span>
            <Link href={routes.atelier(n.projectId, n.designId)} className={rowLink}>
              {t("openPiece")}
            </Link>
          </p>
        </li>
      ))}
    </ul>
  );
}

export async function AttentionList({ attention }: { attention: AttentionDTO }) {
  const [t, ti, roles] = await Promise.all([
    getTranslations("studio.attention"),
    getTranslations("studio.invitation"),
    getRoleLabels(),
  ]);
  if (attentionCount(attention) === 0) return <p className="py-6 text-body-sm text-ink-2">{t("empty")}</p>;

  return (
    <div className="flex flex-col gap-6 pt-4">
      {attention.signOffQueue.length > 0 ? (
        <div>
          <Eyebrow as="h3">{t("reviews")}</Eyebrow>
          <ReviewRows reviews={attention.signOffQueue} mode="queue" />
        </div>
      ) : null}
      {attention.changesRequested.length > 0 ? (
        <div>
          <Eyebrow as="h3">{t("changesRequested")}</Eyebrow>
          <ReviewRows reviews={attention.changesRequested} mode="changes" />
        </div>
      ) : null}
      {attention.openNotes.length > 0 ? (
        <div>
          <Eyebrow as="h3">{t("notes")}</Eyebrow>
          <NoteRows notes={attention.openNotes} />
        </div>
      ) : null}
      {attention.openFitNotes.length > 0 ? (
        <div>
          <Eyebrow as="h3">{t("fitNotes")}</Eyebrow>
          <NoteRows notes={attention.openFitNotes} />
        </div>
      ) : null}
      {attention.invitations.length > 0 ? (
        <div>
          <Eyebrow as="h3">{t("invitations")}</Eyebrow>
          <ul className="mt-2">
            {attention.invitations.map((inv) => {
              const href =
                inv.kind === "project" && inv.project
                  ? routes.project(inv.project.id)
                  : inv.brief
                    ? `${routes.brief(inv.brief.id)}/start`
                    : routes.studio;
              return (
                <li key={inv.id} className="flex flex-col gap-2 border-b border-line py-3">
                  <p className="text-body-sm text-ink">
                    {inv.kind === "project"
                      ? ti("toProject", { name: inv.invitedBy.name })
                      : ti("toBrief", { house: inv.brief?.brand.name ?? inv.invitedBy.name })}{" "}
                    <span className="font-display">{inv.project?.title ?? inv.brief?.title}</span>
                  </p>
                  <p className="flex flex-wrap items-center gap-2 text-ui-md text-ink-2">
                    {ti("as", { roles: inv.roles.map((r) => roles.name(r)).join(", ") })}
                    {inv.isSeed ? (
                      <>
                        <span aria-hidden="true">·</span>
                        <DemoDataMark />
                      </>
                    ) : null}
                  </p>
                  {inv.message ? <p className="border-l border-line-strong pl-3 text-ui-md text-ink-2">{inv.message}</p> : null}
                  <InvitationActions invitationId={inv.id} openHref={href} />
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
